import { Formula } from './Formula';

const TOPICS = [
  { name: '函数与导数', latex: 'f\'(x)=\\lim_{\\Delta x\\to 0}\\frac{\\Delta y}{\\Delta x}' },
  { name: '数列', latex: 'a_n=a_1+(n-1)d' },
  { name: '立体几何', latex: '\\cos\\langle\\vec{a},\\vec{b}\\rangle=\\frac{\\vec{a}\\cdot\\vec{b}}{|\\vec{a}||\\vec{b}|}' },
  { name: '解析几何', latex: '\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=1' },
  { name: '概率统计', latex: 'P(A|B)=\\frac{P(AB)}{P(B)}' },
  { name: '三角与向量', latex: '\\sin^2\\alpha+\\cos^2\\alpha=1' },
];

export function TopicsBand() {
  return (
    <section id="topics" className="border-y border-line/70 bg-surface-soft/50 scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Curriculum</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              六大核心板块
            </h2>
          </div>
          <p className="text-sm text-muted">覆盖必修与选择性必修主干知识</p>
        </div>

        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((topic) => (
            <div
              key={topic.name}
              className="card-surface flex items-center justify-between gap-4 rounded-xl px-5 py-4"
            >
              <span className="font-serif text-base font-medium text-ink">{topic.name}</span>
              <span className="max-w-[55%] overflow-hidden text-xs text-accent">
                <Formula latex={topic.latex} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
