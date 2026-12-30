import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@/styles/tokens.css'
import '@/styles/base.css'
import { App } from '@/App'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)
// The built page already contains its own content (scripts/build/prerender.mjs), and React takes it over. On the development server it is empty
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
