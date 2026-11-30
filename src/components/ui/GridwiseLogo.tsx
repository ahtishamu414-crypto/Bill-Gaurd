import React from 'react';

interface GridwiseLogoProps {
  className?: string;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const GridwiseLogo: React.FC<GridwiseLogoProps> = ({
  className = '',
  showTagline = false,
  size = 'md',
}) => {
  const iconDim = size === 'sm' ? 32 : size === 'lg' ? 48 : 38;

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(16,185,129,0.45)]"
      >
        <defs>
          <linearGradient id="gw-ring" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="gw-bolt" x1="18" y1="10" x2="30" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        {/* Outer circular energy flow */}
        <circle
          cx="24"
          cy="24"
          r="20"
          stroke="url(#gw-ring)"
          strokeWidth="2.2"
          strokeDasharray="92 18"
          strokeLinecap="round"
        />
        <circle
          cx="24"
          cy="24"
          r="15.5"
          stroke="rgba(56,189,248,0.28)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Network nodes on the ring */}
        <circle cx="24" cy="4" r="2.3" fill="#10B981" />
        <circle cx="42" cy="33" r="2.3" fill="#38BDF8" />
        <circle cx="6" cy="33" r="2.3" fill="#A855F7" />

        {/* Network struts */}
        <path
          d="M24 4L24 12M42 33L33 27M6 33L15 27"
          stroke="rgba(148,163,184,0.35)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        {/* Central electricity bolt */}
        <path
          d="M26.5 11.5L17.5 25H24L21.5 36.5L30.5 23H24L26.5 11.5Z"
          fill="url(#gw-bolt)"
          stroke="#04070E"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 font-display tracking-tight leading-none">
          <span className="text-lg font-bold text-white tracking-[0.06em]">GRIDWISE</span>
          <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 tracking-widest">
            AI
          </span>
        </div>
        {showTagline && (
          <span className="text-[11px] text-slate-400 tracking-wide mt-1">
            Understand Your Energy. Control Your Future.
          </span>
        )}
      </div>
    </div>
  );
};
