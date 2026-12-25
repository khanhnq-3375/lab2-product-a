"use client";

import { Button, Message } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-4">
      <Message tone="bad">画面を表示できませんでした。</Message>
      <Button onClick={reset}>再読み込み</Button>
    </div>
  );
}
