import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw, X } from 'lucide-react'
import { cn } from '../lib/utils'
import { Modal } from './Modal'

const PHASES = [
  { key: 'inhale', label: '吸气', hint: '慢慢把空气吸进来', seconds: 4, scale: 1.27 },
  { key: 'hold', label: '停留', hint: '轻轻停一下，不用用力', seconds: 4, scale: 1.27 },
  { key: 'exhale', label: '呼气', hint: '缓缓呼出，肩膀放松', seconds: 6, scale: 0.83 }
] as const

const TOTAL_ROUNDS = 5
const CYCLE_SECONDS = PHASES.reduce((total, phase) => total + phase.seconds, 0)

export function BreathingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [running, setRunning] = useState(false)
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState<number>(PHASES[0].seconds)
  const [round, setRound] = useState(1)
  const [completed, setCompleted] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!open) return
    setRunning(false)
    setPhaseIndex(0)
    setSecondsLeft(PHASES[0].seconds)
    setRound(1)
    setCompleted(false)
    setElapsed(0)
  }, [open])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1))
      setElapsed((current) => current + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    if (!running || secondsLeft > 0) return
    const next = (phaseIndex + 1) % PHASES.length
    if (next === 0 && round >= TOTAL_ROUNDS) {
      setRunning(false)
      setCompleted(true)
      setSecondsLeft(0)
      return
    }
    if (next === 0) setRound((current) => current + 1)
    setPhaseIndex(next)
    setSecondsLeft(PHASES[next].seconds)
  }, [secondsLeft, running, phaseIndex, round])

  const phase = PHASES[phaseIndex]
  const totalElapsed = elapsed
  const progress = Math.min(1, totalElapsed / (CYCLE_SECONDS * TOTAL_ROUNDS))

  const start = () => {
    if (completed) {
      setCompleted(false)
      setPhaseIndex(0)
      setSecondsLeft(PHASES[0].seconds)
      setRound(1)
      setElapsed(0)
    }
    setRunning(true)
  }

  const reset = () => {
    setRunning(false)
    setCompleted(false)
    setPhaseIndex(0)
    setSecondsLeft(PHASES[0].seconds)
    setRound(1)
    setElapsed(0)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="breathing-panel"
      ariaLabel="呼吸放松"
      hideClose
      closeOnBackdrop={false}
    >
      <div className="breathing-stars" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <button className="breathing-close" onClick={onClose} aria-label="关闭呼吸练习">
        <X size={18} />
      </button>

      <div className="breathing-heading">
        <span className="breathing-eyebrow">4 · 4 · 6 舒缓呼吸</span>
        <h2>{completed ? '完成了，慢慢回来' : '给自己两分钟'}</h2>
        <p>
          {completed
            ? '不用急着评价做得怎么样。感受一下此刻的肩膀、呼吸和脚底。'
            : '把注意力放在呼吸上。走神了也没关系，再回来就好。'}
        </p>
      </div>

      <div className={cn('breathing-stage', completed && 'completed', !running && 'paused')}>
        <span className="breathing-halo halo-one" />
        <span className="breathing-halo halo-two" />
        <div
          className={cn('breathing-circle', `phase-${phase.key}`)}
          style={{
            transform: `scale(${completed ? 1 : running ? phase.scale : 1})`,
            transitionDuration: `${running ? phase.seconds : 0.8}s`
          }}
        >
          <div className="breathing-circle-inner">
            {completed ? (
              <>
                <span className="breathing-done-mark">✓</span>
                <small>{TOTAL_ROUNDS} 轮完成</small>
              </>
            ) : (
              <>
                <strong>{running ? secondsLeft : '—'}</strong>
                <span>{running ? phase.label : '准备好时，开始'}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <p className="breathing-hint">
        {completed
          ? '如果愿意，可以再坐一会儿，喝一口水。'
          : running
            ? phase.hint
            : '吸气 4 秒 · 停留 4 秒 · 呼气 6 秒'}
      </p>

      {!completed && (
        <div className="breathing-progress">
          <div className="breathing-progress-head">
            <span>第 {round} / {TOTAL_ROUNDS} 轮</span>
            <span>{Math.round(progress * 100)}%</span>
          </div>
          <div className="breathing-progress-bar">
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      )}

      <div className="breathing-controls">
        {completed ? (
          <>
            <button className="breathing-primary" onClick={start}>
              <Play size={16} fill="currentColor" />
              再来一次
            </button>
            <button className="breathing-secondary" onClick={onClose}>
              回到对话
            </button>
          </>
        ) : (
          <>
            <button className="breathing-icon-button" onClick={reset} aria-label="重新开始">
              <RotateCcw size={17} />
            </button>
            <button className="breathing-primary" onClick={() => setRunning((value) => !value)}>
              {running ? (
                <>
                  <Pause size={16} fill="currentColor" />
                  暂停
                </>
              ) : (
                <>
                  <Play size={16} fill="currentColor" />
                  {elapsed > 0 ? '继续' : '开始练习'}
                </>
              )}
            </button>
            <span className="breathing-icon-placeholder" />
          </>
        )}
      </div>

      <p className="breathing-footnote">如果感到头晕或不适，请立即停止，回到自然的呼吸。</p>
    </Modal>
  )
}
