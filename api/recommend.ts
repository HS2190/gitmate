// POST /api/recommend — 조건으로 10개 추천, offset 으로 다른 10개
// body: { query, role?, ease?, offset?, seen? }

import { recommend } from './_lib/recommend.js'
import { readEnv } from './_lib/env.js'
import { clientIp, readBody, send, sendError, type VercelReq, type VercelRes } from './_lib/http.js'

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  try {
    const body = readBody(req)
    const result = await recommend({
      query: typeof body.query === 'string' ? body.query : '',
      role: typeof body.role === 'string' ? body.role : undefined,
      ease: typeof body.ease === 'string' ? body.ease : undefined,
      offset: typeof body.offset === 'number' ? body.offset : 0,
      seen: Array.isArray(body.seen) ? (body.seen as unknown[]).filter((s): s is string => typeof s === 'string') : undefined,
      ip: clientIp(req),
      env: readEnv(process.env),
    })
    send(res, result)
  } catch {
    sendError(res)
  }
}
