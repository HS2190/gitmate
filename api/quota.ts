// GET /api/quota — 오늘 남은 횟수 (홈 · 결과 화면 표시용)

import { readEnv } from './_lib/env.js'
import { getKV } from './_lib/kv.js'
import { readQuota } from './_lib/quota.js'
import { clientIp, sendError, type VercelReq, type VercelRes } from './_lib/http.js'

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  try {
    const env = readEnv(process.env)
    const quota = await readQuota(getKV(env), clientIp(req), env)
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ quota, live: Boolean(env.ANTHROPIC_API_KEY) })
  } catch {
    sendError(res)
  }
}
