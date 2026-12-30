// Builds the studio page, bundles it for offline use, and packages the app into
// out/Fantom Studio-win32-x64.
import { execSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { packager } from '@electron/packager'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
execSync('npm run build', { cwd: path.dirname(root), stdio: 'inherit' })
rmSync(path.join(root, 'site'), { recursive: true, force: true })
cpSync(path.join(root, '..', 'dist'), path.join(root, 'site'), { recursive: true })

const [out] = await packager({
  dir: root,
  out: path.join(root, 'out'),
  name: 'Fantom Studio',
  platform: 'win32',
  arch: 'x64',
  overwrite: true,
  prune: true,
  asar: true,
  icon: path.join(root, 'assets', 'icon.ico'),
  win32metadata: { CompanyName: 'Fantom Studio', FileDescription: 'Fantom Studio', ProductName: 'Fantom Studio' },
  ignore: [/^\/out($|\/)/, /^\/scripts($|\/)/],
})
console.log(`Packaged ${out}`)
