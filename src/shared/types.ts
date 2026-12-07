export type MessageRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  createdAt: string
  error?: string
}

export interface ChatSession {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: ChatMessage[]
}

export interface MoodEntry {
  date: string
  score: 1 | 2 | 3 | 4 | 5
  emotions: string[]
  note?: string
  createdAt: string
}

export interface AppData {
  version: 1
  sessions: ChatSession[]
  moods: MoodEntry[]
  activeSessionId: string | null
}

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResponseStyle = 'concise' | 'balanced' | 'deep'

export interface ProfileSettings {
  userName: string
  theme: ThemeMode
  enterToSend: boolean
  responseStyle: ResponseStyle
  includeMoodContext: boolean
  crisisBanner: boolean
}

export interface AppSettings {
  baseUrl: string
  model: string
  temperature: number
  profile: ProfileSettings
}

export interface StoredSettings extends AppSettings {
  apiKeyEnc?: string
}

export interface PublicSettings extends AppSettings {
  hasApiKey: boolean
  apiKeyHint: string
}

export interface BootstrapPayload {
  settings: PublicSettings
  data: AppData
  appVersion: string
  dataPath: string
  platform: NodeJS.Platform
}

export interface SaveSettingsInput {
  baseUrl: string
  model: string
  temperature: number
  profile: ProfileSettings
  /** undefined keeps the stored key, null removes it, a string replaces it. */
  apiKey?: string | null
}

export interface TestConnectionInput {
  baseUrl: string
  model: string
  apiKey?: string
}

export interface TestConnectionResult {
  ok: boolean
  message: string
  latencyMs?: number
  reply?: string
}

export interface ChatStartPayload {
  requestId: string
  messages: Array<{ role: MessageRole; content: string }>
  moodContext?: string
}

export type ChatStreamEvent =
  | { requestId: string; type: 'delta'; text: string }
  | { requestId: string; type: 'done'; aborted?: boolean }
  | { requestId: string; type: 'error'; message: string }

export interface SaveDataResult {
  ok: boolean
  savedAt?: string
  error?: string
}

export interface ExportResult {
  ok: boolean
  path?: string
  canceled?: boolean
  error?: string
}

declare global {
  interface Window {
    xinyu: {
      bootstrap: () => Promise<BootstrapPayload>
      saveSettings: (input: SaveSettingsInput) => Promise<PublicSettings>
      testConnection: (input: TestConnectionInput) => Promise<TestConnectionResult>
      startChat: (payload: ChatStartPayload) => void
      abortChat: (requestId: string) => void
      onChatEvent: (callback: (event: ChatStreamEvent) => void) => () => void
      saveData: (data: AppData) => Promise<SaveDataResult>
      exportData: () => Promise<ExportResult>
      resetData: () => Promise<SaveDataResult>
      openDataFolder: () => Promise<void>
      openExternal: (url: string) => Promise<void>
      window: {
        minimize: () => void
        toggleMaximize: () => void
        close: () => void
        isMaximized: () => Promise<boolean>
        onMaximizeChange: (callback: (maximized: boolean) => void) => () => void
      }
    }
  }
}
