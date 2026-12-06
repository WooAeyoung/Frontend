/**
 * Korean feature-tour narration using the public Supertonic ONNX voice model.
 * Model code: https://github.com/supertone-oss-archive/supertonic
 * Model card: https://huggingface.co/open-world-group/Supertonic-3-ONNX
 * The model repository is archived; weights use the OpenRAIL-M license.
 */
const MODEL_ID = 'open-world-group/Supertonic-3-ONNX'
const VOICE_IDS = ['M1', 'M2', 'M3', 'M4', 'M5', 'F1', 'F2', 'F3', 'F4', 'F5'] as const
const VOICE_URL = (voice: string) => `https://huggingface.co/${MODEL_ID}/resolve/main/voices/${voice}.bin`

type SynthesizedAudio = { audio: Float32Array; sampling_rate: number }
type SpeechPipeline = (text: string, options: { speaker_embeddings: string; num_inference_steps: number; speed: number }) => Promise<SynthesizedAudio>

let pipelinePromise: Promise<SpeechPipeline> | undefined

async function getPipeline() {
  pipelinePromise ??= import('@huggingface/transformers').then(({ pipeline }) => pipeline('text-to-speech', MODEL_ID, {
    device: 'wasm',
    dtype: { text_encoder: 'fp32', latent_denoiser: 'q8', voice_decoder: 'fp32' },
  })).then(model => model as unknown as SpeechPipeline).catch(error => {
    pipelinePromise = undefined
    throw error
  })
  return pipelinePromise
}

export function getNarratorVoice(index: number) {
  return VOICE_IDS[((index % VOICE_IDS.length) + VOICE_IDS.length) % VOICE_IDS.length]
}

export async function synthesizeNarration(text: string, language: 'ko' | 'en' | 'ja', voiceIndex: number) {
  const model = await getPipeline()
  const voice = getNarratorVoice(voiceIndex)
  const result = await model(`<${language}>${text}</${language}>`, {
    speaker_embeddings: VOICE_URL(voice),
    num_inference_steps: 8,
    speed: 1.0,
  })
  return result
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
