import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sheet } from '../components/ui/Sheet'
import { BigButton } from '../components/ui/BigButton'
import { BrandLogo } from '../components/ui/BrandLogo'

const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.28'/%3E%3C/svg%3E\")"

function QrPattern() {
  const N = 21
  const cells: [number, number][] = []
  const on = (r: number, c: number) => {
    const inFinder = (br: number, bc: number) => r >= br && r < br + 7 && c >= bc && c < bc + 7
    if (inFinder(0, 0) || inFinder(0, N - 7) || inFinder(N - 7, 0)) {
      const rr = inFinder(0, 0) ? r : inFinder(0, N - 7) ? r : r - (N - 7)
      const cc = inFinder(0, 0) ? c : inFinder(0, N - 7) ? c - (N - 7) : c
      return rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4)
    }
    const h = Math.sin((r + 1) * 12.9898 + (c + 1) * 78.233) * 43758.5453
    return (h - Math.floor(h)) > 0.52
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (on(r, c)) cells.push([r, c])
  return (
    <div style={{ position: 'relative', width: 138, height: 138, background: '#fff', borderRadius: 6, padding: '8px', boxSizing: 'border-box' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {cells.map(([r, c], i) => (
          <div key={i} style={{ position: 'absolute', left: `${(c / N) * 100}%`, top: `${(r / N) * 100}%`, width: `${100 / N}%`, height: `${100 / N}%`, background: '#1a120c', borderRadius: 1 }} />
        ))}
      </div>
    </div>
  )
}

export default function ScanScreen() {
  const navigate = useNavigate()
  const [detected, setDetected] = useState(false)
  const [detectedNumber, setDetectedNumber] = useState('')
  const [manual, setManual] = useState(true)
  const [num, setNum] = useState('')
  const tableLabel = detected ? detectedNumber : '12'

  const detectTable = (number: string) => {
    setDetectedNumber(number)
    setDetected(true)
  }

  useEffect(() => {
    if (!detected) return
    const t = setTimeout(() => navigate(`/t/${detectedNumber}`, { replace: true }), 1050)
    return () => clearTimeout(t)
  }, [detected, detectedNumber, navigate])

  const accent = detected ? 'var(--green)' : '#fff'
  const corners = [
    { key: 'tl', style: { top: -2, left: -2, borderTop: `4px solid ${accent}`, borderLeft: `4px solid ${accent}`, borderRadius: '18px 0 0 0' } },
    { key: 'tr', style: { top: -2, right: -2, borderTop: `4px solid ${accent}`, borderRight: `4px solid ${accent}`, borderRadius: '0 18px 0 0' } },
    { key: 'bl', style: { bottom: -2, left: -2, borderBottom: `4px solid ${accent}`, borderLeft: `4px solid ${accent}`, borderRadius: '0 0 0 18px' } },
    { key: 'br', style: { bottom: -2, right: -2, borderBottom: `4px solid ${accent}`, borderRight: `4px solid ${accent}`, borderRadius: '0 0 18px 0' } },
  ]

  return (
    <div style={{ minHeight: '100dvh', position: 'relative', background: '#0c0908', overflow: 'hidden' }}>
      {/* cámara mock */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 90% at 50% 38%, #6b4a2e 0%, #4a3320 45%, #2a1d12 100%)' }} />
      <div style={{ position: 'absolute', inset: 0, opacity: 0.35, background: 'repeating-linear-gradient(96deg, rgba(0,0,0,0.18) 0 3px, transparent 3px 22px)' }} />
      <div style={{ position: 'absolute', inset: 0, background: GRAIN, mixBlendMode: 'overlay', opacity: 0.4 }} />

      {/* tarjeta QR en mesa */}
      <div style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%,-50%) rotate(-5deg) perspective(600px) rotateX(14deg)' }}>
        <div style={{ width: 196, padding: '20px 18px 18px', background: 'linear-gradient(170deg, #fbf6ee, #efe6d6)', borderRadius: 16, boxShadow: '0 26px 50px rgba(0,0,0,0.55)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ background: 'var(--brand-dark)', padding: 8, borderRadius: 8 }}><BrandLogo height={25} /></div>
            <div style={{ fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: '#9a7a52', marginTop: 2 }}>Escanéame</div>
          </div>
          <QrPattern />
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1, color: '#2a1d12' }}>MESA {tableLabel}</div>
        </div>
      </div>

      {/* desenfoque en bordes */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(80% 60% at 50% 42%, transparent 55%, rgba(8,5,4,0.7) 100%)' }} />

      {/* overlay UI */}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
        {/* barra top */}
        <div style={{ paddingTop: 'calc(var(--safe-top) + 6px)', padding: 'calc(var(--safe-top) + 6px) 18px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#fff', zIndex: 3 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v0M14 20h3M20 17v3"/>
            </svg>
            Escanear mesa
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 11px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', backdropFilter: 'blur(6px)', fontSize: 12.5, fontWeight: 600 }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: detected ? 'var(--green)' : '#ff5a4d' }} />
            Cámara
          </div>
        </div>

        {/* marco central */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <button className="tap" onClick={() => detectTable('12')} style={{ position: 'relative', width: 232, height: 232, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            {corners.map(({ key, style }) => (
              <div key={key} style={{ position: 'absolute', width: 44, height: 44, transition: 'border-color .3s', ...style }} />
            ))}
            {!detected && (
              <div style={{ position: 'absolute', left: 8, right: 8, height: 3, borderRadius: 2, background: 'linear-gradient(90deg, transparent, #fff, transparent)', boxShadow: '0 0 14px 2px rgba(255,255,255,0.6)', animation: 'scanline 2.4s ease-in-out infinite' }} />
            )}
            {detected && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: 72, height: 72, borderRadius: 999, background: 'var(--green)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 30px rgba(0,0,0,0.4)', animation: 'popIn .35s cubic-bezier(.2,1.3,.4,1) both' }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>
                </div>
              </div>
            )}
          </button>

          <div style={{ marginTop: 26, textAlign: 'center', color: '#fff', minHeight: 48 }}>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{detected ? `¡Mesa ${tableLabel} detectada!` : 'Apunta a tu código'}</div>
            <div style={{ fontSize: 13.5, opacity: 0.7, marginTop: 3 }}>
              {detected ? 'Abriendo el menú…' : 'Centra el código QR de la mesa en el recuadro'}
            </div>
          </div>
        </div>

        {/* entrada manual */}
        <div style={{ padding: `0 24px calc(var(--safe-bot) + 18px)`, zIndex: 3 }}>
          {!detected && (
            <button className="tap" onClick={() => setManual(true)} style={{ width: '100%', height: 50, borderRadius: 14, border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', color: '#fff', fontWeight: 600, fontSize: 15, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'inherit' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 19h14"/><path d="M14 6l4 4-9 9H5v-4l9-9z"/></svg>
              Escribir número de mesa
            </button>
          )}
        </div>
      </div>

      <Sheet open={manual} onClose={() => setManual(false)} label="Número de mesa">
        <div style={{ padding: '0 22px 6px' }}>
          <h2 style={{ fontFamily: "'Archivo', sans-serif", fontSize: 26, fontWeight: 800, color: 'var(--ink)', margin: '0 0 4px' }}>Número de mesa</h2>
          <div style={{ fontSize: 14, color: 'var(--ink-soft)' }}>Lo encuentras en el cartelito de tu mesa.</div>
        </div>
        <div style={{ padding: '18px 22px 8px' }}>
          <input
            value={num}
            onChange={(e) => setNum(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
            inputMode="numeric"
            placeholder="Ej. 12"
            style={{ width: '100%', boxSizing: 'border-box', height: 64, borderRadius: 16, border: '1.5px solid var(--line)', background: 'var(--bg)', textAlign: 'center', fontSize: 30, fontWeight: 800, color: 'var(--ink)', outline: 'none', fontFamily: 'inherit' }}
          />
        </div>
        <div style={{ padding: '10px 22px 8px' }}>
          <BigButton disabled={!num} onClick={() => { detectTable(num); setManual(false) }}>
            Continuar a mi mesa
          </BigButton>
        </div>
      </Sheet>
    </div>
  )
}
