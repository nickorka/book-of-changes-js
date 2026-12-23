"use client";

/**
 * Centered modal dialog (replaces the anchored popovers).
 *
 * Rendered through a portal into document.body with a fixed overlay, so it
 * stays centered while the page scrolls and is never clipped by a parent's
 * overflow / z-index. On md+ screens the overlay starts after the 16rem
 * sidebar (md:left-64), so the card is centered in the main pane at 80% of its
 * width; on mobile (sidebar hidden) it is centered on screen at 95% width.
 *
 * Closes on Esc, on backdrop click and via the × button; locks body scroll
 * while open and returns focus to the previously focused element on close.
 */

import { ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Latest onClose without re-running the open effect (callers pass inline fns).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Portal target only exists on the client.
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cardRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 md:left-64 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        ref={cardRef}
        className="boc-popover-card w-[95%] md:w-[80%] max-h-[85dvh] overflow-y-auto outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start mb-2">
          <span id={titleId} className="font-bold">
            {title}
          </span>
          <button
            type="button"
            className="border-none bg-transparent cursor-pointer text-lg leading-none"
            onClick={onClose}
            aria-label="close"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
