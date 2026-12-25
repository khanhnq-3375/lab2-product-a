"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CorrectionForm } from "@/components/correction-form";
import { Facts, Loading, Message, Page, Panel } from "@/components/ui";
import { useUser } from "@/components/user-context";
import { useApi } from "@/lib/client";
import { day, num, yen } from "@/lib/format";
import type { Correction, Trade } from "@/lib/types";

export default function NewCorrectionPage() {
  const tradeId = Number(useSearchParams().get("trade"));
  const user = useUser();
  return (
    <Page title="訂正申請登録" screen="SCR-32">
      {!tradeId ? (
        <Message tone="info">対象の取引を<Link className="link mx-1" href="/trades">取引一覧</Link>から選び、「訂正を申請」を押してください。</Message>
      ) : user.can("ROLE-TRADE", "ROLE-SETTLEMENT") ? <Content tradeId={tradeId} /> : (
        <Message tone="warn">訂正を申請できるのは取引、または照合・締めの役割のみです。</Message>
      )}
    </Page>
  );
}

function Content({ tradeId }: { tradeId: number }) {
  const router = useRouter();
  const user = useUser();
  const { data, error } = useApi<{ trade: Trade; corrections: Correction[] }>(`/api/trades/${tradeId}`);
  if (!data) return <Loading error={error} />;
  const { trade: t, corrections } = data;
  const price = corrections.findLast((c) => c.status === "承認")?.requested_unit_price || t.unit_price;
  return <>
    <Panel title="対象の取引">
      <Facts items={[
        ["取引コード", t.code], ["業務日", day(t.business_date)], ["買い手", t.buyer_name], ["品目", t.item_name],
        ["現在の数量", `${num(t.effective_qty)} ${t.unit}`], ["現在の金額", yen(t.effective_amount)], ["申請者", user.name],
      ]} />
    </Panel>
    <Panel title="訂正の内容">
      <CorrectionForm tradeId={t.id} qty={t.effective_qty} unitPrice={price} unit={t.unit} onDone={(id) => router.push(`/corrections/${id}`)} />
    </Panel>
  </>;
}
