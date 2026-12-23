"use client";

/** Policy page - port of default/policy.py: page_policy_part_1 markdown. */

import { useBoc } from "@/lib/boc-context";
import { Markdown } from "@/components/markdown";
import { PageCard } from "@/components/page-card";

export default function PolicyPage() {
  const { intMsgs } = useBoc();

  return (
    <PageCard className="max-w-4xl">
      <Markdown children={intMsgs["page_policy_part_1"] ?? ""} />
    </PageCard>
  );
}
