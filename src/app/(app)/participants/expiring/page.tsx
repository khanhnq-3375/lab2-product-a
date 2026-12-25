"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useApi } from "@/lib/client";
import { day } from "@/lib/format";
import { qualificationLabel } from "@/lib/participants";
import type { ParticipantRow } from "@/lib/types";

export default function ExpiringPage() {
  const { data, error } = useApi<ParticipantRow[]>("/api/participants");
  const [period, setPeriod] = useState(30);
  const rows = data
    ?.filter((p) => p.days_left !== null && (p.days_left <= period || p.qualification_status === "失効"))
    .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0));
  return (
    <Page title="失効間近・失効済み一覧" screen="SCR-09">
      <div className="max-w-xs">
        <Field label="警告期間（失効日までの日数）">
          <select className="control" value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d}日以内</option>)}
          </select>
        </Field>
      </div>
      {!rows ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={rows} rowKey={(p) => p.id} empty="対象の参加者はいません"
            columns={[
              { head: "参加者", cell: (p) => <ScreenLink href={`/participants/${p.id}/qualification`}>{p.name}（{p.code}）</ScreenLink> },
              { head: "種別", cell: (p) => p.kind },
              { head: "参加根拠", cell: (p) => p.basis },
              { head: "失効日", cell: (p) => p.valid_to && day(p.valid_to) },
              { head: "残日数", right: true, cell: (p) => ((p.days_left ?? 0) < 0 ? `${-(p.days_left ?? 0)}日超過` : `${p.days_left}日`) },
              { head: "状態", cell: (p) => <Status>{qualificationLabel(p) === "有効" ? "期限間近" : qualificationLabel(p)}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
