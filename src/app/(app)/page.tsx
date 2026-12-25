"use client";

import Link from "next/link";
import { ScreenLink } from "@/components/screen-link";
import { Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { day, num, yen } from "@/lib/format";
import type { Correction, Participant, Trade } from "@/lib/types";

/** Amounts and detail tables are null when the user's role may not see them. */
type Home = {
  business_date: string;
  lots: { count: number; waiting: number };
  aitai: { count: number; amount: number | null };
  seri: { count: number; amount: number | null };
  deliveries: { count: number; exceptions: number };
  backlog: Pick<Trade, "id" | "code" | "business_date" | "buyer_name" | "item_name" | "unit" | "remaining_qty" | "delivery_status">[] | null;
  corrections: Pick<Correction, "id" | "code" | "trade_code" | "status">[] | null;
  expiring: Pick<Participant, "id" | "code" | "name" | "basis" | "valid_to" | "days_left">[] | null;
};

export default function HomePage() {
  const user = useUser();
  const { data, error } = useApi<Home>("/api/home");
  if (!data) return <Page title="本日の業務状況" screen="SCR-05"><Loading error={error} /></Page>;

  const amount = (value: number | null) => (value === null ? "" : yen(value));
  const figures: [string, number, string, string][] = [
    ["ロット受付", data.lots.count, data.lots.waiting ? `うち評価待ち ${data.lots.waiting}件` : "評価待ちなし", "/lots"],
    ["相対取引", data.aitai.count, amount(data.aitai.amount), "/trades"],
    ["せり結果", data.seri.count, amount(data.seri.amount), "/trades"],
    ["未完了の引渡し", data.deliveries.count, data.deliveries.exceptions ? `うち例外 ${data.deliveries.exceptions}件` : "例外なし", "/deliveries"],
  ];

  return (
    <Page title="本日の業務状況" screen="SCR-05">
      <p className="text-lg">業務日 <b className="tabular-nums">{day(data.business_date)}</b> <Status>受付中</Status></p>
      <div className="panel grid grid-cols-2 divide-line max-lg:gap-y-4 lg:grid-cols-4 lg:divide-x">
        {figures.map(([label, count, note, href]) => {
          const figure = <>
            <span className="text-sm text-muted">{label}</span>
            <span className="block text-3xl font-bold tabular-nums">{num(count)}件</span>
            <span className="text-sm">{note}</span>
          </>;
          return user.canOpen(href)
            ? <Link key={label} href={href} className="block px-5 py-4 hover:bg-ground">{figure}</Link>
            : <div key={label} className="px-5 py-4">{figure}</div>;
        })}
      </div>
      {data.backlog && <Panel title="未完了の引渡し（業務日の古い順）" flush>
        <Table
          rows={data.backlog} rowKey={(t) => t.id} empty="未完了の引渡しはありません"
          columns={[
            { head: "取引", cell: (t) => <ScreenLink href={`/deliveries/${t.id}`}>{t.code}</ScreenLink> },
            { head: "業務日", cell: (t) => day(t.business_date) },
            { head: "買い手", cell: (t) => t.buyer_name },
            { head: "品目", cell: (t) => t.item_name },
            { head: "残数", right: true, cell: (t) => `${num(t.remaining_qty)} ${t.unit}` },
            { head: "状態", cell: (t) => <Status>{t.delivery_status}</Status> },
          ]}
        />
      </Panel>}
      <div className="grid gap-5 lg:grid-cols-2">
        {data.corrections && <Panel title="処理中の訂正申請" flush>
          <Table
            rows={data.corrections} rowKey={(c) => c.id} empty="処理中の訂正申請はありません"
            columns={[
              { head: "申請", cell: (c) => <ScreenLink href={`/corrections/${c.id}`}>{c.code}</ScreenLink> },
              { head: "対象取引", cell: (c) => c.trade_code },
              { head: "状態", cell: (c) => <Status>{c.status}</Status> },
            ]}
          />
        </Panel>}
        {data.expiring && <Panel title="参加資格の失効間近・期限切れ" flush>
          <Table
            rows={data.expiring} rowKey={(p) => p.id} empty="対象の参加者はいません"
            columns={[
              { head: "参加者", cell: (p) => <ScreenLink href={`/participants/${p.id}`}>{p.name}</ScreenLink> },
              { head: "根拠", cell: (p) => p.basis },
              { head: "失効日", cell: (p) => p.valid_to && day(p.valid_to) },
              { head: "残日数", right: true, cell: (p) => ((p.days_left ?? 0) < 0 ? <Status>期限切れ</Status> : `${p.days_left}日`) },
            ]}
          />
        </Panel>}
      </div>
    </Page>
  );
}
