"use client";

/**
 * Ask Question page - port of boc/boc_ask_question.py.
 *
 *  - instruction text + popover with question formulation guide
 *  - question text input (persisted like st.session_state['question'])
 *  - tab 1 "Build hexagram": toss 3 coins per line x6 (tit_build_line_x),
 *    then derive binary id, changing lines (6/9) and the future hexagram
 *  - tab 2 "Enter hexagram": manual sign id + future sign id (1..64),
 *    changing lines marked where the two hexagrams differ
 *  - hexagram drawing (current + future with green divider)
 *  - "Get answer" button -> /analysis
 *  - donate block
 */

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useBoc } from "@/lib/boc-context";
import { PageCard } from "@/components/page-card";
import { Markdown } from "@/components/markdown";
import { HexagramDrawing } from "@/components/hexagram-drawing";
import { Donate } from "@/components/donate";
import {
  DisplaySign,
  SignInfo,
  SignLine,
  SignState,
  findSign,
  formatMsg,
  futureLinesFrom,
  linesToBinary,
  tossCoins,
} from "@/lib/types";

function buildDisplaySign(
  binaryId: string,
  signs: SignInfo[],
  trigrams: Record<string, string>
): DisplaySign {
  return findSign(binaryId, signs, trigrams);
}

function linesFromBinary(binaryId: string): Record<number, SignLine> {
  const lines: Record<number, SignLine> = {};
  binaryId.split("").forEach((digit, i) => {
    lines[i] = { sum: 0, solid: digit === "1" };
  });
  return lines;
}

export default function AskQuestionPage() {
  const router = useRouter();
  const {
    intMsgs,
    lang,
    trigrams,
    question,
    setQuestion,
    sign,
    setSign,
    setResultReady,
    resetSession,
  } = useBoc();

  const [activeTab, setActiveTab] = useState<"build" | "manual">("build");
  const [manualSignId, setManualSignId] = useState("");
  const [manualFutureSignId, setManualFutureSignId] = useState("0");
  const [manualWarning, setManualWarning] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  const m = useCallback(
    (key: string, fallback: string) => intMsgs[key] ?? fallback,
    [intMsgs]
  );

  /** Toss coins for line i (port of get_sign coin branch). */
  const buildNextLine = () => {
    const i = Object.keys(sign.lines).length;
    if (i >= 6) return;
    const coins = tossCoins();
    const sum = coins.reduce((a, b) => a + b, 0);
    const lines = {
      ...sign.lines,
      [i]: { coins, sum, solid: sum % 2 === 1 },
    };
    setSign({ ...sign, lines });
    // When the 6th line is tossed, finalize the hexagram (get_sign else branch).
    if (Object.keys(lines).length === 6 && !sign.binaryId) {
      void finalizeCoinHexagram(lines);
    }
  };

  /** Port of the binary-id / future-lines computation + SIGNS_INFO fetch. */
  const finalizeCoinHexagram = async (lines: Record<number, SignLine>) => {
    const binaryId = linesToBinary(lines);
    const future = futureLinesFrom(lines);
    const futureBinaryId = linesToBinary(future);
    const withFuture = futureBinaryId !== binaryId;
    setBuilding(true);
    try {
      const res = await fetch(
        `/api/signs?lang=${encodeURIComponent(lang)}&binary=${binaryId}${
          withFuture ? "," + futureBinaryId : ""
        }`
      );
      const data = await res.json();
      if (!res.ok) {
        setFetchError(data.error ?? "Failed to fetch the hexagram");
        return;
      }
      const signs: SignInfo[] = data.signs ?? [];
      const next: SignState = {
        ...sign,
        lines,
        binaryId,
        futureBinaryId: withFuture ? futureBinaryId : undefined,
        futureLines: withFuture ? future : undefined,
        futureSign: withFuture
          ? buildDisplaySign(futureBinaryId, signs, trigrams)
          : undefined,
        sign: buildDisplaySign(binaryId, signs, trigrams),
        ready: true,
      };
      setSign(next);
      setResultReady(false);
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : "Failed to fetch the hexagram");
    } finally {
      setBuilding(false);
    }
  };

  /** Port of create_sign_by_id: manual entry by sign id + future sign id. */
  const createSignById = async () => {
    setManualWarning(null);
    const signId = manualSignId.trim() === "" ? 0 : Number(manualSignId);
    const futureSignId =
      manualFutureSignId.trim() === "" ? 0 : Number(manualFutureSignId);
    if (
      !(
        futureSignId >= 0 &&
        futureSignId < 65 &&
        signId > 0 &&
        signId < 65 &&
        Number.isInteger(signId) &&
        Number.isInteger(futureSignId)
      )
    ) {
      setManualWarning(m("warn_hex_out_of_range", "Invalid hexagram number!"));
      return;
    }
    setBuilding(true);
    try {
      const ids =
        futureSignId > 0 && futureSignId !== signId
          ? `${signId},${futureSignId}`
          : `${signId}`;
      const res = await fetch(
        `/api/signs?lang=${encodeURIComponent(lang)}&ids=${ids}`
      );
      const data = await res.json();
      if (!res.ok) {
        setManualWarning(data.error ?? "Failed to fetch the sign");
        return;
      }
      const signs: SignInfo[] = data.signs ?? [];

      const current = signs.find((s) => s.SIGN === signId);
      if (!current) {
        setManualWarning(`Cannot find hexagram ${signId}`);
        return;
      }
      const future =
        futureSignId > 0 && futureSignId !== signId
          ? signs.find((s) => s.SIGN === futureSignId)
          : undefined;

      const lines = linesFromBinary(current.BINARY_SIGN);
      const futureLines = future
        ? linesFromBinary(future.BINARY_SIGN)
        : undefined;

      // Mark changing lines: sum 9 if current solid, 6 if current broken.
      if (futureLines) {
        for (const key of Object.keys(lines)) {
          const i = Number(key);
          if (lines[i].solid !== futureLines[i].solid) {
            lines[i].sum = lines[i].solid ? 9 : 6;
          }
        }
      }

      const next: SignState = {
        ready: true,
        lines,
        binaryId: current.BINARY_SIGN,
        sign: buildDisplaySign(current.BINARY_SIGN, signs, trigrams),
        futureBinaryId: future?.BINARY_SIGN,
        futureLines,
        futureSign: future
          ? buildDisplaySign(future.BINARY_SIGN, signs, trigrams)
          : undefined,
      };
      setSign(next);
      setResultReady(false);
    } finally {
      setBuilding(false);
    }
  };

  /** Port of the reset button. */
  const resetHex = () => {
    resetSession();
    setManualSignId("");
    setManualFutureSignId("0");
    setManualWarning(null);
    setFetchError(null);
  };

  const ready = sign.ready;
  const loadingMsg = m("tit_loading", "Loading...");

  const instructionText = useMemo(
    () =>
      formatMsg(
        m(
          "page_question_instruction_part_3",
          "***1. Formulate the question*** ***2. Build the hexagram*** ***3. Ask AI {}***"
        ),
        m("tit_get_answer", "analyze the answer")
      ),
    [m]
  );

  return (
    <PageCard className="max-w-3xl">
      <Markdown children={instructionText} />

      {/* Instruction popover */}
      <div className="relative mt-2">
        <button
          type="button"
          className="boc-button-secondary"
          onClick={() => setInstructionsOpen((v) => !v)}
        >
          {m(
            "page_question_instruction_part_1",
            "How to formulate a question for the I Ching"
          )}
        </button>
        {instructionsOpen && (
          <div className="boc-popover-card absolute z-20 mt-2 w-full max-w-2xl max-h-80 overflow-y-auto">
            <div className="flex justify-end">
              <button
                type="button"
                className="border-none bg-transparent cursor-pointer text-lg leading-none"
                onClick={() => setInstructionsOpen(false)}
                aria-label="close"
              >
                ×
              </button>
            </div>
            <Markdown
              children={m(
                "page_question_instruction_part_2",
                "Formulate a concrete, open question."
              )}
            />
          </div>
        )}
      </div>

      {/* Question input (st.text_input with placeholder tit_enter_question) */}
      <input
        className="boc-input mt-4"
        placeholder={m("tit_enter_question", "Enter your question")}
        value={question ?? ""}
        onChange={(e) => setQuestion(e.target.value || null)}
      />

      {/* Tabs: Build hexagram / Enter hexagram manually */}
      <div className="mt-4 border-b border-black/20 flex gap-2">
        <button
          type="button"
          className={`px-4 py-2 rounded-t cursor-pointer border-none bg-transparent ${
            activeTab === "build"
              ? "font-bold text-[#496C9F] border-b-2 border-[#496C9F]"
              : "text-black/70"
          }`}
          onClick={() => setActiveTab("build")}
        >
          {m("tit_build_hex", "Build a hexagram")}
        </button>
        <button
          type="button"
          className={`px-4 py-2 rounded-t cursor-pointer border-none bg-transparent ${
            activeTab === "manual"
              ? "font-bold text-[#496C9F] border-b-2 border-[#496C9F]"
              : "text-black/70"
          }`}
          onClick={() => setActiveTab("manual")}
        >
          {m("tit_enter_hex", "Enter hexagram number manually")}
        </button>
      </div>

      {building && (
        <div className="boc-spinner mt-3">{loadingMsg}</div>
      )}

      <div className="mt-4">
        {activeTab === "build" ? (
          <div>
            {Object.keys(sign.lines).length < 6 ? (
              <button
                type="button"
                className="boc-button"
                onClick={buildNextLine}
                disabled={building}
              >
                {formatMsg(
                  m("tit_build_line_x", "Build line {}"),
                  Object.keys(sign.lines).length + 1
                )}
              </button>
            ) : null}
            {Object.keys(sign.lines).length === 6 && (
              <button
                type="button"
                className="boc-button-secondary ml-2"
                onClick={resetHex}
              >
                {m("tit_reset_hex", "Reset the hexagram")}
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-2 max-w-md">
            <input
              className="boc-input"
              placeholder={m("tit_enter_sigh_id", "Enter hexagram number")}
              value={manualSignId}
              onChange={(e) => setManualSignId(e.target.value)}
            />
            <input
              className="boc-input"
              placeholder={m(
                "tit_enter_future_sigh_id",
                "Enter the future hexagram number"
              )}
              value={manualFutureSignId}
              onChange={(e) => setManualFutureSignId(e.target.value)}
            />
            <div>
              <button
                type="button"
                className="boc-button"
                onClick={createSignById}
                disabled={building}
              >
                {m("tit_build_hex", "Build a hexagram")}
              </button>
            </div>
            {manualWarning && (
              <div className="boc-warning">{manualWarning}</div>
            )}
          </div>
        )}
        {fetchError && (
          <div className="boc-error-banner mt-3">{fetchError}</div>
        )}
      </div>

      {/* Hexagram drawings (shared across tabs, like the original) */}
      <div className="mt-4">
        <HexagramDrawing lines={sign.lines} sign={sign.sign ?? null} />
        {sign.futureSign && sign.futureLines && (
          <HexagramDrawing
            lines={sign.futureLines}
            sign={sign.futureSign}
            divider
            dividerColor="green"
          />
        )}
      </div>

      {ready && (
        <div className="mt-4">
          <button
            type="button"
            className="boc-button"
            onClick={() => router.push("/analysis")}
          >
            {m("tit_get_answer", "Analyze the answer")}
          </button>
        </div>
      )}

      <Donate />
    </PageCard>
  );
}
