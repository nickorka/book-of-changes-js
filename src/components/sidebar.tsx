"use client";

/**
 * Responsive sidebar (Streamlit st.sidebar).
 *
 * Desktop (md+): static column, as before.
 * Mobile: hidden behind a hamburger button that opens a slide-in drawer with
 * a backdrop - the equivalent of Streamlit's collapsible sidebar arrow.
 * The drawer closes on navigation, backdrop tap or Escape.
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SidebarNav } from "@/components/sidebar-nav";

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the drawer after navigating to another page.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Mobile toggle */}
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        className="md:hidden fixed top-3 left-3 z-40 boc-sidebar rounded-md px-3 py-2 text-xl leading-none cursor-pointer shadow"
        onClick={() => setOpen(true)}
      >
        ☰
      </button>

      {/* Mobile backdrop */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/40"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`boc-sidebar w-64 shrink-0 fixed inset-y-0 left-0 z-50 overflow-y-auto transition-transform duration-200 md:static md:translate-x-0 md:z-auto ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-4 pt-4 pb-1 flex items-center justify-between">
          <span className="text-lg font-bold">Book of Changes</span>
          <button
            type="button"
            aria-label="Close menu"
            className="md:hidden text-xl leading-none bg-transparent border-none cursor-pointer"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>
        {/* Close on any link tap - also when the link is the current page,
            where the pathname effect above doesn't fire. */}
        <div
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          <SidebarNav />
        </div>
      </aside>
    </>
  );
}
