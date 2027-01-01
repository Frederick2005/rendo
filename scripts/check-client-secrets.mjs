import { readdir, readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const roots = [resolve('apps/web/.output/public'), resolve('apps/web/dist')]

const forbidden = [
  ['service-role key variable', /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?SUPABASE_SERVICE_ROLE_KEY/i],
  ['Supabase secret key variable', /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?SUPABASE_SECRET_KEY/i],
  ['server database URL variable', /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?SUPABASE_DB_URL/i],
  ['session encryption secret variable', /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?SESSION_COOKIE_SECRET/i],
  ['Flutterwave secret key variable', /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?FLW_SECRET_KEY/i],
  ['Flutterwave webhook hash variable', /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?FLW_SECRET_HASH/i],
  ['Flutterwave secret key value', /FLWSECK_(?:TEST|LIVE)-[A-Za-z0-9_-]{8,}/],
  [
    'database password variable',
    /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?(?:SUPABASE_DB_PASSWORD|RENDO_SERVER_LOGIN_PASSWORD)/i,
  ],
  [
    'generic database URL variable',
    /(?:VITE_|NEXT_PUBLIC_|PUBLIC_)?(?:DATABASE_URL|POSTGRES_URL)/i,
  ],
  ['Supabase secret key value', /sb_secret_[A-Za-z0-9_-]{8,}/],
  ['PostgreSQL connection URL', /postgres(?:ql)?:\/\/[^\s"'<>]+/i],
  ['restricted server login role', /rendo_server_login/i],
  ['private runtime role', /rendo_runtime|rendo_function_owner/i],
]

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...(await collectFiles(path)))
    else if (entry.isFile()) files.push(path)
  }
  return files
}

const existingRoots = []
for (const root of roots) {
  try {
    if ((await stat(root)).isDirectory()) existingRoots.push(root)
  } catch {
    // A build target may not exist for this bundler version.
  }
}

if (existingRoots.length === 0) {
  throw new Error(
    'No browser build directory found; expected apps/web/.output/public or apps/web/dist',
  )
}

let failures = 0
for (const root of existingRoots) {
  for (const file of await collectFiles(root)) {
    const content = await readFile(file, 'utf8')
    for (const [label, pattern] of forbidden) {
      if (pattern.test(content)) {
        console.error(`Forbidden ${label} found in browser output: ${file}`)
        failures += 1
      }
    }
  }
}

if (failures > 0) {
  process.exitCode = 1
} else {
  console.log(
    `Browser bundle secret scan passed (${existingRoots.length} output directory/directories checked).`,
  )
}
