import { useState, useRef, useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Radio, VideoOff } from 'lucide-react'
import type { Session } from '../useRoom'
import { rolling, signal } from '../rtc'
import { camName } from './Dashcam'
import { Timer } from './PlayGame'
import { clock } from '../game'

type Feed = {
  pc: RTCPeerConnection
  stream?: MediaStream
  buffer?: ReturnType<typeof rolling>
  retry?: number
}

function close(feed?: Feed) {
  clearTimeout(feed?.retry)
  feed?.buffer?.close()
  feed?.pc.close()
}
export default function Live({ session }: { session: Session }) {
  const { studio, receiver, subscribe, direct, room, send, offset } = session
  const feeds = useRef(new Map<number, Feed>())
  const elements = useRef(new Map<number, HTMLVideoElement>())
  const [, refresh] = useState(0)
  const [index, setIndex] = useState(0)
  const [count, setCount] = useState(3)
  const { layout, cameras, focus, shot } = studio
  const ids = cameras.map((c) => c.id)
  const key = ids.join(',')
  useEffect(() => {
    if (!receiver) return
    const streams = feeds.current
    const unsub = subscribe(async (event) => {
      if (event.type === 'saveAngle') {
        const buffer = streams.get(event.id)?.buffer
        if (buffer) await buffer.save(event.ticket).catch(() => {})
        else
          await fetch('/angle', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + event.ticket },
          }).catch(() => {})
      }
      if (event.type !== 'signal' || event.description.type !== 'offer') return
      const id = event.id
      close(streams.get(id))
      const pc = new RTCPeerConnection({ iceServers: [] })
      const feed: Feed = { pc }
      streams.set(id, feed)
      function retry() {
        if (streams.get(id) === feed) direct({ type: 'retry', id })
      }
      feed.retry = window.setTimeout(retry, 12000)
      pc.onconnectionstatechange = () => {
        if (streams.get(id) !== feed) return
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          clearTimeout(feed.retry)
          feed.retry = window.setTimeout(retry, 2800)
        }
        if (pc.connectionState === 'connected' && feed.stream) clearTimeout(feed.retry)
      }
      pc.ontrack = ({ streams: [stream], track }) => {
        if (track.kind !== 'video') return
        const connected = () => {
          if (streams.get(id) !== feed || feed.stream) return
          clearTimeout(feed.retry)
          feed.stream = stream
          try {
            feed.buffer = rolling(stream)
          } catch {
            /* Live view still works without MediaRecorder. */
          }
          direct({ type: 'ready', id })
          refresh((x) => x + 1)
        }
        track.onunmute = connected
        if (!track.muted) connected()
      }
      try {
        await pc.setRemoteDescription(event.description)
        await signal(pc, id, direct, false)
      } catch {
        clearTimeout(feed.retry)
        feed.retry = window.setTimeout(retry, 1500)
      }
    })
    return () => {
      unsub()
      for (const f of streams.values()) close(f)
      streams.clear()
    }
  }, [receiver, subscribe, direct])
  useEffect(() => {
    for (const [id, f] of feeds.current)
      if (!ids.includes(id)) {
        close(f)
        feeds.current.delete(id)
      }
  }, [key])
  useEffect(() => {
    setIndex(0)
    if (layout !== 'rotate') return
    const timer = setInterval(() => setIndex((x) => x + 1), 10000)
    return () => clearInterval(timer)
  }, [layout, key])
  useEffect(() => {
    if (!shot || !receiver) return
    const timer = setInterval(() => {
      const remaining = shot.at - Date.now() - offset
      setCount(Math.max(0, Math.ceil(remaining / 1000)))
      if (remaining > 0) return
      clearInterval(timer)
      const video = elements.current.get(shot.camera)
      if (!video?.videoWidth) return
      const canvas = document.createElement('canvas')
      canvas.width = 480
      canvas.height = 360
      const scale = Math.min(480 / video.videoWidth, 360 / video.videoHeight)
      const w = video.videoWidth * scale,
        h = video.videoHeight * scale
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#103f36'
      ctx.fillRect(0, 0, 480, 360)
      ctx.drawImage(video, (480 - w) / 2, (360 - h) / 2, w, h)
      send({ type: 'photo', team: shot.team, photo: canvas.toDataURL('image/jpeg', 0.76) })
    }, 80)
    return () => {
      clearInterval(timer)
      setCount(3)
    }
  }, [shot?.at, receiver])

  if (!receiver) return null
  const active = ids.filter((id) => cameras.some((c) => c.id === id && c.ready))
  const chosen = shot
    ? [shot.camera]
    : layout === 'grid'
      ? ids
      : layout === 'pair'
        ? ids.slice(0, 2)
        : layout === 'rotate'
          ? [active[index % active.length] || ids[0]]
          : [focus]
  const duel = room.round?.duel
  const game = room.games.find((g) => g.id === room.round?.game)
  const timed = game?.type === 'time-based'
  const showInvite = layout === 'invite' && !shot
  const { link } = session
  const ip = new URLSearchParams(location.search).get('tv')
  const address = ip && link.addresses?.includes(ip) ? ip : link.addresses?.[0]
  const visible = !!shot || showInvite || (layout !== 'off' && ids.length > 0)
  return (
    <div hidden={!visible} className="live-tv">
      <div className="row live-title">
        <span className="line">
          <Radio /> {shot ? 'Foto de equipa' : game?.name || 'Natal em Família'}
        </span>
        {duel && timed ? <Timer duel={duel} offset={offset} /> : <span>{active.length} em direto</span>}
      </div>
      {showInvite && (
        <div className="invite">
          <div className="stack">
            <h1>Ligar dashcam</h1>
            <p>Usa um telemóvel com o certificado da sala e toca em «Iniciar direto».</p>
            {cameras.map((c) => (
              <b key={c.id}>
                {camName(c.id)} · {c.name || 'Câmara'} · {c.ready ? 'Em direto' : 'A ligar…'}
              </b>
            ))}
          </div>
          {address && link.cameraPort && link.tokens ? (
            <QRCodeSVG
              value={'https://' + address + ':' + link.cameraPort + '/#entrar=' + link.tokens.camera}
              level="M"
              marginSize={4}
            />
          ) : (
            <p>Verifica o HTTPS no Mac.</p>
          )}
        </div>
      )}
      <div hidden={showInvite} className={'feeds size-' + chosen.length}>
        {cameras.map((c) => {
          const stream = feeds.current.get(c.id)?.stream
          return (
            <div hidden={!chosen.includes(c.id)} className="feed" key={c.id}>
              <video
                muted
                playsInline
                autoPlay
                ref={(el) => {
                  if (el) {
                    elements.current.set(c.id, el)
                    if (stream && el.srcObject !== stream) el.srcObject = stream
                  } else elements.current.delete(c.id)
                }}
              />
              {(!stream || !c.ready) && (
                <div className="waiting">
                  <VideoOff /> A ligar…
                </div>
              )}
              <strong>
                <i />
                {camName(c.id)} {c.name && ' · ' + c.name}
              </strong>
            </div>
          )
        })}
      </div>
      {shot ? (
        <div className="photo-count">{count || '📸'}</div>
      ) : duel ? (
        <div className="row live-score">
          {duel.teams.map((id) => (
            <b key={id}>
              {room.teams.find((t) => t.id === id)?.name} ·{' '}
              {timed
                ? id in duel.values
                  ? clock(duel.values[id])
                  : duel.started === null
                    ? 'Pausa'
                    : 'Em jogo'
                : duel.values[id]}
            </b>
          ))}
        </div>
      ) : null}
    </div>
  )
}
