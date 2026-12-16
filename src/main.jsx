import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { StoreProvider } from './store/StoreContext.jsx'
import { ToastProvider } from './store/ToastContext.jsx'

import { registerServiceWorker } from './utils/pwa.js'

import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/video.css'
import './styles/watch.css'
import './styles/pages.css'
import './styles/youtube.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <StoreProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
)

registerServiceWorker()
