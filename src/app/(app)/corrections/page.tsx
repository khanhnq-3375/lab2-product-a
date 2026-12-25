"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useApi } from "@/lib/client";
import { at, day } from "@/lib/format";
import type { Correction } from "@/lib/types";

export default function CorrectionsPage() {
  const { data, error } = useApi<Correction[]>("/api/corrections");
  const [status, setStatus] = useState("");
  return (
    <Page title="訂正申請一覧" screen="SCR-31">
      <p className="text-muted">新しい申請は、対象の取引詳細にある「訂正を申請」から作成します。</p>
      <div className="max-w-xs">
        <Field label="状態">
          <select className="control" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">すべて</option>{["申請中", "追加情報要求", "承認", "却下"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      {!data ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={data.filter((c) => !status || c.status === status)} rowKey={(c) => c.id} empty="条件に合う訂正申請はありません"
            columns={[
              { head: "申請", cell: (c) => <ScreenLink className="whitespace-nowrap" href={`/corrections/${c.id}`}>{c.code}</ScreenLink> },
              { head: "対象取引", cell: (c) => <ScreenLink className="whitespace-nowrap" href={`/trades/${c.trade_id}`}>{c.trade_code}</ScreenLink> },
              { head: "業務日", cell: (c) => day(c.business_date) }, { head: "区分", cell: (c) => c.kind }, { head: "理由", cell: (c) => c.reason },
              { head: "申請者", cell: (c) => c.requested_by_name }, { head: "申請日時", cell: (c) => at(c.requested_at) },
              { head: "状態", cell: (c) => <Status>{c.status}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
