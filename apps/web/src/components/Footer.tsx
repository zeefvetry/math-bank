import { PRIVACY_HASH, TERMS_HASH } from '../lib/legal';
import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer className="border-t border-line/70 bg-surface/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-7 w-7" />
          <span className="font-serif text-sm font-semibold text-ink">MathQuest</span>
          <span className="text-xs text-muted">· 高中数学题库</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted">
          <a href={TERMS_HASH} className="transition-colors hover:text-accent">
            服务条款
          </a>
          <a href={PRIVACY_HASH} className="transition-colors hover:text-accent">
            隐私政策
          </a>
          <a
            href="mailto:soralabe@foxmail.com"
            className="transition-colors hover:text-accent"
          >
            联系服务邮箱：soralabe@foxmail.com
          </a>
          <span>题目持续整理入库 · 基于 Cloudflare Workers 构建</span>
        </div>
      </div>
    </footer>
  );
}
