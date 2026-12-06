const VOICE_IDS = ['M1', 'M2', 'M3', 'M4', 'M5', 'F1', 'F2', 'F3', 'F4', 'F5'] as const
type SynthesizedAudio = { audio: Float32Array; sampling_rate: number }
let worker: Worker | undefined
let sequence = 0
const pending = new Map<number, { resolve: (audio: SynthesizedAudio) => void; reject: (error: Error) => void }>()
export function getNarratorVoice(index: number) {
  return VOICE_IDS[((index % VOICE_IDS.length) + VOICE_IDS.length) % VOICE_IDS.length]
}
export function synthesizeNarration(text: string, language: 'ko' | 'en' | 'ja', voiceIndex: number) {
  if (!worker) {
    worker = new Worker(new URL('./tourVoice.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = event => {
      const entry = pending.get(event.data.id)
      pending.delete(event.data.id)
      if (event.data.error) entry?.reject(new Error(event.data.error))
      else entry?.resolve(event.data.result)
    }
    worker.onerror = () => {
      for (const entry of pending.values()) entry.reject(new Error('Voice worker failed'))
      pending.clear()
      worker?.terminate()
      worker = undefined
    }
  }
  const id = ++sequence
  return new Promise<SynthesizedAudio>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    worker!.postMessage({ id, text, language, voiceIndex })
  })
}
export function cancelPendingNarration() {
  if (!pending.size) return
  worker?.terminate()
  worker = undefined
  for (const entry of pending.values()) entry.reject(new Error('Narration cancelled'))
  pending.clear()
}
const narrationCache = new Map<string, SynthesizedAudio>()
export async function speakNarration(text: string, language: 'ko' | 'en' | 'ja', _voiceIndex = 7, _chorus = false) {
  const key = language + ':' + text
  let clip = narrationCache.get(key)
  if (!clip) {
    clip = await synthesizeNarration(text, language, 7)
    if (narrationCache.size >= 24) narrationCache.delete(narrationCache.keys().next().value!)
    narrationCache.set(key, clip)
  }
  const context = new AudioContext({ sampleRate: clip.sampling_rate })
  const buffer = context.createBuffer(1, clip.audio.length, clip.sampling_rate)
  buffer.copyToChannel(new Float32Array(clip.audio), 0)
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  let resolveFinished: () => void = () => undefined
  const finished = new Promise<void>(resolve => { resolveFinished = resolve })
  source.onended = () => { resolveFinished(); void context.close() }
  await context.resume()
  source.start()
  return {
    finished,
    cancel: () => {
      try { source.stop() } catch { /* Playback has already ended. */ }
      resolveFinished()
      void context.close()
    },
  }
}