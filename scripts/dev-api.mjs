// ============================================================
// 로컬 테스트용 API 서버 (기본 포트 8787)
// Vercel 과 같은 핸들러(api/*.ts)를 esbuild 로 묶어 그대로 띄운다.
// .env.local 을 직접 읽는다(dotenv 없이 최소 파서).
//
// 실행: npm run dev:api  (프론트 npm run dev 와 함께 띄우면
//       vite 가 /api 를 http://localhost:8787 로 넘겨 준다)
// 키가 없어도 뜬다. 그때 추천 · 정리는 no_key 안내를 돌려준다.
// ============================================================

import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PORT = Number(process.env.DEV_API_PORT) || 8787

function loadEnvLocal() {
  const p = path.join(ROOT, '.env.local')
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf-8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const eq = t.indexOf('=')
    if (eq === -1) continue
    const key = t.slice(0, eq).trim()
    let val = t.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = val
  }
}
loadEnvLocal()

const ROUTES = ['analyze', 'recommend', 'quota', 'feedback']
const outdir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitmate-api-'))
await build({
  entryPoints: ROUTES.map((r) => path.join(ROOT, 'api', `${r}.ts`)),
  outdir,
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outExtension: { '.js': '.mjs' },
  logLevel: 'warning',
})
// 묶은 파일이 node_modules 를 찾을 수 있게 프로젝트 안 경로로 연결한다
const handlers = {}
for (const r of ROUTES) {
  const src = path.join(outdir, `${r}.mjs`)
  const dst = path.join(ROOT, 'node_modules', '.gitmate-dev', `${r}.mjs`)
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.copyFileSync(src, dst)
  handlers[r] = (await import(pathToFileURL(dst).href + `?t=${Date.now()}`)).default
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {})
      } catch {
        resolve({})
      }
    })
    req.on('error', () => resolve({}))
  })
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  const name = url.pathname.replace(/^\/api\//, '')
  const handler = handlers[name]
  if (!url.pathname.startsWith('/api/') || !handler) {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'Not Found' }))
    return
  }
  // Vercel 의 req/res 모양을 최소로 흉내 낸다
  const vreq = {
    method: req.method,
    headers: { ...req.headers, 'x-real-ip': '127.0.0.1' },
    body: req.method === 'POST' ? await readBody(req) : undefined,
  }
  let code = 200
  const vres = {
    status(c) {
      code = c
      return vres
    },
    setHeader(n, v) {
      res.setHeader(n, v)
    },
    json(body) {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(body))
    },
    end(chunk) {
      if (!res.headersSent) res.writeHead(code)
      res.end(chunk)
    },
    writeHead(c, headers) {
      res.writeHead(c, headers)
    },
    write(chunk) {
      return res.write(chunk)
    },
  }
  try {
    await handler(vreq, vres)
  } catch (err) {
    console.error('[dev-api] error:', err)
    if (!res.headersSent) vres.status(502).json({ fallback: true, reason: 'network_error', message: 'dev 서버 오류' })
    else res.end()
  }
})

server.listen(PORT, () => {
  console.log(`[dev-api] http://localhost:${PORT}/api/{${ROUTES.join(',')}}`)
  console.log(
    process.env.ANTHROPIC_API_KEY
      ? `[dev-api] 실시간 AI 켜짐 (model: ${process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5'})`
      : '[dev-api] ANTHROPIC_API_KEY 없음: 추천 · 정리는 no_key 안내로 동작해요.',
  )
  if (!process.env.GITHUB_TOKEN) console.log('[dev-api] GITHUB_TOKEN 없음: GitHub 확인이 시간당 60회로 제한돼요.')
})
