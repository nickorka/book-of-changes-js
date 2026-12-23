"use client";

/**
 * Language selectbox - port of the Streamlit selectbox in the top-right
 * column of app.py (on_change -> chang_language).
 */

import { useBoc } from "@/lib/boc-context";

export function LangSelect() {
  const { interfaceData, lang, setLang } = useBoc();
  const languages = interfaceData?.languages ?? [];

  if (languages.length === 0) {
    return null;
  }

  return (
    <select
      className="boc-select"
      aria-label="Language"
      value={lang}
      onChange={(e) => setLang(e.target.value)}
    >
      {languages.map((l) => (
        <option key={l.code} value={l.code}>
          {l.name}
        </option>
      ))}
    </select>
  );
}
