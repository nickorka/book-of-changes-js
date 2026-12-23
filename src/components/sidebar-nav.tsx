"use client";

/**
 * Sidebar navigation - preserves the Streamlit st.navigation groups:
 *   ''               -> Home, About, Policy
 *   tit_boc          -> Ask Question, Analysis, Signs
 *   Account (added)  -> Settings, Login, Logout   (pages defined in the
 *                     original app.py but left out of pages_dict)
 * Plus the Streamlit debug panel (st.session_state dump) at the bottom.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBoc } from "@/lib/boc-context";
import { Icon } from "./icon";

export function SidebarNav() {
  const { intMsgs, loading, debug, question, sign, answer, resultReady, lang, userUuid } =
    useBoc();
  const pathname = usePathname();

  if (loading && Object.keys(intMsgs).length === 0) {
    return (
      <nav className="p-4 text-sm text-black/50">
        <div className="boc-spinner">Loading...</div>
      </nav>
    );
  }

  const groups: Array<{
    title: string | null;
    items: Array<{
      href: string;
      label: string;
      icon: React.ComponentProps<typeof Icon>["name"];
    }>;
  }> = [
    {
      title: null,
      items: [
        { href: "/", label: intMsgs["tit_main"] ?? "Home", icon: "home" },
        { href: "/about", label: intMsgs["tit_about"] ?? "About", icon: "psychology_alt" },
        { href: "/policy", label: intMsgs["tit_policy"] ?? "Policy", icon: "policy" },
      ],
    },
    {
      title: intMsgs["tit_boc"] ?? "Book of Changes",
      items: [
        {
          href: "/ask",
          label: intMsgs["tit_ask_question"] ?? "Ask a question",
          icon: "question_exchange",
        },
        {
          href: "/analysis",
          label: intMsgs["tit_analysis"] ?? "Analysis",
          icon: "book",
        },
        {
          href: "/signs",
          label: intMsgs["tit_signs"] ?? "Signs",
          icon: "book",
        },
      ],
    },
    {
      title: "Account",
      items: [
        { href: "/settings", label: intMsgs["tit_settings"] ?? "Settings", icon: "settings" },
        { href: "/login", label: "Login", icon: "login" },
        { href: "/logout", label: "Logout", icon: "logout" },
      ],
    },
  ];

  return (
    <nav className="flex flex-col gap-1 py-3 px-2">
      {groups.map((group, gi) => (
        <div key={gi} className={group.title ? "mt-3" : ""}>
          {group.title && (
            <div className="boc-nav-group-title">{group.title}</div>
          )}
          {group.items.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`boc-nav-link ${active ? "boc-nav-link-active" : ""}`}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}

      {debug && (
        <div className="mt-6 px-3 py-2 text-[11px] leading-relaxed text-black/60 border-t border-black/10">
          <div className="font-bold mb-1">session_state (debug)</div>
          <pre className="whitespace-pre-wrap break-all">
            {JSON.stringify(
              {
                curr_lang: lang,
                user_uuid: userUuid,
                question,
                sign_id: sign.sign?.SIGN ?? null,
                sign_ready: sign.ready,
                result_ready: resultReady,
                answer_lang: answer?.answerLang ?? null,
              },
              null,
              1
            )}
          </pre>
        </div>
      )}
    </nav>
  );
}
