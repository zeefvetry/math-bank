import { ArrowLeft, BookOpenCheck, FileText, ShieldCheck } from 'lucide-react';
import { navigate } from '../lib/router';
import { acceptLegal, LEGAL_EFFECTIVE_DATE, LEGAL_VERSION } from '../lib/legal';

type LegalKind = 'terms' | 'privacy';

interface Section {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

const TERMS_SECTIONS: Section[] = [
  {
    heading: '一、服务说明',
    paragraphs: [
      'MathQuest 是面向高中阶段学习者的数学题库与智能刷题服务，覆盖函数、数列、立体几何、解析几何、概率统计与导数等板块，提供题目浏览、方法卡片、顺序/随机刷题、即时判分、错题本、收藏夹与学习统计等功能。',
      '未注册用户仅可浏览落地页；题库、方法卡片、刷题、错题本、收藏夹与学习统计需注册登录后方可使用。服务目前免费提供，不含付费订阅或站内广告。',
    ],
  },
  {
    heading: '二、账号注册与使用',
    paragraphs: [
      '注册时需提供有效电子邮箱与密码（至少 8 位且同时包含字母与数字），昵称可选。您应妥善保管账号密码，并对账号下的全部操作负责。',
      '请勿冒用他人身份注册，不得通过自动化脚本批量抓取题目、攻击或干扰服务与接口运行，不得利用管理员功能越权操作。对违反上述约定的账号，服务方可采取限制访问、停用或终止账号等措施。',
    ],
  },
  {
    heading: '三、内容与知识产权',
    paragraphs: [
      '题库题目为原创或公有领域内容并标注来源；题目解析、方法卡片、界面设计与图标属于 MathQuest 的服务内容。',
      '内容仅供个人学习使用。未经许可，不得复制、汇编、转载、对外发布或用于商业用途、数据集训练等用途。',
    ],
  },
  {
    heading: '四、学习记录与游客数据',
    paragraphs: [
      '登录后，您的作答记录、错题本、收藏与学习统计与账号绑定，用于同步学习进度与生成统计。未登录时，收藏与错题题目 ID 仅暂存在当前浏览器的本地存储中；首次登录成功时会尝试合并到账号，并清除本地临时副本。',
    ],
  },
  {
    heading: '五、服务变更与中断',
    paragraphs: [
      '服务方会持续维护与扩充题库，也可能因系统升级、基础设施故障或不可抗力导致服务暂时不可用。我们将尽力保障服务稳定，但不对因网络、设备或第三方基础设施原因造成的中断、数据延迟承担赔偿责任。',
    ],
  },
  {
    heading: '六、学习参考声明',
    paragraphs: [
      '题目解析与方法总结由人工整理与程序判分生成，仅供学习参考，不保证与特定地区或年份考试的评分细则完全一致，也不替代教师授课与正式考试评卷。',
    ],
  },
  {
    heading: '七、条款更新',
    paragraphs: [
      '本条款可能随功能调整而更新，更新后以页面标注的版本号与生效日期为准。涉及重要变更时，将在登录页面提示重新阅读并确认；变更生效后继续使用服务，即视为您接受更新后的条款。',
    ],
  },
  {
    heading: '八、运营主体与联系方式',
    paragraphs: [
      '联系服务邮箱：soralabe@foxmail.com。如对本条款有疑问，或需要就账号与内容提出申请，可通过该邮箱联系我们。',
    ],
  },
];

const PRIVACY_SECTIONS: Section[] = [
  {
    heading: '一、我们收集的信息',
    paragraphs: ['为提供账号与学习功能，我们收集以下必要信息：'],
    bullets: [
      '注册与登录信息：电子邮箱、密码（经 Web Crypto PBKDF2 加盐哈希后存储，服务端不保存明文密码）、可选昵称。',
      '会话信息：登录后会下发 HttpOnly 会话 Cookie（mq_session，HTTPS 下带 Secure 属性、SameSite=Lax）；服务端仅保存会话令牌的哈希值、创建时间、最近活跃时间与过期时间。',
      '学习数据：作答记录、选择题答案与自评结果、错题本、收藏夹及由作答记录计算的学习统计。',
      '游客本地数据（未登录）：仅在当前浏览器 localStorage 保存收藏与错题的题目 ID，以及明暗主题偏好（mq-theme）；不包含个人身份信息，可随时通过浏览器设置清除。',
      '管理端内容（仅管理员）：管理员上传的题目/方法配图存储于对象存储；使用图片识别功能时，图片会提交给 Cloudflare Workers AI 识别为 LaTeX 公式。',
      '人机验证：生产环境启用 Cloudflare Turnstile 时，由 Cloudflare 处理验证相关事件，用于防范机器人注册与登录。',
    ],
  },
  {
    heading: '二、信息使用目的',
    paragraphs: [
      '我们仅将上述信息用于：账号认证与会话保持、同步收藏与错题、记录作答进度、生成学习统计、保障服务安全（身份鉴权、速率限制与人机验证），以及管理员的内容维护。',
      '我们不会向第三方出售或出租您的个人信息，也不会将学习数据用于广告投放或跨站追踪。',
    ],
  },
  {
    heading: '三、数据存储与共享',
    paragraphs: [
      '服务前端与 API 同源部署于 Cloudflare Workers，数据存放于 Cloudflare 提供的 D1 数据库、KV 与 R2 对象存储中；仅管理员上传的内容配图调用 Workers AI 处理。',
      '除法律法规要求或为保护服务与用户安全所必需外，我们不会向其他第三方披露您的个人信息。服务端按用户 ID 严格隔离学习数据，管理接口仅限管理员访问。',
    ],
  },
  {
    heading: '四、您的权利与自主管理',
    paragraphs: [
      '您可以随时在页面内修改登录密码、退出登录（使当前会话失效），或在浏览器设置中清除 Cookie 与本地存储数据。',
      '如需查询、更正或申请删除账号及相关学习数据，请通过下方联系方式提出，我们将在核实身份后处理。当前版本暂未提供用户自助删除账号的入口。',
    ],
  },
  {
    heading: '五、未成年人保护',
    paragraphs: [
      '本服务面向高中阶段学习者，不为未满 14 周岁的儿童提供注册。未成年人应在监护人知情并同意的前提下使用本服务。',
      '建议不要在昵称等可填写字段中填写真实姓名、家庭住址、电话号码等敏感个人信息。',
    ],
  },
  {
    heading: '六、安全与数据保留',
    paragraphs: [
      '我们采用密码加盐哈希、HttpOnly Cookie、同源鉴权与角色权限控制等措施保护数据安全。退出登录不会删除账号及学习记录；会话在有效期届满或主动退出后失效。账号数据在账号存续期间保留，法律法规另有要求的除外。',
    ],
  },
  {
    heading: '七、Cookie 与本地存储',
    paragraphs: [
      '本服务仅使用维持登录会话所必需的 Cookie，以及保存主题偏好和游客学习记录的本地存储，不使用广告 Cookie 或第三方分析追踪脚本。',
    ],
  },
  {
    heading: '八、政策更新与联系方式',
    paragraphs: [
      '本政策可能随功能与基础设施调整而更新，更新后以页面标注的版本号与生效日期为准；重大变更将在登录页提示重新确认。',
      '联系服务邮箱：soralabe@foxmail.com。如对本隐私政策或个人信息处理有疑问，可通过该邮箱联系我们。',
    ],
  },
];

export function LegalPage({ kind }: { kind: LegalKind }) {
  const isTerms = kind === 'terms';
  const sections = isTerms ? TERMS_SECTIONS : PRIVACY_SECTIONS;

  const backToLogin = (confirmAccepted = false) => {
    if (confirmAccepted) acceptLegal();
    navigate('/');
    window.setTimeout(() => {
      document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
      window.dispatchEvent(new Event('mq:focus-landing-auth'));
    }, 80);
  };

  return (
    <div className="grid-paper min-h-[calc(100vh-4rem)] py-10 sm:py-14">
      <article className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="card-surface rounded-3xl px-6 py-8 sm:px-10 sm:py-12">
          <button
            type="button"
            onClick={() => backToLogin()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回登录页
          </button>

          <div className="mt-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
              {isTerms ? <FileText className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                MathQuest · {LEGAL_VERSION}
              </p>
              <h1 className="mt-0.5 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {isTerms ? '服务条款' : '隐私政策'}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-xs text-muted">
            生效日期：{LEGAL_EFFECTIVE_DATE} · 版本 {LEGAL_VERSION}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-surface-soft p-1">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                isTerms ? 'bg-surface text-ink shadow-[var(--shadow-sm)]' : 'text-muted hover:text-ink'
              }`}
            >
              服务条款
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                !isTerms ? 'bg-surface text-ink shadow-[var(--shadow-sm)]' : 'text-muted hover:text-ink'
              }`}
            >
              隐私政策
            </button>
          </div>

          <div className="mt-8 space-y-8">
            {sections.map((section) => (
              <section key={section.heading}>
                <h2 className="font-serif text-lg font-semibold text-ink">{section.heading}</h2>
                {section.paragraphs?.map((p, index) => (
                  <p key={index} className="mt-2.5 text-sm leading-7 text-muted">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-3 space-y-2.5">
                    {section.bullets.map((item, index) => (
                      <li key={index} className="flex gap-2.5 text-sm leading-7 text-muted">
                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center gap-3 border-t border-line pt-6 text-center">
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <BookOpenCheck className="h-3.5 w-3.5 text-accent" />
              登录或注册即表示您已阅读并同意以上条款
            </p>
            <button
              type="button"
              onClick={() => backToLogin(true)}
              className="accent-gradient rounded-full px-6 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              我已阅读，返回登录
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
