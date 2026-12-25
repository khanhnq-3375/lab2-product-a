"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { Button, Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useApi } from "@/lib/client";
import { num, yen } from "@/lib/format";
import type { Trade } from "@/lib/types";

export default function TradesPage() {
  const [query, setQuery] = useState({ date: "", code: "" });
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [buyer, setBuyer] = useState("");
  const { data, error } = useApi<{ business_date: string; trades: Trade[] }>(`/api/trades?${new URLSearchParams(query)}`);
  const rows = data?.trades.filter(
    (t) => (!kind || t.kind === kind) && (!status || (status === "更正" ? t.corrected : t.status === status)) &&
      `${t.buyer_code} ${t.buyer_name}`.includes(buyer.trim()),
  );
  return (
    <Page title="取引一覧（相対・せり）" screen="SCR-16">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery({ date: "", code: String(new FormData(e.currentTarget).get("code")).trim() });
        }}
      >
        <Field label="取引コードで検索（全業務日）"><input className="control" name="code" placeholder="A-20261225-0001" /></Field>
        <Button type="submit" variant="secondary">検索</Button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="業務日">
          <input className="control" type="date" value={query.code ? "" : query.date || data?.business_date || ""} onChange={(e) => setQuery({ date: e.target.value, code: "" })} />
        </Field>
        <Field label="種別">
          <select className="control" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">すべて</option><option>相対</option><option>せり</option></select>
        </Field>
        <Field label="状態">
          <select className="control" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">すべて</option><option>確定</option><option>更正</option><option>取消</option>
          </select>
        </Field>
        <Field label="買い手"><input className="control" value={buyer} onChange={(e) => setBuyer(e.target.value)} /></Field>
      </div>
      {!rows ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={rows} rowKey={(t) => t.id} empty="条件に合う取引はありません"
            columns={[
              { head: "取引", cell: (t) => <ScreenLink className="whitespace-nowrap" href={`/trades/${t.id}`}>{t.code}</ScreenLink> },
              { head: "種別", cell: (t) => t.kind },
              { head: "ロット", cell: (t) => <ScreenLink className="whitespace-nowrap" href={`/lots/${t.lot_id}`}>{t.lot_code}</ScreenLink> },
              { head: "品目", cell: (t) => t.item_name },
              { head: "買い手", cell: (t) => t.buyer_name },
              { head: "数量", right: true, cell: (t) => `${num(t.effective_qty)} ${t.unit}` },
              { head: "金額", right: true, cell: (t) => yen(t.status === "取消" ? 0 : t.effective_amount) },
              { head: "取引状態", cell: (t) => <Status>{t.corrected ? "更正" : t.status}</Status> },
              { head: "引渡し", cell: (t) => <Status>{t.delivery_status}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
