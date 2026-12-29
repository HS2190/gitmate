// POST /api/analyze — GitHub 자료 하나를 내 역할 · 하려는 일에 맞춰 정리
// body: { url, role?, intent? }

import { analyze } from './_lib/analyze.js'
import { readEnv } from './_lib/env.js'
import { clientIp, readBody, send, sendError, type VercelReq, type VercelRes } from './_lib/http.js'

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  try {
    const body = readBody(req)
    const result = await analyze({
      url: typeof body.url === 'string' ? body.url.slice(0, 300) : '',
      role: typeof body.role === 'string' ? body.role : undefined,
      intent: typeof body.intent === 'string' ? body.intent : undefined,
      ip: clientIp(req),
      env: readEnv(process.env),
    })
    send(res, result)
  } catch (err) {
    console.error('[analyze] 처리 중 오류', err instanceof Error ? `${err.name}: ${err.message}` : String(err))
    sendError(res)
  }
}
