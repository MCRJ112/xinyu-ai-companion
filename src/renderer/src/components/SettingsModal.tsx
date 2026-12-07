import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Info,
  KeyRound,
  LoaderCircle,
  MessageCircle,
  Monitor,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  TriangleAlert
} from 'lucide-react'
import type {
  ProfileSettings,
  PublicSettings,
  ResponseStyle,
  SaveSettingsInput,
  TestConnectionInput,
  TestConnectionResult,
  ThemeMode
} from '../../../shared/types'
import { cn } from '../lib/utils'
import { LogoMark } from './Logo'
import { Modal } from './Modal'

type TabId = 'model' | 'chat' | 'data' | 'about'

interface SettingsModalProps {
  open: boolean
  initialTab: TabId
  settings: PublicSettings
  appVersion: string
  dataPath: string
  sessionCount: number
  moodCount: number
  onClose: () => void
  onSave: (input: SaveSettingsInput) => Promise<void>
  onTest: (input: TestConnectionInput) => Promise<TestConnectionResult>
  onExport: () => Promise<void>
  onReset: () => void
  onOpenDataFolder: () => void
  onNotify: (message: string) => void
}

const PROVIDERS = [
  { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', mark: 'D' },
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', mark: 'O' },
  {
    id: 'dashscope',
    label: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    mark: '通'
  },
  { id: 'moonshot', label: 'Kimi', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', mark: 'K' },
  {
    id: 'siliconflow',
    label: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'deepseek-ai/DeepSeek-V3',
    mark: '硅'
  },
  { id: 'custom', label: '自定义', baseUrl: '', model: '', mark: '···' }
]

const STYLE_OPTIONS: Array<{
  id: ResponseStyle
  label: string
  detail: string
}> = [
  { id: 'concise', label: '简短', detail: '一两段，轻轻接住' },
  { id: 'balanced', label: '适中', detail: '有回应，也有一点梳理' },
  { id: 'deep', label: '深入', detail: '慢慢展开，多一些陪伴' }
]

const THEMES: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: '浅色', icon: Sun },
  { id: 'dark', label: '深色', icon: Moon },
  { id: 'system', label: '跟随系统', icon: Monitor }
]

const TABS: Array<{ id: TabId; label: string; icon: typeof SlidersHorizontal }> = [
  { id: 'model', label: '模型服务', icon: SlidersHorizontal },
  { id: 'chat', label: '对话偏好', icon: MessageCircle },
  { id: 'data', label: '数据与隐私', icon: Database },
  { id: 'about', label: '关于心屿', icon: Info }
]

function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      className={cn('toggle', checked && 'on')}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  )
}

export function SettingsModal({
  open,
  initialTab,
  settings,
  appVersion,
  dataPath,
  sessionCount,
  moodCount,
  onClose,
  onSave,
  onTest,
  onExport,
  onReset,
  onOpenDataFolder,
  onNotify
}: SettingsModalProps) {
  const [tab, setTab] = useState<TabId>(initialTab)
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl)
  const [model, setModel] = useState(settings.model)
  const [temperature, setTemperature] = useState(settings.temperature)
  const [profile, setProfile] = useState<ProfileSettings>(settings.profile)
  const [apiKey, setApiKey] = useState('')
  const [removeKey, setRemoveKey] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [testState, setTestState] = useState<{
    status: 'idle' | 'testing' | 'success' | 'error'
    message?: string
    latencyMs?: number
  }>({ status: 'idle' })

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setBaseUrl(settings.baseUrl)
    setModel(settings.model)
    setTemperature(settings.temperature)
    setProfile(settings.profile)
    setApiKey('')
    setRemoveKey(false)
    setShowKey(false)
    setSaveError('')
    setSaving(false)
    setTestState({ status: 'idle' })
  }, [open, initialTab, settings])

  const activeProvider = useMemo(
    () => PROVIDERS.find((provider) => provider.baseUrl && baseUrl.startsWith(provider.baseUrl)),
    [baseUrl]
  )

  const hasSavedKey = settings.hasApiKey && !removeKey
  const effectiveKeyForTest = apiKey.trim() || (hasSavedKey ? '__stored__' : '')

  const patchProfile = (patch: Partial<ProfileSettings>) => {
    setProfile((current) => ({ ...current, ...patch }))
  }

  const chooseProvider = (provider: (typeof PROVIDERS)[number]) => {
    if (provider.id === 'custom') return
    setBaseUrl(provider.baseUrl)
    setModel(provider.model)
    setTestState({ status: 'idle' })
    setSaveError('')
  }

  const handleSave = async () => {
    if (!baseUrl.trim()) {
      setSaveError('请填写 Base URL。')
      return
    }
    if (!model.trim()) {
      setSaveError('请填写模型名称。')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      await onSave({
        baseUrl: baseUrl.trim(),
        model: model.trim(),
        temperature,
        profile: {
          ...profile,
          userName: profile.userName.trim()
        },
        apiKey: apiKey.trim() ? apiKey.trim() : removeKey ? null : undefined
      })
      onNotify('设置已保存')
      onClose()
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : '保存设置时出现问题。')
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async () => {
    if (!baseUrl.trim() || !model.trim()) {
      setTestState({ status: 'error', message: '请先填写 Base URL 和模型名称。' })
      return
    }
    if (!effectiveKeyForTest) {
      setTestState({ status: 'error', message: '请先填写 API Key。' })
      return
    }
    setTestState({ status: 'testing', message: '正在连接模型服务…' })
    const result = await onTest({
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      apiKey: apiKey.trim() || undefined
    })
    setTestState({
      status: result.ok ? 'success' : 'error',
      message: result.message,
      latencyMs: result.latencyMs
    })
  }

  const handleExport = async () => {
    await onExport()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="settings-panel"
      ariaLabel="心屿设置"
      hideClose
      closeOnBackdrop={false}
    >
      <div className="settings-layout">
        <aside className="settings-nav">
          <div className="settings-brand">
            <LogoMark size={34} />
            <div>
              <strong>心屿</strong>
              <span>设置</span>
            </div>
          </div>

          <nav>
            {TABS.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  className={cn('settings-nav-item', tab === item.id && 'active')}
                  onClick={() => setTab(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {tab === item.id && <ChevronRight size={13} className="nav-chevron" />}
                </button>
              )
            })}
          </nav>

          <div className="settings-nav-foot">
            <span className={cn('connection-status', settings.hasApiKey && 'ready')}>
              <span className="status-dot" />
              {settings.hasApiKey ? '模型已连接' : '尚未连接模型'}
            </span>
            <span className="settings-version">v{appVersion}</span>
          </div>
        </aside>

        <div className="settings-main">
          <button className="settings-close" onClick={onClose} aria-label="关闭设置">
            ×
          </button>

          <div className="settings-content">
            {tab === 'model' && (
              <section className="settings-section">
                <header className="settings-heading">
                  <span className="eyebrow">
                    <Sparkles size={13} />
                    模型服务
                  </span>
                  <h2>连接你的 AI</h2>
                  <p>心屿使用 OpenAI 兼容接口。填入你已有服务的地址和密钥即可开始。</p>
                </header>

                <div className="provider-grid">
                  {PROVIDERS.map((provider) => (
                    <button
                      key={provider.id}
                      className={cn(
                        'provider-chip',
                        activeProvider?.id === provider.id && 'active'
                      )}
                      onClick={() => chooseProvider(provider)}
                    >
                      <span className={`provider-mark provider-${provider.id}`}>
                        {provider.mark}
                      </span>
                      {provider.label}
                    </button>
                  ))}
                </div>

                <div className="form-field">
                  <label htmlFor="base-url">Base URL</label>
                  <input
                    id="base-url"
                    data-autofocus
                    value={baseUrl}
                    onChange={(event) => {
                      setBaseUrl(event.target.value)
                      setTestState({ status: 'idle' })
                    }}
                    placeholder="https://api.deepseek.com/v1"
                    spellCheck={false}
                  />
                  <span className="field-help">
                    一般以 /v1 结尾；心屿会自动补上 /chat/completions。
                  </span>
                </div>

                <div className="form-field">
                  <label htmlFor="model-name">模型名称</label>
                  <input
                    id="model-name"
                    value={model}
                    onChange={(event) => {
                      setModel(event.target.value)
                      setTestState({ status: 'idle' })
                    }}
                    placeholder="deepseek-chat"
                    list="model-suggestions"
                    spellCheck={false}
                  />
                  <datalist id="model-suggestions">
                    <option value="deepseek-chat" />
                    <option value="gpt-4o-mini" />
                    <option value="qwen-plus" />
                    <option value="moonshot-v1-8k" />
                    <option value="deepseek-ai/DeepSeek-V3" />
                  </datalist>
                </div>

                <div className="form-field">
                  <div className="field-label-row">
                    <label htmlFor="api-key">API Key</label>
                    {settings.hasApiKey && (
                      <span className="saved-key">
                        <KeyRound size={11} />
                        已保存 {settings.apiKeyHint}
                      </span>
                    )}
                  </div>
                  <div className={cn('secret-input', removeKey && 'is-removing')}>
                    <input
                      id="api-key"
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(event) => {
                        setApiKey(event.target.value)
                        if (event.target.value) setRemoveKey(false)
                        setTestState({ status: 'idle' })
                      }}
                      placeholder={
                        removeKey
                          ? '保存后将移除已存密钥'
                          : settings.hasApiKey
                            ? '留空则保持原密钥不变'
                            : 'sk-…'
                      }
                      spellCheck={false}
                      autoComplete="off"
                    />
                    <button
                      className="secret-toggle"
                      onClick={() => setShowKey((value) => !value)}
                      aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                      tabIndex={-1}
                    >
                      {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <div className="key-actions">
                    <span className="field-help">
                      <ShieldCheck size={12} />
                      使用系统加密存储，只有本应用可以读取。
                    </span>
                    {settings.hasApiKey && !removeKey && (
                      <button className="text-danger-link" onClick={() => setRemoveKey(true)}>
                        移除已保存的密钥
                      </button>
                    )}
                    {removeKey && (
                      <button
                        className="text-link"
                        onClick={() => {
                          setRemoveKey(false)
                          setApiKey('')
                        }}
                      >
                        撤销移除
                      </button>
                    )}
                  </div>
                </div>

                <div className="advanced-row">
                  <div>
                    <span className="advanced-label">回复的创造性</span>
                    <span className="field-help">越低越稳定，越高越随性。0.7 适合大多数对话。</span>
                  </div>
                  <div className="range-control">
                    <input
                      type="range"
                      min="0"
                      max="1.5"
                      step="0.1"
                      value={temperature}
                      onChange={(event) => setTemperature(Number(event.target.value))}
                      aria-label="回复创造性"
                    />
                    <span>{temperature.toFixed(1)}</span>
                  </div>
                </div>

                <div className="test-area">
                  <button
                    className="secondary-button"
                    onClick={() => void handleTest()}
                    disabled={testState.status === 'testing'}
                  >
                    {testState.status === 'testing' ? (
                      <LoaderCircle size={15} className="spin" />
                    ) : (
                      <Sparkles size={15} />
                    )}
                    测试连接
                  </button>
                  {testState.status !== 'idle' && (
                    <div
                      className={cn(
                        'test-result',
                        testState.status === 'success' && 'success',
                        testState.status === 'error' && 'error'
                      )}
                    >
                      {testState.status === 'success' ? (
                        <CheckCircle2 size={15} />
                      ) : testState.status === 'error' ? (
                        <AlertCircle size={15} />
                      ) : (
                        <LoaderCircle size={15} className="spin" />
                      )}
                      <span>{testState.message}</span>
                      {testState.latencyMs && (
                        <em>{Math.max(1, Math.round(testState.latencyMs / 100) / 10)}s</em>
                      )}
                    </div>
                  )}
                </div>

                <div className="settings-note">
                  <ShieldCheck size={16} />
                  <p>
                    你的 API Key 只会用于直接请求所填写的模型服务。对话不会经过心屿的中转服务器。
                  </p>
                </div>
              </section>
            )}

            {tab === 'chat' && (
              <section className="settings-section">
                <header className="settings-heading">
                  <span className="eyebrow">
                    <MessageCircle size={13} />
                    对话偏好
                  </span>
                  <h2>让这里更像你的节奏</h2>
                  <p>这些偏好只影响你和心屿相处的方式，随时可以修改。</p>
                </header>

                <div className="form-field">
                  <label htmlFor="user-name">心屿怎么称呼你？</label>
                  <input
                    id="user-name"
                    data-autofocus
                    value={profile.userName}
                    onChange={(event) => patchProfile({ userName: event.target.value.slice(0, 20) })}
                    placeholder="可以不填，或写一个你喜欢的名字"
                  />
                </div>

                <div className="form-field">
                  <span className="label-like">你更希望心屿怎么回应？</span>
                  <div className="style-options">
                    {STYLE_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        className={cn('style-option', profile.responseStyle === option.id && 'active')}
                        onClick={() => patchProfile({ responseStyle: option.id })}
                      >
                        <span className="style-radio">
                          <span />
                        </span>
                        <strong>{option.label}</strong>
                        <small>{option.detail}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <span className="label-like">外观</span>
                  <div className="theme-options">
                    {THEMES.map((theme) => {
                      const Icon = theme.icon
                      return (
                        <button
                          key={theme.id}
                          className={cn('theme-option', profile.theme === theme.id && 'active')}
                          onClick={() => patchProfile({ theme: theme.id })}
                        >
                          <Icon size={16} />
                          {theme.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="toggle-list">
                  <div className="toggle-row">
                    <div>
                      <strong>按 Enter 发送消息</strong>
                      <span>关闭后使用 Ctrl + Enter 发送，Enter 换行</span>
                    </div>
                    <Toggle
                      checked={profile.enterToSend}
                      onChange={(value) => patchProfile({ enterToSend: value })}
                      label="按 Enter 发送消息"
                    />
                  </div>
                  <div className="toggle-row">
                    <div>
                      <strong>让心屿参考今天的心情</strong>
                      <span>聊天时会带上你主动记录的心情，不包含历史日记</span>
                    </div>
                    <Toggle
                      checked={profile.includeMoodContext}
                      onChange={(value) => patchProfile({ includeMoodContext: value })}
                      label="让心屿参考今天的心情"
                    />
                  </div>
                  <div className="toggle-row">
                    <div>
                      <strong>情绪风险提示</strong>
                      <span>当文字中可能出现自伤风险时，显示求助提示</span>
                    </div>
                    <Toggle
                      checked={profile.crisisBanner}
                      onChange={(value) => patchProfile({ crisisBanner: value })}
                      label="情绪风险提示"
                    />
                  </div>
                </div>
              </section>
            )}

            {tab === 'data' && (
              <section className="settings-section">
                <header className="settings-heading">
                  <span className="eyebrow">
                    <Database size={13} />
                    数据与隐私
                  </span>
                  <h2>你的心事，留在你这里</h2>
                  <p>对话与心情记录以本地文件保存，不经过心屿的服务器。你可以随时导出或清空。</p>
                </header>

                <div className="data-summary">
                  <div>
                    <strong>{sessionCount}</strong>
                    <span>段对话</span>
                  </div>
                  <div>
                    <strong>{moodCount}</strong>
                    <span>天心情</span>
                  </div>
                  <div>
                    <strong>本地</strong>
                    <span>存储位置</span>
                  </div>
                </div>

                <div className="form-field">
                  <span className="label-like">数据文件夹</span>
                  <div className="path-box">
                    <code title={dataPath}>{dataPath}</code>
                    <button className="icon-button" onClick={onOpenDataFolder} aria-label="打开数据文件夹">
                      <FolderOpen size={15} />
                    </button>
                  </div>
                </div>

                <div className="data-actions">
                  <button className="data-action" onClick={() => void handleExport()}>
                    <span className="data-action-icon export">
                      <Download size={18} />
                    </span>
                    <span>
                      <strong>导出全部数据</strong>
                      <small>把对话和心情日记备份为 JSON 文件</small>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>

                  <button className="data-action danger" onClick={onReset}>
                    <span className="data-action-icon">
                      <Trash2 size={18} />
                    </span>
                    <span>
                      <strong>清空全部本地数据</strong>
                      <small>删除所有对话和心情记录，不可恢复</small>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                </div>

                <div className="privacy-list">
                  <div>
                    <ShieldCheck size={16} />
                    <p>
                      <strong>对话存储</strong>
                      保存在你的电脑本地，除非你导出，否则不会离开这台设备。
                    </p>
                  </div>
                  <div>
                    <KeyRound size={16} />
                    <p>
                      <strong>API Key</strong>
                      通过操作系统安全存储加密，界面不会显示已保存的完整密钥。
                    </p>
                  </div>
                  <div>
                    <ArrowUpRight size={16} />
                    <p>
                      <strong>对外请求</strong>
                      聊天时，消息会直接发送给你配置的模型服务，受该服务商的隐私政策约束。
                    </p>
                  </div>
                </div>

                <div className="settings-note warning">
                  <TriangleAlert size={16} />
                  <p>
                    心屿不是医疗器械，不能提供诊断或急救。如果你正处于危险中，请立即联系身边可信任的人，或拨打
                    120 / 110。
                  </p>
                </div>
              </section>
            )}

            {tab === 'about' && (
              <section className="settings-section about-section">
                <div className="about-hero">
                  <LogoMark size={64} />
                  <h2>心屿</h2>
                  <p className="about-tagline">让心，有一座岛。</p>
                  <span className="about-version">版本 {appVersion}</span>
                </div>

                <p className="about-story">
                  心屿想做的，不是一个急着给答案的 AI，而是一个愿意先听你把话说完的地方。
                  你可以在深夜倒出一点委屈，也可以只是聊聊今天吃到的一碗面。
                </p>

                <div className="about-values">
                  <div>
                    <span>01</span>
                    <strong>先听见，再回应</strong>
                    <p>不急着分析、不急着建议，先确认你此刻真正需要什么。</p>
                  </div>
                  <div>
                    <span>02</span>
                    <strong>陪伴，但不替代</strong>
                    <p>鼓励你和现实中的人连接。心屿不能替代心理咨询、医疗救治或紧急援助。</p>
                  </div>
                  <div>
                    <span>03</span>
                    <strong>你的数据属于你</strong>
                    <p>对话默认留在本机，模型服务由你自己选择，密钥由系统加密保存。</p>
                  </div>
                </div>

                <div className="about-help">
                  <span className="about-help-icon">
                    <HeartPulseIcon />
                  </span>
                  <div>
                    <strong>如果你此刻需要帮助</strong>
                    <p>
                      全国心理援助热线 <b>12356</b>；急救 <b>120</b>；报警 <b>110</b>。
                      如果不在中国大陆，请联系当地急救电话或危机热线。
                    </p>
                  </div>
                </div>

                <p className="about-copyright">
                  心屿 {appVersion} · 使用 React + Electron 构建
                  <br />
                  这不是医疗建议。请把重要的决定，交给现实中的专业支持与你自己的判断。
                </p>
              </section>
            )}
          </div>

          {(tab === 'model' || tab === 'chat') && (
            <footer className="settings-footer">
              <div className="settings-footer-left">
                {saveError ? (
                  <span className="save-error">
                    <AlertCircle size={13} />
                    {saveError}
                  </span>
                ) : (
                  <span>修改后需要保存才会生效</span>
                )}
              </div>
              <div className="settings-footer-actions">
                <button className="ghost-button small" onClick={onClose}>
                  取消
                </button>
                <button className="primary-button small" onClick={() => void handleSave()} disabled={saving}>
                  {saving && <LoaderCircle size={14} className="spin" />}
                  保存设置
                </button>
              </div>
            </footer>
          )}
        </div>
      </div>
    </Modal>
  )
}

function HeartPulseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3.5 12h4l1.5-3 2.5 6 2-4 1.5 1h5.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
