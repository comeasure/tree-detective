import { identifyWithPlantNet } from '../../../lib/plantnet'
import { qaFixtureRecognition } from '../../../lib/qaFixture'
import {
  MAX_IDENTIFY_BODY_BYTES,
  clientIpFromRequest,
  consumeIdentifyQuota,
} from '../../../lib/rateLimit'
import { stripImageMetadata } from '../../../lib/stripImageMeta'
import type { RecognitionResult } from '../../../data/quizBank'

export const runtime = 'nodejs'

function unavailable(
  message: string,
  status = 503,
  extraHeaders?: HeadersInit,
): Response {
  const body: RecognitionResult = {
    provider: 'unavailable',
    best: null,
    candidates: [],
    message,
    hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
  }
  return Response.json(body, { status, headers: extraHeaders })
}

export async function POST(request: Request) {
  // Reject oversized bodies before buffering the full multipart into memory
  const contentLength = request.headers.get('content-length')
  if (contentLength) {
    const n = Number(contentLength)
    if (Number.isFinite(n) && n > MAX_IDENTIFY_BODY_BYTES) {
      return unavailable('图片过大，请压缩到 8MB 以内。', 413)
    }
  }

  const quota = consumeIdentifyQuota(clientIpFromRequest(request))
  if (!quota.ok) {
    return unavailable(quota.message, quota.status, {
      'Retry-After': String(quota.retryAfterSec),
    })
  }

  const apiKey = process.env.PLANTNET_API_KEY
  const qaFixture = process.env.TREE_DETECTIVE_QA_FIXTURE === '1'

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return unavailable('无法读取上传的图片。', 400)
  }

  const image = form.get('image')
  if (!(image instanceof Blob) || image.size < 32) {
    return unavailable('请上传一张有效的树木照片（文件过小或为空）。', 400)
  }
  if (image.size > 8 * 1024 * 1024) {
    return unavailable('图片过大，请压缩到 8MB 以内。', 413)
  }

  const type = image.type || ''
  if (type && !type.startsWith('image/')) {
    return unavailable('仅支持图片文件（JPG / PNG / WEBP 等）。', 400)
  }

  // Local product QA without a live PlantNet key (still rate-limited above)
  if (!apiKey && qaFixture) {
    const result = await qaFixtureRecognition(image)
    const status = result.provider === 'unavailable' ? 400 : 200
    return Response.json(result, { status })
  }

  if (!apiKey) {
    return unavailable(
      '尚未配置 PlantNet 识种密钥。请在 Cursor Apps 的 Secrets 中添加 PLANTNET_API_KEY 后重新发布。',
      503,
    )
  }

  const organ = String(form.get('organ') || 'auto')

  let cleaned: { blob: Blob; filename: string }
  try {
    cleaned = await stripImageMetadata(image)
  } catch {
    return unavailable('无法处理该图片（可能已损坏），请换一张清晰照片。', 400)
  }

  try {
    const result = await identifyWithPlantNet({
      apiKey,
      image: cleaned.blob,
      filename: cleaned.filename,
      organ,
    })
    const status = result.provider === 'unavailable' ? 503 : 200
    return Response.json(result, { status })
  } catch (err) {
    const msg = err instanceof Error ? err.message : '识别服务异常'
    return unavailable(`识别服务异常：${msg}`, 502)
  }
}
