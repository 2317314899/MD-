import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import 'highlight.js/styles/github.css'

interface Props {
  content: string
}

function LinkRenderer({ href, children }: { href?: string; children?: React.ReactNode }): JSX.Element {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault()
    if (href) {
      window.electronAPI.openExternal(href)
    }
  }
  return (
    <a href={href} onClick={handleClick}>
      {children}
    </a>
  )
}

function MarkdownViewer({ content }: Props): JSX.Element {
  return (
    <div className="markdown-body">
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{ a: LinkRenderer }}
      >
        {content}
      </Markdown>
    </div>
  )
}

export default MarkdownViewer
