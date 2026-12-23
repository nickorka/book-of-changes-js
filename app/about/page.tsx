"use client";

/** About page - port of default/about.py: page_about_part_1 + donate block. */

import { useBoc } from "@/lib/boc-context";
import { Markdown } from "@/components/markdown";
import { PageCard } from "@/components/page-card";
import { Donate } from "@/components/donate";

export default function AboutPage() {
  const { intMsgs } = useBoc();

  return (
    <PageCard className="max-w-4xl">
      <Markdown children={intMsgs["page_about_part_1"] ?? ""} />
      <Donate />
    </PageCard>
  );
}
