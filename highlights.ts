import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'

const run = promisify(execFile)
const sampleRate = 8000
const windowSize = sampleRate / 5

// Compare RMS over 200 ms to favour cheering over isolated clicks.
export function peakLevel(pcm: Buffer) {
  let highest = 0,
    peak = 0
  for (let i = 0; i + windowSize * 2 <= pcm.length; i += windowSize * 2) {
    let energy = 0
    for (let j = i; j < i + windowSize * 2; j += 2) energy += (pcm.readInt16LE(j) / 32768) ** 2
    if (energy > highest) {
      highest = energy
      peak = (i / 2 + windowSize / 2) / sampleRate
    }
  }
  if (!highest) throw new Error('Sem som')
  return { db: Math.round(100 * Math.log10(highest / windowSize)) / 10, peak }
}

export async function highlight(dir: string) {
  const input = [
    '-nostdin',
    '-v',
    'error',
    '-protocol_whitelist',
    'file',
    '-format_whitelist',
    'mov,matroska,webm',
    '-i',
    join(dir, 'video'),
  ]
  const options = { timeout: 90000, maxBuffer: 6 * 1024 * 1024, encoding: 'buffer' as const }
  const { stdout } = await run(
    'ffmpeg',
    [...input, '-t', '301', '-vn', '-ac', '1', '-ar', String(sampleRate), '-f', 's16le', 'pipe:1'],
    options,
  )
  if (stdout.length > 300 * sampleRate * 2) throw new Error('Vídeo demasiado longo')
  const result = peakLevel(stdout)
  const start = Math.max(0, Math.min(result.peak - 4, stdout.length / (sampleRate * 2) - 8))
  const output = join(dir, 'replay.mp4')
  await run(
    'ffmpeg',
    [
      '-ss',
      String(start),
      ...input,
      '-t',
      '8',
      '-map',
      '0:v:0',
      '-map',
      '0:a:0',
      '-vf',
      'scale=960:960:force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-c:a',
      'aac',
      '-movflags',
      '+faststart',
      '-map_metadata',
      '-1',
      '-fs',
      '12000000',
      output,
    ],
    options,
  )
  return { ...result, data: await readFile(output) }
}

// A rolling recording always starts at a keyframe. Decode from the start
// because a MediaRecorder WebM may have neither duration nor a seek index.
export async function angle(dir: string, seconds: number, audio: boolean) {
  const input = [
    '-nostdin',
    '-v',
    'error',
    '-protocol_whitelist',
    'file',
    '-format_whitelist',
    'mov,matroska,webm',
    '-threads',
    '2',
    '-filter_threads',
    '1',
    '-i',
    join(dir, 'video'),
  ]
  const options = { timeout: 45000, maxBuffer: 1600000, encoding: 'buffer' as const }
  const start = String(Math.max(0, seconds - 15))
  let result = { db: -100, peak: 0 }
  if (audio) {
    const { stdout } = await run(
      'ffmpeg',
      [
        ...input,
        '-ss',
        start,
        '-t',
        '15',
        '-vn',
        '-ac',
        '1',
        '-ar',
        String(sampleRate),
        '-f',
        's16le',
        'pipe:1',
      ],
      options,
    )
    if (stdout.some((v) => v !== 0))
      try {
        result = peakLevel(stdout)
      } catch {
        /* Very short or silent clips are still useful. */
      }
  }
  const output = join(dir, 'replay.mp4')
  await run(
    'ffmpeg',
    [
      ...input,
      '-ss',
      start,
      '-t',
      '15',
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      '-vf',
      "fps=24,scale='min(iw,960)':'min(ih,960)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p",
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-preset',
      'ultrafast',
      '-crf',
      '25',
      '-c:a',
      'aac',
      '-movflags',
      '+faststart',
      '-map_metadata',
      '-1',
      '-fs',
      '12000000',
      output,
    ],
    options,
  )
  const data = await readFile(output)
  if (data.length < 1000) throw new Error('Empty recording')
  return { ...result, data }
}
