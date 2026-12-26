export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 512 512"
      role="img"
      aria-label="MathQuest"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="mq-brand-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--surface)" />
          <stop offset="1" stopColor="var(--surface-soft)" />
        </linearGradient>
        <linearGradient id="mq-brand-stroke" x1="0.1" y1="0.9" x2="0.95" y2="0.1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
        <clipPath id="mq-brand-clip">
          <rect width="512" height="512" rx="112" />
        </clipPath>
      </defs>
      <g clipPath="url(#mq-brand-clip)">
        <rect width="512" height="512" fill="url(#mq-brand-bg)" />
        <path
          d="M 116 118 L 116 394 L 452 394"
          fill="none"
          stroke="var(--accent)"
          strokeOpacity="0.22"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 116 282 L 172 346 L 236 178 L 300 178 L 348 216 L 392 138 L 444 138"
          fill="none"
          stroke="url(#mq-brand-stroke)"
          strokeWidth="34"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="444" cy="138" r="14" fill="var(--accent-2)" />
      </g>
      <rect
        x="5"
        y="5"
        width="502"
        height="502"
        rx="107"
        fill="none"
        stroke="var(--accent)"
        strokeOpacity="0.16"
        strokeWidth="10"
      />
    </svg>
  );
}
