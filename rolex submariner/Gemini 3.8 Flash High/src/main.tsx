import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/global.css'

// StrictMode's double-mount churns R3F canvas roots (synchronous unmount during
// render); disabled for the persistent WebGL stage.
createRoot(document.getElementById('root')!).render(<App />)
