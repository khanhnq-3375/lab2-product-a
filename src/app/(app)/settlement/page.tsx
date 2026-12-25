"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ButtonLink, Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { day, num, signed, yen } from "@/lib/format";
import type { Settlement, SheetRow } from "@/lib/types";

const sum = (rows: SheetRow[]) => rows.reduce((total, r) => total + r.amount, 0);

export default function SettlementPage() {
  const user = useUser();
  const [date, setDate] = useState(useSearchParams().get("date") ?? "");
  const [onlyDifference, setOnlyDifference] = useState(false);
  const { data, error } = useApi<Settlement>(`/api/settlement${date ? `?date=${date}` : ""}`);
  const state = data?.days.find((d) => d.business_date === data.business_date);
  const adjusted = data?.adjustments.reduce((total, a) => total + a.delta_amount, 0) ?? 0;
  return (
    <Page
      title="日次照合表" screen="SCR-25"
      actions={user.can("ROLE-SETTLEMENT") && <ButtonLink variant="secondary" href="/settlement/close">業務日締めへ</ButtonLink>}
    >
      <div className="flex flex-wrap items-end gap-4">
        <Field label="業務日"><input className="control" type="date" value={date || data?.business_date || ""} onChange={(e) => setDate(e.target.value)} /></Field>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5" checked={onlyDifference} onChange={(e) => setOnlyDifference(e.target.checked)} />差異のある取引だけ表示
        </label>
        {state && <p className="flex min-h-11 items-center"><Status>{state.status === "open" ? "受付中" : "ロック済み"}</Status></p>}
      </div>
      {!data ? <Loading error={error} /> : <>
        <Panel title="集計" flush>
          <Table
            rows={[
              ...(["相対", "せり"] as const).map((kind) => {
                const rows = data.sheet.filter((r) => r.kind === kind);
                return { label: kind === "相対" ? "相対取引" : "せり", count: rows.length, difference: rows.filter((r) => r.has_difference).length, amount: sum(rows) };
              }),
              { label: "合計", count: data.sheet.length, difference: data.sheet.filter((r) => r.has_difference).length, amount: sum(data.sheet) },
            ]}
            rowKey={(r) => r.label} empty=""
            columns={[
              { head: "区分", cell: (r) => (r.label === "合計" ? <b>{r.label}</b> : r.label) },
              { head: "取引件数", right: true, cell: (r) => num(r.count) },
              { head: "差異あり", right: true, cell: (r) => num(r.difference) },
              { head: "金額", right: true, cell: (r) => (r.label === "合計" ? <b>{yen(r.amount)}</b> : yen(r.amount)) },
            ]}
          />
        </Panel>
        <Panel title="取引と引渡しの照合" flush>
          <Table
            rows={onlyDifference ? data.sheet.filter((r) => r.has_difference) : data.sheet} rowKey={(r) => r.trade_id}
            empty="対象の取引はありません" highlight={(r) => r.has_difference}
            columns={[
              { head: "取引", cell: (r) => <Link className="link whitespace-nowrap" href={`/trades/${r.trade_id}`}>{r.trade_code}</Link> },
              { head: "種別", cell: (r) => r.kind }, { head: "ロット", cell: (r) => <span className="whitespace-nowrap">{r.lot_code}</span> },
              { head: "品目", cell: (r) => r.item_name }, { head: "買い手", cell: (r) => r.buyer_name },
              { head: "取引数量", right: true, cell: (r) => num(r.qty) }, { head: "引渡済", right: true, cell: (r) => num(r.delivered_qty) },
              { head: "残数", right: true, cell: (r) => num(r.remaining_qty) }, { head: "金額", right: true, cell: (r) => yen(r.amount) },
              { head: "照合", cell: (r) => <Status>{r.open_exceptions > 0 ? "例外" : r.has_difference ? "差異" : "一致"}</Status> },
            ]}
          />
        </Panel>
        <Panel title={`この業務日に計上した訂正（差額合計 ${signed(adjusted)}円）`} flush>
          <Table
            rows={data.adjustments} rowKey={(a) => a.id} empty="訂正の計上はありません"
            columns={[
              { head: "申請", cell: (a) => <Link className="link" href={`/corrections/${a.correction_requests.id}`}>{a.correction_requests.code}</Link> },
              { head: "対象取引", cell: (a) => <Link className="link" href={`/trades/${a.trades.id}`}>{a.trades.code}</Link> },
              { head: "元の業務日", cell: (a) => day(a.trades.business_date) }, { head: "区分", cell: (a) => a.kind },
              { head: "数量差", right: true, cell: (a) => signed(a.delta_qty) }, { head: "差額", right: true, cell: (a) => `${signed(a.delta_amount)}円` },
              { head: "理由", cell: (a) => a.correction_requests.reason },
            ]}
          />
        </Panel>
      </>}
    </Page>
  );
}
