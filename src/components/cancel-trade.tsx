"use client";

import { useRef } from "react";
import { send, useSubmit } from "@/lib/client";
import { num } from "@/lib/format";
import type { Trade } from "@/lib/types";
import { Button, Feedback, Field } from "./ui";

export function CancelTrade({ trade, onDone }: { trade: Trade; onDone: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useSubmit();
  return (
    <>
      <Button variant="secondary" onClick={() => dialog.current?.showModal()}>取引を取り消す</Button>
      <dialog ref={dialog} aria-labelledby="cancel-title" className="m-auto w-full max-w-lg rounded-lg p-6 backdrop:bg-ink/60">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const reason = new FormData(e.currentTarget).get("reason");
            form.submit(async () => {
              await send(`/api/trades/${trade.id}/cancel`, "POST", { reason });
              dialog.current?.close();
              onDone();
            });
          }}
        >
          <h2 id="cancel-title" className="text-lg font-bold">取引取消 <span className="text-xs font-normal text-muted">SCR-19</span></h2>
          <p>{trade.code} を取り消すと、ロット {trade.lot_code} の残数に <b>{num(trade.qty)} {trade.unit}</b> が戻ります。取消は元に戻せません。</p>
          <Field label="取消理由" required><textarea className="control" name="reason" required autoFocus /></Field>
          <Feedback error={form.error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => dialog.current?.close()}>戻る</Button>
            <Button variant="danger" type="submit" disabled={form.busy}>取引を取り消す</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
