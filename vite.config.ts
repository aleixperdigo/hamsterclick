import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages serves project sites under /{repo-name}/. Vite needs to know
// this so it prefixes asset URLs correctly. Override at build-time with
// `VITE_BASE_PATH=/your-repo/` if your repo is named differently.
const BASE = process.env.VITE_BASE_PATH ?? '/hamsterclick/'

export default defineConfig({
  base: BASE,
  plugins: [react(), tailwindcss()],
})
