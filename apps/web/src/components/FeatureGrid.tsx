import { motion } from 'framer-motion';
import { BookMarked, BookOpen, GraduationCap, Sigma } from 'lucide-react';

const FEATURES = [
  {
    icon: BookOpen,
    title: '知识点体系化',
    desc: '按章节、知识点、题型与难度多维筛选，定位薄弱环节不再靠翻书。',
    tag: 'SYLLABUS',
  },
  {
    icon: Sigma,
    title: '公式级排版',
    desc: '分式、根式、矩阵与分段函数清晰呈现，解析步骤逐行推导。',
    tag: 'KATEX',
  },
  {
    icon: BookMarked,
    title: '错题自动归集',
    desc: '答错即收录错题本，支持反复重做与掌握度追踪，把时间花在刀刃上。',
    tag: 'REVIEW',
  },
  {
    icon: GraduationCap,
    title: '云端同步',
    desc: '登录后同步收藏、练习进度与错题记录，换设备也能接着刷。',
    tag: 'SYNC',
  },
];

export function FeatureGrid() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Core Capabilities</p>
        <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          为「真正弄懂」而设计
        </h2>
        <p className="mt-4 text-[15px] leading-7 text-muted">
          不是题海堆砌，而是把选题、推导、复盘串成一条顺畅的学习路径。
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, desc, tag }, i) => (
          <motion.article
            key={title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, delay: i * 0.06 }}
            className="card-surface group rounded-2xl p-6 transition-transform hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-soft text-accent">
                <Icon className="h-5 w-5" />
              </span>
              <span className="font-mono text-[10px] tracking-[0.16em] text-muted/60">{tag}</span>
            </div>
            <h3 className="mt-5 font-serif text-lg font-semibold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-7 text-muted">{desc}</p>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
