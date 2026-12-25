"use client";

import { useState } from "react";
import { ScreenLink } from "@/components/screen-link";
import { ButtonLink, Field, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { day } from "@/lib/format";
import { KINDS, qualificationLabel } from "@/lib/participants";
import type { ParticipantRow } from "@/lib/types";

export default function ParticipantsPage() {
  const user = useUser();
  const { data, error } = useApi<ParticipantRow[]>("/api/participants");
  const [kind, setKind] = useState("");
  const [validity, setValidity] = useState("");
  const rows = data?.filter(
    (p) => (!kind || p.kind === kind) && (!validity || (validity === "ok") === !p.qualification_error),
  );
  return (
    <Page title="参加者一覧" screen="SCR-06" actions={user.can("ROLE-SYS-ADMIN") && <ButtonLink href="/participants/new">参加者を登録</ButtonLink>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="種別">
          <select className="control" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">すべて</option>{KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="取引の可否（現在の業務日）">
          <select className="control" value={validity} onChange={(e) => setValidity(e.target.value)}>
            <option value="">すべて</option><option value="ok">取引可</option><option value="ng">取引不可</option>
          </select>
        </Field>
      </div>
      {!rows ? <Loading error={error} /> : (
        <Panel flush>
          <Table
            rows={rows} rowKey={(p) => p.id} empty="条件に合う参加者はいません"
            columns={[
              { head: "コード", cell: (p) => <ScreenLink href={`/participants/${p.id}`}>{p.code}</ScreenLink> },
              { head: "名称", cell: (p) => p.name },
              { head: "種別", cell: (p) => p.kind },
              { head: "参加根拠", cell: (p) => p.basis ?? "—" },
              { head: "失効日", cell: (p) => (p.valid_to ? day(p.valid_to) : "—") },
              { head: "資格の状態", cell: (p) => <Status>{qualificationLabel(p)}</Status> },
            ]}
          />
        </Panel>
      )}
    </Page>
  );
}
