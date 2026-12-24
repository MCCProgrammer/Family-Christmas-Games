import { beats, blackout, drumroll, flight, rockets, showdown, type Step } from './ceremony'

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
export function instruments(ctx: BaseAudioContext, out: GainNode) {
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

  // One shared second of noise makes drums, cymbals, bells and fireworks.
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const samples = hiss.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  function filtered(at: number, end: number, type: BiquadFilterType, frequency: number) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    source.buffer = hiss
    source.loop = true
    filter.type = type
    filter.frequency.setValueAtTime(frequency, at)
    source.connect(filter)
    source.start(at, Math.random())
    source.stop(end + 0.05)
    return filter
  }
  function noise(at: number, length: number, level: number, type: BiquadFilterType, frequency: number) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    filtered(at, at + length, type, frequency)
      .connect(gain)
      .connect(out)
  }
  function saws(at: number, end: number, keys: number[], target: AudioNode) {
    for (const key of keys)
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator()
        osc.type = 'sawtooth'
        osc.frequency.value = 440 * 2 ** ((key - 69) / 12)
        osc.detune.value = detune
        osc.connect(target)
        osc.start(at)
        osc.stop(end + 0.05)
      }
  }
  function brass(at: number, keys: number[], length: number, level: number) {
    const filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    filter.frequency.setValueAtTime(500, at)
    filter.frequency.linearRampToValueAtTime(2600, at + 0.07)
    filter.frequency.linearRampToValueAtTime(1200, at + length)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.03)
    gain.gain.setValueAtTime(level, at + length * 0.65)
    gain.gain.linearRampToValueAtTime(0, at + length)
    filter.connect(gain).connect(out)
    saws(at, at + length, keys, filter)
  }
  // Tension that grows from nothing and stops dead at the end.
  function swell(
    kind: 'roll' | 'strings' | 'riser',
    from: number,
    to: number,
    level: number,
    keys = [50],
  ) {
    const at = Math.max(from, ctx.currentTime)
    if (at > to - 0.1) return
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(Math.max(0.0001, level * ((at - from) / (to - from)) ** 1.6), at)
    gain.gain.exponentialRampToValueAtTime(level, to - 0.03)
    gain.gain.linearRampToValueAtTime(0, to)
    gain.connect(out)
    if (kind === 'riser') {
      const filter = filtered(at, to, 'bandpass', 300)
      filter.frequency.exponentialRampToValueAtTime(6000, to)
      filter.connect(gain)
      return
    }
    // Drumsticks and bows both tremble, at different speeds.
    const tremolo = ctx.createGain(),
      depth = ctx.createGain(),
      lfo = ctx.createOscillator()
    tremolo.gain.value = 0.6
    depth.gain.value = 0.4
    lfo.frequency.value = kind === 'roll' ? 21 : 9
    if (kind === 'roll') lfo.type = 'sawtooth'
    lfo.connect(depth).connect(tremolo.gain)
    lfo.start(at)
    lfo.stop(to + 0.05)
    tremolo.connect(gain)
    if (kind === 'roll') filtered(at, to, 'bandpass', 900).connect(tremolo)
    else {
      const filter = ctx.createBiquadFilter()
      filter.frequency.setValueAtTime(350, at)
      filter.frequency.linearRampToValueAtTime(1500, to)
      filter.connect(tremolo)
      saws(at, to, keys, filter)
    }
  }
  function whistle(at: number, length: number, level: number) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.frequency.setValueAtTime(700, at)
    osc.frequency.exponentialRampToValueAtTime(2300, at + length)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + length * 0.3)
    gain.gain.linearRampToValueAtTime(0, at + length)
    osc.connect(gain).connect(out)
    osc.start(at)
    osc.stop(at + length)
  }
  return { note, chime, noise, brass, swell, whistle }
}

// Render a whole phrase before looping it on the audio thread. A cast tab can
// spend minutes in the background without receiving regular JavaScript timers.
const songs = new Map<string, Promise<AudioBuffer>>()
export function song(key: 'natal' | 'corrida' | 'final') {
  const cached = songs.get(key)
  if (cached) return cached
  if (key === 'final') {
    const rendered = carol()
    songs.set(key, rendered)
    return rendered
  }
  const fast = key === 'corrida'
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

// «We Wish You a Merry Christmas», a traditional carol, for the victory. Key and length in beats.
const melody: [number, number][] = [
  [67, 1],
  ...([
    [72, 1],
    [72, 0.5],
    [74, 0.5],
    [72, 0.5],
    [71, 0.5],
    [69, 1],
    [69, 1],
    [69, 1],
    [74, 1],
    [74, 0.5],
    [76, 0.5],
    [74, 0.5],
    [72, 0.5],
    [71, 1],
    [67, 1],
    [67, 1],
    [76, 1],
    [76, 0.5],
    [77, 0.5],
    [76, 0.5],
    [74, 0.5],
    [72, 1],
    [69, 1],
    [67, 0.5],
    [67, 0.5],
    [69, 1],
    [74, 1],
    [71, 1],
    [72, 2],
    [67, 1],
    [72, 1],
    [72, 1],
    [72, 1],
    [71, 2],
    [71, 1],
    [72, 1],
    [71, 1],
    [69, 1],
    [67, 2],
    [74, 1],
    [76, 1],
    [74, 1],
    [72, 1],
    [79, 1],
    [67, 1],
    [67, 0.5],
    [67, 0.5],
    [69, 1],
    [74, 1],
    [71, 1],
    [72, 2],
  ] as [number, number][]),
]
// Bass note and chord for each bar.
const harmony = [
  [48, 64, 67, 72],
  [41, 65, 69, 72],
  [50, 66, 69, 72],
  [43, 67, 71, 74],
  [40, 64, 68, 71],
  [45, 64, 69, 72],
  [41, 65, 69, 74],
  [48, 64, 67, 72],
  [48, 64, 67, 72],
  [43, 62, 67, 71],
  [50, 66, 69, 72],
  [43, 62, 67, 71],
  [48, 64, 67, 72],
  [43, 64, 67, 72],
  [43, 65, 69, 71],
  [48, 64, 67, 72],
]
const beat = 0.31
function carol() {
  const bars = harmony.length
  const length = bars * 2 * 3 * beat
  const ctx = new OfflineAudioContext(1, Math.round(44100 * length), 44100)
  const bus = ctx.createGain()
  bus.gain.value = 0.8
  bus.connect(ctx.destination)
  const { note, chime, brass, noise } = instruments(ctx, bus)
  for (const pass of [0, 1]) {
    const start = pass * bars * 3 * beat
    harmony.forEach(([bass, ...chord], bar) => {
      const at = start + bar * 3 * beat
      note(at, bass, beat * 1.8, 0.42, 'triangle')
      note(at, 50, 0.2, 0.34, 'sine', true)
      if (pass) brass(at, [bass + 12, ...chord], beat * 2.7, 0.05)
      for (const k of [1, 2]) {
        for (const key of chord) note(at + k * beat, key, beat * 0.8, 0.09, 'triangle')
        noise(at + k * beat, 0.09, 0.09, 'highpass', 2600)
      }
      // Sleigh bells keep the pulse.
      for (let k = 0; k < 6; k++)
        noise(at + (k * beat) / 2, 0.05, k % 2 ? 0.035 : 0.07, 'highpass', 7800)
    })
    // The pickup sits on the last beat, so the loop joins without a gap.
    let at = start - beat
    for (const [key, beats] of melody) {
      const when = (at + length) % length
      chime(when, key + 12, 0.2)
      note(when, key, beats * beat * 1.1, 0.2, 'triangle')
      if (pass) note(when, key + 12, beats * beat, 0.08, 'triangle')
      at += beats * beat
    }
  }
  return ctx.startRendering()
}

// Everything is scheduled ahead against the shared timeline. When a screen joins late,
// past notes are skipped and long ones start part of the way through.
export function ceremony(ctx: BaseAudioContext, bus: GainNode, start: number, steps: Step[]) {
  const { note, chime, brass, noise, swell, whistle } = instruments(ctx, bus)
  const s = (ms: number) => start + ms / 1000
  const past = (at: number) => at < ctx.currentTime - 0.07
  const drum = (at: number, level: number, key = 43) => {
    if (past(at)) return
    note(at, key, 0.7, level, 'sine', true)
    noise(at, 0.16, level * 0.35, 'lowpass', 420)
  }
  const crash = (at: number, level: number) => {
    if (!past(at)) noise(at, 2.4, level, 'highpass', 4200)
  }
  const chord = (at: number, keys: number[], length: number, level = 0.13) => {
    if (!past(at)) brass(at, keys, length, level)
  }
  const bell = (at: number, key: number, level: number) => {
    if (!past(at)) chime(at, key, level)
  }

  // Hundreds of claps and embers in one buffer each. Separate nodes would strain the audio thread.
  const burst = (length: number, count: number, decay: number, envelope: (t: number) => number) => {
    const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let k = 0; k < count; k++) {
      const from = ((k + Math.random()) / count) * length
      const level = envelope(from) * (0.4 + Math.random() * 0.6)
      const first = Math.floor(from * ctx.sampleRate)
      const tone = 0.15 + Math.random() * 0.35
      let low = 0
      for (let n = 0; n < decay * 6 * ctx.sampleRate && first + n < data.length; n++) {
        const white = Math.random() * 2 - 1
        low += tone * (white - low)
        data[first + n] += (white - low) * level * Math.exp(-n / (decay * ctx.sampleRate))
      }
    }
    return buffer
  }
  const play = (buffer: AudioBuffer, at: number, level: number) => {
    const late = Math.max(0, ctx.currentTime - at)
    if (late >= buffer.duration) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    gain.gain.value = level
    source.connect(gain).connect(bus)
    source.start(at + late, late)
  }
  const applaud = (from: number, seconds: number, level: number) =>
    play(
      burst(seconds, seconds * 45, 0.009, (t) => Math.min(1, t * 3, (seconds - t) / 1.2)),
      from,
      level,
    )
  const embers = burst(0.8, 14, 0.004, () => 1)

  ;[0, 900, 1800, 2250, 2700].forEach((at, i) => drum(s(at), 0.5 + i * 0.06))
  chord(s(0), [36, 48, 55, 60], 1.6)
  chord(s(1800), [41, 53, 56, 60], 1.8)
  ;[67, 72, 75, 79, 84].forEach((key, i) => bell(s(300 + i * 150), key, 0.2))

  steps
    .filter((step) => step.rank > 2)
    .forEach(({ at }, i) => {
      swell('roll', s(at - drumroll + 500), s(at - 60), 0.95)
      swell('strings', s(at - drumroll + 200), s(at), 0.24, [43 + i, 50 + i, 56 + i])
      for (let k = 0; k < 8; k++) bell(s(at - 4400 + k * 520), k % 2 ? 79 : 84, 0.05 + k * 0.008)
      drum(s(at), 0.85)
      crash(s(at), 0.22)
      applaud(s(at + 250), 3.6, 0.22)
      chord(s(at), [53 + i * 2, 57 + i * 2, 60 + i * 2, 65 + i * 2], 1.3)
      ;[72, 77, 81].forEach((key, k) => bell(s(at + 90 + k * 110), key + i * 2, 0.3))
    })

  const win = steps.at(-1)?.at ?? 0
  const final = win - showdown
  const cut = win - blackout
  swell('strings', s(final), s(cut), 0.13, [31, 43, 50])
  swell('strings', s(win - 6500), s(cut), 0.12, [56, 59, 62])
  beats.forEach((at, i) => {
    const rise = i / beats.length
    drum(s(final + at), 0.5 + rise * 0.3, 38)
    drum(s(final + at + 150), 0.3 + rise * 0.2, 36)
    bell(s(final + at), (i % 2 ? 72 : 75) + Math.floor(rise * 5), 0.09 + rise * 0.1)
  })
  swell('roll', s(win - 4200), s(cut), 0.5)
  swell('riser', s(win - 3600), s(cut), 0.2)
  for (let k = 0; k < 9; k++) drum(s(win - 2600 + k * 215), 0.35 + k * 0.05, 40 + k)

  drum(s(win), 0.75, 45)
  crash(s(win), 0.4)
  chord(s(win), [36, 48, 60, 64, 67, 72], 0.5, 0.09)
  applaud(s(win + 700), 9, 0.2)
  ;[
    [600, 0.16, 67],
    [780, 0.16, 67],
    [960, 0.16, 67],
    [1140, 0.62, 72],
    [1800, 0.3, 76],
    [2140, 0.3, 77],
    [2480, 1.15, 79],
  ].forEach(([at, length, top]) => {
    chord(s(win + at), [top - 24, top - 12, top - (top === 77 ? 5 : 8), top], length, 0.13)
    drum(s(win + at), 0.4)
  })
  crash(s(win + 2480), 0.28)
  for (let k = 0; k < 18; k++)
    bell(s(win + 60 + k * 85), [72, 76, 79, 84][k % 4] + 12 * (k % 3 ? 0 : 1), 0.13)

  for (const { at, size, shape } of rockets) {
    if (at > 600 && at % 3 < 2 && !past(s(win + at))) whistle(s(win + at), flight / 1000, 0.022)
    const boom = s(win + at + flight)
    if (past(boom)) continue
    noise(boom, 1.1, size * 1.15, 'lowpass', 260)
    note(boom, 36, 0.5, size * 1.2, 'sine', true)
    if (shape === 'willow' || shape === 'snowflake') play(embers, boom + 0.45, 0.16)
  }
  // The carol starts on its first bar, right after the fanfare.
  return s(win + 3700)
}
