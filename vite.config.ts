import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

const appRoot = fileURLToPath(new URL('./apps/web', import.meta.url))

export default defineConfig({
  root: appRoot,
  resolve: { alias: { '~': fileURLToPath(new URL('./apps/web/src', import.meta.url)) } },
  plugins: [tailwindcss(), tanstackStart(), nitro(), viteReact()],
})
