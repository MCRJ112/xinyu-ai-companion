import {
  ArrowUpRight,
  CloudRain,
  MoonStar,
  Sparkles,
  UsersRound,
  Wind
} from 'lucide-react'
import type { PublicSettings } from '../../../shared/types'
import { fullDate, greeting } from '../lib/utils'
import { LogoMark } from './Logo'

interface WelcomeProps {
  settings: PublicSettings
  onSend: (text: string) => void
  onOpenSettings: () => void
  onBreathing: () => void
}

const PROMPTS = [
  {
    icon: MoonStar,
    title: '最近总是睡不好',
    detail: '脑子停不下来，越想睡越清醒',
    text: '最近总是睡不好，一躺下脑子里就有很多事。',
    tone: 'lavender'
  },
  {
    icon: CloudRain,
    title: '心里堵得慌',
    detail: '说不清怎么了，就是有点难受',
    text: '心里堵得慌，但我说不清到底怎么了。',
    tone: 'blue'
  },
  {
    icon: UsersRound,
    title: '和身边的人有了矛盾',
    detail: '有些话憋着，不知道怎么开口',
    text: '我和身边的人发生了矛盾，有些话一直憋在心里。',
    tone: 'peach'
  },
  {
    icon: Wind,
    title: '想先让自己慢下来',
    detail: '做一次简单的呼吸练习',
    text: '',
    tone: 'sage'
  }
]

const MOOD_CHIPS = [
  { label: '焦虑', color: '#A98A9C', text: '我现在有点焦虑，想和你说说。' },
  { label: '疲惫', color: '#B28676', text: '我现在很累，感觉有点撑不住了。' },
  { label: '难过', color: '#8395A8', text: '我现在有点难过，想找个人说说话。' },
  { label: '平静', color: '#7FA08B', text: '我现在挺平静的，只是想随便聊聊。' },
  { label: '开心', color: '#C7A05F', text: '我今天心情不错，想和你分享一点小事。' }
]

export function Welcome({ settings, onSend, onOpenSettings, onBreathing }: WelcomeProps) {
  const name = settings.profile.userName
  const configured = settings.hasApiKey

  return (
    <div className="welcome">
      <div className="welcome-inner">
        <div className="welcome-date">{fullDate()}</div>

        <div className="welcome-orb" aria-hidden="true">
          <span className="orb-ring orb-ring-one" />
          <span className="orb-ring orb-ring-two" />
          <span className="orb-glow" />
          <LogoMark size={62} />
          <span className="orb-dot orb-dot-one" />
          <span className="orb-dot orb-dot-two" />
        </div>

        <h1 className="welcome-title">
          {greeting()}
          {name ? `，${name}` : ''}
        </h1>
        <p className="welcome-subtitle">
          不用组织好语言，也不用急着好起来。
          <br />
          想到哪，说到哪，我在这里。
        </p>

        {!configured && (
          <div className="setup-card">
            <div className="setup-icon">
              <Sparkles size={18} />
            </div>
            <div className="setup-copy">
              <strong>还差一步，就能开始对话</strong>
              <span>连接你的 AI 模型，支持 DeepSeek、OpenAI 等兼容接口</span>
            </div>
            <button className="setup-button" onClick={onOpenSettings}>
              连接 AI
              <ArrowUpRight size={14} />
            </button>
          </div>
        )}

        <div className="mood-checkin-row">
          <span className="mood-checkin-label">此刻的我</span>
          <div className="mood-chips">
            {MOOD_CHIPS.map((chip) => (
              <button
                key={chip.label}
                className="mood-chip"
                onClick={() => onSend(chip.text)}
                disabled={!configured}
                title={configured ? `告诉心屿：${chip.text}` : '连接 AI 后即可开始'}
              >
                <span className="mood-chip-dot" style={{ background: chip.color }} />
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="prompt-grid">
          {PROMPTS.map((prompt) => {
            const Icon = prompt.icon
            return (
              <button
                key={prompt.title}
                className={`prompt-card prompt-${prompt.tone}`}
                onClick={() => (prompt.text ? onSend(prompt.text) : onBreathing())}
              >
                <span className="prompt-icon">
                  <Icon size={18} />
                </span>
                <span className="prompt-copy">
                  <strong>{prompt.title}</strong>
                  <span>{prompt.detail}</span>
                </span>
                <ArrowUpRight className="prompt-arrow" size={15} />
              </button>
            )
          })}
        </div>

        <p className="welcome-footnote">
          心屿是 AI 陪伴工具，不是心理医生。若你正处于危险中，请立刻联系身边可信任的人，或拨打
          120 / 110。
        </p>
      </div>
    </div>
  )
}
