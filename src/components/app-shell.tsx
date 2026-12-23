"use client";

/**
 * App shell: sets the document title from the DB (tit_boc, like
 * st.set_page_config in app.py) and surfaces bootstrap errors
 * (e.g. missing/invalid Snowflake credentials) instead of failing silently.
 */

import { useEffect } from "react";
import { useBoc } from "@/lib/boc-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { interfaceData, error, loading } = useBoc();

  useEffect(() => {
    const title = interfaceData?.messages["tit_boc"];
    if (title) document.title = title;
  }, [interfaceData]);

  return (
    <div>
      {error && (
        <div className="boc-error-banner mb-4">
          <b>Database connection error.</b>{" "}
          {error}
          <div className="mt-1 text-sm">
            Check that the SNOWFLAKE_* variables in your .env file are correct
            and that the database is reachable (see .env.example).
          </div>
        </div>
      )}
      {loading && !interfaceData && !error ? (
        <div className="boc-spinner mt-8 justify-center">Loading...</div>
      ) : (
        children
      )}
    </div>
  );
}
