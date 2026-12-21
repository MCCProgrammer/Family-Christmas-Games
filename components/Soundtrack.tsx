import { useState, useEffect } from 'react'
import { Music2, Volume2 } from 'lucide-react'
import type { Session } from '../useRoom'
import { podiumSteps, revealTime } from '../game'

export function SoundControls({ session }: { session: Session }) {
  const { room: s, send, link, studio, direct, screen } = session
  const volume = s.volume ?? 70
  const blocked = screen && studio.audioReady === false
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
          ) : screen && studio.audioReady === undefined ? (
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

// Original looping motifs. Each step is an eighth note, with rests marked by zero.
const bells = [
  76, 0, 79, 76, 74, 72, 0, 67, 69, 72, 76, 0, 74, 0, 0, 0, 77, 0, 76, 74, 72, 69, 0, 72, 71, 74, 79, 0,
  74, 0, 71, 0, 76, 79, 84, 0, 83, 79, 76, 0, 81, 0, 79, 76, 74, 72, 69, 0, 77, 76, 74, 72, 71, 74, 67,
  71, 72, 0, 79, 76, 72, 0, 0, 0,
]
const race = [
  60, 67, 72, 0, 67, 72, 76, 67, 57, 64, 69, 72, 0, 64, 69, 72, 53, 60, 65, 69, 72, 69, 65, 60, 55, 62,
  67, 0, 71, 67, 74, 71,
]
function instruments(ctx: BaseAudioContext, out: GainNode) {
  function note(
    at: number,
    key: number,
    length: number,
    level: number,
    type: OscillatorType = 'sine',
    drop = false,
  ) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(440 * 2 ** ((key - 69) / 12), at)
    if (drop) osc.frequency.exponentialRampToValueAtTime(46, at + length)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(out)
    osc.start(at)
    osc.stop(at + length + 0.02)
  }
  function chime(at: number, key: number, level = 0.22) {
    note(at, key, 0.85, level)
    note(at, key + 12, 0.35, level * 0.35)
    note(at, key + 19, 0.13, level * 0.18)
  }
  return { note, chime }
}

// Render a whole phrase before looping it on the audio thread. A cast tab can
// spend minutes in the background without receiving regular JavaScript timers.
const songs = new Map<string, Promise<AudioBuffer>>()
function song(fast: boolean) {
  const key = fast ? 'corrida' : 'natal'
  const cached = songs.get(key)
  if (cached) return cached
  const phrase = fast ? race : bells
  const step = fast ? 0.205 : 0.265
  const ctx = new OfflineAudioContext(1, Math.round(44100 * phrase.length * step), 44100)
  const bus = ctx.createGain()
  bus.connect(ctx.destination)
  const { note, chime } = instruments(ctx, bus)
  phrase.forEach((pitch, i) => {
    const at = i * step
    const bar = Math.floor(i / 8) % 4
    const root = [48, 45, 41, 43][bar]
    if (i % 2 === 0) note(at, root + (i % 4 ? 7 : 0), step * 2.7, 0.32, 'triangle')
    if (i % 4 === 0 || (fast && i % 2 === 0)) note(at, 54, 0.18, 0.28, 'sine', true)
    if (i % 4 === 2) {
      for (const k of [root + 12, root + (bar === 1 ? 15 : 16), root + 19])
        note(at, k, step * 2, 0.115, 'triangle')
      chime(at, 91, 0.06)
    }
    if (pitch) {
      note(at, pitch - 12, step * 2, 0.155, 'triangle')
      if (fast) note(at, pitch, 0.32, 0.25, 'triangle')
      else chime(at, pitch, 0.24)
    }
  })
  const rendered = ctx.startRendering()
  songs.set(key, rendered)
  return rendered
}

function fanfare(ctx: AudioContext, bus: GainNode, start: number, places: number) {
  const { note, chime } = instruments(ctx, bus)
  const win = revealTime(places - 1) / 1000
  for (let i = 0; i < win * 10; i++) {
    const at = start + i / 10
    if (at < ctx.currentTime - 0.07) continue
    const left = win * 10 - i
    if (left < 15 || i % (left < 32 ? 2 : 4) === 0) note(at, 52 + (i % 3), 0.23, 0.4, 'triangle', true)
    if (i % 8 === 0)
      for (const k of [46, 53, 61]) note(at, k + Math.floor(i / 24), 1.25, 0.18, 'triangle')
  }
  for (let i = 0; i < places - 1; i++) {
    const at = start + revealTime(i) / 1000
    if (at >= ctx.currentTime - 0.08)
      for (let j = 0; j < 3; j++) chime(at + j * 0.135, 65 + 5 * j + i * 2, 0.33)
  }
  const melody = [72, 76, 79, 84, 0, 79, 81, 83, 84, 0, 79, 76, 84, 0, 86, 88]
  melody.forEach((key, i) => {
    const at = start + win + i * 0.2
    if (at < ctx.currentTime - 0.08) return
    if (key) chime(at, key, 0.38)
    if (i % 4 === 0) for (const k of [48, 55, 64]) note(at, k, 1.35, 0.24, 'triangle')
  })
  return start + win + 3.2
}

export default function Soundtrack({ session, tv }: { session: Session; tv: boolean }) {
  const { room: s, offset, studio, direct } = session
  const [output, setOutput] = useState<GainNode>()
  const [ready, setReady] = useState(false)
  const [sample, setSample] = useState(0)
  const volume = s.volume ?? 70
  const track = s.music ?? 'natal'
  const duel = s.round?.duel
  const timed = s.games.find((g) => g.id === s.round?.game)?.type === 'time-based'
  const play = s.view === 'play' && !!duel && (!timed || duel.started !== null)
  const podium = s.view === 'podium' ? s.podiumAt : undefined
  const places = podium !== undefined ? podiumSteps(s.teams).length : 0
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
  const requested = tv ? studio.soundTest : undefined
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
      at = fanfare(ctx, bus, time(podium), places)
    } else if (go && play) {
      at = time(go)
      const { chime } = instruments(ctx, bus)
      for (let i = 3; i >= 0; i--) if (at - i > ctx.currentTime - 0.15) chime(at - i, i ? 72 : 84, 0.45)
    }
    if (track !== 'off' || preview)
      void song(track === 'corrida' && podium === undefined).then((buffer) => {
        if (cancelled) return
        source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(bus)
        source.start(Math.max(ctx.currentTime, at))
      })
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
