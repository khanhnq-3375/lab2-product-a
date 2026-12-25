"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useApi } from "@/lib/client";
import { ROLES, type Role } from "@/lib/roles";
import type { Account } from "@/lib/types";

export default function AccountsPage() {
  const { data, error } = useApi<Account[]>("/api/accounts");
  const [word, setWord] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const rows = data?.filter(
    (a) =>
      `${a.email} ${a.display_name}`.toLowerCase().includes(word.trim().toLowerCase()) &&
      (!role || a.profile_roles.some((r) => r.role_code === role)) && (!status || a.status === status),
  );
  return (
    <Page title="アカウント一覧" screen="SCR-03">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="検索（氏名・メール）"><input className="control" value={word} onChange={(e) => setWord(e.target.value)} /></Field>
        <Field label="役割">
          <select className="control" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">すべて</option>
            {Object.entries(ROLES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </Field>
        <Field label="状態">
          <select className="control" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">すべて</option><option value="active">利用中</option><option value="suspended">停止中</option>
          </select>
        </Field>
      </div>
      {!rows ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={rows} rowKey={(a) => a.id} empty="条件に合うアカウントはありません"
            columns={[
              { head: "氏名", cell: (a) => <ScreenLink href={`/accounts/${a.id}`}>{a.display_name}</ScreenLink> },
              { head: "メール", cell: (a) => a.email },
              { head: "役割", cell: (a) => a.profile_roles.map((r) => ROLES[r.role_code as Role]).join("、") || "—" },
              { head: "状態", cell: (a) => <Status>{a.status === "active" ? "利用中" : "停止中"}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
