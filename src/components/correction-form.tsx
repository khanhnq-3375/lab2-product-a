"use client";

import { useState } from "react";
import { send, useSubmit } from "@/lib/client";
import type { Correction } from "@/lib/types";
import { Button, Feedback, Field } from "./ui";

type Props = { tradeId: number; qty: number; unitPrice: number; unit: string; request?: Correction; onDone: (id: number) => void };

export function CorrectionForm({ tradeId, qty, unitPrice, unit, request, onDone }: Props) {
  const form = useSubmit();
  const [kind, setKind] = useState<Correction["kind"]>(request?.kind ?? "差額");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        form.submit(async () => {
          const { id } = await send<{ id: number }>("/api/corrections", "POST", { ...body, kind, trade_id: tradeId, request_id: request?.id ?? null });
          onDone(id);
        });
      }}
    >
      <fieldset>
        <legend className="mb-1 text-sm font-bold">訂正区分</legend>
        {([["差額", "差額：正しい数量・単価との差を記録する"], ["逆仕訳", "逆仕訳：取引の全量を打ち消す"]] as const).map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input type="radio" className="size-5" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} />{label}
          </label>
        ))}
      </fieldset>
      {kind === "差額" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`正しい数量（${unit}）`} required><input className="control" name="qty" type="number" min={1} step={1} defaultValue={request?.requested_qty || qty} required /></Field>
          <Field label="正しい単価（円）" required><input className="control" name="unit_price" type="number" min={1} step={1} defaultValue={request?.requested_unit_price || unitPrice} required /></Field>
        </div>
      )}
      <Field label="修正理由" required><textarea className="control" name="reason" defaultValue={request?.reason} required /></Field>
      <Field label="添付証拠の番号" required hint="試作版では番号のみを記録し、ファイルは保存しません。"><input className="control" name="evidence_ref" defaultValue={request?.evidence_ref} required /></Field>
      <Feedback error={form.error} />
      <Button type="submit" disabled={form.busy}>{request ? "再申請する" : "訂正を申請する"}</Button>
    </form>
  );
}
