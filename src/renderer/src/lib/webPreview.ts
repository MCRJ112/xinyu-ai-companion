import type {
  AppData,
  BootstrapPayload,
  ChatStartPayload,
  ChatStreamEvent,
  PublicSettings,
  SaveSettingsInput,
  TestConnectionInput
} from '../../../shared/types'
import { createDemoData, createDemoSettings } from './demo'

/**
 * A browser-only preview shim used while developing the interface outside
 * Electron. It is loaded exclusively in dev builds and never ships as the
 * source of truth for real chat or persistence.
 */
export function installWebPreview(): void {
  if (window.xinyu) return

  const params = new URLSearchParams(window.location.search)
  const demo = params.get('demo') === '1'
  const view = params.get('view')
  const listeners = new Set<(event: ChatStreamEvent) => void>()
  const timers = new Map<string, number[]>()

  let settings: PublicSettings = demo
    ? createDemoSettings()
    : {
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        temperature: 0.7,
        hasApiKey: false,
        apiKeyHint: '',
        profile: {
          userName: '',
          theme: 'light',
          enterToSend: true,
          responseStyle: 'balanced',
          includeMoodContext: true,
          crisisBanner: true
        }
      }

  const payload = (): BootstrapPayload => ({
    settings,
    data: demo ? createDemoData(view !== 'welcome') : { version: 1, sessions: [], moods: [], activeSessionId: null },
    appVersion: '1.0.0',
    dataPath: 'C:\\Users\\你\\AppData\\Roaming\\心屿',
    platform: 'win32'
  })

  const emit = (event: ChatStreamEvent): void => {
    for (const listener of listeners) listener(event)
  }

  const api: Window['xinyu'] = {
    bootstrap: async () => payload(),
    saveSettings: async (input: SaveSettingsInput) => {
      settings = {
        ...settings,
        baseUrl: input.baseUrl,
        model: input.model,
        temperature: input.temperature,
        profile: input.profile,
        hasApiKey: Boolean(input.apiKey) || (settings.hasApiKey && input.apiKey !== null),
        apiKeyHint: input.apiKey ? `••••${input.apiKey.slice(-4)}` : settings.apiKeyHint
      }
      return settings
    },
    testConnection: async (_input: TestConnectionInput) => {
      await new Promise((resolve) => setTimeout(resolve, 700))
      return {
        ok: true,
        message: '连接成功，模型回复：连接成功',
        latencyMs: 642
      }
    },
    startChat: (chat: ChatStartPayload) => {
      const reply =
        '我在。听起来这件事在你心里放了一阵子。\n\n我们可以慢慢来，先不用急着想明白所有事。此刻最让你难受的，是那种说不清的疲惫，还是一直没有人能听你说？'
      const chunks = reply.match(/.{1,3}/gs) ?? [reply]
      const ids: number[] = []
      chunks.forEach((text, index) => {
        const id = window.setTimeout(() => {
          emit({ requestId: chat.requestId, type: 'delta', text })
          if (index === chunks.length - 1) {
            emit({ requestId: chat.requestId, type: 'done' })
          }
        }, 160 + index * 34)
        ids.push(id)
      })
      timers.set(chat.requestId, ids)
    },
    abortChat: (requestId: string) => {
      for (const id of timers.get(requestId) ?? []) window.clearTimeout(id)
      timers.delete(requestId)
      emit({ requestId, type: 'done', aborted: true })
    },
    onChatEvent: (callback) => {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },
    saveData: async (_data: AppData) => ({ ok: true, savedAt: new Date().toISOString() }),
    exportData: async () => ({ ok: false, canceled: true }),
    resetData: async () => ({ ok: true, savedAt: new Date().toISOString() }),
    openDataFolder: async () => undefined,
    openExternal: async (url: string) => {
      window.open(url, '_blank', 'noopener,noreferrer')
    },
    window: {
      minimize: () => undefined,
      toggleMaximize: () => undefined,
      close: () => undefined,
      isMaximized: async () => false,
      onMaximizeChange: () => () => undefined
    }
  }

  Object.defineProperty(window, 'xinyu', {
    value: api,
    configurable: true,
    enumerable: false,
    writable: false
  })
}
