import { getResource } from '../data/resources'

const BRAND = '깃메이트'
export const DEFAULT_TITLE = '깃메이트 · GitHub 자료를 나에게 맞게'

/**
 * 라우트 → 문서 제목.
 * 제목을 쓰는 쪽(ScrollToTop의 GA 페이지뷰)이 페이지보다 effect가 먼저 돌기 때문에
 * 페이지마다 세팅하지 않고 경로에서 한 번에 만든다.
 */
export function routeTitle(pathname: string, search: string): string {
  const params = new URLSearchParams(search)
  if (pathname === '/') return DEFAULT_TITLE
  if (pathname === '/find') {
    const q = params.get('q')?.trim()
    return q ? `${q} · 추천 · ${BRAND}` : `추천 · ${BRAND}`
  }
  if (pathname === '/saved') return `담아 둔 자료 · ${BRAND}`
  if (pathname === '/shared') return `공유받은 목록 · ${BRAND}`
  if (pathname === '/picks') return `미리 정리해 둔 자료 · ${BRAND}`
  const pick = pathname.match(/^\/picks\/(.+)$/)
  if (pick) {
    const r = getResource(decodeURIComponent(pick[1]))
    return r ? `${r.name.split('/').pop()?.trim()} · ${BRAND}` : `자료 · ${BRAND}`
  }
  const repo = pathname.match(/^\/repo\/[^/]+\/([^/]+)$/)
  if (repo) return `${decodeURIComponent(repo[1])} · ${BRAND}`
  return DEFAULT_TITLE
}
