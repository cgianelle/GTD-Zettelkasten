import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

interface MarkdownContentProps {
  content: string;
  className?: string;
}

const components: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  h1: ({ children }) => <h1 className="text-base font-bold mb-2 text-gray-100">{children}</h1>,
  h2: ({ children }) => <h2 className="text-sm font-bold mb-1 text-gray-100">{children}</h2>,
  h3: ({ children }) => <h3 className="text-sm font-semibold mb-1 text-gray-200">{children}</h3>,
  ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-0.5">{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  pre: ({ children }) => (
    <pre className="bg-gray-900 border border-gray-700 p-2 rounded text-xs font-mono overflow-x-auto mb-2">
      {children}
    </pre>
  ),
  code: ({ className: cls, children }) =>
    cls ? (
      <code className={cls}>{children}</code>
    ) : (
      <code className="bg-gray-800 px-1 py-0.5 rounded text-xs font-mono text-blue-300">{children}</code>
    ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-gray-600 pl-3 text-gray-400 italic mb-2">{children}</blockquote>
  ),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-semibold text-gray-100">{children}</strong>,
  em: ({ children }) => <em className="italic text-gray-300">{children}</em>,
  hr: () => <hr className="border-gray-700 my-2" />,
  table: ({ children }) => (
    <div className="overflow-x-auto mb-2">
      <table className="text-xs border-collapse w-full">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-gray-700 px-2 py-1 bg-gray-800 text-left text-gray-300 font-medium">{children}</th>
  ),
  td: ({ children }) => <td className="border border-gray-700 px-2 py-1 text-gray-400">{children}</td>,
};

export default function MarkdownContent({ content, className }: MarkdownContentProps) {
  return (
    <div className={`text-sm text-gray-300 ${className ?? ""}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
