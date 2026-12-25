"use client";

import { ParticipantForm } from "@/components/participant-form";
import { Message, Page, Panel } from "@/components/ui";
import { useUser } from "@/components/user-context";

export default function NewParticipantPage() {
  const user = useUser();
  return (
    <Page title="参加者登録" screen="SCR-07">
      {user.can("ROLE-SYS-ADMIN") ? <Panel><ParticipantForm /></Panel> : <Message tone="warn">参加者を登録できるのはシステム管理の役割のみです。</Message>}
    </Page>
  );
}
