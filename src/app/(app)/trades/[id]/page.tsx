"use client";

import { useParams } from "next/navigation";
import { CancelTrade } from "@/components/cancel-trade";
import { DeliveryList } from "@/components/delivery-list";
import { History } from "@/components/history";
import { ScreenLink } from "@/components/screen-link";
import { ButtonLink, Facts, Loading, Message, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { at, day, num, signed, yen } from "@/lib/format";
import type { AuditLog, Correction, Delivery, Evaluation, Trade } from "@/lib/types";

type Data = { trade: Trade; deliveries: Delivery[]; corrections: Correction[]; history: AuditLog[]; evaluation: Evaluation | null };

export default function TradePage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const { data, error, reload } = useApi<Data>(`/api/trades/${id}`);
  if (!data) return <Page title="取引詳細・一貫追跡" screen="SCR-18"><Loading error={error} /></Page>;
  const { trade: t, deliveries, corrections, history, evaluation } = data;
  const active = t.status === "確定";
  const pending = corrections.some((c) => c.status === "申請中" || c.status === "追加情報要求");
  const cancellable = active && !t.day_closed && deliveries.length === 0 && corrections.every((c) => c.status === "却下");

  return (
    <Page
      title={`取引 ${t.code}`} screen="SCR-18"
      actions={active && <>
        {cancellable && user.can("ROLE-TRADE") && <CancelTrade trade={t} onDone={reload} />}
        {!pending && user.can("ROLE-TRADE", "ROLE-SETTLEMENT") && <ButtonLink variant="secondary" href={`/corrections/new?trade=${t.id}`}>訂正を申請</ButtonLink>}
        {user.canOpen(`/deliveries/${t.id}`) && <ButtonLink href={`/deliveries/${t.id}`}>引渡しを見る</ButtonLink>}
      </>}
    >
      {!active && <Message tone="bad">取消済み：{t.cancel_reason}（{t.cancelled_by_name}、{t.cancelled_at && at(t.cancelled_at)}）</Message>}
      <Panel title="取引">
        <Facts items={[
          ["種別", t.kind === "相対" ? "相対取引" : "せり"], ["業務日", <>{day(t.business_date)}（{t.day_closed ? "ロック済み" : "受付中"}）</>],
          ["状態", <Status key="s">{t.corrected ? "更正" : t.status}</Status>],
          ["買い手", `${t.buyer_name}（${t.buyer_kind}）`], ["卸売業者", t.wholesaler_name], ["確定者", `${t.confirmed_by_name}、${at(t.confirmed_at)}`],
          ["確定時の数量", `${num(t.qty)} ${t.unit}`], ["確定時の単価", yen(t.unit_price)], ["確定時の金額", yen(t.amount)],
          ...(t.corrected ? ([["訂正後の数量", `${num(t.effective_qty)} ${t.unit}`], ["訂正後の金額", yen(t.effective_amount)]] as [string, string][]) : []),
          ...(t.seri_result_at ? ([["せり結果の時点", at(t.seri_result_at)], ["せりの確認者", t.seri_confirmer]] as [string, string][]) : []),
        ]} />
      </Panel>
      <Panel title="ロットと評価">
        <Facts items={[
          ["ロット", <ScreenLink key="l" href={`/lots/${t.lot_id}`}>{t.lot_code}</ScreenLink>], ["品目", t.item_name], ["荷主", t.shipper_name],
          ["評価結果", evaluation?.result ?? "—"], ["評価者", evaluation?.profiles.display_name ?? "—"],
        ]} />
      </Panel>
      <Panel title={`引渡し　済 ${num(t.delivered_qty)}／残 ${num(t.remaining_qty)} ${t.unit}`} flush><DeliveryList deliveries={deliveries} unit={t.unit} /></Panel>
      <Panel title="訂正（逆仕訳・差額）" flush>
        <Table
          rows={corrections} rowKey={(c) => c.id} empty="訂正はありません"
          columns={[
            { head: "申請", cell: (c) => <ScreenLink href={`/corrections/${c.id}`}>{c.code}</ScreenLink> }, { head: "区分", cell: (c) => c.kind },
            { head: "数量差", right: true, cell: (c) => (c.delta_qty === null ? "—" : signed(c.delta_qty)) },
            { head: "差額", right: true, cell: (c) => (c.delta_amount === null ? "—" : `${signed(c.delta_amount)}円`) },
            { head: "計上日", cell: (c) => (c.adjustment_date ? day(c.adjustment_date) : "—") }, { head: "状態", cell: (c) => <Status>{c.status}</Status> },
          ]}
        />
      </Panel>
      <Panel title="精算">
        <p>
          <ScreenLink href={`/settlement?date=${t.business_date}`}>{day(t.business_date)} の日次照合表</ScreenLink>
          に計上します。完納奨励金の計算は試作版の対象外です。
        </p>
      </Panel>
      <Panel title="変更履歴" flush><History logs={history} /></Panel>
    </Page>
  );
}
