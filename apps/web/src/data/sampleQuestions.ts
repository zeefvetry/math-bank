import type { Difficulty, QuestionType } from '@math-quest/shared';

export interface PreviewQuestion {
  id: string;
  kpName: string;
  type: QuestionType;
  difficulty: Difficulty;
  stem: string;
  options: string[] | null;
  answer: string;
  solution: string;
}

export const SAMPLE_QUESTIONS: PreviewQuestion[] = [
  {
    id: 'demo-fn-01',
    kpName: '导数与函数最值',
    type: 'choice',
    difficulty: 'intermediate',
    stem: '已知函数 $f(x)=x^3-3x^2+2$，则 $f(x)$ 在区间 $[0,3]$ 上的最小值为（  ）',
    options: ['$-2$', '$0$', '$2$', '$-1$'],
    answer: 'A',
    solution:
      '$f\'(x)=3x^2-6x=3x(x-2)$，驻点为 $x=0,2$。比较端点与驻点：$f(0)=2$，$f(2)=-2$，$f(3)=2$，故最小值为 $-2$。',
  },
  {
    id: 'demo-seq-01',
    kpName: '等差数列',
    type: 'blank',
    difficulty: 'basic',
    stem: '等差数列 $\\{a_n\\}$ 满足 $a_1=3$，$a_5=11$，则 $a_{10}=$ ________。',
    options: null,
    answer: '$21$',
    solution:
      '公差 $d=\\dfrac{a_5-a_1}{4}=2$，因此 $a_{10}=a_1+9d=3+18=21$。',
  },
  {
    id: 'demo-geo-01',
    kpName: '椭圆与弦长',
    type: 'choice',
    difficulty: 'challenge',
    stem:
      '过椭圆 $\\dfrac{x^2}{9}+\\dfrac{y^2}{4}=1$ 的右焦点 $F$ 作直线交椭圆于 $A,B$ 两点，若 $|AB|=4$，则该直线的斜率为（  ）',
    options: ['$0$', '$\\pm\\sqrt{2}$', '$\\pm 1$', '$\\pm\\dfrac{\\sqrt{6}}{3}$'],
    answer: 'D',
    solution:
      '设直线为 $x=my+\\sqrt{5}$，代入椭圆并整理得 $(4m^2+9)y^2+8\\sqrt{5}my-16=0$。由弦长公式得 $|AB|=\\dfrac{24(1+m^2)}{4m^2+9}=4$，解得 $m^2=\\dfrac{3}{2}$，故斜率 $k=\\dfrac{1}{m}=\\pm\\dfrac{\\sqrt{6}}{3}$。',
  },
];
