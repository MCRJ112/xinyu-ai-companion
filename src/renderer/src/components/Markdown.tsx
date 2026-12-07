import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface MarkdownProps {
  children: string
  streaming?: boolean
}

export function Markdown({ children, streaming = false }: MarkdownProps) {
  return (
    <div className={streaming ? 'markdown is-streaming' : 'markdown'}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: label }) => {
            const safe = href && /^https?:\/\//i.test(href)
            return (
              <a
                href={safe ? href : undefined}
                title={safe ? href : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  if (safe && href) void window.xinyu.openExternal(href)
                }}
              >
                {label}
              </a>
            )
          },
          img: ({ alt }) => <span className="markdown-image-note">［图片{alt ? `：${alt}` : ''}］</span>,
          pre: ({ children: content }) => <pre className="code-block">{content}</pre>,
          table: ({ children: content }) => (
            <div className="table-wrap">
              <table>{content}</table>
            </div>
          )
        }}
      >
        {children}
      </ReactMarkdown>
      {streaming && <span className="stream-cursor" aria-hidden="true" />}
    </div>
  )
}
