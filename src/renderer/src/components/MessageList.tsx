import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowDown, Copy, RefreshCw, RotateCcw } from 'lucide-react'
import type { ChatMessage, ChatSession } from '../../../shared/types'
import { cn, dateLabel, formatClock } from '../lib/utils'
import { LogoMark } from './Logo'
import { Markdown } from './Markdown'

interface MessageListProps {
  session: ChatSession
  streamingMessageId: string | null
  onRegenerate: () => void
  onCopy: (text: string) => void
}

function TypingDots() {
  return (
    <span className="typing-dots" aria-label="心屿正在输入">
      <span />
      <span />
      <span />
    </span>
  )
}

export function MessageList({
  session,
  streamingMessageId,
  onRegenerate,
  onCopy
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(true)
  const [scrolled, setScrolled] = useState(false)
  const lastMessage = session.messages[session.messages.length - 1]

  const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
    const element = scrollRef.current
    if (!element) return
    if (behavior === 'smooth') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    } else {
      element.scrollTop = element.scrollHeight
    }
  }

  useEffect(() => {
    setStuck(true)
    const timer = window.setTimeout(() => scrollToBottom('auto'), 30)
    return () => window.clearTimeout(timer)
  }, [session.id])

  useEffect(() => {
    if (lastMessage?.role === 'user') {
      setStuck(true)
      const timer = window.setTimeout(() => scrollToBottom('smooth'), 40)
      return () => window.clearTimeout(timer)
    }
  }, [lastMessage?.id, lastMessage?.role])

  useEffect(() => {
    if (!stuck) return
    const frame = window.requestAnimationFrame(() => scrollToBottom('auto'))
    return () => window.cancelAnimationFrame(frame)
  }, [lastMessage?.content, streamingMessageId, stuck])

  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight
    setStuck(distance < 100)
    setScrolled(element.scrollTop > 8)
  }

  let lastDate = ''

  return (
    <div className={cn('messages-shell', scrolled && 'is-scrolled')}>
      <div className="messages-scroll" ref={scrollRef} onScroll={handleScroll}>
        <div className="messages-inner">
          {session.messages.map((message: ChatMessage, index) => {
            const messageDate = dateLabel(message.createdAt)
            const showDate = messageDate !== lastDate
            lastDate = messageDate
            const isLast = index === session.messages.length - 1
            const isStreaming = streamingMessageId === message.id
            const isLastAssistant = Boolean(
              isLast && message.role === 'assistant' && !isStreaming
            )

            return (
              <div key={message.id} className="message-block">
                {showDate && (
                  <div className="day-divider">
                    <span>{messageDate}</span>
                  </div>
                )}

                {message.role === 'user' ? (
                  <div className="message message-user">
                    <div className="user-message-wrap">
                      <div className="user-bubble">{message.content}</div>
                      <div className="user-message-meta">
                        <button
                          className="message-mini-action"
                          onClick={() => onCopy(message.content)}
                          aria-label="复制这条消息"
                        >
                          <Copy size={12} />
                        </button>
                        <span>{formatClock(message.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="message message-assistant">
                    <div className="assistant-avatar">
                      <LogoMark size={32} />
                    </div>
                    <div className="assistant-body">
                      <div className="assistant-heading">
                        <span className="assistant-name">心屿</span>
                        <span className="assistant-tag">AI 陪伴</span>
                        <span className="assistant-time">{formatClock(message.createdAt)}</span>
                      </div>

                      {message.content ? (
                        <Markdown streaming={isStreaming}>{message.content}</Markdown>
                      ) : isStreaming ? (
                        <div className="assistant-thinking">
                          <TypingDots />
                          <span>心屿正在听你说…</span>
                        </div>
                      ) : null}

                      {message.error && (
                        <div className="message-error">
                          <AlertCircle size={16} />
                          <div>
                            <strong>这次没有连接成功</strong>
                            <p>{message.error}</p>
                          </div>
                          {isLast && (
                            <button className="error-retry" onClick={onRegenerate}>
                              <RefreshCw size={13} />
                              重试
                            </button>
                          )}
                        </div>
                      )}

                      {!isStreaming && message.content && (
                        <div className="assistant-actions">
                          <button onClick={() => onCopy(message.content)} aria-label="复制回复">
                            <Copy size={13} />
                            复制
                          </button>
                          {isLastAssistant && (
                            <button onClick={onRegenerate} aria-label="重新生成回复">
                              <RotateCcw size={13} />
                              重新回应
                            </button>
                          )}
                          {isLastAssistant && (
                            <span className="assistant-disclaimer">AI 生成，请结合自己的判断</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
          <div className="messages-bottom" ref={bottomRef} />
        </div>
      </div>

      {!stuck && (
        <button
          className="scroll-bottom"
          onClick={() => {
            setStuck(true)
            scrollToBottom('smooth')
          }}
          aria-label="回到最新消息"
        >
          <ArrowDown size={15} />
        </button>
      )}
    </div>
  )
}
