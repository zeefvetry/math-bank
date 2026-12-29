import { useId } from 'react';
import { PRIVACY_HASH, TERMS_HASH } from '../lib/legal';

interface LegalConsentProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: boolean;
  /** light: 适配首屏固定浅色登录卡片；theme: 跟随站点明暗主题 */
  variant?: 'light' | 'theme';
}

export function LegalConsent({
  checked,
  onChange,
  error = false,
  variant = 'theme',
}: LegalConsentProps) {
  const id = useId();
  const light = variant === 'light';

  const boxClass = light
    ? error
      ? 'border-[#e05a47] bg-[#e05a47]/5'
      : 'border-[#e2e8f0] bg-[#f6f9ff]/70'
    : error
      ? 'border-vermilion bg-vermilion/5'
      : 'border-line bg-surface-soft/60';

  const textClass = light ? 'text-[#64748b]' : 'text-muted';
  const linkClass = light ? 'text-[#3b5bdb]' : 'text-accent';

  return (
    <div>
      <div className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-5 transition-colors ${boxClass}`}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#3b5bdb]"
        />
        <div className={textClass}>
          <label htmlFor={id} className="cursor-pointer">
            我已阅读并同意
          </label>
          <a
            href={TERMS_HASH}
            target="_blank"
            rel="noopener noreferrer"
            className={`mx-0.5 font-medium hover:underline ${linkClass}`}
          >
            《服务条款》
          </a>
          <span>与</span>
          <a
            href={PRIVACY_HASH}
            target="_blank"
            rel="noopener noreferrer"
            className={`mx-0.5 font-medium hover:underline ${linkClass}`}
          >
            《隐私政策》
          </a>
        </div>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className={light ? 'mt-1.5 text-xs text-[#c2412e]' : 'mt-1.5 text-xs text-vermilion'}
        >
          请先勾选同意《服务条款》与《隐私政策》后再登录或注册
        </p>
      )}
    </div>
  );
}
