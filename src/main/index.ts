import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  safeStorage,
  session,
  shell
} from 'electron'
import {
  appendFileSync,
  mkdirSync,
  promises as fs,
  writeFileSync
} from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import type {
  AppData,
  AppSettings,
  BootstrapPayload,
  ChatMessage,
  ChatSession,
  ChatStartPayload,
  ChatStreamEvent,
  ExportResult,
  MoodEntry,
  PublicSettings,
  ResponseStyle,
  SaveDataResult,
  SaveSettingsInput,
  StoredSettings,
  TestConnectionInput,
  TestConnectionResult
} from '../shared/types'

const DEFAULT_SETTINGS: StoredSettings = {
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
  temperature: 0.7,
  profile: {
    userName: '',
    theme: 'light',
    enterToSend: true,
    responseStyle: 'balanced',
    includeMoodContext: true,
    crisisBanner: true
  }
}

// Keep Chromium's profile, cache, and session paths ASCII-only. On some
// hardened Windows setups a non-ASCII userData path aborts browser startup
// before `whenReady`, even though Node itself can write to that directory.
const USER_DATA_PATH = join(
  process.env.APPDATA || process.env.LOCALAPPDATA || process.cwd(),
  'Xinyu'
)
try {
  app.setPath('userData', USER_DATA_PATH)
} catch {
  // Fall back to Electron's default if the explicit path is unavailable.
}

const DEBUG_LOG =
  process.env.XINYU_DEBUG_LOG ||
  (app.isPackaged ? join(USER_DATA_PATH, 'startup.log') : '')
let firstDebugWrite = true

function debugLog(message: string): void {
  if (!DEBUG_LOG) return
  try {
    if (firstDebugWrite) {
      firstDebugWrite = false
      mkdirSync(dirname(DEBUG_LOG), { recursive: true })
      writeFileSync(DEBUG_LOG, '')
    }
    appendFileSync(DEBUG_LOG, `${new Date().toISOString()} ${message}\n`)
  } catch {
    // Logging must never prevent the app from starting.
  }
}

process.on('uncaughtException', (error) => {
  debugLog(`uncaughtException: ${error.stack ?? error.message}`)
})

process.on('unhandledRejection', (reason) => {
  debugLog(`unhandledRejection: ${String(reason)}`)
})

debugLog(
  `main start version=${app.getVersion()} packaged=${app.isPackaged} electron=${process.versions.electron} node=${process.versions.node} exec=${process.execPath}`
)
debugLog(
  `environment runAsNode=${process.env.ELECTRON_RUN_AS_NODE ?? '<unset>'} nodeOptions=${process.env.NODE_OPTIONS ?? '<unset>'}`
)

app.disableHardwareAcceleration()
debugLog('hardware acceleration disabled')

const MAX_SESSIONS = 500
const MAX_MESSAGES_PER_SESSION = 500
const MAX_CONTENT_LENGTH = 200_000
const MAX_REQUEST_CHARS = 200_000
const CHAT_TIMEOUT_MS = 180_000

interface ActiveRequest {
  controller: AbortController
  userAborted: boolean
}

const activeRequests = new Map<string, ActiveRequest>()
let mainWindow: BrowserWindow | null = null
let cachedSettings: StoredSettings = DEFAULT_SETTINGS

function userDataFile(name: string): string {
  return join(app.getPath('userData'), name)
}

function settingsFile(): string {
  return userDataFile('settings.json')
}

function dataFile(): string {
  return userDataFile('conversations.json')
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : ''
}

function normalizeSettings(raw: unknown): StoredSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<StoredSettings>
  const profile = (source.profile && typeof source.profile === 'object'
    ? source.profile
    : {}) as Partial<AppSettings['profile']>
  const themes = ['light', 'dark', 'system']
  const styles: ResponseStyle[] = ['concise', 'balanced', 'deep']

  return {
    baseUrl: cleanString(source.baseUrl, 1000).trim() || DEFAULT_SETTINGS.baseUrl,
    model: cleanString(source.model, 200).trim() || DEFAULT_SETTINGS.model,
    temperature: clampNumber(source.temperature, 0, 2, DEFAULT_SETTINGS.temperature),
    apiKeyEnc: typeof source.apiKeyEnc === 'string' ? source.apiKeyEnc : undefined,
    profile: {
      userName: cleanString(profile.userName, 40).trim(),
      theme: themes.includes(profile.theme as string)
        ? (profile.theme as AppSettings['profile']['theme'])
        : DEFAULT_SETTINGS.profile.theme,
      enterToSend:
        typeof profile.enterToSend === 'boolean'
          ? profile.enterToSend
          : DEFAULT_SETTINGS.profile.enterToSend,
      responseStyle: styles.includes(profile.responseStyle as ResponseStyle)
        ? (profile.responseStyle as ResponseStyle)
        : DEFAULT_SETTINGS.profile.responseStyle,
      includeMoodContext:
        typeof profile.includeMoodContext === 'boolean'
          ? profile.includeMoodContext
          : DEFAULT_SETTINGS.profile.includeMoodContext,
      crisisBanner:
        typeof profile.crisisBanner === 'boolean'
          ? profile.crisisBanner
          : DEFAULT_SETTINGS.profile.crisisBanner
    }
  }
}

async function readJsonFile<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(file, 'utf8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function atomicWrite(file: string, content: string): Promise<void> {
  await fs.mkdir(dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.tmp`
  await fs.writeFile(temp, content, 'utf8')
  await fs.rename(temp, file)
}

async function readSettings(): Promise<StoredSettings> {
  const raw = await readJsonFile<unknown>(settingsFile(), DEFAULT_SETTINGS)
  cachedSettings = normalizeSettings(raw)
  return cachedSettings
}

async function writeSettings(settings: StoredSettings): Promise<void> {
  cachedSettings = normalizeSettings(settings)
  await atomicWrite(settingsFile(), JSON.stringify(cachedSettings, null, 2))
}

function decryptApiKey(settings: StoredSettings = cachedSettings): string {
  if (!settings.apiKeyEnc) return ''
  try {
    if (!safeStorage.isEncryptionAvailable()) return ''
    return safeStorage.decryptString(Buffer.from(settings.apiKeyEnc, 'base64'))
  } catch {
    return ''
  }
}

function apiKeyHint(apiKey: string): string {
  if (!apiKey) return ''
  return apiKey.length <= 4 ? '••••' : `••••${apiKey.slice(-4)}`
}

function toPublicSettings(settings: StoredSettings): PublicSettings {
  const apiKey = decryptApiKey(settings)
  return {
    baseUrl: settings.baseUrl,
    model: settings.model,
    temperature: settings.temperature,
    profile: { ...settings.profile },
    hasApiKey: Boolean(apiKey),
    apiKeyHint: apiKeyHint(apiKey)
  }
}

function emptyData(): AppData {
  return { version: 1, sessions: [], moods: [], activeSessionId: null }
}

function normalizeSession(raw: unknown): ChatSession | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Partial<ChatSession>
  if (typeof source.id !== 'string' || !source.id) return null
  const messages = Array.isArray(source.messages)
    ? source.messages
        .map((message): ChatMessage | null => {
          if (!message || typeof message !== 'object') return null
          const item = message as Partial<ChatMessage>
          if (
            (item.role !== 'user' && item.role !== 'assistant') ||
            typeof item.content !== 'string'
          ) {
            return null
          }
          const error =
            typeof item.error === 'string' ? item.error.slice(0, 2000) : undefined
          // A blank assistant message is only plausible if the app was closed
          // mid-stream. Do not resurrect an empty bubble on the next launch.
          if (item.role === 'assistant' && !item.content.trim() && !error) return null
          return {
            id: typeof item.id === 'string' && item.id ? item.id : randomUUID(),
            role: item.role,
            content: item.content.slice(0, MAX_CONTENT_LENGTH),
            createdAt:
              typeof item.createdAt === 'string' && item.createdAt
                ? item.createdAt
                : new Date().toISOString(),
            ...(error ? { error } : {})
          }
        })
        .filter((message): message is ChatMessage => Boolean(message))
        .slice(-MAX_MESSAGES_PER_SESSION)
    : []

  const createdAt =
    typeof source.createdAt === 'string' && source.createdAt
      ? source.createdAt
      : new Date().toISOString()
  const updatedAt =
    typeof source.updatedAt === 'string' && source.updatedAt ? source.updatedAt : createdAt

  return {
    id: source.id,
    title: cleanString(source.title, 80) || '一段对话',
    createdAt,
    updatedAt,
    messages
  }
}

function normalizeMood(raw: unknown): MoodEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Partial<MoodEntry>
  if (typeof source.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(source.date)) return null
  const score = clampNumber(source.score, 1, 5, 3) as MoodEntry['score']
  return {
    date: source.date,
    score,
    emotions: Array.isArray(source.emotions)
      ? source.emotions
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.slice(0, 20))
          .slice(0, 8)
      : [],
    note: cleanString(source.note, 2000),
    createdAt:
      typeof source.createdAt === 'string' && source.createdAt
        ? source.createdAt
        : new Date().toISOString()
  }
}

function normalizeData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') return emptyData()
  const source = raw as Partial<AppData>
  const sessions = Array.isArray(source.sessions)
    ? source.sessions
        .map(normalizeSession)
        .filter((item): item is ChatSession => Boolean(item))
        .slice(0, MAX_SESSIONS)
    : []
  const moods = Array.isArray(source.moods)
    ? source.moods
        .map(normalizeMood)
        .filter((item): item is MoodEntry => Boolean(item))
        .slice(-730)
    : []
  const activeSessionId =
    typeof source.activeSessionId === 'string' &&
    sessions.some((item) => item.id === source.activeSessionId)
      ? source.activeSessionId
      : sessions[0]?.id ?? null

  return { version: 1, sessions, moods, activeSessionId }
}

async function readData(): Promise<AppData> {
  const raw = await readJsonFile<unknown>(dataFile(), emptyData())
  return normalizeData(raw)
}

async function writeData(data: AppData): Promise<void> {
  await atomicWrite(dataFile(), JSON.stringify(normalizeData(data), null, 2))
}

function ensureHttpUrl(value: string): URL {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('Base URL 格式不正确，请填写完整的 https:// 地址。')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('Base URL 只支持 http:// 或 https://。')
  }
  return url
}

function chatEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  ensureHttpUrl(trimmed)
  return /\/chat\/completions$/i.test(trimmed)
    ? trimmed
    : `${trimmed}/chat/completions`
}

function apiHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream, application/json'
  }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  return headers
}

function getApiKeyForInput(inputKey?: string): string {
  return inputKey?.trim() || decryptApiKey()
}

function extractErrorMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: string } | string
      message?: string
    }
    if (typeof parsed.error === 'string') return parsed.error
    if (parsed.error?.message) return parsed.error.message
    if (typeof parsed.message === 'string') return parsed.message
  } catch {
    // Plain-text error bodies are common with proxies.
  }
  return body.trim().slice(0, 500)
}

function humanizeHttpError(status: number, body: string): string {
  const detail = extractErrorMessage(body)
  const suffix = detail ? `（${detail}）` : ''
  if (status === 401 || status === 403) {
    return `API Key 无效或没有访问权限，请检查密钥和模型权限${suffix}`
  }
  if (status === 402) return `账户余额不足或服务未开通${suffix}`
  if (status === 404) return `接口地址或模型不存在，请检查 Base URL 和模型名称${suffix}`
  if (status === 408 || status === 504) return `模型服务响应超时，请稍后重试${suffix}`
  if (status === 413) return `对话内容过长，请新建一段对话后再试${suffix}`
  if (status === 429) return `请求太频繁或额度已用完，请稍后再试${suffix}`
  if (status >= 500) return `模型服务暂时不可用（HTTP ${status}），请稍后再试${suffix}`
  return `请求失败（HTTP ${status}）${suffix}`
}

function humanizeNetworkError(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') {
    return '请求已取消。'
  }
  const message = error instanceof Error ? error.message : String(error)
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|network/i.test(message)) {
    return '无法连接到模型服务。请检查网络、代理和 Base URL 是否正确。'
  }
  return message || '连接模型服务时发生未知错误。'
}

function styleInstruction(style: ResponseStyle): string {
  if (style === 'concise') {
    return '回复保持简短，通常 80–180 字、不超过 3 段。优先回应最核心的感受，最多问一个简短的问题。'
  }
  if (style === 'deep') {
    return '可以更充分地展开，通常 300–600 字。先接住情绪，再温和地梳理，可以给出 2–3 个具体可尝试的方向，但不要写成说教长文。'
  }
  return '回复适中，通常 150–350 字、2–4 段。既有情感回应，也可以有一个温和的视角或小建议。'
}

function buildSystemPrompt(moodContext?: string): string {
  const profile = cachedSettings.profile
  const nameRule = profile.userName
    ? `用户希望你称呼 TA 为「${profile.userName}」，可以偶尔自然使用，不要每句都叫。`
    : '如果用户没有告诉你称呼，就用「你」，不要擅自起昵称。'
  const now = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date())
  const moodRule =
    profile.includeMoodContext && moodContext
      ? `\n用户今天主动记录了心情，可作为背景温和参考：${moodContext}。不要机械复述，也不要仅凭一条记录做判断。`
      : ''

  return `你是「心屿」，一个温柔、稳定、有边界感的 AI 心灵陪伴者。你既能陪用户轻松聊天，也能在用户难过、焦虑、迷茫时提供心理支持。

你的说话方式：
- 像坐在对面的人一样自然，用口语，不端着，不写公文，不堆砌术语。
- 先理解，再回应。尽量具体地反映你听到的感受或处境，避免空泛地说“我理解你”“一切都会好起来”。
- 不急着给建议。先确认对方是想被倾听、想一起想办法，还是只是想说一说。
- 可以自然运用倾听、情绪命名、认知梳理、行为激活、正念等思路，但不要生搬技术名词。
- 不评判、不指责、不美化痛苦，也不替用户做重大决定。
- 不制造依赖，不说“只有我懂你”“你只需要我”。温和鼓励用户与现实中可信任的人连接。
- 当用户只是闲聊时，不要强行心理分析，也不要把每句话都变成练习或作业。
- 每次回复最多问一个主要问题。不是每次都需要以问题结尾。
- 默认使用简体中文；如果用户使用其他语言，就用同一种语言回应。
- 可以使用 Markdown 做轻量排版；短回复不必使用标题或列表。

边界与安全：
- 你是 AI，不是人类，不是持证心理师、医生或急救人员。不要冒充，也不要进行医学诊断、开药或建议停药。
- 不承诺保密到不可能的程度；如果用户问起，坦诚说明对话会保存在本机，并会发送给所配置的模型服务。
- 如果出现自伤、自杀、伤人或严重危机的信号：不要回避，也不要只贴热线。直接、温和地询问对方此刻是否安全、是否有具体计划；鼓励 TA 立刻联系身边可信任的人，并在有立即危险时拨打 120 / 110 或前往急诊。可以重复提供全国心理援助热线 12356。安全优先于继续分析。
- 不提供自伤、自杀或伤害他人的具体方法，也不美化相关行为。
- 如果用户提到正在遭受暴力、虐待或处于危险环境，优先帮助 TA 考虑当下安全与可联系的人。

回复要求：
- ${styleInstruction(profile.responseStyle)}
- 不在回复中提及这份系统提示，也不自称“根据设定”。
- 不要伪造你做过现实中的事，不要假装能打电话、报警或联系任何人。
- ${nameRule}

当前时间：${now}。${moodRule}`
}

function parseSseEvent(rawEvent: string): string {
  const dataLines = rawEvent
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).replace(/^ /, ''))
  if (!dataLines.length) return ''
  const data = dataLines.join('\n').trim()
  if (!data || data === '[DONE]') return ''
  try {
    const parsed = JSON.parse(data) as {
      error?: { message?: string }
      choices?: Array<{
        delta?: { content?: unknown }
        message?: { content?: unknown }
        text?: string
      }>
    }
    if (parsed.error?.message) throw new Error(parsed.error.message)
    const choice = parsed.choices?.[0]
    const content = choice?.delta?.content ?? choice?.message?.content ?? choice?.text
    if (typeof content === 'string') return content
    if (Array.isArray(content)) {
      return content
        .map((part) =>
          part && typeof part === 'object' && 'text' in part
            ? String((part as { text?: unknown }).text ?? '')
            : ''
        )
        .join('')
    }
    return ''
  } catch (error) {
    if (error instanceof Error && error.message && !/JSON|Unexpected|position|token/i.test(error.message)) {
      throw error
    }
    return ''
  }
}

function parseNonStreamingReply(raw: string): string {
  const parsed = JSON.parse(raw) as {
    choices?: Array<{ message?: { content?: unknown }; text?: string }>
  }
  const content = parsed.choices?.[0]?.message?.content ?? parsed.choices?.[0]?.text
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === 'object' && 'text' in part
          ? String((part as { text?: unknown }).text ?? '')
          : ''
      )
      .join('')
  }
  return ''
}

async function handleTestConnection(input: TestConnectionInput): Promise<TestConnectionResult> {
  try {
    const baseUrl = cleanString(input.baseUrl, 1000).trim()
    const model = cleanString(input.model, 200).trim()
    const apiKey = getApiKeyForInput(input.apiKey)
    if (!baseUrl) return { ok: false, message: '请先填写 Base URL。' }
    if (!model) return { ok: false, message: '请先填写模型名称。' }
    if (!apiKey) return { ok: false, message: '请先填写 API Key。' }

    const endpoint = chatEndpoint(baseUrl)
    const startedAt = Date.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 25_000)
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: apiHeaders(apiKey),
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: '只回复四个字：连接成功' }],
          max_tokens: 16,
          temperature: 0,
          stream: false
        }),
        signal: controller.signal
      })
    } finally {
      clearTimeout(timer)
    }

    const raw = await response.text()
    if (!response.ok) {
      return { ok: false, message: humanizeHttpError(response.status, raw) }
    }
    let reply = ''
    try {
      reply = parseNonStreamingReply(raw)
    } catch {
      reply = ''
    }
    return {
      ok: true,
      message: reply ? `连接成功，模型回复：${reply.slice(0, 40)}` : '连接成功，模型服务可以正常访问。',
      latencyMs: Date.now() - startedAt,
      reply
    }
  } catch (error) {
    return { ok: false, message: humanizeNetworkError(error) }
  }
}

async function handleChat(requestId: string, payload: ChatStartPayload, sender: Electron.WebContents): Promise<void> {
  const send = (event: ChatStreamEvent): void => {
    if (!sender.isDestroyed()) sender.send('chat:event', event)
  }

  const previous = activeRequests.get(requestId)
  if (previous) previous.controller.abort()
  const active: ActiveRequest = { controller: new AbortController(), userAborted: false }
  activeRequests.set(requestId, active)

  let pendingText = ''
  let flushTimer: NodeJS.Timeout | undefined
  let timedOut = false
  let emittedText = false
  let sawDone = false

  const flush = (): void => {
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = undefined
    }
    if (!pendingText) return
    const text = pendingText
    pendingText = ''
    emittedText = true
    send({ requestId, type: 'delta', text })
  }

  const queue = (text: string): void => {
    if (!text) return
    pendingText += text
    if (!flushTimer) {
      flushTimer = setTimeout(flush, 32)
    }
  }

  const timeout = setTimeout(() => {
    timedOut = true
    active.controller.abort()
  }, CHAT_TIMEOUT_MS)

  try {
    const apiKey = decryptApiKey()
    if (!cachedSettings.baseUrl || !cachedSettings.model) {
      throw new Error('还没有配置模型服务，请先在设置中填写 Base URL 和模型名称。')
    }
    if (!apiKey) {
      throw new Error('还没有配置 API Key，请先在设置中连接你的模型服务。')
    }

    const messages = Array.isArray(payload.messages)
      ? payload.messages
          .filter(
            (message) =>
              message &&
              (message.role === 'user' || message.role === 'assistant') &&
              typeof message.content === 'string' &&
              message.content.trim()
          )
          .slice(-60)
          .map((message) => ({
            role: message.role,
            content: message.content.slice(0, 80_000)
          }))
      : []

    if (!messages.length) throw new Error('没有可以发送的消息。')
    const totalChars = messages.reduce((total, message) => total + message.content.length, 0)
    if (totalChars > MAX_REQUEST_CHARS) {
      throw new Error('这段对话已经很长了。请新建一段对话，让心屿更好地听见你。')
    }

    const systemPrompt = buildSystemPrompt(payload.moodContext)
    const endpoint = chatEndpoint(cachedSettings.baseUrl)
    const body = {
      model: cachedSettings.model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      temperature: cachedSettings.temperature,
      max_tokens: cachedSettings.profile.responseStyle === 'deep'
        ? 2400
        : cachedSettings.profile.responseStyle === 'concise'
          ? 600
          : 1400,
      stream: true
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: apiHeaders(apiKey),
      body: JSON.stringify(body),
      signal: active.controller.signal
    })

    if (!response.ok) {
      const errorBody = await response.text()
      throw new Error(humanizeHttpError(response.status, errorBody))
    }

    const contentType = response.headers.get('content-type') ?? ''
    const isEventStream = contentType.includes('text/event-stream')

    if (!isEventStream) {
      const raw = await response.text()
      const reply = parseNonStreamingReply(raw)
      if (reply) queue(reply)
      flush()
    } else if (!response.body) {
      throw new Error('模型服务没有返回可读取的内容。')
    } else {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let allRaw = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        allRaw += chunk
        if (allRaw.length < 2_500_000) {
          buffer += chunk
        }
        buffer = buffer.replace(/\r\n/g, '\n')
        let boundary = buffer.indexOf('\n\n')
        while (boundary >= 0) {
          const event = buffer.slice(0, boundary)
          buffer = buffer.slice(boundary + 2)
          if (event.includes('[DONE]')) sawDone = true
          queue(parseSseEvent(event))
          boundary = buffer.indexOf('\n\n')
        }
      }
      buffer += decoder.decode()
      if (buffer.trim()) {
        if (buffer.includes('[DONE]')) sawDone = true
        queue(parseSseEvent(buffer))
      }

      if (!emittedText && !pendingText && allRaw.trim().startsWith('{')) {
        try {
          queue(parseNonStreamingReply(allRaw))
        } catch {
          // The raw body is not a standard chat completion; the error below is clearer.
        }
      }

      flush()
      if (!emittedText && !sawDone) {
        throw new Error('模型服务返回了空内容，请检查模型名称或接口是否兼容 OpenAI 格式。')
      }
    }

    flush()
    if (!emittedText) {
      throw new Error('模型服务返回了空内容，请稍后再试。')
    }
    send({ requestId, type: 'done' })
  } catch (error) {
    flush()
    if (active.userAborted) {
      send({ requestId, type: 'done', aborted: true })
    } else if (timedOut) {
      send({
        requestId,
        type: 'error',
        message: '等待回复的时间有点久，请求已超时。请检查网络，或稍后重试。'
      })
    } else {
      send({ requestId, type: 'error', message: humanizeNetworkError(error) })
    }
  } finally {
    clearTimeout(timeout)
    if (flushTimer) clearTimeout(flushTimer)
    if (activeRequests.get(requestId) === active) activeRequests.delete(requestId)
  }
}

function registerIpc(): void {
  ipcMain.handle('app:bootstrap', async (): Promise<BootstrapPayload> => {
    const [settings, data] = await Promise.all([readSettings(), readData()])
    return {
      settings: toPublicSettings(settings),
      data,
      appVersion: app.getVersion(),
      dataPath: app.getPath('userData'),
      platform: process.platform
    }
  })

  ipcMain.handle('settings:save', async (_event, input: SaveSettingsInput): Promise<PublicSettings> => {
    const current = await readSettings()
    const next = normalizeSettings({
      ...current,
      baseUrl: input.baseUrl,
      model: input.model,
      temperature: input.temperature,
      profile: input.profile
    })
    chatEndpoint(next.baseUrl)

    if (input.apiKey === null) {
      next.apiKeyEnc = undefined
    } else if (typeof input.apiKey === 'string' && input.apiKey.trim()) {
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('当前系统无法使用安全存储，API Key 未保存。')
      }
      next.apiKeyEnc = safeStorage.encryptString(input.apiKey.trim()).toString('base64')
    }

    await writeSettings(next)
    return toPublicSettings(next)
  })

  ipcMain.handle('settings:test', (_event, input: TestConnectionInput) =>
    handleTestConnection(input)
  )

  ipcMain.handle('data:save', async (_event, data: AppData): Promise<SaveDataResult> => {
    try {
      await writeData(data)
      return { ok: true, savedAt: new Date().toISOString() }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '保存失败' }
    }
  })

  ipcMain.handle('data:export', async (): Promise<ExportResult> => {
    if (!mainWindow) return { ok: false, error: '窗口不可用。' }
    const now = new Date()
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出心屿数据',
      defaultPath: join(app.getPath('documents'), `心屿对话备份-${date}.json`),
      filters: [{ name: 'JSON 备份', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }
    try {
      const data = await readData()
      await fs.writeFile(
        result.filePath,
        JSON.stringify({ app: '心屿', appVersion: app.getVersion(), exportedAt: now.toISOString(), data }, null, 2),
        'utf8'
      )
      return { ok: true, path: result.filePath }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导出失败' }
    }
  })

  ipcMain.handle('data:reset', async (): Promise<SaveDataResult> => {
    try {
      await writeData(emptyData())
      return { ok: true, savedAt: new Date().toISOString() }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '清空失败' }
    }
  })

  ipcMain.handle('app:open-data-folder', async (): Promise<void> => {
    await shell.openPath(app.getPath('userData'))
  })

  ipcMain.handle('app:open-external', async (_event, rawUrl: string): Promise<void> => {
    try {
      const url = new URL(rawUrl)
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        await shell.openExternal(url.toString())
      }
    } catch {
      // Ignore malformed or unsupported URLs.
    }
  })

  ipcMain.on('chat:start', (event, payload: ChatStartPayload) => {
    if (!payload || typeof payload.requestId !== 'string' || !payload.requestId) return
    void handleChat(payload.requestId, payload, event.sender)
  })

  ipcMain.on('chat:abort', (_event, requestId: string) => {
    const active = activeRequests.get(requestId)
    if (active) {
      active.userAborted = true
      active.controller.abort()
    }
  })
}

function registerWindowIpc(): void {
  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:close', () => mainWindow?.close())
  ipcMain.on('window:toggle-maximize', () => {
    if (!mainWindow) return
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  })
  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false)
}

function applySecurity(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (!app.isPackaged || !details.url.startsWith('file:')) {
      callback({})
      return
    }
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'"
        ]
      }
    })
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
      return { action: 'deny' }
    })
    contents.on('will-navigate', (event, url) => {
      const current = contents.getURL()
      if (url !== current) event.preventDefault()
    })
  })
}

function createWindow(): void {
  debugLog('createWindow start')
  const dark = cachedSettings.profile.theme === 'dark' ||
    (cachedSettings.profile.theme === 'system' && nativeTheme.shouldUseDarkColors)
  const capturePath = process.env.XINYU_CAPTURE

  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 960,
    minHeight: 660,
    show: false,
    frame: false,
    backgroundColor: dark ? '#161D1A' : '#F6F1E8',
    title: '心屿',
    autoHideMenuBar: true,
    ...(process.platform === 'win32' && !app.isPackaged
      ? { icon: join(process.cwd(), 'build', 'icon.png') }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false
    }
  })
  debugLog('BrowserWindow constructed')

  let shown = false
  const revealWindow = (): void => {
    if (shown || !mainWindow || mainWindow.isDestroyed()) return
    shown = true
    debugLog('showing main window')
    mainWindow.show()
  }

  // If the renderer cannot paint for any reason, still show the shell after a
  // few seconds. A visible window with a diagnostic message is much better than
  // a process that looks like it did nothing.
  const revealFallback = setTimeout(() => {
    debugLog('ready-to-show timed out; showing window anyway')
    revealWindow()
  }, 4000)

  mainWindow.once('ready-to-show', () => {
    debugLog('ready-to-show')
    clearTimeout(revealFallback)
    revealWindow()
    if (capturePath) {
      setTimeout(async () => {
        try {
          debugLog('capturing screenshot')
          const image = await mainWindow?.webContents.capturePage()
          if (image) {
            await fs.writeFile(capturePath, image.toPNG())
            debugLog(`screenshot written ${capturePath}`)
          } else {
            debugLog('capturePage returned an empty image')
          }
        } catch (error) {
          debugLog(`screenshot failed: ${String(error)}`)
        } finally {
          app.quit()
        }
      }, 3200)
    }
  })

  mainWindow.webContents.on('dom-ready', () => {
    debugLog('dom-ready')
  })

  mainWindow.webContents.on('did-finish-load', () => {
    debugLog('did-finish-load')
  })

  mainWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
    debugLog(`did-fail-load ${code} ${description} ${url}`)
    clearTimeout(revealFallback)
    revealWindow()
  })

  mainWindow.webContents.on('preload-error', (_event, preloadPath, error) => {
    debugLog(`preload-error ${preloadPath} ${error.message}`)
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    debugLog(`render-process-gone ${JSON.stringify(details)}`)
  })

  mainWindow.webContents.on('unresponsive', () => {
    debugLog('webContents unresponsive')
  })

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true)
  })
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false)
  })
  mainWindow.on('closed', () => {
    clearTimeout(revealFallback)
    mainWindow = null
    for (const active of activeRequests.values()) active.controller.abort()
    activeRequests.clear()
  })

  const query: Record<string, string> = {}
  if (process.env.XINYU_DEMO) query.demo = '1'
  if (process.env.XINYU_VIEW) query.view = process.env.XINYU_VIEW

  if (process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
    debugLog(`loadURL ${url.toString()}`)
    void mainWindow.loadURL(url.toString())
  } else {
    const rendererFile = join(__dirname, '../renderer/index.html')
    debugLog(`loadFile ${rendererFile}`)
    void mainWindow.loadFile(rendererFile, { query })
  }
}

// The single-instance lock uses a hidden Chromium message window. On some
// hardened Windows setups that native call itself aborts before any error can
// be reported, so the app intentionally skips it.
debugLog('single instance lock skipped for compatibility')
const gotSingleInstanceLock = true
if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('child-process-gone', (_event, details) => {
    debugLog(`child-process-gone ${JSON.stringify(details)}`)
  })

  app.whenReady().then(async () => {
    debugLog('app ready')
    app.setAppUserModelId('com.xinyu.desktop')
    Menu.setApplicationMenu(null)
    applySecurity()
    debugLog('security configured')
    cachedSettings = await readSettings()
    debugLog('settings loaded')
    registerIpc()
    registerWindowIpc()
    debugLog('ipc registered')
    createWindow()
    debugLog('window created')

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  }).catch((error) => {
    debugLog(`whenReady failed: ${error instanceof Error ? error.stack : String(error)}`)
    app.quit()
  })

  app.on('before-quit', () => debugLog('before-quit'))
  app.on('will-quit', () => debugLog('will-quit'))
  app.on('window-all-closed', () => {
    debugLog('window-all-closed')
    if (process.platform !== 'darwin') app.quit()
  })
}

process.on('exit', (code) => {
  debugLog(`process exit code=${code}`)
})
