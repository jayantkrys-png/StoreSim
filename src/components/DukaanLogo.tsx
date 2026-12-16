import React from 'react';

export function DukaanStorefrontIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Rounded warm-cream backdrop */}
      <rect x="2" y="2" width="60" height="60" rx="15" fill="#FBF2EA" stroke="#C98E6B" strokeWidth="2.5" />

      {/* Storefront body */}
      <rect
        x="13"
        y="26"
        width="38"
        height="24"
        rx="2.5"
        fill="#F7E3CE"
        stroke="#4A2B1D"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Left terracotta-brown doorway */}
      <rect
        x="17.5"
        y="33"
        width="12.5"
        height="17"
        rx="1.5"
        fill="#963B23"
        stroke="#4A2B1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="27" cy="41.5" r="1.4" fill="#FBF2EA" />

      {/* Right clear shop display window */}
      <rect
        x="34"
        y="33"
        width="12.5"
        height="11"
        rx="2"
        fill="#FFFDF9"
        stroke="#4A2B1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M36.5 37 L44 37" stroke="#D9531E" strokeWidth="2" strokeLinecap="round" />

      {/* Ground threshold line */}
      <path d="M10 50 H54" stroke="#4A2B1D" strokeWidth="3" strokeLinecap="round" />

      {/* Terracotta & cream striped canopy */}
      <path d="M9 24 L14 13 H50 L55 24 Z" fill="#D9531E" />
      <path d="M21.2 13 L18.2 24 H27.4 L28.4 13 Z" fill="#F7E3CE" />
      <path d="M35.6 13 L36.6 24 H45.8 L42.8 13 Z" fill="#F7E3CE" />
      <path d="M9 24 L14 13 H50 L55 24 Z" fill="none" stroke="#4A2B1D" strokeWidth="3" strokeLinejoin="round" />

      {/* Bold scalloped bottom awning lobes */}
      <path d="M9 24 Q13.6 31 18.2 24 Z" fill="#B8451F" stroke="#4A2B1D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M18.2 24 Q22.8 31 27.4 24 Z" fill="#F7E3CE" stroke="#4A2B1D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M27.4 24 Q32 31 36.6 24 Z" fill="#B8451F" stroke="#4A2B1D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M36.6 24 Q41.2 31 45.8 24 Z" fill="#F7E3CE" stroke="#4A2B1D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M45.8 24 Q50.4 31 55 24 Z" fill="#B8451F" stroke="#4A2B1D" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function DukaanLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <DukaanStorefrontIcon
        className={`${compact ? 'w-7 h-7' : 'w-9 h-9'} shrink-0 transition-transform group-hover:scale-105`}
      />
      <span className="inline-flex items-center gap-2">
        <span
          className={`${compact ? 'text-sm' : 'text-[18px]'} font-extrabold tracking-tight text-[#26150E] dark:text-[#F5F0EB] leading-none`}
        >
          DukaanSim
        </span>
        <span className="inline-block rounded-full bg-[#D9531E] text-white text-xs font-semibold px-2.5 py-0.5 leading-none">
          v1.0
        </span>
      </span>
    </span>
  );
}
