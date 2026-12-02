import type { CartoonTree } from '../data/trees'

type Props = {
  tree: CartoonTree
  size?: number
  planted?: boolean
  className?: string
}

export function TreeCartoon({ tree, size = 88, planted = true, className }: Props) {
  const opacity = planted ? 1 : 0.28
  return (
    <svg
      className={className}
      width={size}
      height={size * 1.2}
      viewBox="0 0 100 120"
      role="img"
      aria-label={tree.name}
      style={{ opacity }}
    >
      {/* ground shadow */}
      <ellipse cx="50" cy="112" rx="28" ry="5" fill="rgba(30,50,40,0.18)" />
      {/* trunk */}
      <rect x="44" y="72" width="12" height="36" rx="3" fill={tree.trunk} />
      {renderCanopy(tree)}
    </svg>
  )
}

function renderCanopy(tree: CartoonTree) {
  switch (tree.shape) {
    case 'cone':
      return (
        <>
          <polygon points="50,8 78,70 22,70" fill={tree.canopy} />
          <polygon points="50,22 70,62 30,62" fill={tree.accent} opacity="0.55" />
        </>
      )
    case 'column':
      return (
        <>
          <ellipse cx="50" cy="42" rx="18" ry="36" fill={tree.canopy} />
          <ellipse cx="50" cy="38" rx="12" ry="28" fill={tree.accent} opacity="0.4" />
        </>
      )
    case 'fan':
      return (
        <>
          <path
            d="M50 78 C20 70 18 30 50 18 C82 30 80 70 50 78 Z"
            fill={tree.canopy}
          />
          <path
            d="M50 70 C32 64 30 38 50 28 C70 38 68 64 50 70 Z"
            fill={tree.accent}
            opacity="0.45"
          />
        </>
      )
    case 'oval':
      return (
        <>
          <ellipse cx="50" cy="46" rx="32" ry="38" fill={tree.canopy} />
          <ellipse cx="44" cy="40" rx="14" ry="18" fill={tree.accent} opacity="0.35" />
        </>
      )
    case 'round':
    default:
      return (
        <>
          <circle cx="50" cy="48" r="34" fill={tree.canopy} />
          <circle cx="40" cy="40" r="14" fill={tree.accent} opacity="0.4" />
          <circle cx="62" cy="52" r="10" fill={tree.accent} opacity="0.25" />
        </>
      )
  }
}
