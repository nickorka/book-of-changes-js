"use client";

/**
 * Analysis page - port of boc/boc_analysis.py.
 *
 *  - guard: needs question + a built hexagram (warn_boc_sign_first)
 *  - first visit: POST /api/reading (AI_COMPLETE via Snowflake Cortex),
 *    spinner with boc_wait_answer text
 *  - language switch afterwards: re-translate the answer via /api/translate
 *    (AI_TRANSLATE branch in main())
 *  - renders the answer markdown, copy expander, "ask question" button,
 *    disclaimer
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useBoc } from "@/lib/boc-context";
import { PageCard } from "@/components/page-card";
import { Markdown } from "@/components/markdown";
import { Donate } from "@/components/donate";
import { cleanAnswer } from "@/lib/types";

export default function AnalysisPage() {
  const {
    intMsgs,
    lang,
    question,
    sign,
    answer,
    setAnswer,
    resultReady,
    setResultReady,
    userUuid,
  } = useBoc();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const translatingRef = useRef(false);
  const autoStartedRef = useRef(false);

  const m = useCallback(
    (key: string, fallback: string) => intMsgs[key] ?? fallback,
    [intMsgs]
  );

  const hasQuestion = question !== null && question.length > 0;
  const guardOk = hasQuestion && sign.ready && sign.sign !== undefined;

  // First fetch (port of the `if not st.session_state.result_ready` branch).
  const fetchAnswer = useCallback(async () => {
    if (!question || !sign.sign) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          lang,
          signId: sign.sign.SIGN,
          futureSignId: sign.futureSign?.SIGN ?? 0,
          userUuid,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to get the answer");
        return;
      }
      setAnswer({
        answer: data.answer,
        answerLang: data.answerLang ?? lang,
        ruAnswer: data.ruAnswer ?? "",
        signId: data.signId,
        futureSignId: data.futureSignId,
      });
      setResultReady(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to get the answer");
    } finally {
      setLoading(false);
    }
  }, [question, sign, lang, userUuid, setAnswer, setResultReady]);

  // Re-translation on language change (port of the answer_lang != curr_lang branch).
  useEffect(() => {
    if (!answer || translatingRef.current) return;
    if (answer.answerLang === lang) return;
    translatingRef.current = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: answer.answer,
            srcLang: answer.answerLang,
            tgtLang: lang,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Translation error");
          return;
        }
        setAnswer({ ...answer, answer: data.text, answerLang: lang });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Translation error");
      } finally {
        setLoading(false);
        translatingRef.current = false;
      }
    })();
  }, [answer, lang, setAnswer]);

  // Auto-fetch on first arrival (st.switch_page -> analysis triggers the
  // reading immediately in the original app).
  useEffect(() => {
    if (
      guardOk &&
      !resultReady &&
      !answer &&
      !loading &&
      !error &&
      !autoStartedRef.current
    ) {
      autoStartedRef.current = true;
      void fetchAnswer();
    }
  }, [guardOk, resultReady, answer, loading, error, fetchAnswer]);

  // Guard branch: warning + link back to the ask page (st.stop() equivalent).
  if (!guardOk) {
    return (
      <PageCard className="max-w-3xl">
        <div className="boc-warning">
          :warning: <b>{m("warn_boc_sign_first", "Build a hexagram first!")}</b>
        </div>
        <div className="mt-4">
          <Link href="/ask">
            <button type="button" className="boc-button">
              {m("tit_ask_question", "Ask a question")}
            </button>
          </Link>
        </div>
      </PageCard>
    );
  }

  const signId = sign.sign!.SIGN;
  const futureSignId = sign.futureSign?.SIGN ?? 0;

  const answerText = answer ? cleanAnswer(answer.answer) : "";

  const copyAnswer = async () => {
    try {
      await navigator.clipboard.writeText(answerText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <PageCard className="max-w-3xl">
      <Donate />

      {/* First-load: auto-triggered above; manual retry after an error */}
      {!resultReady && (!answer || error) && !loading && (
        <button
          type="button"
          className="boc-button mt-4"
          onClick={() => void fetchAnswer()}
        >
          {m("tit_get_answer", "Analyze the answer")}
        </button>
      )}

      {loading && (
        <div className="boc-spinner mt-4">
          {m(
            "boc_wait_answer",
            "Looking for the answer... (this may take 2-3 minutes)"
          )}
        </div>
      )}

      {error && <div className="boc-error-banner mt-4">{error}</div>}

      {answer && (
        <>
          {/* st.write(f'{sign_id} -> {future_sign_id}') */}
          <div className="mt-4 text-black/60">
            {answer.signId} -&gt; {answer.futureSignId}
          </div>

          <Markdown children={answerText} />

          {/* Copy expander */}
          <details className="mt-4">
            <summary className="cursor-pointer font-semibold">
              📋 {m("tit_copy", "Copy")}
            </summary>
            <div className="mt-2 relative">
              <pre className="bg-black/5 rounded-md p-3 whitespace-pre-wrap text-sm">
                {answerText}
              </pre>
              <button
                type="button"
                className="boc-button-secondary absolute top-2 right-2"
                onClick={() => void copyAnswer()}
              >
                {copied ? "✓" : m("tit_copy", "Copy")}
              </button>
            </div>
          </details>
        </>
      )}

      {!answer && resultReady && !loading && (
        // Edge case: marked ready but no answer in state (after reset).
        <button
          type="button"
          className="boc-button mt-4"
          onClick={() => void fetchAnswer()}
        >
          {m("tit_get_answer", "Analyze the answer")}
        </button>
      )}

      <div className="mt-4">
        <Link href="/ask">
          <button type="button" className="boc-button">
            {m("tit_ask_question", "Ask a question")}
          </button>
        </Link>
      </div>

      <div className="mt-6">
        <Markdown children={m("warn_disclamer", "")} />
      </div>
    </PageCard>
  );
}
