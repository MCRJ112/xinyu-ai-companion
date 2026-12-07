import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppData,
  BootstrapPayload,
  ChatStartPayload,
  ChatStreamEvent,
  ExportResult,
  PublicSettings,
  SaveDataResult,
  SaveSettingsInput,
  TestConnectionInput,
  TestConnectionResult
} from '../shared/types'

const api = {
  bootstrap: (): Promise<BootstrapPayload> => ipcRenderer.invoke('app:bootstrap'),
  saveSettings: (input: SaveSettingsInput): Promise<PublicSettings> =>
    ipcRenderer.invoke('settings:save', input),
  testConnection: (input: TestConnectionInput): Promise<TestConnectionResult> =>
    ipcRenderer.invoke('settings:test', input),
  startChat: (payload: ChatStartPayload): void => ipcRenderer.send('chat:start', payload),
  abortChat: (requestId: string): void => ipcRenderer.send('chat:abort', requestId),
  onChatEvent: (callback: (event: ChatStreamEvent) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: ChatStreamEvent): void =>
      callback(payload)
    ipcRenderer.on('chat:event', listener)
    return () => ipcRenderer.removeListener('chat:event', listener)
  },
  saveData: (data: AppData): Promise<SaveDataResult> => ipcRenderer.invoke('data:save', data),
  exportData: (): Promise<ExportResult> => ipcRenderer.invoke('data:export'),
  resetData: (): Promise<SaveDataResult> => ipcRenderer.invoke('data:reset'),
  openDataFolder: (): Promise<void> => ipcRenderer.invoke('app:open-data-folder'),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('app:open-external', url),
  window: {
    minimize: (): void => ipcRenderer.send('window:minimize'),
    toggleMaximize: (): void => ipcRenderer.send('window:toggle-maximize'),
    close: (): void => ipcRenderer.send('window:close'),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:is-maximized'),
    onMaximizeChange: (callback: (maximized: boolean) => void): (() => void) => {
      const listener = (_event: Electron.IpcRendererEvent, maximized: boolean): void =>
        callback(maximized)
      ipcRenderer.on('window:maximized', listener)
      return () => ipcRenderer.removeListener('window:maximized', listener)
    }
  }
}

contextBridge.exposeInMainWorld('xinyu', api)
