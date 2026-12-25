"use client";

import { useRouter } from "next/navigation";
import { send, useSubmit } from "@/lib/client";
import { BASIS, KINDS } from "@/lib/participants";
import type { Participant } from "@/lib/types";
import { Button, Feedback, Field } from "./ui";

export function ParticipantForm({ participant, onSaved }: { participant?: Participant; onSaved?: () => void }) {
  const router = useRouter();
  const form = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        form.submit(async () => {
          if (participant) {
            await send(`/api/participants/${participant.id}`, "PUT", body);
            onSaved?.();
            return "保存しました";
          }
          const { id } = await send<{ id: number }>("/api/participants", "POST", body);
          router.push(`/participants/${id}/qualification`);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="参加者コード" required={!participant}>
          <input className="control" name="code" defaultValue={participant?.code} disabled={!!participant} required />
        </Field>
        <Field label="種別" required={!participant} hint="種別により参加根拠が決まります。登録後は変更できません。">
          <select className="control" name="kind" defaultValue={participant?.kind ?? ""} disabled={!!participant} required>
            <option value="" disabled>選択してください</option>
            {KINDS.map((k) => <option key={k} value={k}>{k}（{BASIS[k]}）</option>)}
          </select>
        </Field>
        <Field label="名称" required><input className="control" name="name" defaultValue={participant?.name} required /></Field>
        <Field label="連絡先"><input className="control" name="contact" defaultValue={participant?.contact} /></Field>
      </div>
      <Field label="備考"><textarea className="control" name="note" defaultValue={participant?.note} /></Field>
      <Feedback {...form} />
      <Button type="submit" disabled={form.busy}>{participant ? "保存" : "登録して参加資格へ進む"}</Button>
    </form>
  );
}
