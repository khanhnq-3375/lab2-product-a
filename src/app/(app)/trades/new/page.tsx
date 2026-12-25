"use client";

import { useSearchParams } from "next/navigation";
import { TradeForm } from "@/components/trade-form";
import { Message, Page } from "@/components/ui";
import { useUser } from "@/components/user-context";

export default function NewTradePage() {
  const user = useUser();
  const lot = useSearchParams().get("lot") ?? undefined;
  return (
    <Page title="相対取引登録・確定" screen="SCR-17">
      {user.can("ROLE-TRADE") ? <>
        <p className="text-muted">Tabキーで項目を移動し、Enterキーで確定できます。資格と残数は確定時にもう一度確認します。</p>
        <TradeForm kind="相対" initialLot={lot} />
      </> : <Message tone="warn">取引を確定できるのは取引の役割のみです。</Message>}
    </Page>
  );
}
