-- 管理员角色 + 内容发布状态（草稿 / 已发布）
-- 存量用户默认 user，存量题目与方法卡片默认 published，不影响现有线上数据。

ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'));

ALTER TABLE questions ADD COLUMN status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published'));
ALTER TABLE questions ADD COLUMN updated_at TEXT;

ALTER TABLE methods ADD COLUMN status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published'));
ALTER TABLE methods ADD COLUMN updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
CREATE INDEX IF NOT EXISTS idx_methods_status ON methods(status);
