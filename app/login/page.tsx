"use client";

/**
 * Login page - port of account/login.py (kept as the same UI stub):
 * Email + Password fields, Login -> success + login state,
 * Sign Up -> success/error notice exactly like the original.
 */

import { useState } from "react";
import { useBoc } from "@/lib/boc-context";
import { PageCard } from "@/components/page-card";

export default function LoginPage() {
  const { intMsgs } = useBoc();
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [loginDone, setLoginDone] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );

  const m = (key: string, fallback: string) => intMsgs[key] ?? fallback;

  const doLogin = () => {
    setLoginDone(true);
    setNotice({ kind: "ok", text: "Login Successfully" });
  };

  const doSignUp = () => {
    if (loginName) {
      setNotice({
        kind: "ok",
        text: "Sign Up Successfully. Login to continue",
      });
    } else {
      setNotice({
        kind: "err",
        text: "The email already registered. Try again.",
      });
    }
  };

  return (
    <PageCard className="max-w-md">
      <h1 className="text-2xl font-bold mb-4">Login</h1>
      <div className="grid gap-3">
        <input
          className="boc-input"
          placeholder={m("tit_email", "Email")}
          value={loginName}
          onChange={(e) => setLoginName(e.target.value)}
        />
        <input
          className="boc-input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {notice && (
          <div className={notice.kind === "ok" ? "boc-warning" : "boc-error-banner"}>
            {notice.text}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="boc-button" onClick={doLogin}>
            Login
          </button>
          <button
            type="button"
            className="boc-button-secondary"
            onClick={() => {
              setPassword("");
              doSignUp();
            }}
          >
            Sign Up
          </button>
        </div>
      </div>
    </PageCard>
  );
}
