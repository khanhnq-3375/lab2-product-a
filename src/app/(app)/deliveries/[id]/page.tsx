"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { DeliveryList } from "@/components/delivery-list";
import { ScreenLink } from "@/components/screen-link";
import { Button, Facts, Feedback, Field, Loading, Message, Page, Panel, Status } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { num } from "@/lib/format";
import type { Delivery, Trade } from "@/lib/types";

type DeliveryTrade = Pick<Trade, "id" | "code" | "buyer_name" | "item_name" | "unit" | "effective_qty" | "delivered_qty" | "remaining_qty" | "delivery_status">;
type Data = { trade: DeliveryTrade; deliveries: Delivery[] };

export default function DeliveryPage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const { data, error, reload } = useApi<Data>(`/api/deliveries/${id}`);
  if (!data) return <Page title="引渡し記録" screen="SCR-23"><Loading error={error} /></Page>;
  const { trade: t, deliveries } = data;
  const open = deliveries.filter((d) => d.exception_kind && !d.exception_confirmed_at);
  const closed = t.delivery_status === "対象外" || t.delivery_status === "完了";
  return (
    <Page title="引渡し記録" screen="SCR-23">
      <Panel>
        <Facts items={[
          ["取引", <ScreenLink key="t" href={`/trades/${t.id}`}>{t.code}</ScreenLink>], ["買い手", t.buyer_name], ["品目", t.item_name],
          ["引渡済／取引数量", `${num(t.delivered_qty)}／${num(t.effective_qty)} ${t.unit}`],
          ["残数", <b key="r" className="text-2xl tabular-nums">{num(t.remaining_qty)} {t.unit}</b>], ["状態", <Status key="s">{t.delivery_status}</Status>],
        ]} />
      </Panel>
      {open.map((d) => <ConfirmException key={d.id} delivery={d} unit={t.unit} allowed={user.can("APPROVER")} onDone={reload} />)}
      {closed ? (
        <Message tone="info">{t.delivery_status === "完了" ? "取引数量のすべてを引き渡しました。" : "この取引は引渡しの対象外です。"}</Message>
      ) : user.can("ROLE-DELIVERY") ? (
        <RecordDelivery key={deliveries.length} trade={t} onDone={reload} />
      ) : (
        <Message tone="info">引渡しを記録できるのは引渡しの役割のみです。</Message>
      )}
      <Panel title="これまでの記録" flush><DeliveryList deliveries={deliveries} unit={t.unit} /></Panel>
    </Page>
  );
}

function RecordDelivery({ trade, onDone }: { trade: DeliveryTrade; onDone: () => void }) {
  const form = useSubmit();
  const [exception, setException] = useState("");
  return (
    <Panel title="今回の引渡しを記録">
      <form
        className="space-y-5 [&_.control]:min-h-14"
        onSubmit={(e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget));
          form.submit(async () => {
            await send(`/api/trades/${trade.id}/deliveries`, "POST", body);
            onDone();
          });
        }}
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="区分">
            <select className="control" name="exception_kind" value={exception} onChange={(e) => setException(e.target.value)}>
              <option value="">引渡し</option>
              {["不足", "超過", "返却", "部分キャンセル"].map((k) => <option key={k} value={k}>例外：{k}</option>)}
            </select>
          </Field>
          <Field label={exception ? `例外の数量（${trade.unit}）` : `今回数量（${trade.unit}）`} required>
            <input
              key={exception} className="control" name="qty" type="number" inputMode="numeric" min={1} step={1} required
              defaultValue={exception ? "" : trade.remaining_qty}
            />
          </Field>
          <Field label="確認者（受取側）" required><input className="control" name="receiver_name" required /></Field>
        </div>
        {exception && (
          <Field label="例外の理由" required hint="例外は引渡済数量に含めません。承認者が確認するまで「例外」のままです。">
            <textarea className="control" name="exception_reason" required />
          </Field>
        )}
        <Feedback error={form.error} />
        <Button type="submit" disabled={form.busy}>{exception ? "例外を記録" : "引渡しを記録"}</Button>
      </form>
    </Panel>
  );
}

function ConfirmException({ delivery, unit, allowed, onDone }: { delivery: Delivery; unit: string; allowed: boolean; onDone: () => void }) {
  const form = useSubmit();
  return (
    <Panel title={`未確認の例外：${delivery.exception_kind} ${num(delivery.exception_qty ?? 0)} ${unit}`}>
      <p className="mb-4">{delivery.exception_reason}（記録者 {delivery.recorder.display_name}）</p>
      {allowed ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            form.submit(async () => {
              await send(`/api/deliveries/${delivery.id}/confirm`, "POST", body);
              onDone();
            });
          }}
        >
          <Field label="確認コメント" required><input className="control" name="comment" required /></Field>
          <Feedback error={form.error} />
          <Button type="submit" disabled={form.busy}>例外を確認済みにする</Button>
        </form>
      ) : <Message tone="warn">承認者の確認が必要です。</Message>}
    </Panel>
  );
}
