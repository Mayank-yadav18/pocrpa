import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { installDemoApi } from './lib/demo'

// Demo mode (npm run demo): answer API calls inside the browser, no backend needed.
if (import.meta.env.VITE_DEMO === 'true') installDemoApi()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
