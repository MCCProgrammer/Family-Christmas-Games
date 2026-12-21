import type { StudioCommand } from './types'

export type Direct = (command: StudioCommand) => void

// The two peers exchange complete local descriptions, with no external ICE services.
export async function signal(pc: RTCPeerConnection, id: number, direct: Direct, offer: boolean) {
  const description = offer ? await pc.createOffer() : await pc.createAnswer()
  await pc.setLocalDescription(description)
  if (pc.iceGatheringState !== 'complete') {
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer)
        pc.removeEventListener('icegatheringstatechange', check)
        resolve()
      }
      const timer = setTimeout(done, 2800)
      function check() {
        if (pc.iceGatheringState === 'complete') done()
      }
      pc.addEventListener('icegatheringstatechange', check)
      check()
    })
  }
  if (pc.signalingState !== 'closed' && pc.localDescription)
    direct({ type: 'signal', id, description: pc.localDescription.toJSON() })
}

export function monitorAudio(stream: MediaStream, direct: Direct) {
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  analyser.fftSize = 2048
  context.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  let floor = -45,
    count = 0,
    loud = 0,
    last = 0
  const interval = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    let sum = 0
    for (const sample of samples) sum += sample * sample
    const db = 10 * Math.log10(Math.max(1e-8, sum / samples.length))
    const peak = db > Math.max(-24, floor + 10)
    loud = peak ? loud + 1 : 0
    if (count++ > 30 && loud >= 2 && Date.now() - last > 8000) {
      last = Date.now()
      direct({ type: 'loud' })
    }
    floor += (db - floor) * (count < 30 ? 0.15 : 0.025)
  }, 100)
  return () => {
    clearInterval(interval)
    void context.close()
  }
}

interface WindowRecording {
  recorder: MediaRecorder
  start: number
  parts: Blob[]
  timer: number
}

// Start a second independent WebM before the first window expires. Keeping
// a full header and keyframe avoids undecodable slices from a continuous WebM.
export function rolling(stream: MediaStream) {
  const windows: WindowRecording[] = []
  let closed = false
  function end(w: WindowRecording) {
    const index = windows.indexOf(w)
    if (index >= 0) windows.splice(index, 1)
    clearTimeout(w.timer)
    if (w.recorder.state !== 'inactive') w.recorder.stop()
  }
  function begin() {
    if (closed) return
    const recorder = new MediaRecorder(stream, { videoBitsPerSecond: 1500000 })
    const w: WindowRecording = { recorder, start: performance.now(), parts: [], timer: 0 }
    recorder.ondataavailable = (e) => {
      if (e.data.size) w.parts.push(e.data)
    }
    recorder.start(1000)
    windows.push(w)
    w.timer = window.setTimeout(() => end(w), 32000)
  }
  begin()
  const interval = window.setInterval(() => {
    if (windows.length >= 2) end(windows[0])
    begin()
  }, 16000)
  return {
    async save(ticket: string) {
      const w = windows[0]
      const seconds = w ? (performance.now() - w.start) / 1000 : 0
      let body = new Blob()
      if (w && w.recorder.state !== 'inactive') {
        // Flush the current part without stopping the camera. Two nearby
        // highlights can then include the same lead-in.
        await new Promise<void>((resolve) => {
          const timeout = setTimeout(resolve, 1400)
          w.recorder.addEventListener(
            'dataavailable',
            () => {
              clearTimeout(timeout)
              resolve()
            },
            { once: true },
          )
          w.recorder.requestData()
        })
        body = new Blob(w.parts, { type: w.recorder.mimeType })
      }
      await fetch('/angle', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + ticket, 'X-Seconds': String(seconds) },
        body,
      })
    },
    close() {
      closed = true
      clearInterval(interval)
      for (const w of [...windows]) end(w)
    },
  }
}
