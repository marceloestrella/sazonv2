import { useState } from 'react'
import type { ToneKey } from '../../types'
import { toneBg } from '../../lib/toneBg'

const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.28'/%3E%3C/svg%3E\")"

interface FoodImgProps {
  id: string
  tone: ToneKey
  src?: string
  radius?: number
  showHint?: boolean
  className?: string
}

export function FoodImg({ id, tone, src, radius = 0, showHint = false, className }: FoodImgProps) {
  const seed = id.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  // The tone gradient stays underneath as placeholder while loading and as fallback if the photo fails.
  const [failedSrc, setFailedSrc] = useState<string>()
  const hasPhoto = Boolean(src) && failedSrc !== src
  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        borderRadius: radius,
        overflow: 'hidden',
        background: toneBg(tone, seed),
      }}
    >
      {hasPhoto ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <>
          <div style={{ position: 'absolute', inset: 0, background: GRAIN, mixBlendMode: 'overlay', opacity: 0.5 }} />
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 100% at 50% 0%, transparent 40%, rgba(0,0,0,0.28) 100%)' }} />
        </>
      )}
      {showHint && !hasPhoto && (
        <div style={{
          position: 'absolute', left: 10, bottom: 10,
          display: 'flex', alignItems: 'center', gap: 5,
          padding: '3px 8px', borderRadius: 999,
          background: 'rgba(0,0,0,0.32)', backdropFilter: 'blur(4px)',
          color: 'rgba(255,255,255,0.92)',
          fontFamily: 'ui-monospace, monospace', fontSize: 9.5, letterSpacing: 0.2, whiteSpace: 'nowrap',
        }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="6" width="18" height="13" rx="2"/>
            <circle cx="12" cy="12.5" r="3.2"/>
            <path d="M8 6l1.5-2h5L16 6"/>
          </svg>
          foto
        </div>
      )}
    </div>
  )
}
