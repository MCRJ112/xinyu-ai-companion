import { useMemo, useState } from 'react'
import {
  HeartPulse,
  MessageCircle,
  Plus,
  Search,
  Settings,
  Trash2,
  Wind
} from 'lucide-react'
import type { ChatSession, MoodEntry } from '../../../shared/types'
import { cn, MOOD_LABELS, relativeTime, sessionPreview } from '../lib/utils'
import { MoodFace } from './MoodFace'

interface SidebarProps {
  sessions: ChatSession[]
  activeId: string | null
  todayMood?: MoodEntry
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (session: ChatSession) => void
  onMood: () => void
  onBreathing: () => void
  onSettings: () => void
}

function groupLabel(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const days = Math.round((startToday.getTime() - startDate.getTime()) / 86_400_000)
  if (days <= 0) return '今天'
  if (days < 7) return '近 7 天'
  return '更早'
}

export function Sidebar({
  sessions,
  activeId,
  todayMood,
  onSelect,
  onNew,
  onDelete,
  onMood,
  onBreathing,
  onSettings
}: SidebarProps) {
  const [query, setQuery] = useState('')
  const [hovered, setHovered] = useState<string | null>(null)

  const grouped = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const filtered = sessions
      .filter((session) => {
        if (!normalized) return true
        const haystack = [
          session.title,
          ...session.messages.slice(-6).map((message) => message.content)
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(normalized)
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

    const groups: Array<{ label: string; sessions: ChatSession[] }> = []
    for (const session of filtered) {
      const label = groupLabel(session.updatedAt)
      const existing = groups.find((group) => group.label === label)
      if (existing) existing.sessions.push(session)
      else groups.push({ label, sessions: [session] })
    }
    return groups
  }, [sessions, query])

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <button className="new-chat-button" onClick={onNew}>
          <span className="new-chat-icon">
            <Plus size={17} strokeWidth={2.2} />
          </span>
          <span>开始新的对话</span>
          <span className="new-chat-spark" />
        </button>

        <label className={cn('search-field', query && 'has-value')}>
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索对话"
            aria-label="搜索对话"
          />
          {query && (
            <button
              className="search-clear"
              onClick={() => setQuery('')}
              aria-label="清除搜索"
              type="button"
            >
              ×
            </button>
          )}
        </label>
      </div>

      <div className="session-scroll">
        {grouped.length === 0 && (
          <div className="session-empty">
            <MessageCircle size={20} />
            <p>{query ? '没有找到相关对话' : '还没有对话\n从一句“你好”开始吧'}</p>
          </div>
        )}
        {grouped.map((group) => (
          <section className="session-group" key={group.label}>
            <h2 className="session-group-title">{group.label}</h2>
            {group.sessions.map((session) => {
              const last =
                [...session.messages]
                  .reverse()
                  .find((message) => message.role === 'user' && message.content.trim()) ??
                [...session.messages]
                  .reverse()
                  .find((message) => message.content.trim())
              return (
                <div
                  key={session.id}
                  className={cn('session-item', session.id === activeId && 'active')}
                  onMouseEnter={() => setHovered(session.id)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <button className="session-main" onClick={() => onSelect(session.id)}>
                    <span className="session-title">{session.title}</span>
                    <span className="session-meta">
                      <span className="session-preview">
                        {last ? sessionPreview(session.title, last.content) : '空白对话'}
                      </span>
                      <span className="session-time">{relativeTime(session.updatedAt)}</span>
                    </span>
                  </button>
                  <button
                    className={cn('session-delete', hovered === session.id && 'visible')}
                    onClick={(event) => {
                      event.stopPropagation()
                      onDelete(session)
                    }}
                    aria-label={`删除对话：${session.title}`}
                    title="删除对话"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            })}
          </section>
        ))}
      </div>

      <div className="sidebar-footer">
        <button className={cn('mood-card', todayMood && 'checked')} onClick={onMood}>
          <div className="mood-card-icon">
            {todayMood ? (
              <MoodFace score={todayMood.score} size={34} selected />
            ) : (
              <span className="mood-card-plus">+</span>
            )}
          </div>
          <div className="mood-card-copy">
            <span className="mood-card-label">
              {todayMood ? '今天的心情' : '今天感觉怎么样？'}
            </span>
            <span className="mood-card-value">
              {todayMood
                ? `${MOOD_LABELS[todayMood.score]}${
                    todayMood.emotions.length ? ` · ${todayMood.emotions.slice(0, 2).join('、')}` : ''
                  }`
                : '花十秒，记录一下'}
            </span>
          </div>
          <span className="mood-card-arrow">›</span>
        </button>

        <div className="sidebar-tools">
          <button className="sidebar-tool" onClick={onBreathing}>
            <Wind size={16} />
            <span>呼吸放松</span>
          </button>
          <button className="sidebar-tool" onClick={onSettings}>
            <Settings size={16} />
            <span>设置</span>
          </button>
          <button className="sidebar-tool sidebar-tool-soft" onClick={onMood} aria-label="心情日记">
            <HeartPulse size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
