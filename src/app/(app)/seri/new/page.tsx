"use client";

import { TradeForm } from "@/components/trade-form";
import { Message, Page } from "@/components/ui";
import { useUser } from "@/components/user-context";

export default function NewSeriPage() {
  const user = useUser();
  return (
    <Page title="せり結果登録・確定" screen="SCR-20">
      {user.can("ROLE-TRADE") ? <>
        <p className="text-muted">場内で確定した最終結果だけを入力します。画像や手やりからの自動認識は行いません。</p>
        <TradeForm kind="せり" />
      </> : <Message tone="warn">せり結果を確定できるのは取引の役割のみです。</Message>}
    </Page>
  );
}
