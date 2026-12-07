import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AppData,
  BootstrapPayload,
  ChatMessage,
  ChatSession,
  MoodEntry,
  PublicSettings,
  SaveSettingsInput,
  TestConnectionInput,
  TestConnectionResult
} from '../../shared/types'
import { BreathingModal } from './components/BreathingModal'
import { ChatHeader } from './components/ChatHeader'
import { Composer } from './components/Composer'
import { ConfirmDialog } from './components/ConfirmDialog'
import { CrisisModal } from './components/CrisisModal'
import { LogoMark } from './components/Logo'
import { MessageList } from './components/MessageList'
import { MoodPanel } from './components/MoodPanel'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { TitleBar } from './components/TitleBar'
import { Toast, type ToastData, type ToastTone } from './components/Toast'
import { Welcome } from './components/Welcome'
import { createDemoData, createDemoSettings } from './lib/demo'
import {
  detectCrisis,
  localDateKey,
  makeTitle,
  MOOD_LABELS,
  uid
} from './lib/utils'

interface StreamingState {
  requestId: string
  sessionId: string
  messageId: string
}

interface ConfirmState {
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
}

interface Meta {
  appVersion: string
  dataPath: string
  platform: string
}

type SettingsTab = 'model' | 'chat' | 'data' | 'about'

function moodContextFor(mood: MoodEntry): string {
  const emotions = mood.emotions.length ? `，感受：${mood.emotions.join('、')}` : ''
  const note = mood.note ? `；备注：${mood.note.slice(0, 300)}` : ''
  return `${MOOD_LABELS[mood.score]}（${mood.score}/5）${emotions}${note}`
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    textarea.remove()
  }
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [fatal, setFatal] = useState('')
  const [meta, setMeta] = useState<Meta | null>(null)
  const [settings, setSettings] = useState<PublicSettings | null>(null)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [moods, setMoods] = useState<MoodEntry[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [streaming, setStreaming] = useState<StreamingState | null>(null)
  const [toast, setToast] = useState<ToastData | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('model')
  const [moodOpen, setMoodOpen] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const [crisisOpen, setCrisisOpen] = useState(false)
  const [crisisNotice, setCrisisNotice] = useState(false)

  const streamingRef = useRef<StreamingState | null>(null)
  const toastId = useRef(0)

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    toastId.current += 1
    setToast({ id: toastId.current, message: message.slice(0, 220), tone })
  }, [])

  const closeToast = useCallback(() => setToast(null), [])

  const persistNow = (
    nextSessions: ChatSession[],
    nextActiveId: string | null = activeId,
    nextMoods: MoodEntry[] = moods
  ) => {
    void window.xinyu
      .saveData({
        version: 1,
        sessions: nextSessions,
        moods: nextMoods,
        activeSessionId: nextActiveId
      })
      .catch(() => undefined)
  }

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        if (!window.xinyu) throw new Error('请通过心屿桌面应用启动。')
        const payload: BootstrapPayload = await window.xinyu.bootstrap()
        if (!alive) return

        let nextSettings = payload.settings
        let nextData: AppData = payload.data
        const params = new URLSearchParams(window.location.search)
        const demo = import.meta.env.DEV && params.get('demo') === '1'
        const view = demo ? params.get('view') : null

        if (demo) {
          nextSettings = createDemoSettings()
          const theme = params.get('theme')
          if (theme === 'dark' || theme === 'light') {
            nextSettings = {
              ...nextSettings,
              profile: { ...nextSettings.profile, theme }
            }
          }
          nextData = createDemoData(view !== 'welcome')
        }

        setSettings(nextSettings)
        setSessions(nextData.sessions)
        setMoods(nextData.moods)
        setActiveId(nextData.activeSessionId)
        setMeta({
          appVersion: payload.appVersion,
          dataPath: payload.dataPath,
          platform: payload.platform
        })
        setReady(true)

        if (view === 'settings') {
          const tab = params.get('tab')
          if (tab === 'chat' || tab === 'data' || tab === 'about' || tab === 'model') {
            setSettingsTab(tab)
          }
          setSettingsOpen(true)
        } else if (view === 'mood') {
          setMoodOpen(true)
        } else if (view === 'breathing') {
          setBreathingOpen(true)
        } else if (view === 'crisis') {
          setCrisisOpen(true)
        }
      } catch (error) {
        if (!alive) return
        setFatal(error instanceof Error ? error.message : '应用启动时遇到了问题。')
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!settings) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const mode =
        settings.profile.theme === 'system'
          ? media.matches
            ? 'dark'
            : 'light'
          : settings.profile.theme
      document.documentElement.dataset.theme = mode
      document.documentElement.style.colorScheme = mode
      try {
        window.localStorage.setItem('xinyu-theme', mode)
      } catch {
        // The theme still applies even when storage is unavailable.
      }
      const themeMeta = document.querySelector('meta[name="theme-color"]')
      themeMeta?.setAttribute('content', mode === 'dark' ? '#161D1A' : '#F6F1E8')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings])

  useEffect(() => {
    if (!ready || !settings || streaming) return
    const timer = window.setTimeout(() => {
      void window.xinyu
        .saveData({ version: 1, sessions, moods, activeSessionId: activeId })
        .catch(() => undefined)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [sessions, moods, activeId, ready, settings, streaming])

  useEffect(() => {
    const unsubscribe = window.xinyu.onChatEvent((event) => {
      const current = streamingRef.current
      if (!current || event.requestId !== current.requestId) return

      if (event.type === 'delta') {
        setSessions((previous) =>
          previous.map((session) => {
            if (session.id !== current.sessionId) return session
            return {
              ...session,
              updatedAt: new Date().toISOString(),
              messages: session.messages.map((message) =>
                message.id === current.messageId
                  ? { ...message, content: message.content + event.text }
                  : message
              )
            }
          })
        )
        return
      }

      if (event.type === 'error') {
        setSessions((previous) =>
          previous.map((session) => {
            if (session.id !== current.sessionId) return session
            return {
              ...session,
              messages: session.messages.map((message) =>
                message.id === current.messageId
                  ? { ...message, error: event.message }
                  : message
              )
            }
          })
        )
        showToast('这次回复没有完成，请看看对话里的提示。', 'error')
      }

      streamingRef.current = null
      setStreaming(null)
    })
    return unsubscribe
  }, [showToast])

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeId) ?? null,
    [sessions, activeId]
  )

  const todayMood = useMemo(
    () => moods.find((mood) => mood.date === localDateKey()),
    [moods]
  )

  const openSettings = useCallback(
    (tab: SettingsTab = 'model') => {
      setSettingsTab(tab)
      setSettingsOpen(true)
    },
    []
  )

  const beginRequest = (
    sessionId: string,
    messageId: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    useMood: boolean
  ) => {
    const requestId = uid()
    const nextStreaming: StreamingState = { requestId, sessionId, messageId }
    streamingRef.current = nextStreaming
    setStreaming(nextStreaming)
    window.xinyu.startChat({
      requestId,
      messages: history,
      moodContext:
        useMood && todayMood && settings?.profile.includeMoodContext
          ? moodContextFor(todayMood)
          : undefined
    })
  }

  const abortStreaming = (notify = true) => {
    const current = streamingRef.current
    if (!current) return
    window.xinyu.abortChat(current.requestId)
    streamingRef.current = null
    setStreaming(null)
    setSessions((previous) =>
      previous.map((session) => {
        if (session.id !== current.sessionId) return session
        return {
          ...session,
          updatedAt: new Date().toISOString(),
          messages: session.messages.filter(
            (message) => !(message.id === current.messageId && !message.content.trim())
          )
        }
      })
    )
    if (notify) showToast('已停止回应，你可以接着说。', 'info')
  }

  const handleSend = (rawText: string): boolean => {
    const text = rawText.trim()
    if (!text || !settings) return false
    if (streamingRef.current) {
      showToast('等心屿把这句话说完，再继续说好吗？', 'info')
      return false
    }
    if (!settings.hasApiKey) {
      openSettings('model')
      showToast('先连接 AI 模型，再开始对话。', 'info')
      return false
    }

    const now = new Date().toISOString()
    const userMessage: ChatMessage = {
      id: uid(),
      role: 'user',
      content: text,
      createdAt: now
    }
    const assistantMessage: ChatMessage = {
      id: uid(),
      role: 'assistant',
      content: '',
      createdAt: now
    }

    const priorMessages = activeSession
      ? activeSession.messages.filter((message) => message.content.trim())
      : []
    const history: Array<{ role: 'user' | 'assistant'; content: string }> = [
      ...priorMessages.map((message) => ({ role: message.role, content: message.content })),
      { role: 'user', content: text }
    ]

    let targetSessionId: string
    let nextSessions: ChatSession[]
    if (activeSession) {
      targetSessionId = activeSession.id
      nextSessions = sessions.map((session) =>
        session.id === activeSession.id
          ? {
              ...session,
              title: session.messages.length === 0 ? makeTitle(text) : session.title,
              updatedAt: now,
              messages: [...session.messages, userMessage, assistantMessage]
            }
          : session
      )
      setSessions(nextSessions)
      persistNow(nextSessions, targetSessionId)
    } else {
      targetSessionId = uid()
      const session: ChatSession = {
        id: targetSessionId,
        title: makeTitle(text),
        createdAt: now,
        updatedAt: now,
        messages: [userMessage, assistantMessage]
      }
      nextSessions = [session, ...sessions]
      setSessions(nextSessions)
      setActiveId(targetSessionId)
      setCrisisNotice(false)
      persistNow(nextSessions, targetSessionId)
    }

    beginRequest(targetSessionId, assistantMessage.id, history, true)

    if (settings.profile.crisisBanner && detectCrisis(text)) {
      setCrisisNotice(true)
    }

    return true
  }

  const handleRegenerate = () => {
    if (!activeSession || !settings) return
    if (streamingRef.current) return
    if (!settings.hasApiKey) {
      openSettings('model')
      showToast('先连接 AI 模型，再重新回应。', 'info')
      return
    }

    const messages = activeSession.messages
    const cutIndex =
      messages.length > 0 && messages[messages.length - 1]?.role === 'assistant'
        ? messages.length - 1
        : messages.length
    const kept = messages.slice(0, cutIndex)
    const history = kept.filter((message) => message.content.trim())
    if (!history.some((message) => message.role === 'user')) {
      showToast('还没有可以回应的内容。', 'info')
      return
    }

    const now = new Date().toISOString()
    const assistantMessage: ChatMessage = {
      id: uid(),
      role: 'assistant',
      content: '',
      createdAt: now
    }
    const nextSessions = sessions.map((session) =>
      session.id === activeSession.id
        ? {
            ...session,
            updatedAt: now,
            messages: [...kept, assistantMessage]
          }
        : session
    )
    setSessions(nextSessions)
    persistNow(nextSessions, activeSession.id)
    beginRequest(
      activeSession.id,
      assistantMessage.id,
      history.map((message) => ({ role: message.role, content: message.content })),
      true
    )
  }

  const handleNewChat = () => {
    if (streamingRef.current) abortStreaming(false)
    setActiveId(null)
    setCrisisNotice(false)
  }

  const handleSelectSession = (id: string) => {
    setActiveId(id)
    setCrisisNotice(false)
  }

  const handleRename = (title: string) => {
    if (!activeSession) return
    setSessions((previous) =>
      previous.map((session) =>
        session.id === activeSession.id ? { ...session, title } : session
      )
    )
  }

  const handleDeleteRequest = (session: ChatSession) => {
    setConfirm({
      title: '删除这段对话？',
      description: `“${session.title}”以及其中的所有消息会从本机删除，且无法恢复。`,
      confirmLabel: '删除对话',
      danger: true,
      onConfirm: () => {
        if (streamingRef.current?.sessionId === session.id) abortStreaming(false)
        const remaining = sessions.filter((item) => item.id !== session.id)
        setSessions(remaining)
        if (activeId === session.id) setActiveId(remaining[0]?.id ?? null)
        showToast('对话已删除', 'info')
      }
    })
  }

  const handleSaveMood = (entry: MoodEntry) => {
    const nextMoods = [...moods.filter((mood) => mood.date !== entry.date), entry].sort(
      (a, b) => a.date.localeCompare(b.date)
    )
    setMoods(nextMoods)
    persistNow(sessions, activeId, nextMoods)
    showToast(todayMood ? '今天的心情已更新' : '今天的心情已记下')
  }

  const handleSaveSettings = async (input: SaveSettingsInput) => {
    const next = await window.xinyu.saveSettings(input)
    setSettings(next)
  }

  const handleTestConnection = (input: TestConnectionInput): Promise<TestConnectionResult> =>
    window.xinyu.testConnection(input)

  const handleExport = async () => {
    const result = await window.xinyu.exportData()
    if (result.ok) {
      const name = result.path?.split(/[\\/]/).pop() ?? '备份文件'
      showToast(`已导出：${name}`)
    } else if (!result.canceled) {
      showToast(result.error ?? '导出失败，请稍后再试。', 'error')
    }
  }

  const handleResetData = () => {
    setConfirm({
      title: '清空全部本地数据？',
      description:
        '所有对话和心情记录都会从这台电脑上永久删除。此操作无法撤销，建议先导出备份。',
      confirmLabel: '确认清空',
      danger: true,
      onConfirm: () => {
        void (async () => {
          const result = await window.xinyu.resetData()
          if (result.ok) {
            setSessions([])
            setMoods([])
            setActiveId(null)
            setCrisisNotice(false)
            showToast('本地数据已清空', 'info')
          } else {
            showToast(result.error ?? '清空失败，请稍后再试。', 'error')
          }
        })()
      }
    })
  }

  const handleCopy = (text: string) => {
    void copyText(text)
      .then(() => showToast('已复制'))
      .catch(() => showToast('复制失败，请手动选择文字。', 'error'))
  }

  if (fatal) {
    return (
      <div className="launch-screen">
        <LaunchWindowControls />
        <LogoMark size={62} />
        <h1>心屿没有顺利打开</h1>
        <p>{fatal}</p>
        <button className="primary-button" onClick={() => window.location.reload()}>
          重新打开
        </button>
      </div>
    )
  }

  if (!ready || !settings || !meta) {
    return (
      <div className="launch-screen">
        <LaunchWindowControls />
        <div className="launch-logo">
          <LogoMark size={66} />
          <span className="launch-ring" />
        </div>
        <h1>心屿</h1>
        <p>让心，有一座岛</p>
        <span className="launch-loading">正在准备一个安静的空间…</span>
      </div>
    )
  }

  return (
    <div className="app">
      <TitleBar platform={meta.platform} />

      <div className="app-body">
        <Sidebar
          sessions={sessions}
          activeId={activeId}
          todayMood={todayMood}
          onSelect={handleSelectSession}
          onNew={handleNewChat}
          onDelete={handleDeleteRequest}
          onMood={() => setMoodOpen(true)}
          onBreathing={() => setBreathingOpen(true)}
          onSettings={() => openSettings(settings.hasApiKey ? 'chat' : 'model')}
        />

        <main className="main-panel">
          <ChatHeader
            session={activeSession}
            onRename={handleRename}
            onMood={() => setMoodOpen(true)}
            onBreathing={() => setBreathingOpen(true)}
          />

          <div className="chat-body">
            {activeSession ? (
              <MessageList
                session={activeSession}
                streamingMessageId={
                  streaming?.sessionId === activeSession.id ? streaming.messageId : null
                }
                onRegenerate={handleRegenerate}
                onCopy={handleCopy}
              />
            ) : (
              <Welcome
                settings={settings}
                onSend={handleSend}
                onOpenSettings={() => openSettings('model')}
                onBreathing={() => setBreathingOpen(true)}
              />
            )}
          </div>

          <Composer
            configured={settings.hasApiKey}
            streaming={Boolean(streaming)}
            enterToSend={settings.profile.enterToSend}
            crisisNotice={crisisNotice}
            sessionId={activeId}
            onSend={handleSend}
            onStop={() => abortStreaming(true)}
            onOpenSettings={() => openSettings('model')}
            onCrisis={() => setCrisisOpen(true)}
            onDismissCrisis={() => setCrisisNotice(false)}
          />
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        settings={settings}
        appVersion={meta.appVersion}
        dataPath={meta.dataPath}
        sessionCount={sessions.length}
        moodCount={moods.length}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onTest={handleTestConnection}
        onExport={handleExport}
        onReset={handleResetData}
        onOpenDataFolder={() => void window.xinyu.openDataFolder()}
        onNotify={showToast}
      />

      <MoodPanel
        open={moodOpen}
        todayMood={todayMood}
        moods={moods}
        onClose={() => setMoodOpen(false)}
        onSave={handleSaveMood}
      />

      <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />

      <CrisisModal
        open={crisisOpen}
        onClose={() => setCrisisOpen(false)}
        onNotify={showToast}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        description={confirm?.description ?? ''}
        confirmLabel={confirm?.confirmLabel ?? '确认'}
        danger={confirm?.danger}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.onConfirm()
          setConfirm(null)
        }}
      />

      <Toast toast={toast} onClose={closeToast} />
    </div>
  )
}

function LaunchWindowControls() {
  if (!window.xinyu) return null
  return (
    <div className="launch-window-controls">
      <button onClick={() => window.xinyu.window.minimize()} aria-label="最小化">
        −
      </button>
      <button onClick={() => window.xinyu.window.close()} aria-label="关闭">
        ×
      </button>
    </div>
  )
}
