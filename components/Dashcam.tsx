import { useState, useRef, useEffect } from 'react'
import { Camera, Video, Square, Snowflake } from 'lucide-react'
import type { Session } from '../useRoom'
import { monitorAudio, signal } from '../rtc'

export const camName = (id: number) => 'CAM ' + String(id).padStart(2, '0')

export default function Dashcam({ session }: { session: Session }) {
  const { studio, direct, subscribe } = session
  const [name, setName] = useState('')
  const [front, setFront] = useState(false)
  const [audio, setAudio] = useState(false)
  const [id, setId] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [active, setActive] = useState(false)
  const [locked, setLocked] = useState(false)
  const local = useRef<MediaStream | null>(null)
  const peer = useRef<RTCPeerConnection | null>(null)
  const player = useRef<HTMLVideoElement>(null)
  const monitor = useRef<(() => void) | undefined>(undefined)
  const mounted = useRef(false)
  const ready = studio.cameras.find((c) => c.id === id)?.ready
  function stop() {
    direct({ type: 'leaveCamera' })
    peer.current?.close()
    peer.current = null
    monitor.current?.()
    monitor.current = undefined
    local.current?.getTracks().forEach((t) => t.stop())
    local.current = null
    if (player.current) player.current.srcObject = null
    setActive(false)
    setId(0)
  }
  useEffect(() => {
    mounted.current = true
    const unsub = subscribe((event) => {
      if (event.type === 'error' || event.type === 'released') {
        stop()
        setMessage(event.type === 'error' ? event.message : 'O apresentador desligou esta câmara.')
      }
      if (event.type === 'offline') {
        peer.current?.close()
        peer.current = null
      }
      if (event.type === 'source' && local.current) {
        const id = event.id
        setId(id)
        peer.current?.close()
        const pc = new RTCPeerConnection({ iceServers: [] })
        peer.current = pc
        const stream = local.current
        for (const track of stream.getTracks()) pc.addTrack(track, stream)
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed' && peer.current === pc) direct({ type: 'retry', id })
        }
        signal(pc, id, direct, true).catch(() => {
          if (pc === peer.current) setMessage('Falha de ligação. Tenta voltar a ligar.')
        })
      }
      if (event.type === 'signal' && peer.current) {
        const pc = peer.current
        pc.setRemoteDescription(event.description).catch(() => {
          if (pc === peer.current) direct({ type: 'retry', id: event.id })
        })
      }
    })
    const exit = () => stop()
    window.addEventListener('pagehide', exit)
    return () => {
      mounted.current = false
      unsub()
      window.removeEventListener('pagehide', exit)
      stop()
    }
  }, [direct, subscribe])
  useEffect(() => {
    if (!active) return
    let lock: WakeLockSentinel | undefined,
      disposed = false
    async function keepOn() {
      if (document.hidden || !navigator.wakeLock) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (disposed) {
          await next.release()
          return
        }
        lock = next
        setLocked(true)
        next.addEventListener('release', () => {
          if (lock === next) setLocked(false)
        })
      } catch {
        setLocked(false)
      }
    }
    void keepOn()
    document.addEventListener('visibilitychange', keepOn)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', keepOn)
      void lock?.release()
    }
  }, [active])
  async function start() {
    setBusy(true)
    setMessage('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: front ? 'user' : 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 24, max: 30 },
        },
        audio: audio ? { autoGainControl: false, echoCancellation: false } : false,
      })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      local.current = stream
      stream.getVideoTracks()[0].onended = () => {
        stop()
        setMessage('Câmara interrompida. Volta a iniciar para continuar.')
      }
      if (audio) monitor.current = monitorAudio(stream, direct)
      player.current!.srcObject = stream
      setActive(true)
      direct({ type: 'register', name, audio })
    } catch {
      stop()
      setMessage(
        'Não consegui abrir a câmara. Verifica as permissões e fecha outras aplicações que a estejam a usar.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="camera-page">
      <div className="stack">
        <div className="row">
          <span className="line">
            <Snowflake /> Natal em Família
          </span>
          <strong>{id ? camName(id) : 'Dashcam'}</strong>
        </div>
        <video hidden={!active} playsInline muted autoPlay ref={player} />
        {active ? (
          <>
            <h2>{ready ? 'Em direto' : studio.screen ? 'A ligar à TV…' : 'À espera do ecrã da TV'}</h2>
            <div>
              {name} · {audio ? 'Som ligado' : 'Sem som'} ·{' '}
              {locked ? 'Ecrã ativo' : 'Mantém o ecrã ligado'}
            </div>
            <p>
              Mantém esta página aberta. O computador pode mostrar o direto e guardar fotos e replays.
            </p>
            {!ready && !!id && studio.screen && (
              <button className="soft" onClick={() => direct({ type: 'retry', id })}>
                Voltar a ligar
              </button>
            )}
            <button className="primary" onClick={stop}>
              <Square />
              Desligar câmara
            </button>
          </>
        ) : (
          <>
            <Camera size={48} />
            <h1>O teu ângulo</h1>
            <p>
              Coloca o telemóvel na horizontal e liga-o à corrente. Confirma que todos aceitam aparecer
              na TV, nas fotos e nos replays partilhados com a sala.
            </p>
            <input
              placeholder="Local (ex. junto à árvore)"
              maxLength={22}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="line">
              {['Traseira', 'Frontal'].map((side, i) => (
                <button
                  key={side}
                  className="pill"
                  aria-pressed={front === !!i}
                  onClick={() => setFront(!!i)}
                >
                  {side}
                </button>
              ))}
            </div>
            <label className="line">
              <input type="checkbox" checked={audio} onChange={(e) => setAudio(e.target.checked)} />
              Microfone para replays e deteção de picos
            </label>
            <p>
              O Mac mantém até 32 segundos em memória por câmara. Só os excertos guardados ficam
              disponíveis na sala.
            </p>
            {navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection ? (
              <button className="primary" disabled={busy} onClick={start}>
                <Video />
                {busy ? 'A abrir…' : 'Iniciar direto'}
              </button>
            ) : (
              <p>Abre o QR no Safari ou Chrome com HTTPS de confiança.</p>
            )}
          </>
        )}
        {message && <p role="alert">{message}</p>}
      </div>
    </div>
  )
}
