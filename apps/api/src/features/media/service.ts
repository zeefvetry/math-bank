import type { OcrResult, UploadedImage } from '@math-quest/shared';
import { DEFAULT_OCR_MODEL, type Bindings } from '../../config';
import { badRequest, notFound, serviceUnavailable, upstreamError } from '../../errors';
import { log } from '../../logger';

/** 单张图片上限：5MB（上传 R2 与图片识别共用） */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

/** 仅允许管理端生成的题目配图键，防止任意读写其他对象 */
const MEDIA_KEY_PATTERN = /^questions\/[a-f0-9-]{16,64}\.(png|jpg|webp|gif)$/;

function detectImageMime(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

async function readImage(file: File): Promise<{ bytes: Uint8Array; contentType: string }> {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw badRequest('请选择图片文件');
  }
  const declared = (file.type || '').toLowerCase();
  if (declared && !MIME_TO_EXT[declared]) {
    throw badRequest('仅支持 PNG、JPG、WebP、GIF 格式的图片');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw badRequest('图片不能超过 5MB，请压缩后重试');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length === 0) throw badRequest('图片文件为空');
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw badRequest('图片不能超过 5MB，请压缩后重试');
  }
  // 以文件头识别真实格式，不信任客户端声明的 MIME / 扩展名
  const contentType = detectImageMime(bytes);
  if (!contentType) {
    throw badRequest('图片内容无法识别，仅支持 PNG、JPG、WebP、GIF 格式');
  }
  return { bytes, contentType };
}

export async function uploadImage(env: Bindings, file: File): Promise<UploadedImage> {
  if (!env.MEDIA) {
    throw serviceUnavailable(
      '未绑定 R2 媒体存储（MEDIA），请在 Worker 绑定 math-quest-media 存储桶后重试',
    );
  }
  const { bytes, contentType } = await readImage(file);
  const ext = MIME_TO_EXT[contentType];
  const key = `questions/${crypto.randomUUID()}.${ext}`;
  try {
    await env.MEDIA.put(key, bytes, {
      httpMetadata: { contentType, cacheControl: 'private, max-age=86400' },
    });
  } catch (err) {
    log('error', 'R2 put failed', undefined, {
      key,
      detail: err instanceof Error ? err.message : String(err),
    });
    throw upstreamError('图片保存失败，请稍后重试');
  }
  return { key, url: `/api/media/${key}`, size: bytes.length, contentType };
}

export async function getMedia(
  env: Bindings,
  rawKey: string,
): Promise<{ body: ReadableStream; contentType: string; etag?: string }> {
  if (!env.MEDIA) {
    throw serviceUnavailable('未绑定 R2 媒体存储（MEDIA），无法读取图片');
  }
  let key: string;
  try {
    key = decodeURIComponent(rawKey);
  } catch {
    throw notFound('图片不存在');
  }
  if (key.includes('..') || !MEDIA_KEY_PATTERN.test(key)) {
    throw notFound('图片不存在');
  }
  const object = await env.MEDIA.get(key);
  if (!object) throw notFound('图片不存在');
  const ext = key.split('.').pop() ?? '';
  const contentType =
    object.httpMetadata?.contentType || EXT_TO_MIME[ext] || 'application/octet-stream';
  return {
    body: object.body as ReadableStream,
    contentType,
    etag: object.httpEtag,
  };
}

/** 从内容文本中匹配本站媒体路径（排除外站域名拼接的 URL，避免误判引用） */
const MEDIA_URL_PATTERN =
  /(?<![A-Za-z0-9_.:-])\/api\/media\/(questions\/[a-f0-9-]{16,64}\.(?:png|jpg|webp|gif))(?![A-Za-z0-9_.-])/gi;

/** 提取文本内容（题干、解析、选项 JSON 等）引用的 R2 图片 key，小写去重 */
export function extractMediaKeys(text: string | null | undefined): string[] {
  if (!text) return [];
  const keys = new Set<string>();
  for (const match of text.matchAll(MEDIA_URL_PATTERN)) {
    const key = match[1].toLowerCase();
    if (MEDIA_KEY_PATTERN.test(key) && !key.includes('..')) keys.add(key);
  }
  return [...keys];
}

/** 删除已确认无引用的 R2 图片对象；未绑定 R2 或删除失败只记录日志，不影响内容操作 */
export async function deleteMediaObjects(
  media: R2Bucket | undefined,
  keys: string[],
): Promise<string[]> {
  const valid = [
    ...new Set(keys.filter((key) => MEDIA_KEY_PATTERN.test(key) && !key.includes('..'))),
  ];
  if (valid.length === 0) return [];
  if (!media) {
    log('warn', 'Skip R2 media cleanup: MEDIA bucket is not bound', undefined, {
      count: valid.length,
      keys: valid,
    });
    return [];
  }
  try {
    await media.delete(valid);
    log('info', 'Deleted unreferenced R2 media objects', undefined, { keys: valid });
    return valid;
  } catch (err) {
    log('error', 'R2 delete failed during media cleanup', undefined, {
      keys: valid,
      detail: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}

// ---------- 图片转 LaTeX（Workers AI 视觉模型） ----------

export const OCR_PROMPT = String.raw`你是一个数学公式 OCR 引擎。请准确识别图片中的数学公式，只输出 LaTeX 源码本身：
1. 不要输出 Markdown 代码块、不要 $ 定界符、不要任何解释或前后缀文字；
2. 行内公式直接输出 LaTeX，例如 \frac{a}{b}；
3. 多行公式、方程组使用 \begin{aligned}...\end{aligned} 或 \begin{cases}...\end{cases}，换行用 \\（后接空格或换行）；
4. 希腊字母、上下标、根号、分式、不等式、向量等符号保持准确，不要遗漏符号；
5. 若图片中同时有文字和公式，只识别公式部分。`;

// 模型偶尔会把 LaTeX 命令双重转义（如 \\frac），只还原常见命令，不影响 cases/aligned 里的换行 \\
const DOUBLE_ESCAPED_COMMAND =
  /\\\\(frac|dfrac|tfrac|sqrt|log|ln|sin|cos|tan|cot|sec|csc|cdot|times|div|pm|mp|le|ge|ne|leq|geq|neq|approx|equiv|alpha|beta|gamma|delta|Delta|theta|lambda|mu|pi|rho|sigma|phi|omega|Omega|vec|overline|hat|bar|angle|triangle|in|notin|subseteq|subset|cup|cap|infty|lim|sum|int|left|right|begin|end|text|mathrm|mathbf|mathbb|quad|qquad|to|rightarrow|Rightarrow|leftrightarrow)\b/g;

/** 清理模型输出：去掉代码围栏、说明文字与 $ 定界符，得到可直接入库的 LaTeX 源码 */
export function normalizeOcrLatex(raw: string): string {
  let text = (raw ?? '').trim();
  const fence = text.match(/```[a-zA-Z]*\s*([\s\S]*?)```/);
  if (fence) text = fence[1];
  text = text.trim();
  text = text.replace(/^(?:latex|公式|结果|answer)\s*[:：]\s*/i, '').trim();
  for (let i = 0; i < 3; i += 1) {
    const before = text;
    if (text.startsWith('$$') && text.endsWith('$$') && text.length > 4) {
      text = text.slice(2, -2).trim();
    } else if (text.startsWith('$') && text.endsWith('$') && text.length > 2) {
      text = text.slice(1, -1).trim();
    } else if (text.startsWith('\\(') && text.endsWith('\\)') && text.length > 4) {
      text = text.slice(2, -2).trim();
    } else if (text.startsWith('\\[') && text.endsWith('\\]') && text.length > 4) {
      text = text.slice(2, -2).trim();
    }
    if (text === before) break;
  }
  text = text.replace(DOUBLE_ESCAPED_COMMAND, (_match, command: string) => `\\${command}`);
  return text.trim();
}

function extractAiText(result: unknown): string | null {
  if (typeof result === 'string') return result.trim() || null;
  if (!result || typeof result !== 'object') return null;
  const record = result as Record<string, unknown>;
  if (typeof record.response === 'string' && record.response.trim()) return record.response;
  const choices = record.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const choice = choices[0] as Record<string, unknown>;
    const message = (choice.message ?? choice.delta) as Record<string, unknown> | undefined;
    const content = message?.content ?? choice.text;
    if (typeof content === 'string' && content.trim()) return content;
    if (Array.isArray(content)) {
      const joined = content
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object') {
            const text = (part as Record<string, unknown>).text;
            return typeof text === 'string' ? text : '';
          }
          return '';
        })
        .join('')
        .trim();
      if (joined) return joined;
    }
  }
  if (record.result && typeof record.result === 'object') return extractAiText(record.result);
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function recognizeFormula(
  env: Bindings,
  model: string,
  file: File,
): Promise<OcrResult> {
  if (!env.AI) {
    throw serviceUnavailable(
      '未绑定 Workers AI（AI），无法使用图片识别公式；请确认 Worker 已配置 AI 绑定',
    );
  }
  const { bytes, contentType } = await readImage(file);
  const requestedModel = model || DEFAULT_OCR_MODEL;
  const dataUrl = `data:${contentType};base64,${bytesToBase64(bytes)}`;
  const inputs: Record<string, unknown> = {
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: dataUrl, detail: 'high' } },
          { type: 'text', text: OCR_PROMPT },
        ],
      },
    ],
    temperature: 0,
    max_tokens: 2048,
  };
  // qwen3.8 默认使用较高的推理强度，OCR 只需低强度以缩短耗时、减少费用
  if (requestedModel === DEFAULT_OCR_MODEL) inputs.reasoning_effort = 'low';

  let raw: string | null;
  try {
    raw = extractAiText(await env.AI.run(requestedModel, inputs));
  } catch (err) {
    log('warn', 'OCR model call failed', undefined, {
      model: requestedModel,
      detail: err instanceof Error ? err.message : String(err),
    });
    throw upstreamError('公式识别服务暂时不可用或识别失败，请稍后重试或换一张清晰图片');
  }
  if (!raw) throw upstreamError('识别服务未返回结果，请换一张更清晰的图片重试');
  const latex = normalizeOcrLatex(raw);
  if (!latex) {
    throw badRequest('未能从图片中识别出公式，请裁剪到公式区域或换一张更清晰的图片');
  }
  return { latex, model: requestedModel };
}
