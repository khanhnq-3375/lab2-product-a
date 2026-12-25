"use client";

import { useState } from "react";
import { History } from "@/components/history";
import { Button, Field, Loading, Page, Panel } from "@/components/ui";
import { useApi } from "@/lib/client";
import { day } from "@/lib/format";
import type { AuditLog } from "@/lib/types";

const ACTIONS = [
  "ログイン", "ロット受付", "評価登録", "評価変更", "相対取引確定", "せり取引確定", "取引取消", "引渡し記録", "引渡し例外記録", "引渡し例外確認",
  "業務日ロック", "訂正申請", "訂正再申請", "訂正承認", "訂正却下", "訂正追加情報要求", "参加者登録", "参加者変更", "参加資格登録", "参加資格変更", "権限変更",
];

export default function AuditPage() {
  const [query, setQuery] = useState("");
  const { data, error } = useApi<AuditLog[]>(`/api/audit?${query}`);
  return (
    <Page title="監査ログ検索" screen="SCR-45">
      <form
        className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          const entries = [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v);
          setQuery(new URLSearchParams(entries).toString());
        }}
      >
        <Field label="取引コード"><input className="control" name="trade_code" placeholder="A-20261225-0001" /></Field>
        <Field label="業務日"><input className="control" name="date" type="date" /></Field>
        <Field label="参加者コード"><input className="control" name="participant_code" placeholder="N-001" /></Field>
        <Field label="操作種別"><select className="control" name="action"><option value="">すべて</option>{ACTIONS.map((a) => <option key={a}>{a}</option>)}</select></Field>
        <Field label="結果"><select className="control" name="result"><option value="">すべて</option><option value="denied">拒否のみ</option></select></Field>
        <Button type="submit">検索</Button>
      </form>
      <p className="text-sm text-muted">新しい順に最大200件を表示します。ログは画面から修正・削除できません。</p>
      {!data ? <Loading error={error} /> : (
        <Panel flush>
          <History
            logs={data}
            extra={[
              { head: "対象", cell: (l) => <span className="break-all">{l.entity} {l.entity_code}</span> },
              { head: "業務日", cell: (l) => (l.business_date ? day(l.business_date) : "—") },
              { head: "参加者", cell: (l) => l.participant_code ?? "—" },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
