"use client";

/**
 * BuddyLogo — Distinctive brand mark for Buddy AI.
 * Variants:
 *  - "primary": Icon + wordmark (+ optional tagline)
 *  - "sidebar": Compact workspace lockup
 *  - "auth": Centered emblem + wordmark + tagline for login/register
 *  - "icon": Standalone application icon
 */
export function BuddyMark({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" className="fill-buddy-accent" />
      <path
        d="M16 26C16 19.3726 21.3726 14 28 14H36C42.6274 14 48 19.3726 48 26V34C48 40.6274 42.6274 46 36 46H26L18.5 51.5C17.4 52.3 16 51.5 16 50.1V26Z"
        fill="#FFFFFF"
      />
      <path
        d="M24 31.5C26.2 34.5 29 36 32 36C35 36 37.8 34.5 40 31.5"
        className="stroke-buddy-accent"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <circle cx="25.5" cy="24.5" r="2.5" fill="#111318" />
      <circle cx="38.5" cy="24.5" r="2.5" className="fill-buddy-warm" />
    </svg>
  );
}

export default function BuddyLogo({
  variant = "primary",
  compact = false,
  showTagline = false,
  size,
}) {
  const isIconOnly = compact || variant === "icon";
  const markSize = size || (variant === "auth" ? 48 : variant === "sidebar" ? 30 : 34);

  if (variant === "auth") {
    return (
      <div className="flex flex-col items-center text-center select-none">
        <BuddyMark size={markSize} className="shadow-buddy-md" />
        <div className="mt-3.5 text-xl font-bold tracking-tight text-buddy-text">
          Buddy AI
        </div>
        {showTagline && (
          <div className="mt-1 text-xs font-medium tracking-wide text-buddy-muted">
            Your AI. Your Voice. Your Buddy.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 select-none">
      <BuddyMark size={markSize} className="shadow-buddy-sm" />
      {!isIconOnly && (
        <div className="leading-tight">
          <div
            className={`font-bold tracking-tight text-buddy-text ${
              variant === "sidebar" ? "text-sm" : "text-base"
            }`}
          >
            Buddy AI
          </div>
          {showTagline && (
            <div className="text-[11px] font-medium text-buddy-muted">
              Your AI. Your Voice. Your Buddy.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
