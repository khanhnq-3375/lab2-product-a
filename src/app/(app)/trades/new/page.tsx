"use client";

import { useSearchParams } from "next/navigation";
import { TradeForm } from "@/components/trade-form";
import { Page } from "@/components/ui";

export default function NewTradePage() {
  const lot = useSearchParams().get("lot") ?? undefined;
  return (
    <Page title="相対取引登録・確定" screen="SCR-17">
      <p className="text-muted">Tabキーで項目を移動し、Enterキーで確定できます。資格と残数は確定時にもう一度確認します。</p>
      <TradeForm kind="相対" initialLot={lot} />
    </Page>
  );
}
