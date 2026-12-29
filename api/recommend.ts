// POST /api/recommend — 조건으로 10개 추천, offset 으로 다른 10개
// body: { query, role?, ease?, offset?, seen?, stream? }
// stream=true 이면 단계 · 카드를 한 줄씩 바로 보낸다(NDJSON):
//   {"type":"stage","stage":"checking"|"judging"}  {"type":"card","card":{...}}
//   마지막 줄 {"type":"done","result":{...}} 또는 {"type":"error","fallback":{...}}
// 단계 · 카드가 나오기 전에 끝나면(저장된 결과 · 한도 초과 등) 보통 JSON 응답과 같다.

import { recommend } from './_lib/recommend.js'
import { readEnv } from './_lib/env.js'
import { clientIp, ndjson, readBody, send, sendError, type VercelReq, type VercelRes } from './_lib/http.js'
import { fail } from './_lib/types.js'

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' })
    return
  }
  const body = readBody(req)
  const out = body.stream === true ? ndjson(res) : null
  try {
    const result = await recommend({
      query: typeof body.query === 'string' ? body.query : '',
      role: typeof body.role === 'string' ? body.role : undefined,
      ease: typeof body.ease === 'string' ? body.ease : undefined,
      offset: typeof body.offset === 'number' ? body.offset : 0,
      seen: Array.isArray(body.seen) ? (body.seen as unknown[]).filter((s): s is string => typeof s === 'string') : undefined,
      ip: clientIp(req),
      env: readEnv(process.env),
    }, out ? { stage: (stage) => out.line({ type: 'stage', stage }), card: (card) => out.line({ type: 'card', card }) } : undefined)
    if (out?.started) {
      out.line('fallback' in result ? { type: 'error', fallback: result } : { type: 'done', result })
      out.end()
      return
    }
    send(res, result)
  } catch (err) {
    console.error('[recommend] 처리 중 오류', err instanceof Error ? `${err.name}: ${err.message}` : String(err))
    if (out?.started) {
      out.line({ type: 'error', fallback: fail('server_error') })
      out.end()
      return
    }
    sendError(res)
  }
}
