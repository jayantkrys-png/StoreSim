/**
 * Full-width SVG scalloped storefront awning trim along the top viewport edge.
 * Uses CSS variables so Light and Dark Mode swap warm terracotta/cream stripes cleanly.
 */
export function StorefrontAwning() {
  return (
    <div
      className="w-full overflow-hidden leading-none select-none bg-[#FAF9F6] dark:bg-[#141210]"
      aria-hidden="true"
    >
      <svg
        width="100%"
        height="30"
        preserveAspectRatio="none"
        className="block w-full h-[30px]"
        style={{ filter: 'var(--awning-shadow)' }}
      >
        <defs>
          <pattern
            id="dukaan-awning-stripes"
            width="72"
            height="30"
            patternUnits="userSpaceOnUse"
          >
            {/* Top-left corner wrap for seamless angled tiling */}
            <path d="M 0,0 L 4,0 L 0,20 Z" style={{ fill: 'var(--awning-cream)' }} />

            {/* Warm burnt-orange angled stripe + rounded scallop lobe */}
            <path
              d="M 4,0 L 40,0 L 36,20 A 18,10 0 0,1 0,20 Z"
              style={{ fill: 'var(--awning-orange)' }}
            />
            <path
              d="M 36,17 L 36,20 A 18,10 0 0,1 0,20 L 0,17 A 18,8 0 0,0 36,17 Z"
              style={{ fill: 'var(--awning-orange-shade)' }}
            />

            {/* Warm cream angled stripe + rounded scallop lobe */}
            <path
              d="M 40,0 L 76,0 L 72,20 A 18,10 0 0,1 36,20 Z"
              style={{ fill: 'var(--awning-cream)' }}
            />
            <path
              d="M 72,17 L 72,20 A 18,10 0 0,1 36,20 L 36,17 A 18,8 0 0,0 72,17 Z"
              style={{ fill: 'var(--awning-cream-shade)' }}
            />
          </pattern>
        </defs>

        <rect x="0" y="0" width="100%" height="30" fill="url(#dukaan-awning-stripes)" />
      </svg>
    </div>
  );
}
