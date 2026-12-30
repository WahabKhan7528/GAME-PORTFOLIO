import { StrictMode } from 'react'
import { prerender } from 'react-dom/static'
import { App } from '@/App'

/** The whole page as HTML, all sections included. Called once while building, by scripts/build/prerender.mjs */
export async function render() {
  const { prelude } = await prerender(
    <StrictMode>
      <App />
    </StrictMode>,
    // Every section where it belongs, however long it is, instead of at the end with a script that moves it
    { progressiveChunkSize: Number.POSITIVE_INFINITY },
  )
  return new Response(prelude).text()
}
