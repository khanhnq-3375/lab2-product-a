"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button, Facts, Feedback, Field, Loading, Message, Page, Panel, Status } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { BASIS, qualificationLabel } from "@/lib/participants";
import type { Participant } from "@/lib/types";

export default function QualificationPage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const { data, error, reload } = useApi<{ participant: Participant }>(`/api/participants/${id}`);
  const form = useSubmit();
  if (!data) return <Page title="参加資格管理" screen="SCR-08"><Loading error={error} /></Page>;
  const p = data.participant;
  const admin = user.can("ROLE-SYS-ADMIN");
  const basis = BASIS[p.kind];
  return (
    <Page title={`参加資格（${basis}）`} screen="SCR-08">
      <Panel>
        <Facts items={[
          ["参加者", <Link key="p" className="link" href={`/participants/${p.id}`}>{p.name}（{p.code}）</Link>],
          ["種別", p.kind], ["現在の状態", <Status key="s">{qualificationLabel(p)}</Status>],
        ]} />
      </Panel>
      <Panel title={`${basis}の有効期間と状態`}>
        {!admin && <div className="mb-4"><Message tone="info">変更できるのはシステム管理の役割のみです。</Message></div>}
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const target = e.currentTarget;
            const body = Object.fromEntries(new FormData(target));
            form.submit(async () => {
              await send(`/api/participants/${id}/qualification`, "PUT", body);
              (target.elements.namedItem("reason") as HTMLInputElement).value = "";
              reload();
              return "保存しました。次の取引確定から適用されます";
            });
          }}
        >
          <fieldset disabled={!admin} className="grid gap-4 sm:grid-cols-2">
            <Field label="参加根拠" hint="種別ごとに固定です。許可と承認は別の根拠として扱います。"><input className="control" value={basis} disabled readOnly /></Field>
            <Field label={`${basis}番号`}><input className="control" name="reference_no" defaultValue={p.reference_no ?? ""} /></Field>
            <Field label="発効日" required><input className="control" type="date" name="valid_from" defaultValue={p.valid_from ?? ""} required /></Field>
            <Field label="失効日" required hint="失効日の当日まで有効です。"><input className="control" type="date" name="valid_to" defaultValue={p.valid_to ?? ""} required /></Field>
            <Field label="状態" required>
              <select className="control" name="status" defaultValue={p.qualification_status ?? "有効"}>
                {["有効", "一時停止", "失効", "再審査"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="変更理由" required><input className="control" name="reason" required /></Field>
          </fieldset>
          <Feedback {...form} />
          {admin && <Button type="submit" disabled={form.busy}>保存</Button>}
        </form>
      </Panel>
    </Page>
  );
}
