"use client";

import { useParams } from "next/navigation";
import { ScreenLink } from "@/components/screen-link";
import { ButtonLink, Facts, Loading, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { at, day, num, signed, yen } from "@/lib/format";
import type { Evaluation, Lot, LotTrade, Movement } from "@/lib/types";

type Data = { lot: Lot; evaluations: Evaluation[]; movements: Movement[]; trades: LotTrade[] };

export default function LotPage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const { data, error } = useApi<Data>(`/api/lots/${id}`);
  if (!data) return <Page title="ロット詳細・履歴" screen="SCR-13"><Loading error={error} /></Page>;
  const { lot, evaluations, movements, trades } = data;
  const showsTradeDetail = user.canOpen("/trades");
  return (
    <Page
      title={`ロット ${lot.code}`} screen="SCR-13"
      actions={<>
        {user.can("ROLE-JUDGE") && <ButtonLink variant="secondary" href={`/lots/${lot.id}/evaluation`}>{evaluations.length ? "評価を変更" : "評価を登録"}</ButtonLink>}
        {user.can("ROLE-TRADE") && lot.status === "下見済" && <ButtonLink href={`/trades/new?lot=${lot.id}`}>相対取引を登録</ButtonLink>}
      </>}
    >
      <Panel>
        <Facts items={[
          ["状態", <Status key="s">{lot.status}</Status>], ["残数／初期数量", `${num(lot.available_qty)}／${num(lot.initial_qty)} ${lot.unit}`],
          ["業務日", day(lot.business_date)], ["品目", lot.item_name], ["荷主", lot.shipper_name], ["卸売業者", lot.wholesaler_name],
          ["受入証憑番号", lot.evidence_ref], ["受付者", lot.created_by_name], ["受付日時", at(lot.created_at)],
        ]} />
      </Panel>
      <Panel title="数量の増減履歴" flush>
        <Table
          rows={movements} rowKey={(m) => m.id} empty="履歴はありません"
          columns={[
            { head: "日時", cell: (m) => at(m.created_at) }, { head: "区分", cell: (m) => m.kind },
            { head: "取引", cell: (m) => (m.trades ? <ScreenLink href={`/trades/${m.trades.id}`}>{m.trades.code}</ScreenLink> : "—") },
            { head: "増減", right: true, cell: (m) => signed(m.delta) }, { head: "残数", right: true, cell: (m) => num(m.balance) },
            { head: "実行者", cell: (m) => m.profiles.display_name },
          ]}
        />
      </Panel>
      <Panel title="評価の履歴（人による判定）" flush>
        <Table
          rows={evaluations} rowKey={(e) => e.id} empty="評価は未登録です。評価を登録すると取引できます。"
          columns={[
            { head: "日時", cell: (e) => at(e.evaluated_at) }, { head: "評価結果", cell: (e) => e.result },
            { head: "コメント", cell: (e) => e.comment || "—" }, { head: "変更理由", cell: (e) => e.change_reason ?? "—" },
            { head: "記録者", cell: (e) => e.profiles.display_name },
          ]}
        />
      </Panel>
      <Panel title="このロットの取引" flush>
        <Table
          rows={trades} rowKey={(t) => t.id} empty="取引はありません"
          columns={[
            { head: "取引", cell: (t) => <ScreenLink href={`/trades/${t.id}`}>{t.code}</ScreenLink> }, { head: "種別", cell: (t) => t.kind },
            ...(showsTradeDetail ? [{ head: "買い手", cell: (t: LotTrade) => t.buyer_name }] : []),
            { head: "数量", right: true, cell: (t) => num(t.effective_qty) },
            ...(showsTradeDetail ? [{ head: "金額", right: true, cell: (t: LotTrade) => yen(t.effective_amount ?? 0) }] : []),
            { head: "状態", cell: (t) => <Status>{t.status}</Status> },
          ]}
        />
      </Panel>
    </Page>
  );
}
