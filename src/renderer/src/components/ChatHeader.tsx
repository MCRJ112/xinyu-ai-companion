import { useEffect, useRef, useState } from 'react'
import { Check, HeartPulse, Pencil, Wind } from 'lucide-react'
import type { ChatSession } from '../../../shared/types'

interface ChatHeaderProps {
  session: ChatSession | null
  onRename: (title: string) => void
  onMood: () => void
  onBreathing: () => void
}

export function ChatHeader({ session, onRename, onMood, onBreathing }: ChatHeaderProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setEditing(false)
    setDraft(session?.title ?? '')
  }, [session?.id, session?.title])

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  const commit = () => {
    const next = draft.trim()
    if (next && session && next !== session.title) onRename(next)
    setEditing(false)
  }

  return (
    <header className="chat-header">
      <div className="chat-header-copy">
        {editing && session ? (
          <div className="title-editor">
            <input
              ref={inputRef}
              value={draft}
              maxLength={60}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commit()
                if (event.key === 'Escape') {
                  setDraft(session.title)
                  setEditing(false)
                }
              }}
              aria-label="修改对话标题"
            />
            <button onClick={commit} aria-label="保存标题">
              <Check size={15} />
            </button>
          </div>
        ) : (
          <button
            className="chat-title-button"
            onClick={() => session && setEditing(true)}
            disabled={!session}
            title={session ? '点击修改标题' : undefined}
          >
            <span className="chat-title">{session?.title ?? '新的对话'}</span>
            {session && <Pencil size={12} className="title-pencil" />}
          </button>
        )}
        <p className="chat-subtitle">
          {session
            ? `${session.messages.length} 条消息 · 安静地保存在本机`
            : '先深呼吸一下，再慢慢说。'}
        </p>
      </div>

      <div className="chat-header-actions">
        <button className="soft-action" onClick={onMood} title="记录心情">
          <HeartPulse size={16} />
          <span>心情</span>
        </button>
        <button className="soft-action" onClick={onBreathing} title="呼吸放松">
          <Wind size={16} />
          <span>呼吸</span>
        </button>
      </div>
    </header>
  )
}
