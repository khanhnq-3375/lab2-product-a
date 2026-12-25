"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { ButtonLink, Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { num } from "@/lib/format";
import type { Lot } from "@/lib/types";

export default function LotsPage() {
  const user = useUser();
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [item, setItem] = useState("");
  const { data, error } = useApi<{ business_date: string; lots: Lot[] }>(`/api/lots${date ? `?date=${date}` : ""}`);
  const rows = data?.lots.filter((l) => (!status || l.status === status) && l.item_name.includes(item.trim()));
  return (
    <Page title="ロット一覧" screen="SCR-10" actions={user.can("ROLE-INTAKE") && <ButtonLink href="/lots/new">ロットを受け付ける</ButtonLink>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="業務日"><input className="control" type="date" value={date || data?.business_date || ""} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="状態">
          <select className="control" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">すべて</option>{["受付", "下見済", "確定", "引渡し完了"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="品目"><input className="control" value={item} onChange={(e) => setItem(e.target.value)} /></Field>
      </div>
      {!rows ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={rows} rowKey={(l) => l.id} empty="条件に合うロットはありません"
            columns={[
              { head: "ロット", cell: (l) => <ScreenLink className="whitespace-nowrap" href={`/lots/${l.id}`}>{l.code}</ScreenLink> },
              { head: "品目", cell: (l) => l.item_name },
              { head: "荷主", cell: (l) => l.shipper_name },
              { head: "初期数量", right: true, cell: (l) => `${num(l.initial_qty)} ${l.unit}` },
              { head: "残数", right: true, cell: (l) => <b>{num(l.available_qty)} {l.unit}</b> },
              { head: "評価", cell: (l) => l.evaluation_result ?? "—" },
              { head: "状態", cell: (l) => <Status>{l.status}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
