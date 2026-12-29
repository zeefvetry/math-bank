-- 原创高中数学题库 seed：6 大板块 × 5 题 = 30 题
-- 题干与解析使用 $...$ 内联 LaTeX，由前端 KaTeX 渲染

INSERT OR IGNORE INTO knowledge_points (id, subject, stage, name, parent_id, sort_order) VALUES
  ('kp-func', '数学', '高中', '函数与导数', NULL, 1),
  ('kp-seq', '数学', '高中', '数列', NULL, 2),
  ('kp-solid', '数学', '高中', '立体几何', NULL, 3),
  ('kp-analytic', '数学', '高中', '解析几何', NULL, 4),
  ('kp-prob', '数学', '高中', '概率统计', NULL, 5),
  ('kp-trig', '数学', '高中', '三角函数与向量', NULL, 6);

-- 函数与导数
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('func-01', 'kp-func', 'choice', 'basic', '函数 $f(x)=\sqrt{x-2}$ 的定义域为（  ）',
   '["$[2,+\\infty)$", "$(2,+\\infty)$", "$[0,+\\infty)$", "$\\mathbb{R}$"]', 'A',
   '根号内非负，需 $x-2\geq 0$，解得 $x\geq 2$，故定义域为 $[2,+\infty)$。', '原创', '["定义域", "根式"]'),
  ('func-02', 'kp-func', 'blank', 'basic', '若 $f(x)=2x+1$，则 $f(3)=$ ________。',
   NULL, '7', '代入 $x=3$ 得 $f(3)=2\times 3+1=7$。', '原创', '["函数求值"]'),
  ('func-03', 'kp-func', 'choice', 'intermediate', '已知函数 $f(x)=x^3-3x^2+2$，则 $f(x)$ 在区间 $[0,3]$ 上的最小值为（  ）',
   '["$-2$", "$0$", "$2$", "$-1$"]', 'A',
   '$f^{\prime}(x)=3x^2-6x=3x(x-2)$，驻点为 $x=0,2$。比较端点与驻点：$f(0)=2$，$f(2)=-2$，$f(3)=2$，故最小值为 $-2$。', '原创', '["导数", "最值"]'),
  ('func-04', 'kp-func', 'blank', 'intermediate', '曲线 $y=x^2$ 在 $x=1$ 处的切线斜率为 ________。',
   NULL, '2', '由 $y^{\prime}=2x$，代入 $x=1$ 得切线斜率 $k=2$。', '原创', '["导数的几何意义", "切线"]'),
  ('func-05', 'kp-func', 'solution', 'challenge', '已知函数 $f(x)=x\ln x$，求 $f(x)$ 的单调区间与最小值。',
   NULL, '在 $(0,\mathrm{e}^{-1})$ 单调递减，在 $(\mathrm{e}^{-1},+\infty)$ 单调递增，最小值为 $-\mathrm{e}^{-1}$',
   '定义域为 $(0,+\infty)$。$f^{\prime}(x)=\ln x+1$。令 $f^{\prime}(x)<0$ 得 $0<x<\mathrm{e}^{-1}$；令 $f^{\prime}(x)>0$ 得 $x>\mathrm{e}^{-1}$。故函数在 $(0,\mathrm{e}^{-1})$ 递减、在 $(\mathrm{e}^{-1},+\infty)$ 递增，在 $x=\mathrm{e}^{-1}$ 处取最小值 $f(\mathrm{e}^{-1})=-\mathrm{e}^{-1}$。', '原创', '["导数", "单调性", "最值"]');

-- 数列
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('seq-01', 'kp-seq', 'blank', 'basic', '等差数列 $\{a_n\}$ 满足 $a_1=3$，$a_5=11$，则 $a_{10}=$ ________。',
   NULL, '21', '公差 $d=\dfrac{a_5-a_1}{4}=2$，故 $a_{10}=a_1+9d=3+18=21$。', '原创', '["等差数列", "通项"]'),
  ('seq-02', 'kp-seq', 'choice', 'basic', '等比数列 $\{a_n\}$ 满足 $a_1=2$，$q=3$，则 $a_3=$（  ）',
   '["$6$", "$12$", "$18$", "$24$"]', 'C', '由 $a_n=a_1q^{n-1}$ 得 $a_3=2\times 3^2=18$。', '原创', '["等比数列"]'),
  ('seq-03', 'kp-seq', 'blank', 'intermediate', '等差数列 $\{a_n\}$ 的前 $n$ 项和 $S_n=n^2+2n$，则 $a_1=$ ________。',
   NULL, '3', '由 $a_1=S_1=1^2+2\times 1=3$。', '原创', '["前 n 项和"]'),
  ('seq-04', 'kp-seq', 'choice', 'intermediate', '等差数列 $\{a_n\}$ 中 $a_2+a_8=10$，则其前 $9$ 项和 $S_9=$（  ）',
   '["$45$", "$50$", "$90$", "$36$"]', 'A',
   '由等差数列性质 $a_1+a_9=a_2+a_8=10$，故 $S_9=\dfrac{9(a_1+a_9)}{2}=\dfrac{9\times 10}{2}=45$。', '原创', '["等差数列", "性质", "求和"]'),
  ('seq-05', 'kp-seq', 'solution', 'challenge', '已知数列 $\{a_n\}$ 满足 $a_1=1$，$a_{n+1}=2a_n+1$，求通项公式 $a_n$。',
   NULL, '$a_n=2^n-1$',
   '递推式两边同加 $1$，得 $a_{n+1}+1=2(a_n+1)$。又 $a_1+1=2$，故 $\{a_n+1\}$ 是首项为 $2$、公比为 $2$ 的等比数列，即 $a_n+1=2^n$，所以 $a_n=2^n-1$。', '原创', '["递推数列", "构造等比数列"]');

-- 立体几何
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('solid-01', 'kp-solid', 'choice', 'basic', '棱长为 $2$ 的正方体体积为（  ）',
   '["$4$", "$8$", "$12$", "$16$"]', 'B', '正方体体积 $V=a^3=2^3=8$。', '原创', '["正方体", "体积"]'),
  ('solid-02', 'kp-solid', 'blank', 'basic', '底面半径为 $1$、高为 $3$ 的圆柱体积为 ________。',
   NULL, '$3\pi$', '$V=\pi r^2h=\pi\times 1^2\times 3=3\pi$。', '原创', '["圆柱", "体积"]'),
  ('solid-03', 'kp-solid', 'choice', 'intermediate', '正方体 $ABCD-A_1B_1C_1D_1$ 棱长为 $1$，则异面直线 $AB$ 与 $CC_1$ 所成角为（  ）',
   '["$30^\\circ$", "$45^\\circ$", "$60^\\circ$", "$90^\\circ$"]', 'D',
   '因 $CC_1\parallel BB_1$，故 $AB$ 与 $CC_1$ 所成角等于 $AB$ 与 $BB_1$ 所成角。正方体中 $AB\perp BB_1$，故所成角为 $90^\circ$。', '原创', '["异面直线", "异面直线所成角"]'),
  ('solid-04', 'kp-solid', 'blank', 'intermediate', '半径为 $2$ 的球，其表面积为 ________。',
   NULL, '$16\pi$', '$S=4\pi R^2=4\pi\times 2^2=16\pi$。', '原创', '["球", "表面积"]'),
  ('solid-05', 'kp-solid', 'solution', 'challenge', '四棱锥 $P-ABCD$ 的底面为边长 $2$ 的正方形，$PA\perp$ 底面 $ABCD$ 且 $PA=2$，求二面角 $P-BC-A$ 的余弦值。',
   NULL, '$\dfrac{\sqrt{2}}{2}$',
   '建立空间直角坐标系：$A(0,0,0)$，$B(2,0,0)$，$C(2,2,0)$，$P(0,0,2)$。底面法向量 $\vec{n_1}=(0,0,1)$；平面 $PBC$ 中 $\vec{PB}=(2,0,-2)$，$\vec{PC}=(2,2,-2)$，取法向量 $\vec{n_2}=(1,0,1)$。故二面角余弦值为 $\dfrac{|\vec{n_1}\cdot\vec{n_2}|}{|\vec{n_1}||\vec{n_2}|}=\dfrac{1}{\sqrt{2}}=\dfrac{\sqrt{2}}{2}$。', '原创', '["二面角", "空间向量"]');

-- 解析几何
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('analytic-01', 'kp-analytic', 'blank', 'basic', '直线 $y=2x+1$ 的斜率为 ________。',
   NULL, '2', '由斜截式 $y=kx+b$ 直接得 $k=2$。', '原创', '["直线", "斜率"]'),
  ('analytic-02', 'kp-analytic', 'choice', 'basic', '圆 $x^2+y^2=4$ 的半径为（  ）',
   '["$2$", "$4$", "$8$", "$\\sqrt{2}$"]', 'A', '与标准方程 $x^2+y^2=r^2$ 对比得 $r^2=4$，故 $r=2$。', '原创', '["圆", "标准方程"]'),
  ('analytic-03', 'kp-analytic', 'choice', 'challenge', '过椭圆 $\dfrac{x^2}{9}+\dfrac{y^2}{4}=1$ 的右焦点 $F$ 作直线交椭圆于 $A,B$ 两点，若 $|AB|=4$，则该直线的斜率为（  ）',
   '["$0$", "$\\pm\\sqrt{2}$", "$\\pm 1$", "$\\pm\\dfrac{\\sqrt{6}}{3}$"]', 'D',
   '设直线为 $x=my+\sqrt{5}$，代入椭圆得 $(4m^2+9)y^2+8\sqrt{5}my-16=0$。由弦长公式得 $|AB|=\dfrac{24(1+m^2)}{4m^2+9}=4$，解得 $m^2=\dfrac{3}{2}$，故斜率 $k=\dfrac{1}{m}=\pm\dfrac{\sqrt{6}}{3}$。', '原创', '["椭圆", "焦点弦", "弦长"]'),
  ('analytic-04', 'kp-analytic', 'blank', 'intermediate', '抛物线 $y^2=4x$ 的焦点坐标为 ________。',
   NULL, '$(1,0)$', '由 $y^2=2px$ 得 $2p=4$，即 $p=2$，焦点为 $\left(\dfrac{p}{2},0\right)=(1,0)$。', '原创', '["抛物线", "焦点"]'),
  ('analytic-05', 'kp-analytic', 'solution', 'challenge', '已知双曲线 $\dfrac{x^2}{4}-\dfrac{y^2}{5}=1$，求其离心率与渐近线方程。',
   NULL, '离心率 $e=\dfrac{3}{2}$，渐近线 $y=\pm\dfrac{\sqrt{5}}{2}x$',
   '由标准方程得 $a^2=4$，$b^2=5$，故 $c^2=a^2+b^2=9$，$a=2$，$c=3$，$e=\dfrac{c}{a}=\dfrac{3}{2}$。渐近线为 $y=\pm\dfrac{b}{a}x=\pm\dfrac{\sqrt{5}}{2}x$。', '原创', '["双曲线", "离心率", "渐近线"]');

-- 概率统计
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('prob-01', 'kp-prob', 'choice', 'basic', '掷一枚均匀硬币，正面朝上的概率为（  ）',
   '["$0$", "$\\dfrac{1}{4}$", "$\\dfrac{1}{2}$", "$1$"]', 'C', '样本空间含正面、反面两个等可能结果，故概率为 $\dfrac{1}{2}$。', '原创', '["古典概型"]'),
  ('prob-02', 'kp-prob', 'blank', 'basic', '数据 $1,2,3,4,5$ 的平均数为 ________。',
   NULL, '3', '$\bar{x}=\dfrac{1+2+3+4+5}{5}=3$。', '原创', '["平均数"]'),
  ('prob-03', 'kp-prob', 'choice', 'intermediate', '从 $1,2,3,4,5$ 中任取两个不同的数，其和为偶数的概率为（  ）',
   '["$\\dfrac{2}{5}$", "$\\dfrac{3}{5}$", "$\\dfrac{1}{2}$", "$\\dfrac{3}{10}$"]', 'A',
   '两数之和为偶数需同奇或同偶，取法数为 $C_3^2+C_2^2=4$；总取法数为 $C_5^2=10$，故概率为 $\dfrac{4}{10}=\dfrac{2}{5}$。', '原创', '["古典概型", "组合"]'),
  ('prob-04', 'kp-prob', 'blank', 'intermediate', '数据 $2,3,5,7,x$ 的众数为 $3$，则 $x=$ ________。',
   NULL, '3', '众数是出现次数最多的数，原有各数均只出现一次，故 $x=3$ 使 $3$ 出现两次。', '原创', '["众数"]'),
  ('prob-05', 'kp-prob', 'solution', 'challenge', '袋中有 $3$ 个红球和 $2$ 个白球，不放回地连续取出 $2$ 个球，求恰有 $1$ 个红球的概率。',
   NULL, '$\dfrac{3}{5}$',
   '总取法数为 $C_5^2=10$。恰有 $1$ 个红球意味着 $1$ 红 $1$ 白，取法数为 $C_3^1C_2^1=6$。由古典概型得 $P=\dfrac{6}{10}=\dfrac{3}{5}$。', '原创', '["古典概型", "不放回抽样"]');

-- 三角函数与向量
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('trig-01', 'kp-trig', 'blank', 'basic', '$\sin^2\alpha+\cos^2\alpha=$ ________。',
   NULL, '1', '由同角三角函数基本关系直接得 $\sin^2\alpha+\cos^2\alpha=1$。', '原创', '["同角三角函数"]'),
  ('trig-02', 'kp-trig', 'choice', 'basic', '$\sin 30^\circ=$（  ）',
   '["$\\dfrac{1}{2}$", "$\\dfrac{\\sqrt{2}}{2}$", "$\\dfrac{\\sqrt{3}}{2}$", "$1$"]', 'A', '特殊角三角函数值：$\sin 30^\circ=\dfrac{1}{2}$。', '原创', '["特殊角"]'),
  ('trig-03', 'kp-trig', 'choice', 'intermediate', '已知向量 $\vec{a}=(1,2)$，$\vec{b}=(2,-1)$，则 $\vec{a}\cdot\vec{b}=$（  ）',
   '["$0$", "$4$", "$3$", "$-1$"]', 'A', '$\vec{a}\cdot\vec{b}=1\times 2+2\times(-1)=0$，两向量互相垂直。', '原创', '["数量积", "垂直"]'),
  ('trig-04', 'kp-trig', 'blank', 'intermediate', '函数 $y=2\sin x$ 的最大值为 ________。',
   NULL, '2', '因 $\sin x\leq 1$，故 $y=2\sin x\leq 2$，当 $x=\dfrac{\pi}{2}+2k\pi$ 时取到最大值 $2$。', '原创', '["正弦函数", "最值"]'),
  ('trig-05', 'kp-trig', 'solution', 'challenge', '已知向量 $\vec{a}=(1,\sqrt{3})$，求与 $\vec{a}$ 同向的单位向量，以及 $\vec{a}$ 与 $x$ 轴正方向的夹角。',
   NULL, '单位向量 $\left(\dfrac{1}{2},\dfrac{\sqrt{3}}{2}\right)$，夹角 $60^\circ$',
   '$|\vec{a}|=\sqrt{1^2+(\sqrt{3})^2}=2$，故同向单位向量为 $\dfrac{\vec{a}}{|\vec{a}|}=\left(\dfrac{1}{2},\dfrac{\sqrt{3}}{2}\right)$。设夹角为 $\theta\in[0,\pi]$，则 $\cos\theta=\dfrac{1}{2}$，故 $\theta=60^\circ$。', '原创', '["单位向量", "向量夹角"]');

-- 指数对数比较大小（整理自元宝分享《指数对数放缩技巧与练习》）
INSERT OR IGNORE INTO questions (id, kp_id, type, difficulty, stem_md, options_json, answer, solution_md, source, tags_json) VALUES
  ('log-01', 'kp-func', 'blank', 'basic', '设 $a=\log_3 2$，$b=\ln 2$，$c=5^{-\frac{1}{2}}$，则 $a,b,c$ 的大小关系为 ________。',
   NULL, '$c<a<b$',
   '先与中间量 $\frac{1}{2}$ 比较：$c=5^{-\frac{1}{2}}=\frac{1}{\sqrt5}$，因为 $\sqrt5>2$，所以 $c<\frac{1}{2}$；$a=\log_3 2$，因为 $3^{\frac{1}{2}}=\sqrt3<2$，所以 $a>\frac{1}{2}$。再比较 $a,b$：$a=\frac{\ln 2}{\ln 3}<\ln 2=b$（因为 $\ln 3>1$），且 $b=\ln 2<1$。故 $c<\frac{1}{2}<a<b$，即 $c<a<b$。', '元宝分享整理', '["对数比较大小", "中间量", "换底公式"]'),
  ('log-02', 'kp-func', 'blank', 'basic', '已知 $a=\log_2 3$，$b=\log_3 5$，$c=\frac{3}{2}$，则 $a,b,c$ 的大小关系为 ________。',
   NULL, '$b<c<a$',
   '与中间量 $\frac{3}{2}$ 比较：$a=\log_2 3>\log_2 2^{\frac{3}{2}}=\frac{3}{2}$，因为 $3>2^{\frac{3}{2}}=2\sqrt2$；$b=\log_3 5<\log_3 3^{\frac{3}{2}}=\frac{3}{2}$，因为 $5<3^{\frac{3}{2}}=3\sqrt3$。故 $b<c<a$。', '元宝分享整理', '["对数比较大小", "中间量"]'),
  ('log-03', 'kp-func', 'blank', 'intermediate', '若 $2^a+3^a=5^b$，且 $a=\log_2 5$，则 $a,b,2$ 的大小关系为 ________。',
   NULL, '$a>2>b$',
   '由 $a=\log_2 5>\log_2 4=2$ 得 $a>2$。又 $2^a=5$，且 $a=\log_2 5<\log_2\left(4\sqrt2\right)=\frac{5}{2}$，所以 $3^a<3^{\frac{5}{2}}=9\sqrt3<16$，从而 $5^b=2^a+3^a<5+16=21<25=5^2$，故 $b<2$。综上 $a>2>b$。', '元宝分享整理', '["指数比较大小", "放缩", "同构"]'),
  ('log-04', 'kp-func', 'blank', 'intermediate', '比较大小：$a=0.3^{0.4}$，$b=0.4^{0.3}$，$c=\log_{0.4}0.3$，则 $a,b,c$ 的大小关系为 ________。',
   NULL, '$a<b<c$',
   '先与 $1$ 比较：$c=\log_{0.4}0.3>\log_{0.4}0.4=1$（底数 $0.4\in(0,1)$，对数函数单调递减，且 $0.3<0.4$）；而 $a=0.3^{0.4}<0.3^0=1$，$b=0.4^{0.3}<0.4^0=1$，故 $c$ 最大。再比较 $a,b$：$a<b\iff\ln a<\ln b\iff 0.4\ln 0.3<0.3\ln 0.4\iff\ln\left(0.3^4\right)<\ln\left(0.4^3\right)$，而 $0.3^4=0.0081<0.064=0.4^3$，故 $a<b$。综上 $a<b<c$。', '元宝分享整理', '["指数比较大小", "对数比较大小", "中间量"]'),
  ('log-05', 'kp-func', 'blank', 'basic', '已知 $x=\ln\pi$，$y=\log_5 2$，$z=\mathrm{e}^{-\frac{1}{2}}$，则 $x,y,z$ 的大小关系为 ________。',
   NULL, '$y<z<x$',
   '与中间量 $\frac{1}{2}$、$1$ 比较：$x=\ln\pi>\ln\mathrm{e}=1$；$y=\log_5 2<\log_5\sqrt5=\frac{1}{2}$，因为 $2<\sqrt5$；$z=\mathrm{e}^{-\frac{1}{2}}=\frac{1}{\sqrt{\mathrm{e}}}$，因为 $\sqrt{\mathrm{e}}<2$（即 $\mathrm{e}<4$），所以 $z>\frac{1}{2}$，且 $z<1$。故 $y<\frac{1}{2}<z<1<x$，即 $y<z<x$。', '元宝分享整理', '["指对幂比较大小", "中间量"]');

-- 方法卡片：指数对数比较大小 6 条放缩技巧
INSERT OR IGNORE INTO methods (id, title, tagline, summary, steps_json, formulas_json, example_md, pitfall_md, question_ids_json, sort_order) VALUES
  ('method-01', '中间量法', '最常用 · 先和 0、1、½ 比', '比较几个陌生数之前，先找一个熟悉的“桥梁数”，让每个数都与它比一次，就能快速排出大小顺序。', '["对数看 $0$ 和 $1$：$\\log_a 1=0$，$\\log_a a=1$；把真数与底数比大小，就能判断对数与 $1$ 的关系。","指数看 $1$：$a>1$ 且 $x>0$ 时 $a^x>1$；$0<a<1$ 且 $x>0$ 时 $a^x<1$；且总有 $a^0=1$。","当几个数落在同一区间时，换更细的中间量（如 $\\frac{1}{2}$、$\\frac{3}{2}$、$\\sqrt{2}$ 等）继续细分。","最后把“谁大于中间量、谁小于中间量”串起来，得到完整顺序。"]', '[{"latex":"\\log_a 1=0,\\qquad \\log_a a=1","caption":"对数与 0、1 比较"},{"latex":"a^x>1\\ (a>1,\\ x>0),\\qquad a^x<1\\ (0<a<1,\\ x>0)","caption":"指数与 1 比较"},{"latex":"5^{-\\frac{1}{2}}=\\frac{1}{\\sqrt5}<\\frac{1}{2}<\\log_3 2<\\ln 2","caption":"一次比出 $c<a<b$"}]', '比较 $a=\log_3 2$、$b=\ln 2$、$c=5^{-\frac{1}{2}}$：由 $\sqrt5>2$ 得 $c<\frac{1}{2}$；由 $\sqrt3<2$ 得 $a>\frac{1}{2}$；又 $a=\frac{\ln 2}{\ln 3}<\ln 2=b<1$，所以 $c<a<b$。', '中间量要“夹得住”：先判断各数大致落在哪个区间，若两数同区间，别急着放缩，换 $\frac{1}{2}$、$\frac{3}{2}$ 等中间量再分一层。', '["log-01","log-02","log-05"]', 1),
  ('method-02', '同构 / 化同底同指数', '结构对齐再比较', '把底数、指数或对数式化成相同结构，或整理成同一个函数在两点处的函数值，把“比大小”变成“比同一个单调函数”。', '["对数底数不同：用换底公式化成同底，通常统一换成自然对数 $\\ln$。","指数同底比指数、同指数比底数；底数与指数都不同时，两边取对数。","比较 $a^b$ 与 $b^a$（$a,b>0$）型：取对数化归为比较 $\\frac{\\ln a}{a}$ 与 $\\frac{\\ln b}{b}$。","能凑成 $f(A)>f(B)$ 的形式时，直接调用 $f$ 的单调性脱去函数符号。"]', '[{"latex":"\\log_a b=\\frac{\\ln b}{\\ln a}","caption":"换底公式（$a>0, a\ne 1, b>0$）"},{"latex":"\\log_3 2=\\frac{\\ln 2}{\\ln 3}<\\ln 2","caption":"同底化归：由 $ln 3>1$ 直接得出大小"},{"latex":"a^b>b^a\\iff\\frac{\\ln a}{a}>\\frac{\\ln b}{b}\\quad(a,b>0)","caption":"幂指比较先取对数"}]', '比较 $a=\log_3 2$ 与 $b=\ln 2$：$a=\frac{\ln 2}{\ln 3}$，由于 $\ln 3>1$，分子相同时分母越大值越小，故 $a<b$。', '换底时注意 $\ln a$ 的符号：$0<a<1$ 时 $\ln a<0$，不等式两边同除负数要变号；真数、底数的取值范围也要先写清。', '["log-01","log-04"]', 2),
  ('method-03', '经典不等式放缩', '切线不等式一步到位', '熟记 $\mathrm{e}^x\ge x+1$、$\ln x\le x-1$ 等切线型不等式，把超越式放缩成一次式，是估值与夹逼的常用工具。', '["$\\mathrm{e}^x\\ge x+1$ 对一切实数成立，当且仅当 $x=0$ 取等。","$\\ln x\\le x-1$ 对 $x>0$ 成立，当且仅当 $x=1$ 取等；换元可得 $\\ln(1+x)\\le x$（$x>-1$）。","常用变形：$\\mathrm{e}^x\\ge \\mathrm{e}x$（$x=1$ 取等），$\\ln x\\le\\frac{x}{\\mathrm{e}}$（$x=\\mathrm{e}$ 取等）。","放缩方向要与目标一致：放大取“$\\le$”一侧，缩小取“$\\ge$”一侧，并检查取等条件是否可达。"]', '[{"latex":"\\mathrm{e}^x\\ge x+1\\quad(x\\in\\mathbb{R})","caption":"等号成立当且仅当 $x=0$"},{"latex":"\\ln x\\le x-1\\quad(x>0)","caption":"等号成立当且仅当 $x=1$"},{"latex":"\\ln(1+x)\\le x\\quad(x>-1)","caption":"令 $x$ 替换为 $x-1$ 即得"}]', '同时得到 $\mathrm{e}^{0.1}$ 与 $\ln 1.1$ 的界：由 $\mathrm{e}^x\ge 1+x$ 得 $\mathrm{e}^{0.1}>1.1$；由 $\ln(1+x)\le x$ 得 $\ln 1.1<0.1$。一题给了上界和下界，正是“放缩夹逼”的基本动作。', '先确认取等条件；放缩过头会失去精度（如 $x$ 很大时仍用 $\mathrm{e}^x\ge 1+x$ 误差过大），此时应换更紧的界或改用构造函数。', '["log-03","log-05"]', 3),
  ('method-04', '幂指函数单调性 / 构造函数', '凑成同一函数再看单调', '把等式或不等式两边整理成 $f(a)=f(b)$、$f(a)>f(b)$ 的同构形式，构造函数 $f$ 后借单调性判断 $a$、$b$ 的大小。', '["观察两边结构，通过移项、取对数、同除某个式子，凑成同一种形式。","构造函数并先写定义域，求导确定单调区间。","常用函数：$f(x)=\\frac{\\ln x}{x}$ 在 $(0,\\mathrm{e})$ 递增、在 $(\\mathrm{e},+\\infty)$ 递减；$f(x)=x\\mathrm{e}^x$ 在 $\\mathbb{R}$ 上递增。","由单调性把函数值的大小关系还原为自变量的大小关系。"]', '[{"latex":"f(x)=\\frac{\\ln x}{x},\\qquad f''(x)=\\frac{1-\\ln x}{x^2}","caption":"在 $(0,mathrm{e})$ 上递增，在 $(mathrm{e},+infty)$ 上递减"},{"latex":"\\mathrm{e}<a<b:\\quad f(a)>f(b)\\iff a<b","caption":"在 $(mathrm{e},+infty)$ 上单调递减，可脱去 $f$"}]', '比较 $a^b$ 与 $b^a$（$a>b>\mathrm{e}$）：$a^b>b^a\iff b\ln a>a\ln b\iff\frac{\ln a}{a}>\frac{\ln b}{b}$。由 $f(x)=\frac{\ln x}{x}$ 在 $(\mathrm{e},+\infty)$ 上递减且 $a>b$，得 $f(a)<f(b)$，故 $a^b<b^a$。', '构造后一定先写定义域；单调区间被极值点分开时不能直接“脱号”，要分区间讨论。', '["log-04"]', 4),
  ('method-05', '作差 / 作商 + 导数', '不会就构造函数求导', '两个数难以直接放缩时，作差或作商构造差函数、商函数，用导数求最值，再由最值的符号判断大小。', '["作差：令 $F(x)=M(x)-N(x)$，求导找单调区间与最值；若 $F_{\\min}\\ge 0$，则 $M\\ge N$。","作商：两数同号时比较 $\\frac{M}{N}$ 与 $1$，适合含幂、含根号的式子。","最值在端点取到或取等条件特殊时，要单独说明。","可直接记常用结论：$x-\\ln x\\ge 1$（$x>0$），$\\frac{\\ln x}{x}\\le\\frac{1}{\\mathrm{e}}$（$x>0$）。"]', '[{"latex":"x-\\ln x\\ge 1\\quad(x>0)","caption":"等号在 $x=1$ 处成立"},{"latex":"\\frac{\\ln x}{x}\\le\\frac{1}{\\mathrm{e}}\\quad(x>0)","caption":"在 $x=mathrm{e}$ 处取最大值"}]', '证明 $x-\ln x\ge 1$：令 $f(x)=x-\ln x$，则 $f''(x)=1-\frac{1}{x}$，在 $(0,1)$ 上递减、在 $(1,+\infty)$ 上递增，故 $f(x)\ge f(1)=1$。', '作商前先确认两数同号；求导后要写清单调区间并检查极值点是否在定义域内。', '["log-02","log-04"]', 5),
  ('method-06', '泰勒 / 二项放缩', '高精度估算的兜底', '用 $\mathrm{e}^x$、$\ln(1+x)$ 的泰勒展开或二项式定理截断，得到比一次放缩更精细的上下界，适合“差一点点”的估值题。', '["$\\mathrm{e}^x=1+x+\\frac{x^2}{2!}+\\cdots$：$x>0$ 时截到二次项给出下界，截得越多越紧。","$\\ln(1+x)=x-\\frac{x^2}{2}+\\frac{x^3}{3}-\\cdots$（$-1<x\\le 1$），正负交替，可用下一项控制误差。","二项展开 / 伯努利不等式：$(1+x)^n\\ge 1+nx$（$x\\ge -1$，$n\\in\\mathbb{N}^*$）。","先看 $x$ 的范围（$|x|$ 较小时截断效果好），再说明余项符号，避免把方向用反。"]', '[{"latex":"\\mathrm{e}^x\\ge 1+x+\\frac{x^2}{2}\\quad(x\\ge 0)","caption":"二次下界，比 $mathrm{e}^xge 1+x$ 更紧"},{"latex":"\\ln(1+x)\\le x-\\frac{x^2}{2}+\\frac{x^3}{3}\\quad(x\\ge 0)","caption":"三次上界，适合较小的正数 $x$"},{"latex":"(1+x)^n\\ge 1+nx\\quad(x\\ge -1,\\ n\\in\\mathbb{N}^*)","caption":"伯努利不等式（二项展开截断）"}]', '估计 $\mathrm{e}^{0.5}$：由 $\mathrm{e}^x\ge 1+x+\frac{x^2}{2}$ 得 $\mathrm{e}^{0.5}>1+0.5+0.125=1.625$，比一次下界 $1.5$ 精细得多。', '泰勒截断要留意余项符号：$\ln(1+x)$ 的展开正负交替，不能随意多截一项当上界；超出适用范围（如 $\ln(1+x)$ 的 $x>1$）不要硬套。', '["log-03","log-05"]', 6);

-- 由《高中数学解答题常考公式及答题模板》整理的 7 张方法卡片（题型一至题型七）
INSERT OR IGNORE INTO methods (id, title, tagline, summary, steps_json, formulas_json, example_md, pitfall_md, question_ids_json, sort_order) VALUES
  ('method-07', '解三角形 · 正余弦定理与面积', '高频公式 · 边角互化与面积最值', '解三角形题先抄条件、再选正弦或余弦定理完成边角互化，需要求面积或取值范围时再接基本不等式。本卡片整理自《高中数学解答题常考公式及答题模板》题型一。', '["抄条件：先写出题目所给条件，不照抄整道题。","写公式：先写明要用的正弦定理或余弦定理，再代入数据。","有过程：写出完整的边角互化与运算过程。","得结论：写出最终结论，注意角的范围与边长为正。","猜公式：第二问不放弃，先列条件，再尝试面积公式或均值不等式。"]', '[{"latex":"\\frac{a}{\\sin A}=\\frac{b}{\\sin B}=\\frac{c}{\\sin C}=2R","caption":"正弦定理（$R$ 为 $\\triangle ABC$ 外接圆半径）"},{"latex":"a^2=b^2+c^2-2bc\\cos A,\\qquad \\cos A=\\frac{b^2+c^2-a^2}{2bc}","caption":"余弦定理及其变式"},{"latex":"S_{\\triangle ABC}=\\frac12 ab\\sin C=\\frac12 ac\\sin B=\\frac12 bc\\sin A","caption":"三角形面积公式"},{"latex":"a:b:c=\\sin A:\\sin B:\\sin C","caption":"边角比关系"},{"latex":"\\sin^2\\theta+\\cos^2\\theta=1,\\qquad \\sin 2\\theta=2\\sin\\theta\\cos\\theta","caption":"同角关系与二倍角公式"},{"latex":"ab\\le\\left(\\frac{a+b}{2}\\right)^2\\quad(a,b>0)","caption":"基本不等式（求面积最值常用）"}]', '在 $\triangle ABC$ 中，$a=2$，$b=3$，$C=60^\circ$。由余弦定理 $c^2=2^2+3^2-2\times2\times3\cos 60^\circ=7$，得 $c=\sqrt7$；再由面积公式 $S=\dfrac12 ab\sin C=\dfrac12\times2\times3\times\dfrac{\sqrt3}{2}=\dfrac{3\sqrt3}{2}$。', '正弦定理求角时可能有一解、两解或无解，须结合“大边对大角”与内角和 $A+B+C=\pi$ 检验；用基本不等式求面积最值时要验证等号成立条件。题干中的 $\sin^2\theta+\cos^2\theta=1$ 与二倍角公式常与解三角形联用。', '["trig-01","trig-02","trig-03","trig-04","trig-05"]', 7),
  ('method-08', '数列 · 通项与求和答题模板', '等差等比 · 六大求通项、四种求和', '数列大题按“抄条件 → 写公式 → 有过程 → 得结论”推进，求通项优先判断等差/等比结构，再选构造、累加、累乘或取倒数；求和按结构选公式法、裂项相消、错位相减或分组求和。整理自 PDF 题型二。', '["抄条件：写出题目所给的首项、递推式或前 $n$ 项和条件。","写公式：写出等差数列通项/前 $n$ 项和或等比数列对应公式。","有过程：写出运算过程；求通项时按结构选用公式法、$a_n$ 与 $S_n$ 关系、构造法、累加法、累乘法或取倒数法。","得结论：写出通项或前 $n$ 项和，并检验 $n=1$。","猜公式：第二问不放弃，先列条件，再考虑裂项相消、错位相减或基本不等式放缩。"]', '[{"latex":"a_n=a_1+(n-1)d,\\qquad S_n=na_1+\\frac{n(n-1)}{2}d","caption":"等差数列通项与前 $n$ 项和"},{"latex":"a_n=a_1q^{n-1},\\qquad S_n=\\frac{a_1(1-q^n)}{1-q}\\ (q\\ne 1)","caption":"等比数列通项与前 $n$ 项和"},{"latex":"a_n=S_1\\ (n=1),\\qquad a_n=S_n-S_{n-1}\\ (n\\ge 2)","caption":"$a_n$ 与 $S_n$ 的关系（适用于任何数列）"},{"latex":"a_{n+1}=pa_n+q\\ \\Rightarrow\\ a_{n+1}+\\lambda=p(a_n+\\lambda),\\quad \\lambda=\\frac{q}{p-1}","caption":"构造等比数列（$p\ne1$）"},{"latex":"\\frac{1}{n(n+1)}=\\frac1n-\\frac1{n+1}","caption":"裂项相消常用拆分"}]', '已知 $a_1=1$，$a_{n+1}=2a_n+1$。两边同加 $1$ 得 $a_{n+1}+1=2(a_n+1)$，故 $\{a_n+1\}$ 是首项 $2$、公比 $2$ 的等比数列，$a_n+1=2^n$，所以 $a_n=2^n-1$。', '由 $a_n=S_n-S_{n-1}$ 求通项时只保证 $n\ge2$，必须单独检验 $n=1$ 是否能并入；等比数列求和前先讨论 $q=1$；错位相减要对齐项数并注意末项符号；数列放缩题注意放缩方向与取等条件。', '["seq-01","seq-02","seq-03","seq-04","seq-05"]', 8),
  ('method-09', '空间立体几何 · 证明与向量模板', '线面关系 · 二面角与点到平面距离', '证明题按“作辅助 → 有说明 → 抄条件 → 再说明 → 得结论”写全每一步；计算题建系后用方向向量与法向量求二面角和点到平面的距离。整理自 PDF 题型三。', '["作辅助：需要作辅助线时一定在图中作出，如取 $AB$ 的中点为 $E$。","有说明：图上连线要有文字说明，如“连接 $AB$ 两点如图所示”。","抄条件：写出证明过程并圈出题设条件。","再说明：写明线面包含关系，如 $AB\\subset$ 面 $ABC$，而 $EF\\not\\subset$ 面 $ABC$。","得结论：得出结论并写“证毕”；第二问能写多少写多少。"]', '[{"latex":"V_{\\text{锥体}}=\\frac13 Sh","caption":"锥体体积公式"},{"latex":"\\cos\\alpha=\\frac{|\\vec n\\cdot\\vec m|}{|\\vec n|\\,|\\vec m|}","caption":"二面角余弦（$\\vec n,\\vec m$ 为两平面法向量）"},{"latex":"d=\\frac{|\\overrightarrow{PA}\\cdot\\vec n|}{|\\vec n|}","caption":"点 $P$ 到平面的距离（$A$ 为面内一点，$\\vec n$ 为法向量）"}]', '正方体 $ABCD-A_1B_1C_1D_1$ 棱长为 $1$，以 $A$ 为原点建系：$B(1,0,0)$，$D(0,1,0)$，$A_1(0,0,1)$。底面法向量 $\vec n_1=(0,0,1)$，平面 $A_1BD$ 的法向量可取 $\vec n_2=(1,1,1)$，故其余弦值 $\cos\alpha=\dfrac{|\vec n_1\cdot\vec n_2|}{|\vec n_1||\vec n_2|}=\dfrac{1}{\sqrt3}=\dfrac{\sqrt3}{3}$。', '证线面垂直必须找到平面内**两条相交直线**都垂直于该直线，缺“相交”不成立；证线面平行要写清直线不在平面内；用法向量求二面角后需结合图形判断所求角是锐角还是钝角。', '["solid-01","solid-02","solid-03","solid-04","solid-05"]', 9),
  ('method-10', '概率统计 · 数据分析与线性回归', '均值方差 · 直方图与回归方程', '统计题先按图表读出数据，再套平均数、方差与频率分布直方图的结论；线性回归题按“设方程 → 抄公式 → 求各值 → 得 $\hat a,\hat b$ → 写方程”逐步得分。整理自 PDF 题型四。', '["设方程：先假设回归方程为 $\\hat y=\\hat b x+\\hat a$。","抄公式：写出 $\\hat b$、$\\hat a$ 的原始公式（不管题目有没有给都要写）。","求各值：求出 $\\bar x$、$\\bar y$ 及 $\\sum x_iy_i$、$\\sum x_i^2$ 等中间量；时间紧也要把式子列出来。","得 $\\hat a,\\hat b$：代入公式算出系数。","写方程：写出回归方程，再代入给定的 $x$ 估计 $y$。"]', '[{"latex":"\\bar x=\\frac1n(x_1+x_2+\\cdots+x_n),\\qquad s^2=\\frac1n\\sum_{i=1}^n(x_i-\\bar x)^2","caption":"平均数与方差（极差 = 最大值 − 最小值）"},{"latex":"\\hat b=\\frac{\\sum_{i=1}^n(x_i-\\bar x)(y_i-\\bar y)}{\\sum_{i=1}^n(x_i-\\bar x)^2},\\qquad \\hat a=\\bar y-\\hat b\\bar x","caption":"线性回归系数"},{"latex":"\\hat y=\\hat b x+\\hat a","caption":"线性回归方程（必过样本中心 $(\\bar x,\\bar y)$）"}]', '频率分布直方图中，众数取最高小长方形的中点；中位数在小长方形面积之和等于 $0.5$ 处；频率 = 组距 $\times$ 纵轴高度 = 小长方形面积，所有小长方形面积之和为 $1$；平均数由各组中点乘以对应频率再相加得到。', '高中方差定义为除以 $n$ 而非 $n-1$；直方图纵轴是“频率/组距”，不能直接把高度当频率；回归直线一定经过 $(\bar x,\bar y)$，可用来验算 $\hat a$；标准差是方差的算术平方根。', '["prob-01","prob-02","prob-03","prob-04","prob-05"]', 10),
  ('method-11', '圆锥曲线 · 标准方程与联立模板', '设方程 → 联立 → 韦达 → 弦长', '先按定义写出椭圆、双曲线或抛物线的标准方程，再设直线与曲线联立，用判别式、韦达定理、弦长与点到直线距离推进第二问。整理自 PDF 题型五。', '["设方程：先假设曲线的标准方程（不管题目有没有给都要设）。","抄条件：写出题目所给条件，如 $e=\\dfrac ca$ 要完整写出公式再代入。","画图形：根据题意画出图形，标出焦点与关键交点。","写过程：联立直线与曲线方程，写出 $\\Delta>0$ 与根与系数的关系（韦达定理）。","得结论：写出曲线方程；第二问结合弦长、面积或中点公式继续推导。"]', '[{"latex":"\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=1\\ (a>b>0),\\quad c^2=a^2-b^2,\\quad e=\\frac ca","caption":"椭圆（焦点在 $x$ 轴）"},{"latex":"\\frac{x^2}{a^2}-\\frac{y^2}{b^2}=1,\\quad c^2=a^2+b^2,\\quad e=\\frac ca,\\quad y=\\pm\\frac ba x","caption":"双曲线（焦点在 $x$ 轴）"},{"latex":"y^2=2px\\ (p>0),\\quad F\\left(\\frac p2,0\\right),\\quad x=-\\frac p2,\\quad |AB|=x_1+x_2+p","caption":"抛物线焦点与焦点弦长"},{"latex":"\\Delta>0,\\qquad x_1+x_2=-\\frac BA,\\quad x_1x_2=\\frac CA","caption":"联立后判别式与韦达定理"},{"latex":"|AB|=\\sqrt{1+k^2}\\,|x_1-x_2|,\\qquad d=\\frac{|Ax_0+By_0+C|}{\\sqrt{A^2+B^2}}","caption":"弦长公式与点到直线距离"}]', '直线 $y=kx+b$ 与椭圆联立得一元二次方程 $Ax^2+Bx+C=0$，先由 $\Delta=B^2-4AC>0$ 保证有两个交点，再写 $x_1+x_2=-\dfrac BA$、$x_1x_2=\dfrac CA$，代入 $|AB|=\sqrt{1+k^2}\sqrt{(x_1+x_2)^2-4x_1x_2}$ 求弦长。', '直线与曲线联立后**必须写 $\Delta>0$**（PDF 特别强调的易漏点）；设 $y=kx+b$ 前要单独讨论斜率不存在的情形；求三角形面积时点到直线距离公式中的 $A,B,C$ 要与直线一般式 $Ax+By+C=0$ 对应。', '["analytic-01","analytic-02","analytic-03","analytic-04","analytic-05"]', 11),
  ('method-12', '导数 · 单调性与极值答题模板', '定义域 → 求导 → 令导零 → 判单调', '导数题按固定六步写全过程，先定定义域再求导，令 $f''(x)=0$ 后分类讨论并判断导数符号，最后写出单调区间与极值。整理自 PDF 题型六。', '["定义域：先写函数定义域，见到 $\\ln x$ 先写 $(0,+\\infty)$。","求导数：求出 $f''(x)$。","令导零：令 $f''(x)=0$，解出方程的根，含参时一般要分类讨论。","判单调：$f''(x)>0$ 时单调递增，$f''(x)<0$ 时单调递减。","得结论：写出函数的单调区间。","画图形：结合单调性画草图，判断极值点（左正右负为极大值，左负右正为极小值）。"]', '[{"latex":"(C)''=0,\\qquad (x^n)''=nx^{n-1}","caption":"常考求导公式"},{"latex":"k=f''(x_0),\\qquad y-y_0=f''(x_0)(x-x_0)","caption":"在 $x_0$ 处的切线斜率与切线方程"},{"latex":"x_0\\text{ 为极值点}\\ \\Rightarrow\\ f''(x_0)=0","caption":"极值点的必要条件"},{"latex":"f''(x_0)=0,\\ \\text{左正右负}\\Rightarrow\\text{极大值};\\quad \\text{左负右正}\\Rightarrow\\text{极小值}","caption":"第一充分条件判定极值"}]', '求 $f(x)=x\ln x$ 的单调区间：$f$ 的定义域为 $(0,+\infty)$，$f''(x)=\ln x+1$。令 $f''(x)=0$ 得 $x=\mathrm e^{-1}$；当 $0<x<\mathrm e^{-1}$ 时 $f''(x)<0$，当 $x>\mathrm e^{-1}$ 时 $f''(x)>0$，故在 $(0,\mathrm e^{-1})$ 递减、在 $(\mathrm e^{-1},+\infty)$ 递增。', '必须先写定义域；$f''(x_0)=0$ 只是极值可疑点，需检查左右符号变化；极大值不一定是最大值，极小值不一定是最小值；含参问题要按根的大小与定义域位置分类讨论；若奇函数在原点有定义则 $f(0)=0$。', '["func-01","func-02","func-03","func-04","func-05","log-01","log-02","log-03","log-04","log-05"]', 12),
  ('method-13', '极坐标与参数方程 · 消参与弦长', '先化普通方程 · 三种弦长公式', '无论给的是极坐标方程还是参数方程，第一步都先化为直角坐标方程；再用点到直线距离、辅助角与弦长公式处理第二问。整理自 PDF 题型七。', '["先消参：不论给的是极坐标方程还是参数方程，都先化为普通方程（直角坐标方程）。","写公式：需要用到哪些公式，一定先写出原始表达式。","有过程：适当写文字说明与消参化简过程，过程不能太少。","得结果：写出消参并化简后的曲线方程。","第二问：结合点到直线距离、辅助角公式或三种弦长公式继续求解。"]', '[{"latex":"x=\\rho\\cos\\theta,\\quad y=\\rho\\sin\\theta,\\quad \\rho^2=x^2+y^2,\\quad \\tan\\theta=\\frac yx","caption":"极坐标与直角坐标互化"},{"latex":"x=a+r\\cos\\theta,\\ y=b+r\\sin\\theta;\\qquad x=x_0+t\\cos\\alpha,\\ y=y_0+t\\sin\\alpha","caption":"圆与过定点直线的参数方程"},{"latex":"\\sin^2\\theta+\\cos^2\\theta=1","caption":"消参核心恒等式"},{"latex":"|AB|=\\sqrt{(x_1-x_2)^2+(y_1-y_2)^2}=|\\rho_1-\\rho_2|=|t_1-t_2|","caption":"直角坐标、极径、参数三种弦长表示"},{"latex":"a\\sin x+b\\cos x=\\sqrt{a^2+b^2}\\sin(x+\\varphi),\\quad \\tan\\varphi=\\frac ba","caption":"辅助角公式（求距离或面积最值）"}]', '圆 $x=1+2\cos\theta, y=2\sin\theta$ 由 $\cos^2\theta+\sin^2\theta=1$ 消去 $\theta$，得普通方程 $(x-1)^2+y^2=4$；再与直线联立即可用参数 $t$ 或韦达定理求弦长。', '消参后要留意参数范围对曲线范围的限制；$\tan\theta=\dfrac yx$ 在 $x=0$ 时不适用；直线参数方程中的 $t$ 仅在方向向量单位化后才等于有向距离；极径 $\rho$ 可取负值时要结合题意判断。', '["trig-01","trig-02","analytic-01","analytic-03"]', 13);
