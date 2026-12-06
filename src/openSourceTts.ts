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
export async function speakNarration(text: string, language: 'ko' | 'en' | 'ja', voiceIndex: number, chorus = false) {
  const audioContext = new AudioContext()
  const voices = chorus ? Array.from({ length: VOICE_IDS.length }, (_, index) => index) : [voiceIndex]
  try {
    const clips = await Promise.all(voices.map(index => synthesizeNarration(text, language, index)))
    const duration = Math.max(...clips.map(clip => clip.audio.length / clip.sampling_rate))
    const buffer = audioContext.createBuffer(1, Math.ceil(duration * audioContext.sampleRate), audioContext.sampleRate)
    const mixed = buffer.getChannelData(0)
    const layers = chorus ? Array.from({ length: 13 }, (_, index) => index) : [0]
    layers.forEach(clipIndex => {
      const clip = clips[clipIndex % clips.length]
      const offset = chorus ? Math.round((clipIndex % 4) * .012 * audioContext.sampleRate) : 0
      const playbackRate = chorus ? .97 + (clipIndex % 7) * .01 : 1
      const gain = chorus ? (clipIndex < VOICE_IDS.length ? .16 : .1) : 1
      const stride = clip.sampling_rate / audioContext.sampleRate * playbackRate
      for (let frame = 0; frame + offset < mixed.length && Math.floor(frame * stride) < clip.audio.length; frame += 1) {
        mixed[frame + offset] += clip.audio[Math.floor(frame * stride)] * gain
      }
    })
    const source = audioContext.createBufferSource()
    const gain = audioContext.createGain()
    gain.gain.value = chorus ? .9 : .8
    source.buffer = buffer
    source.connect(gain)
    gain.connect(audioContext.destination)
    const finished = new Promise<void>(resolve => {
      source.onended = () => {
        resolve()
        void audioContext.close()
      }
    })
    await audioContext.resume()
    source.start()
    return { finished, cancel: () => { try { source.stop() } catch { /* already stopped */ } void audioContext.close() } }
  } catch (error) {
    await audioContext.close()
    throw error
  }
}
