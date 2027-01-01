// Starts the built server and checks that the home page and health check answer.
import { spawn } from 'node:child_process'

const port = '4173'
const server = spawn('node', ['apps/web/.output/server/index.mjs'], {
  env: { ...process.env, PORT: port },
  stdio: 'inherit',
})
const base = `http://127.0.0.1:${port}`

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      return await fetch(`${base}/health`)
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  }
  throw new Error('The server did not start')
}

try {
  const health = await waitForServer()
  const body = await health.json()
  if (!health.ok || body.status !== 'ok') throw new Error('Health check failed')
  const home = await fetch(base)
  if (!home.ok || !(await home.text()).includes('Public demo')) {
    throw new Error('Home page failed')
  }
  console.log('Smoke test passed')
} finally {
  server.kill()
}
