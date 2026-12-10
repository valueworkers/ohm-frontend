const sizeMap = {
  sm: 'text-base sm:text-lg',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-3xl',
}

/**
 * Wordmark: Vaishnavi (#C41E1A) + Medicare (#5BA8DC)
 * Falls back to full brandName if it does not split cleanly.
 */
function BrandName({
  name = 'Vaishnavi Medicare',
  size = 'md',
  layout = 'inline',
  showTagline = false,
  tagline = 'Compassionate · Professional · Personalized Care',
  uppercase = false,
  className = '',
}) {
  const raw = String(name || 'Vaishnavi Medicare').trim()
  const parts = raw.split(/\s+/).filter(Boolean)
  const hasMedicare = parts.length >= 2 && /medicare/i.test(parts[parts.length - 1])
  let first = hasMedicare ? parts.slice(0, -1).join(' ') : raw
  let second = hasMedicare ? parts[parts.length - 1] : ''
  if (uppercase) {
    first = first.toUpperCase()
    second = second.toUpperCase()
  }

  const sizeClass = sizeMap[size] || sizeMap.md
  const wrapClass =
    layout === 'stack'
      ? 'flex flex-col items-start'
      : 'inline-flex flex-col items-start min-w-0'

  return (
    <span className={`${wrapClass} ${className}`.trim()}>
      <span className={`${sizeClass} font-bold tracking-wide leading-none`}>
        <span style={{ color: '#C41E1A' }}>{first}</span>
        {second ? (
          <>
            <span className="inline-block w-2 sm:w-2.5" aria-hidden="true" />
            <span style={{ color: '#5BA8DC' }}>{second}</span>
          </>
        ) : null}
      </span>
      {showTagline ? (
        <span className="mt-1.5 max-w-[14rem] sm:max-w-none text-[10px] sm:text-[11px] font-medium text-slate-700 leading-snug tracking-wide whitespace-normal sm:whitespace-nowrap">
          {tagline}
        </span>
      ) : null}
    </span>
  )
}

export default BrandName
