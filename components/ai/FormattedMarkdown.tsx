'use client';

import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const components: Components = {
  // Remote images would load with no click and could leak data in the URL.
  img: () => null,
  table: ({ children }) => (
    // The table scrolls in its own box, with the first column fixed.
    <div role="region" aria-label="Table" tabIndex={0} className="thin-scroll my-3 max-h-96 overflow-auto rounded-field border border-border-light">
      <table className="w-full border-separate border-spacing-0 text-left text-meta">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="text-caption text-text-secondary">{children}</thead>,
  tr: ({ children }) => <tr className="group/tr">{children}</tr>,
  th: ({ children }) => (
    <th className="sticky top-0 z-1 min-w-24 bg-input-fill px-3 py-2 align-top font-medium first:left-0 first:z-2">{children}</th>
  ),
  td: ({ children }) => (
    <td className="tnum min-w-24 max-w-60 border-t border-border-light bg-card px-3 py-2 align-top whitespace-normal! first:sticky first:left-0">
      {children}
    </td>
  ),
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-link underline">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  // The panel title is an h2, so headings inside an answer start one below it.
  h1: ({ children }) => <h3 className="mb-1 mt-4 text-stat first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="mb-1 mt-4 text-stat first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="mb-1 mt-3 font-semibold first:mt-0">{children}</h4>,
  h4: ({ children }) => <h4 className="mb-1 mt-3 font-semibold first:mt-0">{children}</h4>,
  h5: ({ children }) => <h4 className="mb-1 mt-3 font-semibold first:mt-0">{children}</h4>,
  h6: ({ children }) => <h4 className="mb-1 mt-3 font-semibold first:mt-0">{children}</h4>,
  blockquote: ({ children }) => <blockquote className="my-2 border-l-2 border-border-light pl-3 text-text-secondary">{children}</blockquote>,
  hr: () => <hr className="my-3 border-border-light" />,
  pre: ({ children }) => (
    <pre tabIndex={0} className="thin-scroll my-3 overflow-x-auto rounded-field bg-input-fill p-3 text-caption [&_code]:bg-transparent [&_code]:p-0 [&_code]:break-normal">
      {children}
    </pre>
  ),
  code: ({ children }) => <code className="rounded bg-input-fill px-1 py-0.5 font-mono text-caption">{children}</code>,
};

/**
 * No rehype-raw: model output may echo attacker-controlled text (SMS
 * merchants, notes), so raw HTML such as <iframe srcdoc> must not render.
 */
export default function FormattedMarkdown({ content }: { content: string }) {
  return (
    <div className="min-w-0 wrap-anywhere">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
