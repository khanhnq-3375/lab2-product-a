"use client";

import { useParams } from "next/navigation";
import { CorrectionForm } from "@/components/correction-form";
import { History } from "@/components/history";
import { ScreenLink } from "@/components/screen-link";
import { Button, Facts, Feedback, Field, Loading, Message, Page, Panel, Status, Table } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { send, useApi, useSubmit } from "@/lib/client";
import { at, day, num, signed, yen } from "@/lib/format";
import type { AuditLog, Correction } from "@/lib/types";

export default function CorrectionPage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const { data, error, reload } = useApi<{ correction: Correction; history: AuditLog[] }>(`/api/corrections/${id}`);
  const form = useSubmit();
  if (!data) return <Page title="訂正承認・差額確認" screen="SCR-33"><Loading error={error} /></Page>;
  const { correction: c, history } = data;
  const posted = c.delta_qty !== null && c.delta_amount !== null;
  const beforeQty = posted ? c.requested_qty - c.delta_qty! : c.effective_qty;
  const beforeAmount = posted ? c.requested_qty * c.requested_unit_price - c.delta_amount! : c.effective_amount;
  const afterAmount = c.requested_qty * c.requested_unit_price;
  const own = c.requested_by === user.id;

  return (
    <Page title={`訂正申請 ${c.code}`} screen="SCR-33">
      <Panel>
        <Facts items={[
          ["状態", <Status key="s">{c.status}</Status>], ["対象取引", <ScreenLink key="t" href={`/trades/${c.trade_id}`}>{c.trade_code}</ScreenLink>],
          ["業務日", `${day(c.business_date)}（${c.day_closed ? "ロック済み" : "受付中"}）`], ["訂正区分", c.kind], ["修正理由", c.reason], ["添付証拠の番号", c.evidence_ref],
          ["申請者", `${c.requested_by_name}、${at(c.requested_at)}`],
          ...(c.decided_by_name && c.decided_at ? ([["処理者", `${c.decided_by_name}、${at(c.decided_at)}`], ["処理コメント", c.decision_comment ?? "—"]] as [string, string][]) : []),
        ]} />
      </Panel>
      <Panel title={posted ? `計上した${c.kind}（計上日 ${day(c.adjustment_date!)}）` : `承認すると計上される${c.kind}`} flush>
        <Table
          rows={[
            { label: "確定時の元記録（変更しません）", qty: num(c.original_qty), amount: yen(c.original_amount) },
            { label: "訂正前", qty: num(beforeQty), amount: yen(beforeAmount) },
            { label: "訂正後", qty: num(c.requested_qty), amount: yen(afterAmount) },
            { label: "差額", qty: signed(c.requested_qty - beforeQty), amount: `${signed(afterAmount - beforeAmount)}円` },
          ]}
          rowKey={(r) => r.label} empty=""
          columns={[
            { head: "項目", cell: (r) => (r.label === "差額" ? <b>{r.label}</b> : r.label) },
            { head: `数量（${c.unit}）`, right: true, cell: (r) => r.qty }, { head: "金額", right: true, cell: (r) => <b>{r.amount}</b> },
          ]}
        />
      </Panel>
      {c.status === "申請中" && (user.can("APPROVER") && !own ? (
        <Panel title="承認者の処理">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const decision = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
              const comment = new FormData(e.currentTarget).get("comment");
              form.submit(async () => {
                await send(`/api/corrections/${id}/decision`, "POST", { decision, comment });
                reload();
              });
            }}
          >
            <Field label="コメント" hint="却下と追加情報要求では必須です。"><textarea className="control" name="comment" /></Field>
            <Feedback error={form.error} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" value="承認" disabled={form.busy}>承認する</Button>
              <Button type="submit" value="追加情報要求" variant="secondary" disabled={form.busy}>追加情報を求める</Button>
              <Button type="submit" value="却下" variant="danger" disabled={form.busy}>却下する</Button>
            </div>
          </form>
        </Panel>
      ) : <Message tone="info">{own ? "申請者本人は承認できません。別の承認者の処理を待っています。" : "承認者の処理を待っています。"}</Message>)}
      {c.status === "追加情報要求" && (own ? (
        <Panel title="内容を補って再申請">
          <CorrectionForm tradeId={c.trade_id} qty={c.effective_qty} unitPrice={c.original_unit_price} unit={c.unit} request={c} onDone={reload} />
        </Panel>
      ) : <Message tone="info">申請者による再申請を待っています。</Message>)}
      <Panel title="処理履歴" flush><History logs={history} /></Panel>
    </Page>
  );
}
