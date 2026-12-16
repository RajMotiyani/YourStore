/** The DukaanBot mark: a marigold "D" shaped like a chat bubble, with typing dots. */
export function BrandMark({ size = 32, dots = "#fff8ec" }: { size?: number; dots?: string }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="230 230 560 640" aria-hidden="true">
      <defs>
        <linearGradient id="dukaanbot-mark-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a00" />
          <stop offset="1" stopColor="#ffbf47" />
        </linearGradient>
      </defs>
      <path
        d="M300 250 H520 A262 262 0 0 1 520 774 H360 L250 850 L300 760 Z M410 370 H520 A142 142 0 0 1 520 654 H410 Z"
        fill="url(#dukaanbot-mark-grad)"
        fillRule="evenodd"
      />
      <circle cx="465" cy="512" r="26" fill={dots} />
      <circle cx="540" cy="512" r="26" fill={dots} />
      <circle cx="615" cy="512" r="26" fill={dots} />
    </svg>
  );
}

/** Mark plus the "DukaanBot" wordmark. Colour of "Dukaan" follows the surrounding text. */
export function BrandLogo({ size = 30, dots }: { size?: number; dots?: string }) {
  return (
    <>
      <BrandMark size={size} dots={dots} />
      <span className="brand-word">
        Dukaan<span className="brand-bot">Bot</span>
      </span>
    </>
  );
}
