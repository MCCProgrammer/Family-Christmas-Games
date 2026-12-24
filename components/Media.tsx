import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Camera, Clapperboard, Heart, Play, Trash2, Video, X } from 'lucide-react'
import { clock, isSolo } from '../game'
import { Badge, Heading } from './Common'
import { camName } from './Dashcam'
import { Photo } from './Photos'
import { Timer } from './PlayGame'
import type { Session } from '../useRoom'

function Recorder({ upload }: { upload: (video: Blob) => void }) {
  const [active, setActive] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const mounted = useRef(false)
  const current = useRef<MediaRecorder | null>(null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const r = current.current
      if (r) {
        r.onstop = null
        r.stream.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])
  async function start() {
    setError('')
    setPending(true)
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 960, height: 540 },
        audio: true,
      })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const r = new MediaRecorder(stream, { videoBitsPerSecond: 2000000 })
      const parts: Blob[] = []
      current.current = r
      r.ondataavailable = (e) => parts.push(e.data)
      const stop = window.setTimeout(() => {
        if (r.state === 'recording') r.stop()
      }, 120000)
      r.onstop = () => {
        clearTimeout(stop)
        r.stream.getTracks().forEach((t) => t.stop())
        setActive(false)
        current.current = null
        upload(new Blob(parts, { type: r.mimeType }))
      }
      r.start()
      setActive(true)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      setError('Verifica as permissões da câmara e do microfone.')
    } finally {
      setPending(false)
    }
  }
  if (active)
    return createPortal(
      <div className="recording">
        <video
          ref={(el) => {
            if (el && current.current && el.srcObject !== current.current.stream)
              el.srcObject = current.current.stream
          }}
          playsInline
          muted
          autoPlay
        />
        <button
          className="primary"
          onClick={() => {
            if (current.current?.state === 'recording') current.current.stop()
          }}
        >
          <Camera />A gravar · Parar e analisar
        </button>
      </div>,
      document.body,
    )
  return (
    <>
      <button className="soft" disabled={pending} onClick={start}>
        <Camera />
        {pending ? 'A abrir câmara…' : 'Gravar neste dispositivo'}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}

export function Media({ session }: { session: Session }) {
  const { room: s, send, link, token } = session
  const visible = link.role === 'guest' || s.view === 'media'
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function upload(video: Blob) {
    if (video.size > 150 * 1024 * 1024) return setMessage('Escolhe um vídeo até 150 MB.')
    setBusy(true)
    setMessage('A procurar o momento mais barulhento…')
    try {
      const res = await fetch('/video', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        body: video,
      })
      setMessage(await res.text())
    } catch {
      setMessage('A ligação falhou. Tenta novamente.')
    } finally {
      setBusy(false)
    }
  }
  const guest = link.role === 'guest'
  return (
    <div hidden={!visible}>
      <Heading title="Momentos" />
      <section className="panel stack">
        <div className="line">
          <Clapperboard />
          <h3>Replay da festa</h3>
        </div>
        {!token ? (
          <p>
            Para gravar e analisar vídeos, abre a sala local com <code>npm start</code> no computador.
          </p>
        ) : (
          <>
            <p>
              Com o acordo de todos, grava um vídeo com som. O computador recorta até 8 segundos em torno
              do pico de volume. Envia até 5 min e 150 MB. A gravação no navegador para ao fim de 2 min.
            </p>
            {!busy && (
              <div className="line wrap">
                <label className="btn primary">
                  <Video />
                  Escolher vídeo
                  <input
                    className="file"
                    type="file"
                    accept="video/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) upload(f)
                      e.target.value = ''
                    }}
                  />
                </label>
                {navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' ? (
                  <Recorder upload={upload} />
                ) : (
                  <label className="btn soft">
                    <Camera />
                    Gravar vídeo
                    <input
                      className="file"
                      type="file"
                      accept="video/*"
                      capture="environment"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) upload(f)
                        e.target.value = ''
                      }}
                    />
                  </label>
                )}
              </div>
            )}
            {message && <b role="status">{message}</b>}
            <small>
              Os últimos 12 replays ficam na sala até encerrares o servidor. O nível em dBFS é relativo
              ao microfone de cada gravação.
            </small>
          </>
        )}
      </section>
      <div className="grid two clips">
        {[...s.clips]
          .sort((a, b) => b.db - a.db)
          .map((clip, i) => (
            <article className="panel stack" key={clip.id}>
              {visible && <video src={'/clips/' + clip.id} controls playsInline preload="metadata" />}
              <b>
                {clip.camera ? 'CAM ' + String(clip.camera).padStart(2, '0') + ' · ' : ''}
                {clip.audio === false
                  ? 'Sem som'
                  : (i === 0 ? 'Maior pico · ' : '') + clip.db + ' dBFS · ' + clock(clip.peak * 1000)}
              </b>
              <div>{clip.game}</div>
              {!guest && (
                <div className="row wrap">
                  <button className="primary" onClick={() => send({ type: 'replay', id: clip.id })}>
                    <Play />
                    Replay na TV
                  </button>
                  <button
                    className="soft"
                    onClick={() => send({ type: 'replay', id: clip.id, slow: true })}
                  >
                    Câmara lenta · 0,5×
                  </button>
                  <button
                    className="icon"
                    aria-label="Apagar replay"
                    onClick={() => {
                      if (confirm('Apagar este replay?')) send({ type: 'deleteClip', id: clip.id })
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            </article>
          ))}
      </div>
    </div>
  )
}
export function Guest({ session }: { session: Session }) {
  const { room: s, send, offset } = session
  const game = s.games.find((g) => g.id === s.round?.game)
  const duel = s.round?.duel
  return (
    <>
      <Heading title={game?.name || (isSolo(s) ? 'Apoia a tua família' : 'Apoia a tua equipa')} />
      {duel && game?.type === 'time-based' && <Timer duel={duel} offset={offset} />}
      {!s.teams.length && <p>À espera dos jogadores…</p>}
      <div className="grid two">
        {s.teams.map((t) => (
          <article key={t.id} className="panel stack">
            <div className="line">
              <Badge team={t} />
              <h3>
                {t.name} · {t.points} pts
              </h3>
            </div>
            {duel && t.id in duel.values && (
              <b>{game?.type === 'time-based' ? clock(duel.values[t.id]) : duel.values[t.id]}</b>
            )}
            <div className="line wrap">
              <button className="primary" onClick={() => send({ type: 'cheer', id: t.id })}>
                <Heart />
                Apoiar
              </button>
              <Photo team={t} send={send} />
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
export function Replay({ session }: { session: Session }) {
  const { room: s, send, link } = session
  const replay = s.replay!
  const display = link.role === 'tv' && (!session.screen || session.receiver)
  const finish = replay.finish
  const angles = finish
    ? s.clips.filter((c) => c.camera && c.at === finish).sort((a, b) => a.camera! - b.camera!)
    : []
  const area = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const close = () => send({ type: 'closeReplay' })
  const videos = () => Array.from(area.current?.querySelectorAll('video') || [])
  const speed = replay.slow ? 0.5 : 1
  useEffect(() => {
    for (const video of videos()) video.playbackRate = speed
  }, [speed, display])
  useEffect(() => {
    if (!finish || !display) return
    // Never leave the TV on a broken or stalled automatic replay.
    const timeout = setTimeout(close, 18000)
    return () => clearTimeout(timeout)
  }, [finish, display])
  function advance() {
    const players = videos().filter((v) => !v.error)
    if (players.every((v) => v.ended)) return close()
    if (started.current || players.some((v) => v.seeking || v.readyState < 3)) return
    started.current = true
    for (const v of players) void v.play().catch(() => close())
  }
  return (
    <div ref={area} className="overlay stack replay" role="dialog" aria-modal="true" aria-label="Replay">
      {display && finish ? (
        <>
          <div className="row live-title">
            <span className="line">
              <Clapperboard /> Replay da chegada
            </span>
            <span>{replay.slow ? 'Câmara lenta · 0,5×' : 'Normal · 1×'}</span>
          </div>
          <div className={'feeds size-' + angles.length}>
            {angles.map((c) => (
              <div className="feed" key={c.id}>
                <video
                  muted
                  playsInline
                  preload="auto"
                  src={'/clips/' + c.id}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget
                    v.playbackRate = speed
                    v.currentTime = Math.max(0, v.duration - 5)
                  }}
                  onCanPlay={advance}
                  onSeeked={advance}
                  onEnded={advance}
                  onError={advance}
                />
                <strong>
                  {camName(c.camera!)} {c.name}
                </strong>
              </div>
            ))}
          </div>
        </>
      ) : display ? (
        <video
          playsInline
          controls
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            v.playbackRate = speed
            // A TV tab opened by the controller may have no user gesture for audio.
            void v.play().catch((error) => {
              if (error.name !== 'NotAllowedError' || !v.isConnected) return
              v.muted = true
              void v.play().catch(() => {})
            })
          }}
          src={'/clips/' + replay.id}
          onEnded={close}
          onError={close}
        />
      ) : (
        <>
          <Clapperboard size={50} />
          <h2>{finish ? 'Replay da chegada' : 'Replay na TV'}</h2>
          {finish && <b>{angles.length === 1 ? '1 ângulo' : angles.length + ' ângulos'} · Sem som</b>}
        </>
      )}
      {(!display || !finish) && (
        <div className="actions">
          <button
            className="pill"
            aria-pressed={!!replay.slow}
            onClick={() => send({ type: 'speed', slow: true })}
          >
            Câmara lenta · 0,5×
          </button>
          <button
            className="pill"
            aria-pressed={!replay.slow}
            onClick={() => send({ type: 'speed', slow: false })}
          >
            Normal · 1×
          </button>
          <button className="soft" onClick={close}>
            <X />
            Fechar replay
          </button>
        </div>
      )}
    </div>
  )
}
