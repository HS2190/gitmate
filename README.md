# 깃메이트 (GitMate)

GitHub에 있는 AI 도구를 한국어로 찾고 바로 쓰게 돕는 웹 서비스입니다.
디자이너 · 기획자 · 마케터처럼 개발자가 아닌 사람이 영어 문서를 읽다 멈추거나, 다시 AI에 묻지 않아도 되게 만드는 것이 목표입니다.

사이트: https://gitmate-navy.vercel.app

![첫 화면](screenshots/01-home-desktop.png)

## 무엇을 하나

1. **찾기:** 하려는 일을 적고 역할을 고르면, 그 일에 맞는 도구를 최대 10개 추천합니다. 없으면 「다른 10개 추천 받기」로 이어서 찾습니다.
2. **정리:** 도구를 고르면 한국어 요약, 내 역할에서 쓰는 법, 시작하는 법, 막히는 곳과 넘어가는 법을 보여 줍니다. GitHub 주소를 바로 넣어도 됩니다.
3. **바로 쓰기:** 웹에서 쓰는 도구는 웹사이트로, 설치하는 도구는 공식 사이트 · 내려받기 페이지로 바로 보냅니다.
4. **담아 두기 · 공유:** 마음에 드는 도구는 이 브라우저에 담아 두고, 목록을 링크 하나로 보낼 수 있습니다. 로그인은 없습니다.

| 추천 결과 | 자세히 보기 |
|---|---|
| ![추천 결과](screenshots/03-results-desktop.png) | ![자세히 보기](screenshots/04-detail-desktop.png) |

| 모바일 추천 | 모바일 자세히 보기 | 담아 둔 자료 |
|---|---|---|
| ![모바일 추천](screenshots/05-results-mobile.png) | ![모바일 자세히 보기](screenshots/06-detail-mobile.png) | ![담아 둔 자료](screenshots/07-saved-mobile.png) |

## 추천이 만들어지는 과정

```
조건(하려는 일 · 역할 · 쓰는 방식)
  → ① 후보 고르기: Claude가 지금도 관리되는 도구 후보 약 30개와 검색어 4개를 고름
  → ② GitHub 확인: 후보가 실제로 있는지, 최근에 업데이트됐는지 GitHub API로 확인
                    + 검색어로 새 도구를 보충
  → ③ 규칙 거르기: 보관 · 포크 · 2년 넘게 방치 · 별 100개 미만 · 만든 지 30일 안 된 저장소 제외
  → ④ 판정 · 정리: Claude가 비개발자가 쓸 수 있는지 판정하고 카드 문구를 씀
                    (개발자용 부품 · 성인물 · 의심 저장소 제외)
  → 10개씩 보여 주고, 「다른 10개」는 남은 후보와 다음 검색 결과로 이어 감
```

- AI가 도구 이름을 지어내도 ② 단계에서 걸러집니다. 화면에는 GitHub에서 확인된 저장소만 나옵니다.
- 같은 조건의 결과는 하루 동안 저장해 두고 다시 씁니다.
- 「보관됨 · 2년 넘게 업데이트 없음」 같은 안내는 AI가 아니라 서버가 GitHub 정보로 붙입니다.

## 쓰는 횟수와 비용

- **1명 하루 50번:** 추천 받기 · 자세히 보기 정리 한 번이 1번입니다. 한국 시간 0시에 다시 채워집니다.
- **줄지 않는 경우:** 저장된 결과를 다시 볼 때, AI 호출이 실패했을 때.
- **전체 하루 상한:** 기본 1,000번(`GLOBAL_DAILY_LIMIT`). 사용자에게는 보이지 않는 안전장치입니다.
- **모델:** Claude Haiku 5.5. 추천 1번에 약 2~3원, 정리 1번에 약 1~2원입니다(실측, 환율 1,450원).
- 실제 지출 상한은 Anthropic 콘솔의 월 지출 상한으로 거는 것을 권장합니다.

![하루 한도](screenshots/09-daily-limit-desktop.png)

## 실행

```bash
npm install
cp .env.local.example .env.local   # 값 채우기 (.env.local 은 커밋되지 않음)

npm run dev       # 터미널 1: 화면 (http://localhost:5173, /api 는 8787 로 전달)
npm run dev:api   # 터미널 2: API 서버 (http://localhost:8787, .env.local 을 읽음)
```

- `ANTHROPIC_API_KEY`가 없으면 추천 · 정리 대신 「미리 정리해 둔 자료」(10개)로 안내합니다.
- 확인 명령: `npm run build`(화면 타입 검사 + 빌드), `npm run api:check`(API 타입 검사).

## 환경 변수

| 변수 | 필요 | 설명 |
|---|---|---|
| `ANTHROPIC_API_KEY` | 추천 · 정리에 필요 | 없으면 미리 정리해 둔 자료로 안내 |
| `ANTHROPIC_MODEL` | | 비우면 `claude-haiku-5-5` |
| `GITHUB_TOKEN` | 공개 배포에 필요 | 권한 없는 읽기 전용 토큰이면 충분. 없으면 GitHub API가 시간당 60회로 막힘 |
| `KV_REST_API_URL` · `KV_REST_API_TOKEN` | 공개 배포에 필요 | Upstash Redis(Vercel KV). 없으면 하루 한도 · 저장 결과가 서버가 새로 뜰 때마다 초기화 |
| `DAILY_LIMIT` · `GLOBAL_DAILY_LIMIT` | | 1명 하루 횟수(기본 50) · 전체 하루 상한(기본 1000) |

## 배포 (Vercel)

1. 저장소를 Vercel에 연결합니다. `api/` 폴더가 서버리스 함수로, `dist/`가 화면으로 배포됩니다(`vercel.json`).
2. Settings → Environment Variables에 위 변수를 넣습니다. Preview 환경에도 넣어야 미리보기 주소에서 AI 기능이 돌아갑니다.
3. Storage에서 KV(Upstash)를 연결합니다.
4. Anthropic 콘솔에서 월 지출 상한을 겁니다.

## 화면 주소 (HashRouter)

| 경로 | 화면 |
|---|---|
| `/` | 첫 화면: 역할 고르기, 입력칸 하나(하려는 일 · GitHub 주소), 예시 |
| `/find?q=..&role=..&use=..&free=..&os=..` | 추천 결과: 10개씩 · 다른 10개 · 조건 바꾸기 |
| `/repo/:owner/:name?q=..&role=..` | 자세히 보기: 실시간 정리 |
| `/picks` · `/picks/:id` | 미리 정리해 둔 자료 (횟수를 쓰지 않음) |
| `/saved` | 담아 둔 자료 (이 브라우저에 저장) · 목록 링크 복사 |
| `/shared?d=..` | 공유받은 목록 (목록 내용이 링크 안에 들어 있음) |

예전 주소(`/resource/:id`, `/analyze?url=..`)는 새 화면으로 이어집니다.
해시 라우팅이라 링크 미리보기는 모든 화면이 같은 이미지(`public/og.png`)를 씁니다.

## 구조

```
api/
  recommend.ts · analyze.ts · quota.ts   서버리스 핸들러
  _lib/
    recommend.ts   추천: 후보 고르기 → GitHub 확인 → 규칙 거르기 → 판정
    analyze.ts     자세히 보기 정리
    claude.ts      Claude 호출 (구조화된 JSON 출력, 거절 처리)
    github.ts      GitHub 메타 · README · 검색, 거르기 규칙
    quota.ts       하루 한도 (한국 시간 0시 갱신)
    kv.ts          Upstash REST, 없으면 메모리
src/
  pages/        Home · Find · Repo · Picks · Saved · Shared
  components/   TopBar · RepoCard · DetailView · LoadingSteps · StateBlock · Button · Chip
  lib/          api(서버 호출) · store(역할 · 담아 두기) · share(목록 링크) · routes · format
  data/         resources.ts (미리 정리해 둔 자료 10개)
  styles/       tokens.css · global.css
scripts/dev-api.mjs   로컬 API 서버
```

## 검증 범위

- **실제 호출로 확인:** 「디자이너 · 사진 화질 키우기」, 「기획자 · 회의 녹음 → 회의록」, 「디자이너 · 무드보드 · 웹에서만」 추천과 다른 10개, 자세히 보기 정리, 저장 결과 다시 보기(횟수 안 줄어듦).
- **비용 없이 확인:** 키 없음 · 잘못된 주소 안내, 하루 50번째 · 51번째, 실패 시 횟수 되돌림, GitHub 확인 · 거르기 규칙, 목록 링크 복사 → 다른 브라우저에서 열기 → 담기.
- **화면:** 데스크톱 1440 · 모바일 390에서 전 화면 캡처, 가로 넘침 없음.
- **한계:** 좁은 주제는 10개가 안 될 수 있고, 찾은 만큼만 보여 줍니다. AI 판정은 경계에 있는 도구에서 가끔 달라집니다. 정리 내용은 원문과 다를 수 있어 화면마다 원문 확인을 안내합니다.
- **효과는 가설:** 「다시 AI에 묻지 않게 된다」는 실사용 데이터로 검증하지 않은 가설입니다.
