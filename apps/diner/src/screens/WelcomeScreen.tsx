import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSessionStore } from '../store/session.store'
import { useUiStore } from '../store/ui.store'
import { Avatar, AvatarStack } from '../components/ui/Avatar'
import { BigButton } from '../components/ui/BigButton'
import { BrandLogo } from '../components/ui/BrandLogo'
import { Sheet } from '../components/ui/Sheet'
import { MY_COLOR } from '../data/menu.data'
import { joinTableRest, fetchTableSession } from '../lib/api'
import { hubJoinTableGroup } from '../lib/hub'
import { startConnection } from '../lib/realtime'
import type { Guest } from '../types'

const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.28'/%3E%3C/svg%3E\")"

export default function WelcomeScreen() {
  const navigate = useNavigate()
  const joinTable = useSessionStore((s) => s.joinTable)
  const storedGuestId = useSessionStore((s) => s.guestId)
  const setGuestId = useSessionStore((s) => s.setGuestId)
  const setTable = useSessionStore((s) => s.setTable)
  const table = useSessionStore((s) => s.table)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const tableNumber = useSessionStore((s) => s.tableNumber) || tableId
  const showToast = useUiStore((s) => s.showToast)

  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [claimCandidate, setClaimCandidate] = useState<Guest | null>(null)
  const ok = name.trim().length >= 2

  const guests = table.filter((g) => !g.isMe)

  useEffect(() => {
    let alive = true
    const poll = async () => {
      try {
        const guests = await fetchTableSession(tableId)
        if (alive) setTable(guests)
      } catch (err: unknown) {
        if (alive) {
          setTable([])
          setError(err instanceof Error ? err.message : 'Error al cargar la mesa')
        }
      }
    }
    poll()
    const id = setInterval(poll, 3000)
    return () => { alive = false; clearInterval(id) }
  }, [tableId])

  function handleJoin() {
    if (!ok || joining) return
    const trimmed = name.trim()

    // Name alone can't tell two different guests apart — if someone else at
    // this table already has this name, ask instead of silently merging.
    if (!storedGuestId) {
      const match = guests.find((g) => g.name.trim().toLowerCase() === trimmed.toLowerCase())
      if (match) {
        setClaimCandidate(match)
        return
      }
    }

    void completeJoin(trimmed, null)
  }

  async function completeJoin(trimmed: string, claimGuestId: number | null) {
    setError(null)
    setJoining(true)
    try {
      const { guestId } = await joinTableRest(tableId, trimmed, MY_COLOR, claimGuestId ?? storedGuestId)
      await startConnection()
      await hubJoinTableGroup(tableId, guestId, trimmed, MY_COLOR, true)
      setGuestId(guestId)
      joinTable(guestId, trimmed, MY_COLOR)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al unirse a la mesa')
      setJoining(false)
      return
    }
    showToast(`¡Bienvenido/a, ${trimmed}!`)
    navigate('/menu', { replace: true })
  }

  return (
    <div style={{ minHeight: '100dvh', position: 'relative', overflow: 'hidden', color: 'white' }}>
      {/* fondo cálido terracota */}
      <div style={{ position: 'absolute', inset: 0, background: 'var(--brand-dark)' }} />
      <div style={{ position: 'absolute', inset: 0, background: GRAIN, mixBlendMode: 'overlay', opacity: 0.45 }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(20,12,8,0.15) 0%, rgba(20,12,8,0.55) 58%, rgba(20,12,8,0.94) 100%)' }} />

      <div style={{ position: 'relative', minHeight: '100dvh', display: 'flex', flexDirection: 'column', padding: 'calc(var(--safe-top) + 14px) 28px calc(var(--safe-bot) + 18px)' }}>
        {/* badge mesa */}
        <div style={{ display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', gap: 7, padding: '7px 14px 7px 11px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.22)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v0M14 20h3M20 17v3"/>
          </svg>
          <span style={{ fontSize: 13.5, fontWeight: 600, letterSpacing: 0.2 }}>Mesa {tableNumber} · escaneada</span>
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: 3, textTransform: 'uppercase', opacity: 0.8 }}>Te damos la bienvenida a</div>
        <div style={{ marginTop: 12, marginBottom: 24 }}><BrandLogo height={68} /></div>

        {guests.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
            <AvatarStack guests={guests} size="sm" />
            <div style={{ fontSize: 13.5, opacity: 0.85, lineHeight: 1.3 }}>
              <b style={{ fontWeight: 700 }}>{guests.map((g) => g.name).join(' y ')}</b> ya {guests.length === 1 ? 'está' : 'están'}<br />en la Mesa {tableNumber}
            </div>
          </div>
        )}

        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>¿Cómo te llamas?</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 10px 8px 8px', borderRadius: 18, background: 'rgba(255,255,255,0.12)', border: `1.5px solid ${ok ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.22)'}`, backdropFilter: 'blur(8px)', transition: 'border-color .2s' }}>
          <Avatar name={name || '?'} color={ok ? MY_COLOR : 'rgba(255,255,255,0.25)'} size="lg" />
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 18))}
            onKeyDown={(e) => { if (e.key === 'Enter' && ok) handleJoin() }}
            placeholder="Tu nombre"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'none', color: 'white', fontSize: 19, fontWeight: 600, fontFamily: 'inherit' }}
          />
        </div>
        <div style={{ fontSize: 12.5, opacity: 0.62, marginTop: 9, display: 'flex', alignItems: 'center', gap: 6 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v16"/><path d="M7 8l-3 4 3 4M17 8l3 4-3 4"/></svg>
          Así cada quien pide por su cuenta y al final divides por lo que pediste.
        </div>

        {error && (
          <div style={{ marginTop: 14, padding: '10px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,100,80,0.5)', fontSize: 13, color: 'rgba(255,220,210,1)' }}>
            {error}
          </div>
        )}
        <BigButton
          disabled={!ok || joining}
          onClick={handleJoin}
          style={{ height: 58, borderRadius: 18, fontSize: 18, marginTop: 20 } as React.CSSProperties}
        >
          {joining ? 'Entrando...' : 'Entrar a la mesa'}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </BigButton>
      </div>

      <Sheet open={claimCandidate !== null} onClose={() => setClaimCandidate(null)} label="¿Ya estabas en la mesa?">
        <div style={{ padding: '0 22px 6px' }}>
          <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: 24, fontWeight: 700, color: 'var(--ink)', margin: '0 0 4px' }}>
            Ya hay alguien llamado {claimCandidate?.name} en esta mesa
          </h2>
          <div style={{ fontSize: 14, color: 'var(--ink-soft)' }}>¿Eres tú volviendo a entrar, o son dos personas distintas?</div>
        </div>
        <div style={{ padding: '18px 22px 8px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <BigButton
            disabled={joining}
            onClick={() => {
              if (!claimCandidate) return
              const candidateId = claimCandidate.id
              setClaimCandidate(null)
              void completeJoin(claimCandidate.name, candidateId)
            }}
          >
            Sí, soy yo
          </BigButton>
          <button
            className="tap"
            disabled={joining}
            onClick={() => {
              setClaimCandidate(null)
              void completeJoin(name.trim(), null)
            }}
            style={{ width: '100%', height: 52, borderRadius: 16, border: '1.5px solid var(--line)', background: 'white', color: 'var(--ink)', fontWeight: 700, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            No, somos personas distintas
          </button>
        </div>
      </Sheet>
    </div>
  )
}
