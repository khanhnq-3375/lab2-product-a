"use client";

import Link from "next/link";
import { Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useApi } from "@/lib/client";
import { day, num, yen } from "@/lib/format";
import type { Correction, Participant, Trade } from "@/lib/types";

type Home = {
  business_date: string;
  lots: { status: string }[];
  trades: Pick<Trade, "kind" | "status" | "effective_amount" | "delivery_status">[];
  backlog: Pick<Trade, "id" | "code" | "business_date" | "buyer_name" | "item_name" | "unit" | "remaining_qty" | "delivery_status">[];
  corrections: Pick<Correction, "id" | "code" | "trade_code" | "status">[];
  expiring: Pick<Participant, "id" | "code" | "name" | "basis" | "valid_to" | "days_left">[];
};

export default function HomePage() {
  const { data, error } = useApi<Home>("/api/home");
  if (!data) return <Page title="本日の業務状況" screen="SCR-05"><Loading error={error} /></Page>;

  const confirmed = data.trades.filter((t) => t.status === "確定");
  const total = (kind: Trade["kind"]) => {
    const list = confirmed.filter((t) => t.kind === kind);
    return { count: list.length, amount: list.reduce((sum, t) => sum + t.effective_amount, 0) };
  };
  const aitai = total("相対");
  const seri = total("せり");
  const waiting = data.lots.filter((l) => l.status === "受付").length;
  const exceptions = data.backlog.filter((t) => t.delivery_status === "例外").length;
  const figures: [string, string, string, string][] = [
    ["ロット受付", `${num(data.lots.length)}件`, waiting ? `うち評価待ち ${waiting}件` : "評価待ちなし", "/lots"],
    ["相対取引", `${num(aitai.count)}件`, yen(aitai.amount), "/trades"],
    ["せり結果", `${num(seri.count)}件`, yen(seri.amount), "/trades"],
    ["未完了の引渡し", `${num(data.backlog.length)}件`, exceptions ? `うち例外 ${exceptions}件` : "例外なし", "/deliveries"],
  ];

  return (
    <Page title="本日の業務状況" screen="SCR-05">
      <p className="text-lg">業務日 <b className="tabular-nums">{day(data.business_date)}</b> <Status>受付中</Status></p>
      <div className="panel grid grid-cols-2 divide-line max-lg:gap-y-4 lg:grid-cols-4 lg:divide-x">
        {figures.map(([label, value, note, href]) => (
          <Link key={label} href={href} className="block px-5 py-4 hover:bg-ground">
            <span className="text-sm text-muted">{label}</span>
            <span className="block text-3xl font-bold tabular-nums">{value}</span>
            <span className="text-sm">{note}</span>
          </Link>
        ))}
      </div>
      <Panel title="未完了の引渡し（業務日の古い順）" flush>
        <Table
          rows={data.backlog.slice(0, 10)} rowKey={(t) => t.id} empty="未完了の引渡しはありません"
          columns={[
            { head: "取引", cell: (t) => <Link className="link" href={`/deliveries/${t.id}`}>{t.code}</Link> },
            { head: "業務日", cell: (t) => day(t.business_date) },
            { head: "買い手", cell: (t) => t.buyer_name },
            { head: "品目", cell: (t) => t.item_name },
            { head: "残数", right: true, cell: (t) => `${num(t.remaining_qty)} ${t.unit}` },
            { head: "状態", cell: (t) => <Status>{t.delivery_status}</Status> },
          ]}
        />
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="処理中の訂正申請" flush>
          <Table
            rows={data.corrections} rowKey={(c) => c.id} empty="処理中の訂正申請はありません"
            columns={[
              { head: "申請", cell: (c) => <Link className="link" href={`/corrections/${c.id}`}>{c.code}</Link> },
              { head: "対象取引", cell: (c) => c.trade_code },
              { head: "状態", cell: (c) => <Status>{c.status}</Status> },
            ]}
          />
        </Panel>
        <Panel title="参加資格の失効間近・期限切れ" flush>
          <Table
            rows={data.expiring} rowKey={(p) => p.id} empty="対象の参加者はいません"
            columns={[
              { head: "参加者", cell: (p) => <Link className="link" href={`/participants/${p.id}`}>{p.name}</Link> },
              { head: "根拠", cell: (p) => p.basis },
              { head: "失効日", cell: (p) => p.valid_to && day(p.valid_to) },
              { head: "残日数", right: true, cell: (p) => ((p.days_left ?? 0) < 0 ? <Status>期限切れ</Status> : `${p.days_left}日`) },
            ]}
          />
        </Panel>
      </div>
    </Page>
  );
}
