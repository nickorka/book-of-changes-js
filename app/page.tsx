"use client";

/**
 * Home page - port of default/home.py:
 * page_home_part_1 markdown inside the translucent containers,
 * centered "Begin" button switching to the ask-question page.
 */

import Link from "next/link";
import { useBoc } from "@/lib/boc-context";
import { Markdown } from "@/components/markdown";
import { PageCard } from "@/components/page-card";

export default function HomePage() {
  const { intMsgs } = useBoc();

  return (
    <PageCard className="max-w-4xl">
      <Markdown children={intMsgs["page_home_part_1"] ?? ""} />
      <div className="flex justify-center mt-4">
        <Link href="/ask">
          <button type="button" className="boc-button">
            {intMsgs["tit_begin"] ?? "Begin"}
          </button>
        </Link>
      </div>
    </PageCard>
  );
}
