import { speciesLibrary, type SpeciesProfile } from '../data/species'
import { mapPlantNetToRecognition } from './plantnet'
import type { RecognitionResult } from '../data/quizBank'

/**
 * Local QA only: when PLANTNET_API_KEY is missing and TREE_DETECTIVE_QA_FIXTURE=1,
 * synthesize PlantNet-shaped results from image bytes so product flows can be tested.
 * Never used in production publishes (fixture env unset).
 */
export async function qaFixtureRecognition(image: Blob): Promise<RecognitionResult> {
  const buf = new Uint8Array(await image.arrayBuffer())
  if (buf.byteLength < 32) {
    return {
      provider: 'unavailable',
      best: null,
      candidates: [],
      message: '图片过小或已损坏，请换一张清晰的树木照片。',
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
    }
  }

  let sum = 0
  const step = Math.max(1, Math.floor(buf.byteLength / 64))
  for (let i = 0; i < buf.byteLength; i += step) sum += buf[i]
  const pick = sum % speciesLibrary.length
  const primary = speciesLibrary[pick]!
  const secondary =
    speciesLibrary[(pick + 3) % speciesLibrary.length]!
  const tertiary =
    speciesLibrary[(pick + 7) % speciesLibrary.length]!

  const asResult = (sp: SpeciesProfile, score: number) => ({
    score,
    species: {
      scientificNameWithoutAuthor: sp.scientificName,
      commonNames: [sp.nameZh],
      family: { scientificNameWithoutAuthor: sp.familyZh },
    },
  })

  const mapped = mapPlantNetToRecognition({
    results: [asResult(primary, 0.88), asResult(secondary, 0.11), asResult(tertiary, 0.06)],
    remainingIdentificationRequests: 499,
  })

  return {
    ...mapped,
    message: `QA fixture · 模拟识种为「${primary.nameZh}」（仅本地 TREE_DETECTIVE_QA_FIXTURE=1）`,
  }
}
