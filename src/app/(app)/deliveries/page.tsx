"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useApi } from "@/lib/client";
import { day, num } from "@/lib/format";
import type { Trade } from "@/lib/types";

const FILTERS = [["", "未完了すべて"], ["待機中", "待機中"], ["引渡し中", "引渡し中"], ["例外", "例外"], ["完了", "完了"]];

type DeliveryRow = Pick<Trade, "id" | "code" | "business_date" | "buyer_name" | "item_name" | "unit" | "effective_qty" | "delivered_qty" | "remaining_qty" | "delivery_status">;

export default function DeliveriesPage() {
  const [status, setStatus] = useState("");
  const { data, error } = useApi<DeliveryRow[]>(`/api/deliveries${status ? `?status=${encodeURIComponent(status)}` : ""}`);
  return (
    <Page title="引渡し一覧" screen="SCR-22">
      <div role="group" aria-label="状態で絞り込み" className="flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <button
            key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}
            className={`min-h-12 rounded-md border px-5 font-bold ${status === value ? "border-deep bg-deep text-white" : "border-[#8ea1ab] bg-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {!data ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={data} rowKey={(t) => t.id} empty="該当する引渡しはありません"
            columns={[
              { head: "取引", cell: (t) => <ScreenLink className="inline-flex min-h-11 items-center whitespace-nowrap" href={`/deliveries/${t.id}`}>{t.code}</ScreenLink> },
              { head: "業務日", cell: (t) => day(t.business_date) },
              { head: "買い手", cell: (t) => t.buyer_name },
              { head: "品目", cell: (t) => t.item_name },
              { head: "引渡済", right: true, cell: (t) => `${num(t.delivered_qty)}／${num(t.effective_qty)} ${t.unit}` },
              { head: "残数", right: true, cell: (t) => <b>{num(t.remaining_qty)} {t.unit}</b> },
              { head: "状態", cell: (t) => <Status>{t.delivery_status}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
