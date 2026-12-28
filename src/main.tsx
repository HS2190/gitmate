import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import '@hs2190.an/iris-tokens/css'
import '@hs2190.an/iris-react/styles.css'
import './styles/global.css'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('#root not found')

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
