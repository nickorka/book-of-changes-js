"use client";

/** Logout page - port of account/logout.py: a Logout button + success notice. */

import { useState } from "react";
import { PageCard } from "@/components/page-card";

export default function LogoutPage() {
  const [loggedOut, setLoggedOut] = useState(false);

  return (
    <PageCard className="max-w-md">
      <button
        type="button"
        className="boc-button"
        onClick={() => setLoggedOut(true)}
      >
        Logout
      </button>
      {loggedOut && (
        <div className="boc-warning mt-3">Logged out successfully</div>
      )}
    </PageCard>
  );
}
