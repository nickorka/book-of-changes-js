"use client";

/**
 * Global client state for the Book of Changes app.
 *
 * Replaces the Streamlit session_state pieces that span pages:
 *  - interface_msgs / trigrams / languages / llm_model  (init_interface)
 *  - curr_lang cookie (chang_language)
 *  - user_uuid cookie (init)
 *  - sign / question / answer (boc_ask_question + boc_analysis)
 *
 * The hexagram + question + answer are persisted to sessionStorage so a page
 * refresh behaves like the Streamlit session did.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AnswerState,
  InterfaceData,
  SignState,
} from "./types";

const LANG_COOKIE = "curr_lang";
const UUID_COOKIE = "user_uuid";
const SESSION_KEY = "boc_session_v1";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function setCookie(name: string, value: string, days = 365) {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/`;
}

function ensureUserUuid(): string {
  const existing = getCookie(UUID_COOKIE);
  if (existing) return existing;
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  setCookie(UUID_COOKIE, uuid);
  return uuid;
}

interface BocContextValue {
  /** Bootstrap data from /api/i18n (null while loading). */
  interfaceData: InterfaceData | null;
  /** Shorthand: interface messages dict. */
  intMsgs: Record<string, string>;
  /** Shorthand: trigram binary sign -> localized name map. */
  trigrams: Record<string, string>;
  /** Current language code (defaults like the original: cookie -> browser -> ru). */
  lang: string;
  /** Switch language: sets cookie + refetches interface data. */
  setLang: (code: string) => void;
  /** Bootstrap loading state. */
  loading: boolean;
  /** Bootstrap error (e.g. Snowflake unreachable) if any. */
  error: string | null;
  /** Anonymous user uuid from cookie. */
  userUuid: string;
  /** Question typed by the user. */
  question: string | null;
  setQuestion: (q: string | null) => void;
  /** Hexagram state shared between /ask and /analysis. */
  sign: SignState;
  setSign: (s: SignState) => void;
  /** AI answer + translation state. */
  answer: AnswerState | null;
  setAnswer: (a: AnswerState | null) => void;
  /** Whether the analysis result is already fetched for the current sign. */
  resultReady: boolean;
  setResultReady: (v: boolean) => void;
  /** Reset everything (Start again / Сбросить гексаграму). */
  resetSession: () => void;
  /** Debug flag (Streamlit st.session_state debug panel). */
  debug: boolean;
}

const BocContext = createContext<BocContextValue | null>(null);

const EMPTY_SIGN: SignState = { ready: false, lines: {} };

interface PersistedSession {
  question: string | null;
  sign: SignState;
  answer: AnswerState | null;
  resultReady: boolean;
}

function loadPersisted(): Partial<PersistedSession> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as PersistedSession) : {};
  } catch {
    return {};
  }
}

export function BocProvider({ children }: { children: React.ReactNode }) {
  const [interfaceData, setInterfaceData] = useState<InterfaceData | null>(
    null
  );
  const [lang, setLangState] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userUuid] = useState(() => ensureUserUuid());

  const persisted = useRef<Partial<PersistedSession>>(loadPersisted());
  const [question, setQuestionState] = useState<string | null>(
    persisted.current.question ?? null
  );
  const [sign, setSignState] = useState<SignState>(
    persisted.current.sign ?? EMPTY_SIGN
  );
  const [answer, setAnswerState] = useState<AnswerState | null>(() => {
    const a = persisted.current.answer;
    // Sessions persisted before the per-language cache have no translations.
    return a ? { ...a, translations: a.translations ?? {} } : null;
  });
  const [resultReady, setResultReadyState] = useState<boolean>(
    persisted.current.resultReady ?? false
  );

  const bootstrap = useCallback(async (code: string | null) => {
    setLoading(true);
    setError(null);
    try {
      // Resolve language exactly like init_interface():
      // cookie -> browser locale -> 'ru' fallback
      let target = code ?? getCookie(LANG_COOKIE);
      if (!target && typeof navigator !== "undefined") {
        target = navigator.language.split("-")[0];
      }

      const fetchI18n = async (langCode: string) => {
        const res = await fetch(
          `/api/i18n?lang=${encodeURIComponent(langCode)}`
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            (data as { error?: string }).error ??
              "Failed to load interface data"
          );
        }
        return data as InterfaceData & { lang: string };
      };

      let effectiveLang = target ?? "ru";
      let payload = await fetchI18n(effectiveLang);
      const supported = payload.languages.some((l) => l.code === effectiveLang);
      if (!supported && effectiveLang !== "ru") {
        // Unsupported browser/cookie language -> Russian (same as original).
        effectiveLang = "ru";
        payload = await fetchI18n(effectiveLang);
      }

      setInterfaceData({
        messages: payload.messages,
        trigrams: payload.trigrams,
        model: payload.model,
        languages: payload.languages,
      });
      setLangState(effectiveLang);
      setCookie(LANG_COOKIE, effectiveLang);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load interface data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap(null);
  }, [bootstrap]);

  const setLang = useCallback(
    (code: string) => {
      if (!code || code === lang) return;
      setCookie(LANG_COOKIE, code);
      // Keep `answer` as-is: the Analysis page shows the stored translation
      // for the new language, or fetches it once via /api/translate.
      setLangState(code);
      void bootstrap(code);
    },
    [lang, bootstrap]
  );

  // Persist session bits to sessionStorage.
  useEffect(() => {
    try {
      const payload: PersistedSession = { question, sign, answer, resultReady };
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    } catch {
      /* ignore quota errors */
    }
  }, [question, sign, answer, resultReady]);

  // A new question invalidates the reading and all its stored translations.
  const setQuestion = useCallback(
    (q: string | null) => {
      if (q === question) return;
      setQuestionState(q);
      setAnswerState(null);
      setResultReadyState(false);
    },
    [question]
  );
  const setSign = useCallback((s: SignState) => setSignState(s), []);
  const setAnswer = useCallback((a: AnswerState | null) => setAnswerState(a), []);
  const setResultReady = useCallback((v: boolean) => setResultReadyState(v), []);

  const resetSession = useCallback(() => {
    setQuestionState(null);
    setSignState(EMPTY_SIGN);
    setAnswerState(null);
    setResultReadyState(false);
  }, []);

  const intMsgs = useMemo(
    () => interfaceData?.messages ?? {},
    [interfaceData]
  );

  const trigrams = useMemo(
    () => interfaceData?.trigrams ?? {},
    [interfaceData]
  );

  const value: BocContextValue = {
    interfaceData,
    intMsgs,
    trigrams,
    lang: lang || "ru",
    setLang,
    loading,
    error,
    userUuid,
    question,
    setQuestion,
    sign,
    setSign,
    answer,
    setAnswer,
    resultReady,
    setResultReady,
    resetSession,
    debug: process.env.NEXT_PUBLIC_DEBUG === "true",
  };

  return <BocContext.Provider value={value}>{children}</BocContext.Provider>;
}

export function useBoc(): BocContextValue {
  const ctx = useContext(BocContext);
  if (!ctx) throw new Error("useBoc must be used inside <BocProvider>");
  return ctx;
}
