"use client";

/**
 * Hexagram drawing - port of draw_sign() from boc_ask_question.py / boc_signs.py.
 * Lines are drawn top to bottom (line 5 = top ... line 0 = bottom):
 *   [yan/ying line image] [o/x changing marker] [trigram names at lines 1/4]
 *   [popover with the sign name + info at line 2]
 */

import { useState } from "react";
import { DisplaySign, SignLine } from "@/lib/types";
import { Markdown } from "./markdown";

interface HexagramDrawingProps {
  lines: Record<number, SignLine>;
  sign: DisplaySign | null;
  /** Divider colour above this hexagram (black = current, green = future). */
  divider?: boolean;
  dividerColor?: string;
}

export function HexagramDrawing({
  lines,
  sign,
  divider = false,
  dividerColor = "black",
}: HexagramDrawingProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  const lineIds = Object.keys(lines)
    .map(Number)
    .sort((a, b) => b - a); // reversed(sorted(keys)) as in Python

  if (lineIds.length === 0) return null;

  return (
    <div>
      {divider && (
        <hr
          className="my-3"
          style={{ border: `2px solid ${dividerColor}` }}
        />
      )}
      <div className="pr-[1%]">
        {lineIds.map((lId) => {
          const line = lines[lId];
          return (
            <div key={lId} className="hex-line-row my-[2px]">
              {/* line image: yan (solid) / ying (broken) */}
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={line.solid ? "/assets/yan.png" : "/assets/ying.png"}
                  alt={line.solid ? "yang line" : "yin line"}
                  className="hex-line-img"
                />
              </div>

              {/* changing line markers: o (6 = old yin), x (9 = old yang) */}
              <div className="text-center font-bold">
                {line.sum === 6 ? "o" : line.sum === 9 ? "x" : ""}
              </div>

              {/* trigram names at line 1 (lower) and line 4 (upper) */}
              <div className="font-bold pl-2 text-sm">
                {sign !== null && lId === 1 && sign.lowerTrigram}
                {sign !== null && lId === 4 && sign.upperTrigram}
              </div>

              {/* sign popover at line 2 */}
              <div className="pl-2 text-sm relative">
                {sign !== null && lId === 2 && (
                  <>
                    <button
                      type="button"
                      className="font-bold underline decoration-dotted cursor-pointer bg-transparent border-none text-left"
                      onClick={() => setPopoverOpen((v) => !v)}
                    >
                      {sign.SIGN}.{sign.LANG_SIGN_NAME}
                    </button>
                    {popoverOpen && (
                      <div
                        className="boc-popover-card absolute z-20 mt-2 left-0 w-72 max-h-72 overflow-y-auto"
                        role="dialog"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-bold">
                            {sign.SIGN}.{sign.LANG_SIGN_NAME}
                          </span>
                          <button
                            type="button"
                            className="border-none bg-transparent cursor-pointer text-lg leading-none"
                            onClick={() => setPopoverOpen(false)}
                            aria-label="close"
                          >
                            ×
                          </button>
                        </div>
                        <Markdown
                          children={sign.LANG_SIGN_INFO.replace(/<br\/>/g, "\n")}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
