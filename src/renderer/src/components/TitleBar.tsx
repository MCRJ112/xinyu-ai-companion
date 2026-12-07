import { useEffect, useState } from 'react'
import { Copy, Lock, Minus, Square, X } from 'lucide-react'
import { LogoMark } from './Logo'

export function TitleBar({ platform }: { platform: string }) {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    void window.xinyu.window.isMaximized().then(setMaximized)
    return window.xinyu.window.onMaximizeChange(setMaximized)
  }, [])

  return (
    <header className="titlebar">
      <div className="titlebar-brand">
        <LogoMark size={22} />
        <span>心屿</span>
      </div>
      <div className="titlebar-center">
        <Lock size={11} />
        <span>私密空间 · 对话保存在本机</span>
      </div>
      <div className="titlebar-actions">
        {platform !== 'darwin' && (
          <>
            <button
              className="window-button"
              onClick={() => window.xinyu.window.minimize()}
              aria-label="最小化"
            >
              <Minus size={15} />
            </button>
            <button
              className="window-button"
              onClick={() => window.xinyu.window.toggleMaximize()}
              aria-label={maximized ? '还原窗口' : '最大化'}
            >
              {maximized ? <Copy size={13} /> : <Square size={12} />}
            </button>
            <button
              className="window-button window-close"
              onClick={() => window.xinyu.window.close()}
              aria-label="关闭"
            >
              <X size={16} />
            </button>
          </>
        )}
      </div>
    </header>
  )
}
