"use client";

import { ParticipantForm } from "@/components/participant-form";
import { Page, Panel } from "@/components/ui";

export default function NewParticipantPage() {
  return (
    <Page title="参加者登録" screen="SCR-07">
      <Panel><ParticipantForm /></Panel>
    </Page>
  );
}
