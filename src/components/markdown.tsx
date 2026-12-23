"use client";

/**
 * Markdown renderer for interface texts and AI answers.
 * Equivalent to st.markdown(..., unsafe_allow_html=True): the DB texts mix
 * Markdown with raw HTML (<br/>), so rehype-raw is enabled.
 */

import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";

export function Markdown({ children }: { children: string }) {
  return (
    <div className="boc-markdown">
      <ReactMarkdown rehypePlugins={[rehypeRaw]}>{children}</ReactMarkdown>
    </div>
  );
}
