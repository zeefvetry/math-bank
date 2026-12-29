/** 服务条款 / 隐私政策版本与用户同意状态 */

export const LEGAL_VERSION = 'v1';
export const LEGAL_EFFECTIVE_DATE = '2026 年 12 月 29 日';

export const TERMS_HASH = '#/terms';
export const PRIVACY_HASH = '#/privacy';

const CONSENT_KEY = 'mq-legal-consent';

/** 是否已同意当前版本；版本升级后需用户重新确认 */
export function hasAcceptedLegal(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === LEGAL_VERSION;
  } catch {
    return false;
  }
}

/** 登录/注册成功后记录同意的版本号 */
export function acceptLegal(): void {
  try {
    localStorage.setItem(CONSENT_KEY, LEGAL_VERSION);
  } catch {
    // 隐私模式下忽略本地存储写入失败
  }
}
