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


self.onmessage = async (event: MessageEvent) => {
  const { id, text, language, voiceIndex } = event.data
  try {
    const result = await synthesizeNarration(text, language, voiceIndex)
    self.postMessage({ id, result }, { transfer: [result.audio.buffer as ArrayBuffer] })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}