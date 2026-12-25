"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Feedback, Field, Loading, Message, Page, Panel } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { day } from "@/lib/format";
import type { Options } from "@/lib/types";

export default function NewLotPage() {
  const user = useUser();
  const { data, error } = useApi<Options>("/api/options");
  const form = useSubmit();
  const [created, setCreated] = useState<{ id: number; code: string } | null>(null);
  if (!user.can("ROLE-INTAKE")) {
    return <Page title="ロット受付登録" screen="SCR-11"><Message tone="warn">ロットを登録できるのはロット受付の役割のみです。</Message></Page>;
  }
  if (!data) return <Page title="ロット受付登録" screen="SCR-11"><Loading error={error} /></Page>;
  return (
    <Page title="ロット受付登録" screen="SCR-11">
      {created && (
        <Message tone="ok">
          ロット <b>{created.code}</b> を登録しました。<Link className="link ml-2" href={`/lots/${created.id}`}>詳細を見る</Link>
        </Message>
      )}
      <Panel title={`業務日 ${day(data.business_date)}`}>
        <form
          className="space-y-5 [&_.control]:min-h-14"
          onSubmit={(e) => {
            e.preventDefault();
            const target = e.currentTarget;
            const body = Object.fromEntries(new FormData(target));
            setCreated(null);
            form.submit(async () => {
              setCreated(await send<{ id: number; code: string }>("/api/lots", "POST", body));
              target.reset();
              (target.elements.namedItem("shipper_name") as HTMLInputElement).focus();
            });
          }}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="荷主" required><input className="control" name="shipper_name" required autoFocus /></Field>
            <Field label="卸売業者" required>
              <select className="control" name="wholesaler_id" required defaultValue="">
                <option value="" disabled>選択してください</option>
                {data.participants.filter((p) => p.kind === "卸売業者").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="品目" required>
              <select className="control" name="item_code" required defaultValue="">
                <option value="" disabled>選択してください</option>
                {data.items.map((i) => <option key={i.code} value={i.code}>{i.name}（{i.unit}）</option>)}
              </select>
            </Field>
            <Field label="初期数量" required><input className="control" name="qty" type="number" inputMode="numeric" min={1} step={1} required /></Field>
            <Field label="受入証憑番号" required hint="試作版では番号のみを記録し、画像は保存しません。"><input className="control" name="evidence_ref" required /></Field>
          </div>
          <Feedback {...form} />
          <Button type="submit" disabled={form.busy}>受付を登録</Button>
        </form>
      </Panel>
    </Page>
  );
}
