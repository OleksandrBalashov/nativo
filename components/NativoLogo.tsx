'use client';

interface NativoLogoProps {
  size?: number;
  className?: string;
  animate?: boolean;
}

export function NativoLogo({ size = 40, className, animate = true }: NativoLogoProps) {
  // Use unique IDs to avoid conflicts when multiple logos render on the same page
  const id = `nativo-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-grad`} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6c8aff" />
          <stop offset="100%" stopColor="#3b5de0" />
        </linearGradient>
        {animate && (
          <filter id={`${id}-glow`}>
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${id}-grad)`} />
      <path
        d="M11 29V11.5h2.8l9.6 12.8V11.5h2.8V29h-2.8L13.8 16.2V29H11z"
        fill="white"
        opacity="0.95"
      />
      <circle
        cx="30.5"
        cy="11.5"
        r="3"
        fill="#4ade80"
        opacity="0.9"
        filter={animate ? `url(#${id}-glow)` : undefined}
      >
        {animate && (
          <animate
            attributeName="opacity"
            values="0.9;0.5;0.9"
            dur="3s"
            repeatCount="indefinite"
          />
        )}
      </circle>
    </svg>
  );
}
