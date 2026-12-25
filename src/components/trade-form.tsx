"use client";

import { useRef, useState } from "react";
import { send, useApi, useSubmit } from "@/lib/client";
import { day, num, yen } from "@/lib/format";
import type { Options, Trade } from "@/lib/types";
import { ScreenLink } from "./screen-link";
import { Button, Feedback, Field, Loading, Message, Panel } from "./ui";

type Created = { id: number; code: string; available_qty: number };

export function TradeForm({ kind, initialLot }: { kind: Trade["kind"]; initialLot?: string }) {
  const { data, error, reload } = useApi<Options>("/api/options");
  const form = useSubmit();
  const first = useRef<HTMLSelectElement>(null);
  const [lotId, setLotId] = useState(initialLot ?? "");
  const [buyerId, setBuyerId] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [created, setCreated] = useState<Created | null>(null);
  if (!data) return <Loading error={error} />;

  const lots = data.lots.filter((l) => l.evaluation_result);
  const lot = lots.find((l) => String(l.id) === lotId);
  const buyer = data.participants.find((p) => String(p.id) === buyerId);
  const amount = Number(qty) * Number(price);
  const seri = kind === "せり";

  return (
    <form
      className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setCreated(null);
        form.submit(async () => {
          try {
            setCreated(await send<Created>("/api/trades", "POST", {
              kind, lot_id: lotId, buyer_id: buyerId, qty, unit_price: price,
              seri_time: seri ? `${data.business_date}T${f.get("seri_time")}` : null, seri_confirmer: f.get("seri_confirmer"),
            }));
            setBuyerId("");
            setQty("");
            setPrice("");
            first.current?.focus();
          } finally {
            reload();
          }
        });
      }}
    >
      <Panel title={`業務日 ${day(data.business_date)}`}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="ロット" required hint="評価済みで残数があるロットのみ表示します。">
            <select ref={first} className="control" value={lot ? lotId : ""} onChange={(e) => setLotId(e.target.value)} required autoFocus>
              <option value="" disabled>選択してください</option>
              {lots.map((l) => <option key={l.id} value={l.id}>{l.code}　{l.item_name}　残 {num(l.available_qty)}{l.unit}</option>)}
            </select>
          </Field>
          <Field label={seri ? "落札者" : "買い手"} required>
            <select className="control" value={buyerId} onChange={(e) => setBuyerId(e.target.value)} required>
              <option value="" disabled>選択してください</option>
              {data.participants.filter((p) => p.kind !== "卸売業者").map((p) => <option key={p.id} value={p.id}>{p.code}　{p.name}（{p.kind}）</option>)}
            </select>
          </Field>
          <Field label={`数量${lot ? `（${lot.unit}）` : ""}`} required>
            <input className="control" type="number" inputMode="numeric" min={1} step={1} value={qty} onChange={(e) => setQty(e.target.value)} required />
          </Field>
          <Field label="単価（円）" required>
            <input className="control" type="number" inputMode="numeric" min={1} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
          </Field>
          {seri && <>
            <Field label="結果の時点" required><input className="control" type="time" name="seri_time" required /></Field>
            <Field label="確認者" required><input className="control" name="seri_confirmer" required /></Field>
          </>}
        </div>
      </Panel>
      <div className="space-y-4 lg:sticky lg:top-6">
        <Panel title="確定前の確認">
          <dl className="space-y-3">
            <div>
              <dt className="text-sm text-muted">ロットの残数</dt>
              <dd className="text-2xl font-bold tabular-nums">{lot ? `${num(lot.available_qty)} ${lot.unit}` : "—"}</dd>
              {lot && Number(qty) > lot.available_qty && <dd className="mt-1 font-bold text-bad">残数を超えています</dd>}
            </div>
            <div>
              <dt className="text-sm text-muted">{buyer?.basis ? `買い手の${buyer.basis}` : "買い手の資格"}</dt>
              <dd className={`font-bold ${buyer ? (buyer.qualification_error ? "text-bad" : "text-ok") : ""}`}>
                {buyer ? buyer.qualification_error ?? `有効（${day(buyer.valid_to ?? "")}まで）` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">金額</dt>
              <dd className="text-2xl font-bold tabular-nums">{amount > 0 ? yen(amount) : "—"}</dd>
            </div>
          </dl>
        </Panel>
        <div className="grid"><Button type="submit" disabled={form.busy}>{seri ? "せり結果を確定" : "取引を確定"}</Button></div>
        <Feedback error={form.error && `確定できませんでした。${form.error}`} />
        {created && (
          <Message tone="ok">
            取引 <ScreenLink href={`/trades/${created.id}`}>{created.code}</ScreenLink> を確定しました。ロットの残数は {num(created.available_qty)} です。
          </Message>
        )}
      </div>
    </form>
  );
}
