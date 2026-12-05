import React from 'react';

interface JainamErpLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  showText?: boolean;
  showSubtitle?: boolean;
  variant?: 'full' | 'icon-only' | 'badge';
  className?: string;
  theme?: 'dark' | 'light' | 'cube';
}

export const JainamErpLogo: React.FC<JainamErpLogoProps> = ({
  size = 'md',
  showText = false,
  showSubtitle = true,
  variant = 'icon-only',
  className = '',
  theme = 'light',
}) => {
  const pixelSize =
    typeof size === 'number'
      ? size
      : size === 'xs'
      ? 24
      : size === 'sm'
      ? 34
      : size === 'md'
      ? 42
      : size === 'lg'
      ? 56
      : 72;

  const isDarkSurface = theme === 'dark' || theme === 'cube';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Architectural Cube Monogram: Deep Forest Slate (#243333), Warm Copper (#C87D4B), Crisp Platinum (#D8DCDD) */}
      <div
        className="relative shrink-0 flex items-center justify-center transition-transform hover:scale-105 duration-200"
        style={{ width: pixelSize, height: pixelSize }}
      >
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Jainam ERP Architectural Cube Monogram"
        >
          <defs>
            <linearGradient id="archSlateBg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#243333" />
              <stop offset="100%" stopColor="#1A2626" />
            </linearGradient>

            <linearGradient id="archCopperTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D48853" />
              <stop offset="100%" stopColor="#C87D4B" />
            </linearGradient>

            <linearGradient id="archCopperLeft" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C87D4B" />
              <stop offset="100%" stopColor="#A66238" />
            </linearGradient>

            <linearGradient id="archPlatinumRight" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F5F7F7" />
              <stop offset="100%" stopColor="#D8DCDD" />
            </linearGradient>
          </defs>

          {/* Rounded-Square Architectural Tile */}
          <rect
            x="4"
            y="4"
            width="112"
            height="112"
            rx="24"
            fill="url(#archSlateBg)"
            stroke="#C87D4B"
            strokeWidth="3"
          />

          {/* Subtle Precision Inner Bezel */}
          <rect
            x="10"
            y="10"
            width="100"
            height="100"
            rx="19"
            fill="none"
            stroke="#D8DCDD"
            strokeOpacity="0.16"
            strokeWidth="1"
          />

          {/* Cube Top Face: Warm Copper-Terracotta */}
          <polygon
            points="60,17 98,38.5 60,60 22,38.5"
            fill="url(#archCopperTop)"
          />
          {/* Top bar of geometric "J" bridging top crown */}
          <polygon
            points="44,32 73,32 62,41 44,41"
            fill="#1A2626"
          />

          {/* Cube Left Face: Warm Copper-Terracotta framing bold geometric "J" */}
          <polygon
            points="22,41 58.8,62 58.8,104.5 22,83.5"
            fill="url(#archCopperLeft)"
          />
          {/* Geometric "J" carved cleanly inside Left Face */}
          <polygon
            points="43,57.5 52,62.5 52,93.5 30.5,81.5 30.5,68.5 37.8,72.5 37.8,79.2 43,82.1"
            fill="#1A2626"
          />

          {/* Cube Right Face: Crisp Platinum Silver with 3 parallel bars forming "E" (3-tier ledger architecture) */}
          <polygon
            points="61.2,62 98,41 98,83.5 61.2,104.5"
            fill="url(#archPlatinumRight)"
          />
          {/* Vertical E spine */}
          <polygon
            points="66.5,63 73.5,59 73.5,93 66.5,97"
            fill="#243333"
          />
          {/* Tier 1 Bar (Public GST Ledger) */}
          <polygon
            points="67,63 93.5,47.8 93.5,55.2 67,70.4"
            fill="#243333"
          />
          {/* Tier 2 Bar (Stealth Non-GST Vault) */}
          <polygon
            points="67,76.2 91,62.5 91,69.5 67,83.2"
            fill="#243333"
          />
          {/* Tier 3 Bar (Master Composite View) */}
          <polygon
            points="67,89.4 93.5,74.2 93.5,81.8 67,97"
            fill="#243333"
          />
        </svg>
      </div>

      {/* Typography: JAINAM ERP + BY JCA SERVICES */}
      {(showText || variant === 'full') && (
        <div className="flex flex-col min-w-0 leading-none">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-black tracking-tight text-sm sm:text-base whitespace-nowrap ${
                isDarkSurface ? 'text-white' : 'text-[#1A2626]'
              }`}
            >
              JAINAM{' '}
              <span className={isDarkSurface ? 'text-[#D8DCDD]' : 'text-[#243333]'}>
                ERP
              </span>
            </span>
          </div>
          {showSubtitle && (
            <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#C87D4B] mt-1 whitespace-nowrap">
              BY JCA SERVICES
            </span>
          )}
        </div>
      )}
    </div>
  );
};
