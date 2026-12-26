import { motion } from 'framer-motion';
import { ArrowRight, BookOpenCheck } from 'lucide-react';
import { MathCanvas } from './MathCanvas';
import { QuestionPreview } from './QuestionPreview';

export function Hero({ onAuthClick }: { onAuthClick: () => void }) {
  return (
    <section id="top" className="relative overflow-hidden border-b border-line/70">
      <div className="absolute inset-0 grid-paper opacity-70" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,var(--glow),transparent_60%)]" />
      <MathCanvas />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-surface/80 px-3.5 py-1.5 text-xs font-medium text-accent backdrop-blur-sm">
              <BookOpenCheck className="h-3.5 w-3.5" />
              紧扣新课标 · 高中数学精选题库
            </span>

            <h1 className="mt-6 font-serif text-4xl font-semibold leading-[1.2] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              把每一道数学题，
              <br />
              变成<span className="accent-text">看得懂</span>的思路
            </h1>

            <p className="mt-5 max-w-xl text-[15px] leading-8 text-muted sm:text-base">
              覆盖函数、数列、立体几何、解析几何、概率统计与导数六大板块。
              严谨的公式排版、循序渐进的解析、错题自动归集，让刷题回归理解本身。
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#/bank"
                className="accent-gradient inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-[var(--shadow)] transition-transform hover:-translate-y-0.5"
              >
                立即体验题库
                <ArrowRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={onAuthClick}
                className="rounded-full border border-line bg-surface/90 px-6 py-3 text-sm font-semibold text-ink backdrop-blur-sm transition-colors hover:border-accent/40"
              >
                登录 / 注册
              </button>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
              <span>公式排版 KaTeX</span>
              <span className="text-line">·</span>
              <span>按知识点精准筛选</span>
              <span className="text-line">·</span>
              <span>云端错题本</span>
              <span className="text-line">·</span>
              <span>明暗双主题</span>
            </div>
          </motion.div>

          <motion.div
            id="preview"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12 }}
            className="scroll-mt-24"
          >
            <QuestionPreview />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
