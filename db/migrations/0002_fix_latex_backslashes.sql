-- 修复早期种子数据中 LaTeX 命令被双重转义的问题（如 \\dfrac、\\perp 在 SQL 文本里变成两个反斜杠，
-- KaTeX 会把 \\ 当作换行，导致公式显示成 "dfrac"、"perp" 等纯字母）。
-- 仅处理纯文本列；options_json 中的 \\ 是 JSON 合法转义（解析后为单个反斜杠），不可替换。
UPDATE questions
SET stem_md = replace(stem_md, char(92) || char(92), char(92)),
    answer = replace(answer, char(92) || char(92), char(92)),
    solution_md = replace(solution_md, char(92) || char(92), char(92))
WHERE instr(stem_md, char(92) || char(92)) > 0
   OR instr(answer, char(92) || char(92)) > 0
   OR instr(solution_md, char(92) || char(92)) > 0;
