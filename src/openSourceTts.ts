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
const selectedVoices = new Map<string, SpeechSynthesisVoice>()
export async function speakNarration(text: string, language: 'ko' | 'en' | 'ja', _voiceIndex = 0, _chorus = false) {
  if (!('speechSynthesis' in window)) throw new Error('Speech playback is unavailable')
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' }[language]
  const voice = selectedVoices.get(language) ?? window.speechSynthesis.getVoices().find(item => item.lang.toLowerCase().startsWith(language))
  if (voice) {
    selectedVoices.set(language, voice)
    utterance.voice = voice
  }
  utterance.rate = 1
  let resolveFinished: () => void = () => undefined
  const finished = new Promise<void>(resolve => { resolveFinished = resolve })
  utterance.onend = resolveFinished
  utterance.onerror = resolveFinished
  window.speechSynthesis.speak(utterance)
  return { finished, cancel: () => { window.speechSynthesis.cancel(); resolveFinished() } }
}