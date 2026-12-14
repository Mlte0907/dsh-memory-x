import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const tmpOut = path.join(distDir, '.client.raw.cjs')
const finalOut = path.join(distDir, 'client.js')

mkdirSync(distDir, { recursive: true })

execFileSync(
  process.execPath,
  [
    path.join(root, 'node_modules', 'esbuild', 'bin', 'esbuild'),
    path.join(root, 'src', 'client.ts'),
    '--bundle',
    '--format=cjs',
    '--platform=browser',
    '--target=es2022',
    '--external:react',
    `--outfile=${tmpOut}`,
  ],
  { stdio: 'inherit' },
)

const rawBody = readFileSync(tmpOut, 'utf8')
rmSync(tmpOut, { force: true })

const wrapped = `// dsh-memory-x embedded DSH client UI (sidebar + conversation top tab)
;(function () {
  if (typeof window === 'undefined' || !window.__ModuleLoader__) return
  window.__ModuleLoader__.load({
    id: 'dsh-memory-x',
    factory: function (require) {
      var module = { exports: {} }
      var exports = module.exports
      Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
${rawBody}
      return module.exports
    },
  })
})()
`

writeFileSync(finalOut, wrapped, 'utf8')
console.log(`Built ${path.relative(root, finalOut)} (${Buffer.byteLength(wrapped, 'utf8')} bytes)`)
