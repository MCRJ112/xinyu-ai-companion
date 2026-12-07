import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, PenLine } from 'lucide-react'
import type { MoodEntry } from '../../../shared/types'
import {
  cn,
  EMOTIONS,
  localDateKey,
  MOOD_COLORS,
  MOOD_LABELS
} from '../lib/utils'
import { Modal } from './Modal'
import { MoodFace } from './MoodFace'

interface MoodPanelProps {
  open: boolean
  todayMood?: MoodEntry
  moods: MoodEntry[]
  onClose: () => void
  onSave: (entry: MoodEntry) => void
}

export function MoodPanel({ open, todayMood, moods, onClose, onSave }: MoodPanelProps) {
  const [score, setScore] = useState<MoodEntry['score']>(3)
  const [emotions, setEmotions] = useState<string[]>([])
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setScore(todayMood?.score ?? 3)
    setEmotions(todayMood?.emotions ?? [])
    setNote(todayMood?.note ?? '')
  }, [open, todayMood])

  const last14 = useMemo(() => {
    const today = new Date()
    const days: Array<{ key: string; date: Date; entry?: MoodEntry }> = []
    for (let index = 13; index >= 0; index -= 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - index)
      const key = localDateKey(date)
      days.push({ key, date, entry: moods.find((mood) => mood.date === key) })
    }
    return days
  }, [moods])

  const recent = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 13)
    const cutoffKey = localDateKey(cutoff)
    return moods.filter((mood) => mood.date >= cutoffKey)
  }, [moods])

  const average = useMemo(() => {
    if (!recent.length) return null
    return recent.reduce((total, mood) => total + mood.score, 0) / recent.length
  }, [recent])

  const topEmotions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const mood of recent) {
      for (const emotion of mood.emotions) {
        counts.set(emotion, (counts.get(emotion) ?? 0) + 1)
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  }, [recent])

  const toggleEmotion = (emotion: string) => {
    setEmotions((current) => {
      if (current.includes(emotion)) return current.filter((item) => item !== emotion)
      if (current.length >= 5) return current
      return [...current, emotion]
    })
  }

  const save = () => {
    const now = new Date().toISOString()
    onSave({
      date: localDateKey(),
      score,
      emotions,
      note: note.trim(),
      createdAt: todayMood?.createdAt ?? now
    })
    onClose()
  }

  const reflection =
    average === null
      ? ''
      : average >= 4
        ? '最近的底色偏明亮。把让你感觉好的小事记下来，它们会成为以后的支撑。'
        : average >= 3
          ? '最近有起有伏，这很正常。愿意停下来看看自己，本身就是一种照顾。'
          : '最近似乎有些辛苦。今天先不急着调整什么，对自己少一点要求。'

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="mood-panel"
      ariaLabel="心情日记"
      closeOnBackdrop
    >
      <div className="mood-panel-scroll">
        <div className="mood-panel-heading">
          <span className="eyebrow">
            <PenLine size={13} />
            心情日记
          </span>
          <h2>{todayMood ? '今天的心情，想改一改吗？' : '今天，感觉怎么样？'}</h2>
          <p>不用准确，凭第一感觉就好。</p>
        </div>

        <div className="mood-scale" role="group" aria-label="选择今天的心情">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              className={cn('mood-scale-item', score === value && 'selected')}
              onClick={() => setScore(value as MoodEntry['score'])}
              aria-pressed={score === value}
            >
              <MoodFace score={value} size={42} selected={score === value} />
              <span>{MOOD_LABELS[value]}</span>
            </button>
          ))}
        </div>

        <div className="mood-section">
          <div className="section-label">
            <span>是什么让你有这样的感觉？</span>
            <span className="section-optional">可多选，最多 5 个</span>
          </div>
          <div className="emotion-chips">
            {EMOTIONS.map((emotion) => {
              const selected = emotions.includes(emotion)
              return (
                <button
                  key={emotion}
                  className={cn('emotion-chip', selected && 'selected')}
                  onClick={() => toggleEmotion(emotion)}
                  aria-pressed={selected}
                  disabled={!selected && emotions.length >= 5}
                >
                  {emotion}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mood-section">
          <div className="section-label">
            <span>想多写一点吗？</span>
            <span className="section-optional">只有你能看到</span>
          </div>
          <textarea
            className="mood-note"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 1000))}
            placeholder="今天发生了什么？或者，只是一个模糊的感觉也可以…"
            rows={4}
          />
          <div className="mood-note-count">{note.length} / 1000</div>
        </div>

        <button className="primary-button mood-save" onClick={save}>
          {todayMood ? '更新今天的心情' : '记下今天'}
          <ArrowRight size={16} />
        </button>

        <div className="mood-history">
          <div className="mood-history-head">
            <div>
              <h3>最近 14 天</h3>
              <p>
                {recent.length
                  ? `记录了 ${recent.length} 天${
                      average ? ` · 平均 ${average.toFixed(1)} 分` : ''
                    }`
                  : '还没有更早的记录'}
              </p>
            </div>
            {topEmotions.length > 0 && (
              <div className="mood-top-emotions">
                {topEmotions.map(([emotion, count]) => (
                  <span key={emotion}>
                    {emotion}
                    <em>{count}</em>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mood-chart" role="img" aria-label="最近 14 天心情变化">
            {last14.map((day) => {
              const value = day.entry?.score ?? 0
              return (
                <div className="mood-chart-column" key={day.key}>
                  <div className="mood-chart-track">
                    {value > 0 && (
                      <div
                        className="mood-chart-bar"
                        style={{
                          height: `${value * 18 + 8}%`,
                          background: MOOD_COLORS[value]
                        }}
                        title={`${day.key} · ${MOOD_LABELS[value]}`}
                      />
                    )}
                    {value === 0 && <span className="mood-chart-empty" />}
                  </div>
                  <span className="mood-chart-day">
                    {day.date.getDate() === 1
                      ? `${day.date.getMonth() + 1}月`
                      : day.date.getDate()}
                  </span>
                </div>
              )
            })}
          </div>

          {reflection && (
            <div className="mood-reflection">
              <span className="reflection-mark">“</span>
              <p>{reflection}</p>
            </div>
          )}
        </div>

        <p className="mood-footnote">
          心情记录只保存在本机，不会自动发送给 AI。聊天时是否让心屿参考今天的心情，可以在设置中关闭。
        </p>
      </div>
    </Modal>
  )
}
