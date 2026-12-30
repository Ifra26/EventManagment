import React from 'react';

interface XegvaLogoProps {
  variant?: 'light' | 'dark' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function XegvaLogo({
  variant = 'light',
  size = 'md',
  showTagline = false,
  iconOnly = false,
  className = '',
}: XegvaLogoProps) {
  const iconSizes = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-12 w-12' };
  const textSizes = { sm: 'text-base', md: 'text-xl', lg: 'text-2xl' };
  const tagSizes = { sm: 'text-[9px]', md: 'text-[10px]', lg: 'text-[11px]' };

  const wordColor =
    variant === 'light'
      ? 'text-white'
      : variant === 'gradient'
        ? 'bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] bg-clip-text text-transparent'
        : 'text-[#17172B]';

  const tagColor = variant === 'light' ? 'text-[#C4B5FD]' : 'text-[#6254E8]/80';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${iconSizes[size]} shrink-0 rounded-xl bg-gradient-to-br from-[#6254E8] via-[#7357F0] to-[#8B5CF6] p-1.5 shadow-lg shadow-[#6254E8]/30 ring-1 ring-white/25 flex items-center justify-center`}
      >
        <svg viewBox="0 0 48 48" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Geometric interlocking X symbol representing Experience, Engagement, Graphics, Visibility, Administration */}
          <path
            d="M9 10L21.5 24L9 38H17.5L26 28.4L34.5 38H40L27.5 24L40 10H31.5L23 19.6L14.5 10H9Z"
            fill="white"
          />
          <path d="M24 18.5L28 24L24 29.5L20 24L24 18.5Z" fill="#EEEAFE" fillOpacity="0.92" />
          <circle cx="38.5" cy="10.5" r="2.6" fill="#38BDF8" />
        </svg>
      </div>
      {!iconOnly && (
        <div className="leading-none">
          <div className={`font-extrabold tracking-[0.14em] ${textSizes[size]} ${wordColor}`} style={{ fontFamily: "'Plus Jakarta Sans', 'Space Grotesk', sans-serif" }}>
            XEGVA
          </div>
          {showTagline && (
            <p className={`mt-1 font-semibold tracking-[0.06em] uppercase ${tagSizes[size]} ${tagColor}`}>
              Every Event. One Experience.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
