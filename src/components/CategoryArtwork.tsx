import React from "react";

interface CategoryArtworkProps {
  categoryId: string;
  isDayTrip?: boolean;
  className?: string;
}

export function CategoryArtwork({
  categoryId,
  isDayTrip = false,
  className = "w-full h-36",
}: CategoryArtworkProps) {
  const key = isDayTrip ? "day_trip" : categoryId;

  return (
    <div
      className={`riso-halftone relative overflow-hidden rounded-xl border border-[#24212B]/20 bg-[#F5F0E7] ${className}`}
      aria-hidden="true"
    >
      {key === "outdoors" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#ECF4B5" />
          <circle cx="252" cy="38" r="22" fill="#E85D43" />
          <path
            d="M0 108 Q68 62 140 96 T280 86 L320 96 L320 140 L0 140 Z"
            fill="#59415F"
          />
          <path
            d="M0 120 Q95 88 185 112 T320 105 L320 140 L0 140 Z"
            fill="#24212B"
          />
          <path
            d="M42 96 L54 64 L66 96 Z"
            fill="#D6E86A"
            stroke="#24212B"
            strokeWidth="2"
          />
          <path
            d="M72 100 L82 74 L92 100 Z"
            fill="#F5F0E7"
            stroke="#24212B"
            strokeWidth="2"
          />
        </svg>
      )}

      {key === "heritage" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#F5F0E7" />
          <circle cx="72" cy="46" r="24" fill="#D6E86A" />
          <path
            d="M110 128 V74 C110 46 135 32 160 32 C185 32 210 46 210 74 V128 Z"
            fill="#59415F"
            stroke="#24212B"
            strokeWidth="2.5"
          />
          <path
            d="M134 128 V84 C134 68 145 58 160 58 C175 58 186 68 186 84 V128 Z"
            fill="#F5F0E7"
            stroke="#24212B"
            strokeWidth="2.5"
          />
          <rect x="86" y="114" width="148" height="14" fill="#E85D43" stroke="#24212B" strokeWidth="2" />
          <circle cx="160" cy="45" r="5" fill="#D6E86A" />
        </svg>
      )}

      {key === "arts_making" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#EFE9F1" />
          <circle cx="90" cy="70" r="36" fill="#E85D43" stroke="#24212B" strokeWidth="2.5" />
          <rect x="148" y="34" width="66" height="72" rx="12" fill="#D6E86A" stroke="#24212B" strokeWidth="2.5" />
          <path
            d="M234 98 C234 64 274 64 274 98 Z"
            fill="#59415F"
            stroke="#24212B"
            strokeWidth="2.5"
          />
          <path d="M56 106 Q160 88 274 106" stroke="#24212B" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {key === "live_culture" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#24212B" />
          <path d="M160 12 L96 128 H224 Z" fill="#D6E86A" opacity="0.92" />
          <circle cx="160" cy="54" r="16" fill="#E85D43" stroke="#24212B" strokeWidth="2.5" />
          <rect x="155" y="70" width="10" height="36" fill="#59415F" stroke="#24212B" strokeWidth="2" />
          <circle cx="64" cy="48" r="10" fill="#E85D43" />
          <circle cx="256" cy="90" r="14" fill="#59415F" />
        </svg>
      )}

      {key === "play_movement" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#F5F0E7" />
          <rect x="52" y="32" width="68" height="68" rx="14" transform="rotate(-8 52 32)" fill="#D6E86A" stroke="#24212B" strokeWidth="2.5" />
          <circle cx="76" cy="58" r="5" fill="#24212B" />
          <circle cx="96" cy="72" r="5" fill="#24212B" />
          <rect x="150" y="42" width="68" height="68" rx="14" transform="rotate(7 150 42)" fill="#E85D43" stroke="#24212B" strokeWidth="2.5" />
          <circle cx="182" cy="76" r="6" fill="#F5F0E7" />
          <circle cx="256" cy="54" r="20" fill="#59415F" stroke="#24212B" strokeWidth="2.5" />
        </svg>
      )}

      {key === "food_drink" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#F5F0E7" />
          <path d="M108 56 H204 L194 110 C192 118 184 122 174 122 H138 C128 122 120 118 118 110 Z" fill="#E85D43" stroke="#24212B" strokeWidth="2.5" />
          <path d="M204 68 H218 C225 68 228 74 228 80 C228 88 223 94 214 94 H198" stroke="#24212B" strokeWidth="2.5" />
          <path d="M138 38 Q132 28 142 20" stroke="#59415F" strokeWidth="3" strokeLinecap="round" />
          <path d="M162 36 Q156 26 166 18" stroke="#59415F" strokeWidth="3" strokeLinecap="round" />
          <circle cx="72" cy="96" r="18" fill="#D6E86A" stroke="#24212B" strokeWidth="2.5" />
        </svg>
      )}

      {key === "quiet_places" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#EFE9F1" />
          <rect x="76" y="42" width="84" height="66" rx="6" fill="#FFFBF4" stroke="#24212B" strokeWidth="2.5" />
          <rect x="160" y="42" width="84" height="66" rx="6" fill="#D6E86A" stroke="#24212B" strokeWidth="2.5" />
          <line x1="94" y1="62" x2="142" y2="62" stroke="#59415F" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="94" y1="76" x2="136" y2="76" stroke="#59415F" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="242" cy="34" r="14" fill="#E85D43" />
        </svg>
      )}

      {key === "day_trip" && (
        <svg viewBox="0 0 320 140" className="h-full w-full" fill="none">
          <rect width="320" height="140" fill="#ECF4B5" />
          <circle cx="256" cy="38" r="20" fill="#E85D43" />
          <path d="M0 104 L76 52 L144 96 L218 46 L320 104 V140 H0 Z" fill="#59415F" />
          <path d="M120 140 Q165 102 215 98 T320 120" stroke="#D6E86A" strokeWidth="6" strokeDasharray="10 8" fill="none" />
        </svg>
      )}
    </div>
  );
}
