import { gameOf } from '../game'
import { current } from '../program'
import { useState, useEffect } from 'react'
import { Music2, Volume2 } from 'lucide-react'
import type { Session } from '../useRoom'
import { podiumSteps } from '../ceremony'
import { ceremony, instruments, song } from '../score'

export function SoundControls({ session }: { session: Session }) {
  const { room: s, send, link, speaker, direct, screen } = session
  const volume = s.volume ?? 70
  const blocked = screen && speaker.audioReady === false
  const noScreen = !screen && link.role === 'control'
  const test = () => {
    if (screen) direct({ type: 'testSound' })
    else window.dispatchEvent(new Event('testSound'))
  }
  return (
    <>
      {noScreen && s.view === 'podium' && (
        <div role="status" className="sound-warning">
          No computador, abre «Como transmitir para a TV» e escolhe «Abrir ecrã da TV».
        </div>
      )}
      {blocked && (
        <div role="status" className="sound-warning">
          <Volume2 size={20} />
          No computador, clica em «Ativar som» no separador da TV.
        </div>
      )}
      <details className="sound-options">
        <summary>
          <Music2 size={17} /> Música ·{' '}
          {{ natal: 'Natal', corrida: 'Corrida', off: 'Desligada' }[s.music ?? 'natal']}
        </summary>
        <div className="stack">
          <div className="line wrap">
            {(['natal', 'corrida', 'off'] as const).map((key, i) => (
              <button
                key={key}
                className="pill"
                aria-pressed={(s.music ?? 'natal') === key}
                onClick={() => send({ type: 'music', music: key })}
              >
                {['Natal', 'Corrida', 'Sem música'][i]}
              </button>
            ))}
          </div>
          <label className="line">
            Volume{' '}
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={volume}
              onChange={(e) => send({ type: 'volume', volume: Number(e.target.value) })}
            />{' '}
            {volume}%
          </label>
          {noScreen ? (
            <small>Abre o ecrã da TV no computador para ouvir música.</small>
          ) : screen && speaker.audioReady === undefined ? (
            <small>
              Usa «Ativar som» no separador da TV. Reinicia o servidor para testar pelo comando.
            </small>
          ) : (
            <button className="soft" disabled={blocked || !volume} onClick={test}>
              <Volume2 />
              {screen ? 'Testar som na TV' : 'Testar som neste computador'}
            </button>
          )}
          <small>O volume a zero silencia também a partida e o pódio.</small>
        </div>
      </details>
    </>
  )
}

export default function Soundtrack({ session, tv }: { session: Session; tv: boolean }) {
  const { room: s, offset, speaker, direct } = session
  const [output, setOutput] = useState<GainNode>()
  const [ready, setReady] = useState(false)
  const [sample, setSample] = useState(0)
  const volume = s.volume ?? 70
  const track = s.music ?? 'natal'
  const { duel } = s
  const timed = gameOf(current(s))?.type === 'time-based'
  const play = s.view === 'play' && !!duel && (!timed || duel.started !== null)
  const podium = s.view === 'podium' ? s.podiumAt : undefined
  const steps = podium !== undefined ? podiumSteps(s.teams) : []
  const places = steps.map((step) => step.rank).join()
  const go = duel?.goAt
  const replay = !!s.replay && s.view !== 'podium'
  useEffect(() => {
    let ctx: AudioContext | undefined
    function unlock(event?: Event) {
      if (event?.target instanceof Element && event.target.closest('.sound-unlock')) return
      if (!window.AudioContext) return
      if (!ctx) {
        ctx = new AudioContext()
        const bus = ctx.createGain()
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -10
        limiter.ratio.value = 5
        bus.gain.value = 0
        bus.connect(limiter).connect(ctx.destination)
        setOutput(bus)
        const update = () => setReady(ctx?.state === 'running')
        ctx.onstatechange = update
        update()
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => setReady(false))
    }
    const test = () => {
      unlock()
      setSample(Date.now())
    }
    document.addEventListener('pointerdown', unlock)
    document.addEventListener('keydown', unlock)
    document.addEventListener('click', unlock)
    window.addEventListener('testSound', test)
    if (navigator.userActivation?.hasBeenActive) unlock()
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
      document.removeEventListener('click', unlock)
      window.removeEventListener('testSound', test)
      if (ctx) {
        ctx.onstatechange = null
        void ctx.close()
      }
    }
  }, [])
  useEffect(() => {
    if (tv) direct({ type: 'audioReady', ready })
  }, [tv, ready, direct])
  useEffect(() => {
    if (output) output.gain.setTargetAtTime(volume / 100, output.context.currentTime, 0.015)
  }, [output, volume])
  const requested = tv ? speaker.soundTest : undefined
  useEffect(() => {
    if (requested && Math.abs(Date.now() + offset - requested) < 2000) setSample(Date.now())
  }, [requested])
  useEffect(() => {
    if (!sample || !ready || !output) return
    const ctx = output.context as AudioContext
    const feedback = ctx.createGain()
    feedback.connect(output)
    const { chime } = instruments(ctx, feedback)
    ;[72, 76, 79, 84].forEach((key, i) => chime(ctx.currentTime + i * 0.14, key, 0.42))
    const id = setTimeout(() => setSample(0), 4500)
    return () => {
      clearTimeout(id)
      feedback.disconnect()
    }
  }, [sample, ready, output])
  useEffect(() => {
    setSample(0)
  }, [play, podium, track, replay])
  const preview = !!sample && !play && podium === undefined
  useEffect(() => {
    if (!output || !ready || replay || (!play && podium === undefined && !preview)) return
    const ctx = output.context as AudioContext
    const bus = ctx.createGain()
    bus.connect(output)
    let cancelled = false
    let source: AudioBufferSourceNode | undefined
    const time = (stamp: number) => ctx.currentTime + (stamp - Date.now() - offset) / 1000
    let at = ctx.currentTime
    if (podium !== undefined) {
      at = ceremony(ctx, bus, time(podium), steps)
    } else if (go && play) {
      at = time(go)
      const { chime } = instruments(ctx, bus)
      for (let i = 3; i >= 0; i--) if (at - i > ctx.currentTime - 0.15) chime(at - i, i ? 72 : 84, 0.45)
    }
    if (track !== 'off' || preview)
      void song(podium !== undefined ? 'final' : track === 'corrida' ? 'corrida' : 'natal').then(
        (buffer) => {
          if (cancelled) return
          source = ctx.createBufferSource()
          source.buffer = buffer
          source.loop = true
          source.connect(bus)
          source.start(Math.max(ctx.currentTime, at))
        },
      )
    return () => {
      cancelled = true
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
      source?.stop(ctx.currentTime + 0.08)
      setTimeout(() => bus.disconnect(), 90)
    }
  }, [ready, output, play, preview, go, podium, places, track, replay])
  return (!ready || !volume) && (tv || play || podium !== undefined) ? (
    <button
      className="sound-unlock soft"
      onClick={() => {
        if (!volume) session.send({ type: 'volume', volume: 70 })
        window.dispatchEvent(new Event('testSound'))
      }}
    >
      <Volume2 />
      Ativar som
    </button>
  ) : null
}
