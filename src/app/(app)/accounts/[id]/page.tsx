"use client";

import { useParams } from "next/navigation";
import { History } from "@/components/history";
import { Button, Facts, Feedback, Field, Loading, Message, Page, Panel } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { ROLES } from "@/lib/roles";
import type { Account, AuditLog } from "@/lib/types";

export default function AccountPage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const { data, error, reload } = useApi<{ account: Account; history: AuditLog[] }>(`/api/accounts/${id}`);
  const form = useSubmit();
  if (!data) return <Page title="アカウント詳細・権限設定" screen="SCR-04"><Loading error={error} /></Page>;
  const { account, history } = data;
  const own = new Set<string>(account.profile_roles.map((r) => r.role_code));
  const self = account.id === user.id;

  return (
    <Page title="アカウント詳細・権限設定" screen="SCR-04">
      <Panel><Facts items={[["氏名", account.display_name], ["メール", account.email]]} /></Panel>
      <Panel title="役割と状態">
        {self && <div className="mb-4"><Message tone="info">自分自身の権限と状態は変更できません。</Message></div>}
        <form
          key={history[0]?.id ?? 0} className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            form.submit(async () => {
              await send(`/api/accounts/${id}`, "PUT", { roles: f.getAll("roles"), status: f.get("status"), reason: f.get("reason") });
              reload();
              return "保存しました";
            });
          }}
        >
          <fieldset disabled={self} className="grid gap-1 sm:grid-cols-2 lg:grid-cols-4">
            <legend className="mb-1 text-sm font-bold">役割</legend>
            {Object.entries(ROLES).map(([code, label]) => (
              <label key={code} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5" name="roles" value={code} defaultChecked={own.has(code)} />{label}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <Field label="状態">
              <select className="control" name="status" defaultValue={account.status} disabled={self}>
                <option value="active">利用中</option><option value="suspended">停止中</option>
              </select>
            </Field>
            <Field label="変更理由" required><input className="control" name="reason" required disabled={self} /></Field>
          </div>
          <Feedback {...form} />
          <Button type="submit" disabled={self || form.busy}>保存</Button>
        </form>
      </Panel>
      <Panel title="権限の変更履歴" flush><History logs={history} /></Panel>
    </Page>
  );
}
