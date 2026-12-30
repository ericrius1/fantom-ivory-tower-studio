// Fantom Studio: the studio page in its own window.
// It opens the live site, so every deploy shows up here without reinstalling. With no
// internet it serves the copy bundled at package time from the same address, so saved
// progress is the same either way.
const { app, BrowserWindow, Menu, nativeTheme, net, protocol, screen, session, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const SITE = 'https://ericrius1.github.io/fantom-ivory-tower-studio/'
const ORIGIN = new URL(SITE).origin
const APP_ID = 'studio.fantom.ivorytower'
const BUNDLED = path.join(__dirname, '..', 'site')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
// MIDI needs no prompt here: this window only ever shows the studio.
const ALLOWED = new Set(['midi', 'midiSysex', 'screen-wake-lock', 'clipboard-sanitized-write', 'fullscreen'])

const hidden = app.commandLine.hasSwitch('test-hidden')
const forceOffline = app.commandLine.hasSwitch('test-offline')
const dataFile = (name) => path.join(app.getPath('userData'), name)
let win = null
let offline = false

app.setAppUserModelId(APP_ID)
// Notes arrive over MIDI, not from a click, and must still be able to make sound.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.whenReady().then(start)
  app.on('window-all-closed', () => app.quit())
}

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function serveBundled(on) {
  if (on === offline) return
  offline = on
  if (!on) return protocol.unhandle('https')
  protocol.handle('https', async (request) => {
    if (!request.url.startsWith(SITE)) return net.fetch(request, { bypassCustomProtocolHandlers: true })
    const name = decodeURIComponent(new URL(request.url).pathname.slice(new URL(SITE).pathname.length)) || 'index.html'
    const file = path.join(BUNDLED, name)
    if (!file.startsWith(BUNDLED + path.sep) || !fs.existsSync(file)) return new Response('Not found', { status: 404 })
    const res = await net.fetch(pathToFileURL(file).href)
    return new Response(res.body, { headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' } })
  })
}

function load() {
  if (offline || forceOffline || !net.isOnline()) serveBundled(true)
  void win.loadURL(SITE).catch(() => {})
}

function reload() {
  serveBundled(forceOffline || !net.isOnline())
  win.webContents.reloadIgnoringCache()
}

/** seed.json holds saved entries to start from, such as progress made in a browser. Used once. */
async function applySeed() {
  const seed = readJson(dataFile('seed.json'))
  if (!seed) return
  const added = await win.webContents.executeJavaScript(
    `(() => { const seed = ${JSON.stringify(seed)}; let n = 0
      for (const [k, v] of Object.entries(seed)) if (localStorage.getItem(k) === null) { localStorage.setItem(k, v); n++ }
      return n })()`,
  )
  fs.rmSync(dataFile('seed.json'), { force: true })
  return added
}

function windowPlace() {
  const saved = readJson(dataFile('window.json'))
  if (!saved) return { width: 1440, height: 900, maximized: true }
  const area = screen.getDisplayMatching(saved).workArea
  const onScreen = saved.x < area.x + area.width - 80 && saved.x + saved.width > area.x + 80 && saved.y >= area.y - 10 && saved.y < area.y + area.height - 80
  return onScreen ? saved : { width: saved.width, height: saved.height, maximized: saved.maximized }
}

function start() {
  const allowed = (permission, from) => ALLOWED.has(permission) && (permission === 'fullscreen' || from === ORIGIN)
  const originOf = (url) => {
    try {
      return new URL(url).origin
    } catch {
      return ''
    }
  }
  session.defaultSession.setPermissionCheckHandler((_wc, permission, from) => allowed(permission, originOf(from)))
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done, details) => done(allowed(permission, originOf(details.requestingUrl))))

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'View',
        submenu: [
          { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: reload },
          { role: 'togglefullscreen' },
          { type: 'separator' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { role: 'resetZoom' },
          { type: 'separator' },
          { role: 'toggleDevTools' },
          { role: 'quit' },
        ],
      },
    ]),
  )

  const { maximized, ...place } = windowPlace()
  win = new BrowserWindow({
    ...place,
    minWidth: 480,
    minHeight: 400,
    show: false,
    title: 'Fantom Studio',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111715' : '#eef1ee',
    autoHideMenuBar: true,
    // Lessons keep time and keep listening to the piano while another window is in front.
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  })

  let shown = hidden
  const reveal = () => {
    if (shown) return
    shown = true
    if (maximized) win.maximize()
    win.show()
  }
  win.once('ready-to-show', reveal)
  win.on('close', () => {
    if (!hidden) fs.writeFileSync(dataFile('window.json'), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }))
  })
  win.on('closed', () => (win = null))

  const wc = win.webContents
  wc.on('did-finish-load', async () => {
    if (wc.getURL().startsWith(SITE) && (await applySeed())) wc.reload()
  })
  // Any trouble reaching the site falls back to the bundled copy, once.
  const fallBack = () => {
    if (offline || !win) return
    serveBundled(true)
    void win.loadURL(SITE).catch(() => {})
  }
  wc.on('did-fail-load', (_e, code, _text, _url, isMainFrame) => isMainFrame && code !== -3 && fallBack())
  wc.on('did-navigate', (_e, _url, status) => status >= 400 && fallBack())
  let ready = false
  wc.once('dom-ready', () => (ready = true))
  setTimeout(() => !ready && fallBack(), 8000)

  // Other pages open in the default browser; this window stays on the studio.
  const openOutside = (url) => /^https?:\/\//.test(url) && void shell.openExternal(url)
  wc.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
  wc.on('will-navigate', (e, url) => {
    if (url.startsWith(SITE)) return
    e.preventDefault()
    openOutside(url)
  })

  load()
  if (app.isPackaged && !hidden) addToStartMenu()
}

/** The shortcut carries the app's ID, so Windows shows its name and icon and can pin it. */
function addToStartMenu() {
  const link = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Fantom Studio.lnk')
  try {
    if (fs.existsSync(link)) {
      const now = shell.readShortcutLink(link)
      if (now.target.toLowerCase() === process.execPath.toLowerCase() && now.appUserModelId === APP_ID) return
    }
    shell.writeShortcutLink(link, {
      target: process.execPath,
      cwd: path.dirname(process.execPath),
      icon: process.execPath,
      iconIndex: 0,
      appUserModelId: APP_ID,
      description: 'Learn The Ivory Tower on the FANTOM 6 EX',
    })
  } catch (error) {
    console.error('Could not add the Start Menu shortcut:', error)
  }
}
