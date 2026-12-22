// ============================================================
// GitHub 공개 API — 주소 해석, 저장소 정보, README, 검색.
// 모두 무료. GITHUB_TOKEN 이 있으면 시간당 5,000회, 없으면 60회.
// ============================================================

import type { ServerEnv } from './env.js'

export interface RepoMeta {
  /** owner/repo (이름이 바뀐 저장소는 새 이름) */
  slug: string
  owner: string
  name: string
  descEn: string
  stars: number
  topics: string[]
  htmlUrl: string
  /** 공식 사이트 (GitHub 주소가 아닌 http(s) 주소만) */
  homepage: string | null
  archived: boolean
  disabled: boolean
  fork: boolean
  pushedAt: string
  createdAt: string
  license: string | null
  language: string | null
}

/** 다양한 형태의 GitHub 주소에서 owner/repo 를 뽑는다. */
export function parseRepo(input: string): { owner: string; repo: string } | null {
  if (!input) return null
  let s = input.trim()
  s = s.replace(/^git\+/, '').replace(/^git@github\.com:/, 'github.com/')
  s = s.replace(/^https?:\/\//, '').replace(/^www\./, '')
  // owner: 영숫자 · 하이픈 / repo: 영숫자 · . _ - (경로 · 쿼리 삽입 문자 차단)
  const m = s.match(
    /(?:github\.com\/)?([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)\/([A-Za-z0-9._-]+)/,
  )
  if (!m) return null
  const owner = m[1]
  const repo = m[2].replace(/\.git$/, '')
  if (!owner || !repo || owner.toLowerCase() === 'github.com') return null
  return { owner, repo }
}

/** 입력이 GitHub 주소처럼 보이는지 (입력칸 하나에서 주소 · 글 구분) */
export function looksLikeRepoUrl(input: string): boolean {
  const s = input.trim()
  return /github\.com\//i.test(s) || /^git@github\.com:/i.test(s)
}

/** 배지 · HTML · 이미지 제거 후 8,000자 컷 */
export function cleanReadme(raw: string): string {
  let t = raw
  t = t.replace(/<!--[\s\S]*?-->/g, '')
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  t = t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  t = t.replace(/<[^>]+>/g, '')
  t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return t.length > 8000 ? t.slice(0, 8000) : t
}

function headers(env: ServerEnv): Record<string, string> {
  const h: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'gitmate',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (env.GITHUB_TOKEN) h.Authorization = `Bearer ${env.GITHUB_TOKEN}`
  return h
}

function cleanHomepage(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let s = raw.trim()
  if (!s) return null
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    if (!/^https?:$/.test(u.protocol)) return null
    if (/(^|\.)github\.com$/i.test(u.hostname)) return null
    return u.toString()
  } catch {
    return null
  }
}

interface RawRepo {
  full_name?: string
  name?: string
  owner?: { login?: string }
  description?: string | null
  stargazers_count?: number
  topics?: string[]
  html_url?: string
  homepage?: string | null
  archived?: boolean
  disabled?: boolean
  fork?: boolean
  pushed_at?: string
  created_at?: string
  license?: { spdx_id?: string | null; name?: string | null } | null
  language?: string | null
}

function toMeta(j: RawRepo): RepoMeta | null {
  if (!j.full_name) return null
  const [owner, name] = j.full_name.split('/')
  const spdx = j.license?.spdx_id
  return {
    slug: j.full_name,
    owner: j.owner?.login ?? owner,
    name: j.name ?? name,
    descEn: (j.description ?? '').slice(0, 300),
    stars: j.stargazers_count ?? 0,
    topics: Array.isArray(j.topics) ? j.topics.slice(0, 8) : [],
    htmlUrl: j.html_url ?? `https://github.com/${j.full_name}`,
    homepage: cleanHomepage(j.homepage),
    archived: Boolean(j.archived),
    disabled: Boolean(j.disabled),
    fork: Boolean(j.fork),
    pushedAt: j.pushed_at ?? '',
    createdAt: j.created_at ?? '',
    license: spdx && spdx !== 'NOASSERTION' ? spdx : (j.license?.name ?? null),
    language: j.language ?? null,
  }
}

const SLUG_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\/[A-Za-z0-9._-]+$/

export async function fetchRepoMeta(slug: string, env: ServerEnv): Promise<RepoMeta | null> {
  if (!SLUG_RE.test(slug)) return null
  const [owner, repo] = slug.split('/')
  try {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers: headers(env) },
    )
    if (!res.ok) return null
    return toMeta((await res.json()) as RawRepo)
  } catch {
    return null
  }
}

export async function fetchReadme(slug: string, env: ServerEnv): Promise<string> {
  if (!SLUG_RE.test(slug)) return ''
  const [owner, repo] = slug.split('/')
  try {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`,
      { headers: headers(env) },
    )
    if (!res.ok) return ''
    const j = (await res.json()) as { content?: string }
    if (!j.content) return ''
    return Buffer.from(j.content.replace(/\n/g, ''), 'base64').toString('utf-8')
  } catch {
    return ''
  }
}

/** 내려받을 수 있는 배포본(릴리스)이 있는지 */
export async function hasReleases(slug: string, env: ServerEnv): Promise<boolean> {
  if (!SLUG_RE.test(slug)) return false
  const [owner, repo] = slug.split('/')
  try {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=1`,
      { headers: headers(env) },
    )
    if (!res.ok) return false
    const arr = (await res.json()) as unknown[]
    return Array.isArray(arr) && arr.length > 0
  } catch {
    return false
  }
}

/** 저장소 검색 (별 많은 순). 새로 나온 도구를 보충하는 데만 쓴다. */
export async function searchRepos(
  q: string,
  env: ServerEnv,
  perPage = 10,
  page = 1,
): Promise<RepoMeta[]> {
  const query = q.replace(/[^\p{L}\p{N}\s:._-]/gu, ' ').trim().slice(0, 120)
  if (!query) return []
  try {
    const url = new URL('https://api.github.com/search/repositories')
    url.searchParams.set('q', `${query} archived:false fork:false stars:>=200`)
    url.searchParams.set('sort', 'stars')
    url.searchParams.set('per_page', String(perPage))
    url.searchParams.set('page', String(Math.max(1, Math.min(10, page))))
    const res = await fetch(url, { headers: headers(env) })
    if (!res.ok) return []
    const j = (await res.json()) as { items?: RawRepo[] }
    return (j.items ?? []).map(toMeta).filter((m): m is RepoMeta => m !== null)
  } catch {
    return []
  }
}

const DAY = 86400 * 1000

/**
 * 규칙으로 거르기 — 보관 · 비활성 · 포크 · 2년 넘게 방치 · 별 100 미만 ·
 * 만든 지 30일 안 된 저장소(별을 부풀린 새 저장소 차단)는 뺀다.
 */
export function passesRules(m: RepoMeta, now = Date.now()): boolean {
  if (m.archived || m.disabled || m.fork) return false
  if (m.stars < 100) return false
  const pushed = Date.parse(m.pushedAt)
  if (!Number.isFinite(pushed) || now - pushed > 730 * DAY) return false
  const created = Date.parse(m.createdAt)
  if (Number.isFinite(created) && now - created < 30 * DAY) return false
  return true
}
