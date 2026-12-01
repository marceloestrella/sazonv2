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
  const drag = useRef<{ startY: number; lastY: number; lastTime: number; velocity: number } | null>(null)
  const grabPointer = useRef<number | null>(null)
  const mouse = useRef<{ id: number; x: number; y: number; target: EventTarget; decision: 'undecided' | 'drag' | 'scroll' } | null>(null)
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

  // Se arrastra desde la pestañita o desde cualquier parte del sheet, salvo que el contenido pueda hacer scroll hacia arriba.
  function beginDrag(y: number, t: number) {
    drag.current = { startY: y, lastY: y, lastTime: t, velocity: 0 }
  }

  function moveDrag(clientY: number, t: number) {
    const state = drag.current
    const sheet = sheetRef.current
    if (!state || !sheet) return
    const dy = clientY - state.startY
    dragged.current = true
    const dt = t - state.lastTime
    if (dt > 0) state.velocity = (clientY - state.lastY) / dt
    state.lastY = clientY
    state.lastTime = t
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

  function endDrag(clientY: number, t: number) {
    const state = drag.current
    const sheet = sheetRef.current
    if (!state || !sheet) return
    drag.current = null
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    const dy = Math.max(0, clientY - state.startY)
    // Velocidad del último tramo; si el dedo se detuvo antes de soltar, no cuenta como flick.
    const velocity = t - state.lastTime > 80 ? 0 : Math.max(0, state.velocity)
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

  // Un gesto vertical hacia abajo arrastra el sheet solo si ningún contenedor con scroll entre el objetivo y el sheet está desplazado.
  function claimsDrag(target: EventTarget | null, dx: number, dy: number) {
    const sheet = sheetRef.current
    if (!sheet || !(target instanceof Element) || dy <= 0 || dy <= Math.abs(dx)) return false
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return false
    for (let el: Element | null = target; el && el !== sheet; el = el.parentElement) {
      if (el.scrollTop <= 0) continue
      const overflow = getComputedStyle(el).overflowY
      if ((overflow === 'auto' || overflow === 'scroll') && el.scrollHeight > el.clientHeight) return false
    }
    return true
  }

  // Pestañita: pointer events con captura.
  function grabDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || closingRef.current) return
    grabPointer.current = e.pointerId
    beginDrag(e.clientY, e.timeStamp)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function grabMove(e: PointerEvent<HTMLDivElement>) {
    if (grabPointer.current === e.pointerId) moveDrag(e.clientY, e.timeStamp)
  }

  function grabEnd(e: PointerEvent<HTMLDivElement>) {
    if (grabPointer.current !== e.pointerId) return
    grabPointer.current = null
    endDrag(e.clientY, e.timeStamp)
  }

  // Mouse sobre el cuerpo: la decisión se difiere hasta que el movimiento sea suficiente.
  function sheetDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || e.button !== 0 || closingRef.current) return
    if ((e.target as Element).closest(`.${styles.grab}`)) return
    mouse.current = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target, decision: 'undecided' }
  }

  function sheetMove(e: PointerEvent<HTMLDivElement>) {
    const m = mouse.current
    if (!m || m.id !== e.pointerId || m.decision === 'scroll') return
    if (m.decision === 'undecided') {
      const dx = e.clientX - m.x
      const dy = e.clientY - m.y
      if (Math.hypot(dx, dy) < 6) return
      if (!claimsDrag(m.target, dx, dy)) { m.decision = 'scroll'; return }
      m.decision = 'drag'
      window.getSelection()?.removeAllRanges()
      e.currentTarget.setPointerCapture(e.pointerId)
      beginDrag(m.y, e.timeStamp)
    }
    moveDrag(e.clientY, e.timeStamp)
  }

  function sheetEnd(e: PointerEvent<HTMLDivElement>) {
    const m = mouse.current
    if (!m || m.id !== e.pointerId) return
    mouse.current = null
    if (m.decision === 'drag') endDrag(e.clientY, e.timeStamp)
  }

  // Touch sobre el cuerpo: solo touchmove.preventDefault() puede reclamar el gesto antes del scroll nativo.
  useEffect(() => {
    const sheet = sheetRef.current
    if (!sheet) return
    let touch: { x: number; y: number; lastY: number; target: EventTarget | null; decision: 'undecided' | 'drag' | 'scroll' } | null = null
    const onStart = (e: TouchEvent) => {
      touch = null
      if (e.touches.length !== 1 || closingRef.current) return
      if ((e.target as Element).closest(`.${styles.grab}`)) return
      const t = e.touches[0]
      touch = { x: t.clientX, y: t.clientY, lastY: t.clientY, target: e.target, decision: 'undecided' }
    }
    const onMove = (e: TouchEvent) => {
      if (!touch || touch.decision === 'scroll') return
      if (e.touches.length !== 1) { touch = null; return }
      const t = e.touches[0]
      if (touch.decision === 'undecided') {
        const dx = t.clientX - touch.x
        const dy = t.clientY - touch.y
        if (Math.hypot(dx, dy) < 6) return
        if (!claimsDrag(touch.target, dx, dy)) { touch.decision = 'scroll'; return }
        touch.decision = 'drag'
        beginDrag(touch.y, e.timeStamp)
      }
      if (e.cancelable) e.preventDefault()
      touch.lastY = t.clientY
      moveDrag(t.clientY, e.timeStamp)
    }
    const onEnd = (e: TouchEvent) => {
      const state = touch
      touch = null
      if (state?.decision !== 'drag') return
      endDrag(e.type === 'touchend' ? (e.changedTouches[0]?.clientY ?? state.lastY) : state.lastY, e.timeStamp)
    }
    sheet.addEventListener('touchstart', onStart, { passive: true })
    sheet.addEventListener('touchmove', onMove, { passive: false })
    sheet.addEventListener('touchend', onEnd)
    sheet.addEventListener('touchcancel', onEnd)
    return () => {
      sheet.removeEventListener('touchstart', onStart)
      sheet.removeEventListener('touchmove', onMove)
      sheet.removeEventListener('touchend', onEnd)
      sheet.removeEventListener('touchcancel', onEnd)
    }
  }, [open, closing])

  if (!open && !closing) return null

  // Portal a body: en iOS un contenedor con scroll propio crea su propia capa y la barra inferior tapaba el sheet.
  return createPortal(
    <div ref={backdropRef} className={styles.backdrop} onClick={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); return } if (e.target === e.currentTarget) handleClose() }} role="dialog" aria-modal="true" aria-label={label}>
      <div ref={sheetRef} className={`${styles.sheet} ${closing ? styles.closing : ''}`} tabIndex={-1} onPointerDown={sheetDown} onPointerMove={sheetMove} onPointerUp={sheetEnd} onPointerCancel={sheetEnd} onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation() } }}>
        <div className={styles.grab} onPointerDown={grabDown} onPointerMove={grabMove} onPointerUp={grabEnd} onPointerCancel={grabEnd}><div className={styles.handle} aria-hidden="true" /></div>
        <div className={`${styles.body} ${footer ? styles.withFooter : ''}`}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  , document.body)
}
