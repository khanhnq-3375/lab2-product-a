"use client";

import { useParams } from "next/navigation";
import { History } from "@/components/history";
import { ParticipantForm } from "@/components/participant-form";
import { ButtonLink, Facts, Loading, Message, Page, Panel, Status } from "@/components/ui";
import { useApi } from "@/lib/client";
import { day } from "@/lib/format";
import { qualificationLabel } from "@/lib/participants";
import type { AuditLog, Participant } from "@/lib/types";

export default function ParticipantPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<{ participant: Participant; history: AuditLog[] }>(`/api/participants/${id}`);
  if (!data) return <Page title="参加者詳細" screen="SCR-07"><Loading error={error} /></Page>;
  const { participant: p, history } = data;
  return (
    <Page title={p.name} screen="SCR-07" actions={<ButtonLink variant="secondary" href={`/participants/${p.id}/qualification`}>参加資格を見る</ButtonLink>}>
      {p.qualification_error && <Message tone="bad">現在の業務日では取引できません。{p.qualification_error}</Message>}
      <Panel title="参加資格">
        <Facts items={[
          ["種別", p.kind], ["参加根拠", p.basis ?? "—"], ["状態", <Status key="s">{qualificationLabel(p)}</Status>],
          ["発効日", p.valid_from ? day(p.valid_from) : "—"], ["失効日", p.valid_to ? day(p.valid_to) : "—"], ["番号", p.reference_no || "—"],
        ]} />
      </Panel>
      <Panel title="基本情報">
        <ParticipantForm participant={p} onSaved={reload} />
      </Panel>
      <Panel title="変更履歴" flush><History logs={history} /></Panel>
    </Page>
  );
}
