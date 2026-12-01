import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { parseTableQr } from '../lib/qr'

type JsQr = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null

export default function ScanScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const detectedRef = useRef(false)
  const [detected, setDetected] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  const [cameraReady, setCameraReady] = useState(false)
  const invalidQr = new URLSearchParams(location.search).get('invalid') === '1'

  useEffect(() => {
    let active = true
    let frame = 0
    let detector: BarcodeDetector | null = null
    let jsqr: JsQr | null = null
    let loadingFallback = false
    let canvas: HTMLCanvasElement | null = null
    let lastDecode = 0
    let navigateTimer = 0
    const video = videoRef.current
    const stop = () => {
      cancelAnimationFrame(frame)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    const handleValue = (value: string) => {
      if (!active || detectedRef.current) return
      const token = parseTableQr(value)
      if (!token) {
        setMessage('Este código no es de una mesa')
        return
      }
      detectedRef.current = true
      setDetected(true)
      stop()
      navigateTimer = window.setTimeout(() => navigate(`/t/${token}`, { replace: true }), 1050)
    }
    async function start() {
      setError('')
      setCameraReady(false)
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        setError('Para entrar, escanea el código QR de la mesa con la cámara de tu teléfono.')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return }
        streamRef.current = stream
        if (!video) return
        video.srcObject = stream
        await video.play()
        setCameraReady(true)
        if ('BarcodeDetector' in window) {
          try { detector = new BarcodeDetector({ formats: ['qr_code'] }) } catch { detector = null }
        }
        const scan = async () => {
          if (!active || !video.videoWidth) { frame = requestAnimationFrame(scan); return }
          try {
            if (detector) {
              const codes = await detector.detect(video)
              if (codes[0]?.rawValue) handleValue(codes[0].rawValue)
            } else {
              if (!jsqr && !loadingFallback) {
                loadingFallback = true
                import('jsqr').then((mod) => { jsqr = mod.default; loadingFallback = false }).catch(() => { setError('No se pudo iniciar el escáner. Escanea el QR de la mesa con la cámara de tu teléfono.'); loadingFallback = false })
              }
              if (jsqr && performance.now() - lastDecode >= 180) {
                lastDecode = performance.now()
                canvas ??= document.createElement('canvas')
                const scale = Math.min(1, 640 / video.videoWidth)
                canvas.width = Math.round(video.videoWidth * scale)
                canvas.height = Math.round(video.videoHeight * scale)
                const context = canvas.getContext('2d', { willReadFrequently: true })
                if (context) {
                  context.drawImage(video, 0, 0, canvas.width, canvas.height)
                  const code = jsqr(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
                  if (code?.data) handleValue(code.data)
                }
              }
            }
          } catch { /* Keep scanning while a frame is temporarily unavailable. */ }
          if (active && !detectedRef.current) frame = requestAnimationFrame(scan)
        }
        frame = requestAnimationFrame(scan)
      } catch {
        setError('No pudimos acceder a la cámara. Escanea el código QR de la mesa con la cámara de tu teléfono.')
      }
    }
    void start()
    return () => { active = false; stop(); window.clearTimeout(navigateTimer) }
  }, [navigate, retry])

  useEffect(() => {
    if (invalidQr) {
      setMessage('Este código QR no es válido o ya venció.')
      navigate('/scan', { replace: true })
    }
  }, [invalidQr, navigate])

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), message === 'Este código QR no es válido o ya venció.' ? 4000 : 2200)
    return () => window.clearTimeout(timer)
  }, [message])

  const corners = [
    { top: -2, left: -2, borderTop: '4px solid', borderLeft: '4px solid', borderRadius: '18px 0 0 0' },
    { top: -2, right: -2, borderTop: '4px solid', borderRight: '4px solid', borderRadius: '0 18px 0 0' },
    { bottom: -2, left: -2, borderBottom: '4px solid', borderLeft: '4px solid', borderRadius: '0 0 0 18px' },
    { bottom: -2, right: -2, borderBottom: '4px solid', borderRight: '4px solid', borderRadius: '0 0 18px 0' },
  ]
  return <div style={{ minHeight: '100dvh', position: 'relative', background: '#0c0908', overflow: 'hidden', color: '#fff' }}>
    <video ref={videoRef} muted playsInline aria-label="Vista de la cámara" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(8,5,4,0.55)' }} />
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', zIndex: 1 }}>
      <div style={{ padding: 'calc(var(--safe-top) + 6px) 18px 0', fontWeight: 700, fontSize: 15 }}>Escanear mesa</div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ position: 'relative', width: 232, height: 232 }}>
          {corners.map((style, i) => <div key={i} style={{ position: 'absolute', width: 44, height: 44, color: detected ? 'var(--green)' : '#fff', ...style }} />)}
          {!detected && cameraReady && <div style={{ position: 'absolute', left: 8, right: 8, height: 3, borderRadius: 2, background: '#fff', boxShadow: '0 0 14px 2px rgba(255,255,255,.6)', animation: 'scanline 2.4s ease-in-out infinite' }} />}
          {detected && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 52, color: 'var(--green)' }}>✓</div>}
        </div>
        <div style={{ marginTop: 26, textAlign: 'center', minHeight: 48 }}>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{detected ? '¡Mesa detectada!' : error ? 'Cámara no disponible' : 'Apunta a tu código'}</div>
          <div style={{ fontSize: 13.5, opacity: .8, marginTop: 5 }}>{detected ? 'Abriendo el menú…' : message || error || 'Centra el código QR de la mesa en el recuadro'}</div>
          {error && <button onClick={() => setRetry((n) => n + 1)} style={{ marginTop: 16, padding: '12px 24px', borderRadius: 12, background: 'var(--brand)', color: '#fff', border: 'none', fontFamily: 'inherit', fontWeight: 700, cursor: 'pointer' }}>Reintentar</button>}
        </div>
      </div>
      <div style={{ padding: '0 24px calc(var(--safe-bot) + 18px)', textAlign: 'center', opacity: .8 }}>Necesitas el código QR de tu mesa</div>
    </div>
  </div>
}
