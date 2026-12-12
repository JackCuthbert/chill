import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app.tsx'
import '@fontsource-variable/nunito'
import './styles/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

// Without this, the iPhone's Now Playing screen stretches the 180px touch icon.
if ('mediaSession' in navigator) {
  navigator.mediaSession.metadata = new MediaMetadata({
    title: 'Only Sitting',
    artwork: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
  })
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
