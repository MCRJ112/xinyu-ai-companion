/* End-to-end test for the built Electron main process, with Electron stubbed. */
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const http = require('node:http')
const Module = require('node:module')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const userData = path.join(root, 'shots', 'userdata-test')
fs.rmSync(userData, { recursive: true, force: true })
fs.mkdirSync(userData, { recursive: true })

const handlers = new Map()
const listeners = new Map()
const sentEvents = []
let receivedAuthorization = ''
let receivedBody = null

class FakeWebContents extends EventEmitter {
  constructor() {
    super()
    this.sent = []
  }

  send(channel, payload) {
    this.sent.push({ channel, payload })
    sentEvents.push(payload)
  }

  isDestroyed() {
    return false
  }
}

class FakeWindow extends EventEmitter {
  constructor() {
    super()
    this.webContents = new FakeWebContents()
    this.maximized = false
  }

  loadFile() {}
  loadURL() {}
  show() {}
  minimize() {}
  maximize() {
    this.maximized = true
  }
  unmaximize() {
    this.maximized = false
  }
  isMaximized() {
    return this.maximized
  }
  close() {}
  static getAllWindows() {
    return []
  }
}

const app = new EventEmitter()
app.getPath = (name) => (name === 'documents' ? path.join(userData, 'documents') : userData)
app.getVersion = () => '1.0.0-test'
app.disableHardwareAcceleration = () => {}
app.requestSingleInstanceLock = () => true
app.whenReady = () => Promise.resolve()
app.quit = () => {}
app.isPackaged = false
app.setAppUserModelId = () => {}

const ipcMain = {
  handle: (channel, handler) => handlers.set(channel, handler),
  on: (channel, handler) => listeners.set(channel, handler)
}

const electronMock = {
  app,
  BrowserWindow: FakeWindow,
  dialog: {
    showSaveDialog: async () => ({ canceled: true })
  },
  ipcMain,
  Menu: { setApplicationMenu: () => {} },
  nativeTheme: { shouldUseDarkColors: false },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (value) => Buffer.from(`enc:${value}`, 'utf8'),
    decryptString: (buffer) =>
      buffer.toString('utf8').replace(/^enc:/, '')
  },
  session: {
    defaultSession: {
      setPermissionRequestHandler: () => {},
      webRequest: { onHeadersReceived: () => {} }
    }
  },
  shell: {
    openExternal: async () => {},
    openPath: async () => ''
  }
}

const originalLoad = Module._load
Module._load = function (request, parent, isMain) {
  if (request === 'electron') return electronMock
  return originalLoad.call(this, request, parent, isMain)
}

const server = http.createServer((request, response) => {
  receivedAuthorization = request.headers.authorization || ''
  let body = ''
  request.on('data', (chunk) => {
    body += chunk
  })
  request.on('end', () => {
    try {
      receivedBody = JSON.parse(body)
    } catch {
      receivedBody = null
    }

    if (!request.url.endsWith('/chat/completions')) {
      response.writeHead(404)
      response.end('not found')
      return
    }

    if (!receivedBody?.stream) {
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.end(
        JSON.stringify({
          choices: [{ message: { content: '连接成功' } }]
        })
      )
      return
    }

    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    })
    const chunks = ['你', '好', '，', '我在', '。', '慢慢说。']
    for (const text of chunks) {
      response.write(
        `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`
      )
    }
    response.write('data: [DONE]\n\n')
    response.end()
  })
})

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitFor(check, timeoutMs = 4000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const value = check()
    if (value) return value
    await wait(30)
  }
  throw new Error('Timed out waiting for condition')
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`)
}

async function main() {
  await new Promise((resolve) => server.listen(18765, '127.0.0.1', resolve))
  require(path.join(root, 'out', 'main', 'index.js'))

  await waitFor(() => handlers.has('app:bootstrap'))
  const bootstrap = await handlers.get('app:bootstrap')()
  assert(bootstrap.settings.model === 'deepseek-chat', 'default model')
  assert(bootstrap.settings.hasApiKey === false, 'no key initially')
  assert(bootstrap.data.sessions.length === 0, 'empty initial data')

  const saved = await handlers.get('settings:save')({}, {
    baseUrl: 'http://127.0.0.1:18765/v1',
    model: 'mock-model',
    temperature: 0.6,
    profile: {
      userName: '测试者',
      theme: 'dark',
      enterToSend: true,
      responseStyle: 'balanced',
      includeMoodContext: true,
      crisisBanner: true
    },
    apiKey: 'test-key-1234'
  })
  assert(saved.hasApiKey === true, 'key saved')
  assert(saved.apiKeyHint === '••••1234', 'key hint masked')
  assert(!JSON.stringify(saved).includes('test-key'), 'key never exposed to renderer')

  const settingsFile = path.join(userData, 'settings.json')
  const rawSettings = fs.readFileSync(settingsFile, 'utf8')
  assert(!rawSettings.includes('test-key-1234'), 'api key encrypted at rest')
  const storedSettings = JSON.parse(rawSettings)
  const decryptedAtRest = Buffer.from(storedSettings.apiKeyEnc, 'base64').toString('utf8')
  assert(decryptedAtRest === 'enc:test-key-1234', 'encrypted payload stored')

  const tested = await handlers.get('settings:test')({}, {
    baseUrl: 'http://127.0.0.1:18765/v1',
    model: 'mock-model'
  })
  assert(tested.ok === true, `connection test: ${tested.message}`)
  assert(tested.reply.includes('连接成功'), 'test reply parsed')

  const requestId = 'test-request-1'
  listeners.get('chat:start')(
    { sender: new FakeWebContents() },
    {
      requestId,
      messages: [{ role: 'user', content: '你好' }],
      moodContext: '有点疲惫（3/5）'
    }
  )
  await waitFor(() => sentEvents.some((event) => event.requestId === requestId && event.type === 'done'))
  const deltas = sentEvents
    .filter((event) => event.requestId === requestId && event.type === 'delta')
    .map((event) => event.text)
    .join('')
  assert(deltas === '你好，我在。慢慢说。', `stream content: ${deltas}`)
  assert(receivedAuthorization === 'Bearer test-key-1234', 'authorization header')
  assert(receivedBody.model === 'mock-model', 'model sent')
  assert(receivedBody.stream === true, 'stream requested')
  assert(receivedBody.messages[0].role === 'system', 'system prompt present')
  assert(receivedBody.messages.at(-1).content === '你好', 'user message sent')

  const sampleData = {
    version: 1,
    sessions: [
      {
        id: 's1',
        title: '你好',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [
          {
            id: 'm1',
            role: 'user',
            content: '你好',
            createdAt: new Date().toISOString()
          },
          {
            id: 'm2',
            role: 'assistant',
            content: '',
            createdAt: new Date().toISOString()
          }
        ]
      }
    ],
    moods: [
      {
        date: '2026-12-07',
        score: 4,
        emotions: ['平静'],
        note: '还不错',
        createdAt: new Date().toISOString()
      }
    ],
    activeSessionId: 's1'
  }
  const savedData = await handlers.get('data:save')({}, sampleData)
  assert(savedData.ok === true, 'data save succeeds')
  const reloaded = await handlers.get('app:bootstrap')()
  assert(reloaded.data.sessions.length === 1, 'session persisted')
  assert(reloaded.data.sessions[0].messages.length === 1, 'empty stream placeholder dropped')
  assert(reloaded.data.moods[0].score === 4, 'mood persisted')

  console.log(
    JSON.stringify(
      {
        ok: true,
        connectionTestMs: tested.latencyMs,
        streamedText: deltas,
        authHeader: receivedAuthorization,
        keyEncrypted: true,
        persisted: true
      },
      null,
      2
    )
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => {
    server.close()
    setTimeout(() => process.exit(process.exitCode || 0), 100)
  })
