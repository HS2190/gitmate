// POST /api/feedback — 의견 보내기 (1명 하루 5번)

import { readEnv } from './_lib/env.js'
import { getKV } from './_lib/kv.js'
import { feedbackListKey, readFeedback, saveFeedback } from './_lib/feedback.js'
import { clientIp, readBody, type VercelReq, type VercelRes } from './_lib/http.js'

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  try {
    const env = readEnv(process.env)
    const result = await saveFeedback(getKV(env), clientIp(req), readFeedback(readBody(req)), feedbackListKey(process.env.VERCEL_ENV))
    if (result.ok) res.status(200).json(result)
    else res.status(result.status).json({ ok: false, reason: result.reason, message: result.message })
  } catch (err) {
    console.error('[feedback] handler failed', (err as Error)?.message)
    res.status(500).json({ ok: false, reason: 'server_error', message: '저장하지 못했어요. 잠시 뒤 다시 보내 주세요.' })
  }
}
