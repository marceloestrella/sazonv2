import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import styles from './Sheet.module.css'

interface SheetProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  label?: string
  /** Se queda anclado abajo; solo el contenido hace scroll. */
  footer?: ReactNode
}

export function Sheet({ open, onClose, children, label = 'Panel', footer }: SheetProps) {
  const [closing, setClosing] = useState(false)
  const closingRef = useRef(false)
  const mountedRef = useRef(true)
  const sheetRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const drag = useRef<{ id: number; startY: number; lastY: number; lastTime: number; velocity: number } | null>(null)
  const frame = useRef<number | null>(null)
  const dragged = useRef(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (closeTimer.current) clearTimeout(closeTimer.current)
      if (snapTimer.current) clearTimeout(snapTimer.current)
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    }
  }, [])

  useEffect(() => {
    if (open) {
      closingRef.current = false
      setClosing(false)
      if (closeTimer.current) clearTimeout(closeTimer.current)
      if (snapTimer.current) clearTimeout(snapTimer.current)
      const sheet = sheetRef.current
      if (sheet) {
        sheet.style.animation = ''
        sheet.style.transition = ''
        sheet.style.transform = ''
      }
      if (backdropRef.current) backdropRef.current.style.background = ''
      previousFocus.current = document.activeElement as HTMLElement
      sheet?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open])

  function handleClose() {
    if (closingRef.current) return
    if (snapTimer.current) clearTimeout(snapTimer.current)
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current)
      frame.current = null
    }
    const sheet = sheetRef.current
    if (sheet) {
      sheet.style.animation = ''
      sheet.style.transition = ''
      sheet.style.transform = ''
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = ''
      backdropRef.current.style.background = ''
    }
    closingRef.current = true
    setClosing(true)
    closeTimer.current = setTimeout(() => {
      if (!mountedRef.current) return
      closingRef.current = false
      setClosing(false)
      onCloseRef.current()
      previousFocus.current?.focus()
    }, 240)
  }

  // Solo se arrastra desde la pestañita de arriba; el contenido hace scroll normal.
  function pointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || closingRef.current) return
    drag.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastTime: e.timeStamp, velocity: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const sheet = sheetRef.current
    if (!state || !sheet || state.id !== e.pointerId) return
    const dy = e.clientY - state.startY
    dragged.current = true
    const dt = e.timeStamp - state.lastTime
    if (dt > 0) state.velocity = (e.clientY - state.lastY) / dt
    state.lastY = e.clientY
    state.lastTime = e.timeStamp
    const y = dy >= 0 ? dy : dy * 0.2
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      sheet.style.animation = 'none'
      sheet.style.transition = 'none'
      sheet.style.transform = `translateY(${y}px)`
      const progress = Math.max(0, Math.min(1, y / sheet.clientHeight))
      if (backdropRef.current) backdropRef.current.style.background = `oklch(0.26 0.022 50 / ${0.5 * (1 - progress)})`
    })
  }

  function pointerEnd(e: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const sheet = sheetRef.current
    if (!state || !sheet || state.id !== e.pointerId) return
    drag.current = null
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    const dy = Math.max(0, e.clientY - state.startY)
    // Velocidad del último tramo; si el dedo se detuvo antes de soltar, no cuenta como flick.
    const velocity = e.timeStamp - state.lastTime > 80 ? 0 : Math.max(0, state.velocity)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduceMotion ? 100 : Math.max(160, Math.min(260, 260 - velocity * 100))
    sheet.style.transition = `transform ${duration}ms cubic-bezier(0.32,0.72,0,1)`
    if (dy > 100 || (velocity > 0.5 && dy > 40)) {
      sheet.style.transform = 'translateY(100%)'
      if (backdropRef.current) {
        backdropRef.current.style.transition = `background ${duration}ms linear`
        backdropRef.current.style.background = 'oklch(0.26 0.022 50 / 0)'
      }
      let completed = false
      closingRef.current = true
      const done = (event?: TransitionEvent) => {
        if (event && (event.target !== sheet || event.propertyName !== 'transform')) return
        if (completed) return
        completed = true
        if (closeTimer.current) clearTimeout(closeTimer.current)
        sheet.removeEventListener('transitionend', done)
        if (!mountedRef.current) return
        closingRef.current = false
        setClosing(false)
        onCloseRef.current()
        previousFocus.current?.focus()
      }
      sheet.addEventListener('transitionend', done as EventListener)
      closeTimer.current = setTimeout(done, duration + 50)
    } else {
      sheet.style.transition = reduceMotion ? 'transform 100ms linear' : 'transform 250ms cubic-bezier(0.32,0.72,0,1)'
      sheet.style.transform = 'translateY(0)'
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'background 250ms ease'
        backdropRef.current.style.background = ''
      }
      if (snapTimer.current) clearTimeout(snapTimer.current)
      snapTimer.current = setTimeout(() => {
        if (!mountedRef.current) return
        sheet.style.animation = 'none'
        sheet.style.transition = ''
        sheet.style.transform = 'translateY(0)'
        if (backdropRef.current) { backdropRef.current.style.transition = ''; backdropRef.current.style.background = '' }
      }, reduceMotion ? 100 : 260)
    }
    setTimeout(() => { dragged.current = false }, 0)
  }

  if (!open && !closing) return null

  // Portal a body: en iOS un contenedor con scroll propio crea su propia capa y la barra inferior tapaba el sheet.
  return createPortal(
    <div ref={backdropRef} className={styles.backdrop} onClick={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); return } if (e.target === e.currentTarget) handleClose() }} role="dialog" aria-modal="true" aria-label={label}>
      <div ref={sheetRef} className={`${styles.sheet} ${closing ? styles.closing : ''}`} tabIndex={-1}>
        <div className={styles.grab} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}><div className={styles.handle} aria-hidden="true" /></div>
        <div className={`${styles.body} ${footer ? styles.withFooter : ''}`}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  , document.body)
}
