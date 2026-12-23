import { randomBytes } from 'node:crypto'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

// Vite injects inline scripts and styles in dev: allow them by nonce there, the built page stays strict.
const devCspNonce = (nonce: string): Plugin => ({
  name: 'sly-dev-csp-nonce',
  apply: 'serve',
  config: () => ({ html: { cspNonce: nonce } }),
  transformIndexHtml: (html) =>
    html.replace(/(script|style)-src 'self'/g, `$& 'nonce-${nonce}'`),
})

export default defineConfig({
  plugins: [react(), tailwindcss(), devCspNonce(randomBytes(16).toString('base64'))],
  server: { headers: securityHeaders },
  preview: { headers: securityHeaders },
})
