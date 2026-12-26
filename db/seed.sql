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
