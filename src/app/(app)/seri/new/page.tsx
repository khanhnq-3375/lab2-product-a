"use client";

import { TradeForm } from "@/components/trade-form";
import { Page } from "@/components/ui";

export default function NewSeriPage() {
  return (
    <Page title="せり結果登録・確定" screen="SCR-20">
      <p className="text-muted">場内で確定した最終結果だけを入力します。画像や手やりからの自動認識は行いません。</p>
      <TradeForm kind="せり" />
    </Page>
  );
}
