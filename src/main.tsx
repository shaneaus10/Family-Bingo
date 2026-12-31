import { createRoot } from 'react-dom/client'
import '@fontsource/la-belle-aurore/latin-400.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-800.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
