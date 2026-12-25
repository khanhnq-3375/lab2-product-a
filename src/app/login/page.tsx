"use client";

import { Button, Feedback, Field } from "@/components/ui";
import { enter, send, useSubmit } from "@/lib/client";

export default function LoginPage() {
  const { busy, error, submit } = useSubmit();
  return (
    <main className="grid min-h-screen place-items-center bg-deep px-4 py-10">
      <form
        className="w-full max-w-sm space-y-5 rounded-lg bg-panel p-7"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          submit(async () => {
            await send("/api/auth/login", "POST", Object.fromEntries(form));
            enter("/");
          });
        }}
      >
        <h1 className="text-xl font-bold">
          桜水産市場
          <span className="block text-sm font-normal text-muted">業務支援システム（試作版）</span>
        </h1>
        <Field label="ID（メールアドレス）"><input className="control" name="email" type="email" autoComplete="username" required autoFocus /></Field>
        <Field label="パスワード"><input className="control" name="password" type="password" autoComplete="current-password" required /></Field>
        <Feedback error={error} />
        <div className="grid"><Button type="submit" disabled={busy}>{busy ? "確認中…" : "ログイン"}</Button></div>
        <p className="text-xs text-muted">SCR-01　社内ユーザー専用。5回失敗すると10分間ロックされます。</p>
      </form>
    </main>
  );
}
