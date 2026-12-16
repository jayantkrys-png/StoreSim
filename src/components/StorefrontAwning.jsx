/**
 * Full-width SVG scalloped storefront awning trim.
 * Renders across all app pages (30px) as well as inside the landing smartphone viewport (14px).
 */
export function StorefrontAwning({
  height = 30,
  patternId = 'dukaan-awning-stripes',
  className = 'w-full overflow-hidden leading-none select-none bg-[#FDF7F2] dark:bg-[#141210]',
}) {
  const isCompact = height <= 18;
  const stripeW = isCompact ? 36 : 72;
  const halfW = stripeW / 2;
  const radiusX = halfW / 2;
  const radiusY = isCompact ? 4.5 : 10;
  const bodyH = height - radiusY;

  return (
    <div className={className} aria-hidden="true">
      <svg
        width="100%"
        height={height}
        preserveAspectRatio="none"
        className="block w-full"
        style={{ height: `${height}px`, filter: 'var(--awning-shadow)' }}
      >
        <defs>
          <pattern
            id={patternId}
            width={stripeW}
            height={height}
            patternUnits="userSpaceOnUse"
          >
            {/* Top-left corner wrap for seamless angled tiling */}
            <path d={`M 0,0 L 3,0 L 0,${bodyH} Z`} style={{ fill: 'var(--awning-cream)' }} />

            {/* Terracotta-brown angled stripe + rounded scallop lobe */}
            <path
              d={`M 3,0 L ${halfW + 3},0 L ${halfW},${bodyH} A ${radiusX},${radiusY} 0 0,1 0,${bodyH} Z`}
              style={{ fill: 'var(--awning-orange)' }}
            />
            <path
              d={`M ${halfW},${bodyH - 2} L ${halfW},${bodyH} A ${radiusX},${radiusY} 0 0,1 0,${bodyH} L 0,${bodyH - 2} A ${radiusX},${Math.max(2, radiusY - 2)} 0 0,0 ${halfW},${bodyH - 2} Z`}
              style={{ fill: 'var(--awning-orange-shade)' }}
            />
            <path
              d={`M 0,${bodyH} A ${radiusX},${radiusY} 0 0,0 ${halfW},${bodyH}`}
              fill="none"
              style={{ stroke: 'var(--awning-edge)' }}
              strokeWidth="1"
            />

            {/* Warm cream angled stripe + rounded scallop lobe */}
            <path
              d={`M ${halfW + 3},0 L ${stripeW + 3},0 L ${stripeW},${bodyH} A ${radiusX},${radiusY} 0 0,1 ${halfW},${bodyH} Z`}
              style={{ fill: 'var(--awning-cream)' }}
            />
            <path
              d={`M ${stripeW},${bodyH - 2} L ${stripeW},${bodyH} A ${radiusX},${radiusY} 0 0,1 ${halfW},${bodyH} L ${halfW},${bodyH - 2} A ${radiusX},${Math.max(2, radiusY - 2)} 0 0,0 ${stripeW},${bodyH - 2} Z`}
              style={{ fill: 'var(--awning-cream-shade)' }}
            />
            <path
              d={`M ${halfW},${bodyH} A ${radiusX},${radiusY} 0 0,0 ${stripeW},${bodyH}`}
              fill="none"
              style={{ stroke: 'var(--awning-edge)' }}
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect x="0" y="0" width="100%" height={height} fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
