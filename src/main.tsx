import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 아이리스 스타일을 화면 코드보다 먼저 불러와야, 화면 CSS가 아이리스 부품 위에 덧입힌 규칙
// (예: 좁은 화면에서 검색 버튼 숨김)이 아이리스 기본값에 덮이지 않는다
import '@hs2190.an/iris-tokens/css'
import '@hs2190.an/iris-react/styles.css'
import App from './App'
import './styles/global.css'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('#root not found')

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
