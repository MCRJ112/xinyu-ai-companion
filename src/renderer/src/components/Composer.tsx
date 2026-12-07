import { useEffect, useRef, useState } from 'react'
import { ArrowUp, HeartHandshake, LifeBuoy, Square, X } from 'lucide-react'
import { cn } from '../lib/utils'

interface ComposerProps {
  configured: boolean
  streaming: boolean
  enterToSend: boolean
  crisisNotice: boolean
  sessionId: string | null
  onSend: (text: string) => boolean
  onStop: () => void
  onOpenSettings: () => void
  onCrisis: () => void
  onDismissCrisis: () => void
}

export function Composer({
  configured,
  streaming,
  enterToSend,
  crisisNotice,
  sessionId,
  onSend,
  onStop,
  onOpenSettings,
  onCrisis,
  onDismissCrisis
}: ComposerProps) {
  const [value, setValue] = useState('')
  const [focused, setFocused] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [sessionId])

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 184)}px`
  }, [value])

  const submit = () => {
    const text = value.trim()
    if (!text || streaming) return
    if (!configured) {
      onOpenSettings()
      return
    }
    const accepted = onSend(text)
    if (accepted) {
      setValue('')
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto'
          textareaRef.current.focus()
        }
      })
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
      if (enterToSend) {
        event.preventDefault()
        submit()
      }
    } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <div className="composer-zone">
      {crisisNotice && (
        <div className="crisis-banner">
          <span className="crisis-banner-icon">
            <HeartHandshake size={18} />
          </span>
          <div className="crisis-banner-copy">
            <strong>听起来你现在很不好受</strong>
            <span>你不需要一个人扛着。如果有伤害自己的念头，请先联系一个真实的人。</span>
          </div>
          <button className="crisis-banner-action" onClick={onCrisis}>
            获取帮助
          </button>
          <button
            className="crisis-banner-dismiss"
            onClick={onDismissCrisis}
            aria-label="关闭提示"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div
        className={cn(
          'composer',
          focused && 'focused',
          streaming && 'streaming',
          !configured && 'unconfigured'
        )}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={
            configured
              ? '此刻，你想说点什么？'
              : '连接 AI 后，就可以开始聊天…'
          }
          rows={1}
          maxLength={12000}
          aria-label="输入消息"
        />
        <div className="composer-bar">
          <div className="composer-left">
            {!configured ? (
              <button className="connect-chip" onClick={onOpenSettings}>
                <span className="connect-dot" />
                未连接 AI，去设置
              </button>
            ) : (
              <span className="composer-status">
                <span className={cn('status-dot', streaming && 'live')} />
                {streaming ? '心屿正在回应' : '心屿在这里'}
              </span>
            )}
          </div>
          <div className="composer-right">
            {value.length > 6000 && (
              <span className="char-count">{value.length.toLocaleString()} / 12,000</span>
            )}
            {streaming ? (
              <button className="send-button stop" onClick={onStop} aria-label="停止生成">
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                className="send-button"
                onClick={submit}
                disabled={!value.trim()}
                aria-label="发送消息"
              >
                <ArrowUp size={18} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="composer-hint">
        <span>
          {enterToSend ? 'Enter 发送 · Shift + Enter 换行' : 'Ctrl + Enter 发送 · Enter 换行'}
        </span>
        <span className="hint-separator">·</span>
        <button className="crisis-link" onClick={onCrisis}>
          <LifeBuoy size={12} />
          紧急求助
        </button>
        <span className="hint-tail">心屿是 AI 陪伴，不替代专业咨询或医疗诊断</span>
      </div>
    </div>
  )
}
