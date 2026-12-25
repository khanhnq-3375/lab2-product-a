"use client";

import { useParams, useRouter } from "next/navigation";
import { Button, Facts, Feedback, Field, Loading, Message, Page, Panel } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { num } from "@/lib/format";
import type { Evaluation, Lot, Trade } from "@/lib/types";

export default function EvaluationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const user = useUser();
  const { data, error } = useApi<{ lot: Lot; evaluations: Evaluation[]; trades: Trade[] }>(`/api/lots/${id}`);
  const form = useSubmit();
  if (!data) return <Page title="評価結果登録" screen="SCR-12"><Loading error={error} /></Page>;
  const { lot, evaluations, trades } = data;
  const current = evaluations[0];
  return (
    <Page title="評価結果登録" screen="SCR-12">
      <Panel><Facts items={[["ロット", lot.code], ["品目", lot.item_name], ["荷主", lot.shipper_name], ["初期数量", `${num(lot.initial_qty)} ${lot.unit}`]]} /></Panel>
      {!user.can("ROLE-JUDGE") ? <Message tone="warn">評価を登録できるのは目視評価の役割のみです。</Message> : (
        <Panel title="目視による評価">
          <form
            className="space-y-5 [&_input]:min-h-14"
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              form.submit(async () => {
                await send(`/api/lots/${id}/evaluations`, "POST", body);
                router.push(`/lots/${id}`);
              });
            }}
          >
            <Field label="評価結果" required hint="担当者が判定した結果を入力します。システムによる自動判定はありません。">
              <input className="control" name="result" defaultValue={current?.result} required autoFocus />
            </Field>
            <Field label="コメント"><textarea className="control" name="comment" defaultValue={current?.comment} /></Field>
            {current && (
              <Field label="変更理由" required={trades.length > 0} hint={trades.length > 0 ? "取引に入ったロットのため、理由が必要です。" : undefined}>
                <input className="control" name="change_reason" required={trades.length > 0} />
              </Field>
            )}
            <p className="text-sm text-muted">記録者（{user.name}）と記録時刻は自動で保存されます。</p>
            <Feedback {...form} />
            <Button type="submit" disabled={form.busy}>評価を保存</Button>
          </form>
        </Panel>
      )}
    </Page>
  );
}
