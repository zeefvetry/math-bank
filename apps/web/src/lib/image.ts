/**
 * 上传前压缩图片：最长边限制到 maxDim 并统一转为 JPEG，显著减小识别请求体积。
 * 浏览器不支持 createImageBitmap 或解码失败时抛出可读错误。
 */
export async function compressImageForOcr(
  file: File,
  maxDim = 1600,
  quality = 0.86,
): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件（JPG、PNG、WebP）');
  }
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return file;
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) {
    throw new Error('图片读取失败，请换成 JPG 或 PNG 图片后重试');
  }
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // 透明 PNG 转 JPEG 时铺白底，避免公式发黑
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob) return file;
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'formula'}.jpg`;
    return new File([blob], name, { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}
