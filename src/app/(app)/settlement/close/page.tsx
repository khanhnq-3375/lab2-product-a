"use client";

import Link from "next/link";
import { Button, Feedback, Loading, Message, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { at, day, num } from "@/lib/format";
import type { Settlement } from "@/lib/types";

export default function ClosePage() {
  const user = useUser();
  const { data, error, reload } = useApi<Settlement>("/api/settlement");
  const form = useSubmit();
  if (!data) return <Page title="業務日締め（ロック）" screen="SCR-26"><Loading error={error} /></Page>;
  const checks: [string, number, string][] = [
    ["引渡しが残っている取引", data.sheet.filter((r) => r.remaining_qty > 0).length, "/deliveries"],
    ["未確認の例外がある取引", data.sheet.filter((r) => r.open_exceptions > 0).length, "/deliveries"],
    ["処理中の訂正申請", data.pending_corrections, "/corrections"],
  ];
  return (
    <Page title="業務日締め（ロック）" screen="SCR-26">
      <Panel title={`締める業務日：${day(data.business_date)}`}>
        <h3 className="mb-2 font-bold">締め前チェック</h3>
        <ul className="mb-5 divide-y divide-line border-y border-line">
          {checks.map(([label, count, href]) => (
            <li key={label} className="flex min-h-12 items-center justify-between gap-4">
              <Link className="link" href={href}>{label}</Link>
              <b className={`tabular-nums ${count ? "text-warn" : "text-ok"}`}>{num(count)}件</b>
            </li>
          ))}
        </ul>
        <p className="mb-4">残っている引渡しは残数として照合表に残り、翌業務日以降も記録できます。</p>
        <Message tone="warn">ロックすると、この業務日の取引は直接修正できません。ロックの解除機能はなく、以後の修正は訂正申請で行います。</Message>
        {user.can("ROLE-SETTLEMENT") ? (
          <form
            key={data.business_date} className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              form.submit(async () => {
                const { next_business_date } = await send<{ next_business_date: string }>("/api/settlement/close", "POST", { business_date: data.business_date });
                reload();
                return `${day(data.business_date)} をロックしました。業務日は ${day(next_business_date)} に進みました`;
              });
            }}
          >
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5" required />照合表とチェック結果を確認しました</label>
            <Button type="submit" variant="danger" disabled={form.busy}>{day(data.business_date)} をロックする</Button>
          </form>
        ) : <p className="mt-4 font-bold">ロックできるのは照合・締めの役割のみです。</p>}
        <div className="mt-4"><Feedback {...form} /></div>
      </Panel>
      <Panel title="業務日の状態" flush>
        <Table
          rows={data.days} rowKey={(d) => d.business_date} empty="業務日はありません"
          columns={[
            { head: "業務日", cell: (d) => <Link className="link" href={`/settlement?date=${d.business_date}`}>{day(d.business_date)}</Link> },
            { head: "状態", cell: (d) => <Status>{d.status === "open" ? "受付中" : "ロック済み"}</Status> },
            { head: "ロック日時", cell: (d) => (d.closed_at ? at(d.closed_at) : "—") }, { head: "実行者", cell: (d) => d.profiles?.display_name ?? "—" },
          ]}
        />
      </Panel>
    </Page>
  );
}
