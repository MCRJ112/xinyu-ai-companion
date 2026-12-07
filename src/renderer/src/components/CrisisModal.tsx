import { useState } from 'react'
import { Check, Copy, HeartHandshake, Phone, ShieldCheck } from 'lucide-react'
import { Modal } from './Modal'

interface CrisisModalProps {
  open: boolean
  onClose: () => void
  onNotify: (message: string) => void
}

const LINES = [
  { number: '12356', label: '全国心理援助热线', detail: '如果你在中国大陆，可以拨打这个号码' },
  { number: '120', label: '急救电话', detail: '如果你或身边的人有立即的生命危险' },
  { number: '110', label: '报警电话', detail: '如果你正处在危险环境，需要即时保护' }
]

export function CrisisModal({ open, onClose, onNotify }: CrisisModalProps) {
  const [copied, setCopied] = useState('')

  const copyNumber = async (number: string) => {
    try {
      await navigator.clipboard.writeText(number)
      setCopied(number)
      onNotify(`已复制 ${number}`)
      window.setTimeout(() => setCopied(''), 1800)
    } catch {
      onNotify(`请手动拨打 ${number}`)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="crisis-panel"
      ariaLabel="紧急心理支持"
    >
      <div className="crisis-heading">
        <span className="crisis-heading-icon">
          <HeartHandshake size={24} />
        </span>
        <span className="eyebrow">此刻，安全最重要</span>
        <h2>先不要一个人扛着</h2>
        <p>
          如果你有伤害自己的想法，或者已经做了准备，请现在就联系一个真实的人。
          心屿没有办法替你打电话，也无法保证你的安全。
        </p>
      </div>

      <div className="crisis-steps">
        <div className="crisis-step">
          <span>1</span>
          <div>
            <strong>先离开危险的地方或物品</strong>
            <p>如果可以，去一个有其他人的房间，把可能伤害自己的东西放远一点。</p>
          </div>
        </div>
        <div className="crisis-step">
          <span>2</span>
          <div>
            <strong>告诉一个你信得过的人</strong>
            <p>不用解释得很完整。可以说：“我现在状态很不好，能不能陪着我？”</p>
          </div>
        </div>
        <div className="crisis-step">
          <span>3</span>
          <div>
            <strong>拨打专业支持电话</strong>
            <p>如果危险就在眼前，请直接拨打 120 或 110，不要等待。</p>
          </div>
        </div>
      </div>

      <div className="crisis-lines">
        {LINES.map((line) => (
          <div className="crisis-line" key={line.number}>
            <span className="crisis-line-icon">
              <Phone size={17} />
            </span>
            <div className="crisis-line-copy">
              <strong>{line.number}</strong>
              <span>{line.label}</span>
              <small>{line.detail}</small>
            </div>
            <button className="crisis-copy" onClick={() => void copyNumber(line.number)}>
              {copied === line.number ? <Check size={14} /> : <Copy size={14} />}
              {copied === line.number ? '已复制' : '复制'}
            </button>
          </div>
        ))}
      </div>

      <div className="crisis-note">
        <ShieldCheck size={16} />
        <p>
          如果你不在中国大陆，请联系当地急救电话或心理危机热线。
          去急诊、找信任的人陪着你，都是现在可以做的事。
        </p>
      </div>

      <div className="crisis-actions">
        <button className="primary-button" onClick={onClose}>
          我现在暂时是安全的
        </button>
        <button className="ghost-button" onClick={onClose}>
          回到对话
        </button>
      </div>
    </Modal>
  )
}
