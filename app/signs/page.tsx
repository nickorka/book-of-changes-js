"use client";

/**
 * Signs page - port of boc/boc_signs.py: enter a hexagram number (1..64),
 * fetch its info from SIGNS_INFO and draw it with trigram names and the
 * info popover. (The original called the GET_SIGN_INFO stored procedure;
 * here the same SIGNS_INFO lookup + Cortex auto-translation is used, which
 * matches the newer logic in boc_ask_question.py.)
 */

import { useState } from "react";
import { useBoc } from "@/lib/boc-context";
import { PageCard } from "@/components/page-card";
import { HexagramDrawing } from "@/components/hexagram-drawing";
import { Donate } from "@/components/donate";
import {
  SignInfo,
  SignState,
  findSign,
} from "@/lib/types";

function linesFromBinary(binaryId: string): Record<number, { sum: number; solid: boolean }> {
  const lines: Record<number, { sum: number; solid: boolean }> = {};
  binaryId.split("").forEach((digit, i) => {
    lines[i] = { sum: 0, solid: digit === "1" };
  });
  return lines;
}

export default function SignsPage() {
  const { intMsgs, lang, trigrams, sign, setSign, setResultReady } = useBoc();

  const [signIdInput, setSignIdInput] = useState("");
  const [warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const m = (key: string, fallback: string) => intMsgs[key] ?? fallback;

  /** Port of create_sign_by_id (single sign, no future sign). */
  const createSignById = async () => {
    setWarning(null);
    const numSignId = Number(signIdInput.trim());
    if (!Number.isInteger(numSignId) || numSignId <= 0 || numSignId >= 65) {
      setWarning(m("warn_hex_out_of_range", "Invalid hexagram number!"));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/signs?lang=${encodeURIComponent(lang)}&ids=${numSignId}`
      );
      const data = await res.json();
      if (!res.ok) {
        setWarning(data.error ?? "Failed to fetch the sign");
        return;
      }
      const signs: SignInfo[] = data.signs ?? [];
      const current = signs.find((s) => s.SIGN === numSignId);
      if (!current) {
        setWarning(`Cannot find hexagram ${numSignId}`);
        return;
      }
      const display = findSign(current.BINARY_SIGN, signs, trigrams);
      const next: SignState = {
        ready: true,
        lines: linesFromBinary(current.BINARY_SIGN),
        binaryId: current.BINARY_SIGN,
        sign: display,
      };
      setSign(next);
      setResultReady(false);
    } finally {
      setLoading(false);
    }
  };

  const built = sign.ready && sign.sign !== undefined && !sign.futureSign;

  return (
    <PageCard className="max-w-3xl">
      <div className="grid gap-2 max-w-md">
        <input
          className="boc-input"
          placeholder={m("tit_enter_sigh_id", "Enter hexagram number")}
          value={signIdInput}
          onChange={(e) => setSignIdInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void createSignById();
          }}
        />
        <div>
          <button
            type="button"
            className="boc-button"
            onClick={() => void createSignById()}
            disabled={loading}
          >
            {m("tit_build_hex", "Build a hexagram")}
          </button>
        </div>
        {warning && <div className="boc-warning">{warning}</div>}
        {loading && <div className="boc-spinner">{m("tit_loading", "Loading...")}</div>}
      </div>

      {built && (
        <div className="mt-4">
          <HexagramDrawing lines={sign.lines} sign={sign.sign ?? null} />
        </div>
      )}

      <Donate />
    </PageCard>
  );
}
