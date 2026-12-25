import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function Page({ title, screen, actions, children }: { title: string; screen?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {title}
          {screen && <span className="ml-3 align-middle text-xs font-normal text-muted">{screen}</span>}
        </h1>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Panel({ title, children, flush }: { title?: string; children: ReactNode; flush?: boolean }) {
  return (
    <section className="panel overflow-hidden">
      {title && <h2 className="border-b border-line px-4 py-3 font-bold">{title}</h2>}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

const BUTTON = {
  primary: "bg-sea text-white hover:bg-sea-dark",
  secondary: "border border-[#8ea1ab] bg-white hover:bg-ground",
  danger: "bg-bad text-white hover:brightness-90",
};
const buttonClass = (variant: keyof typeof BUTTON) =>
  `inline-flex min-h-11 items-center justify-center rounded-md px-5 font-bold disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON[variant]}`;

export function Button({ variant = "primary", type = "button", ...props }: ComponentProps<"button"> & { variant?: keyof typeof BUTTON }) {
  return <button type={type} className={buttonClass(variant)} {...props} />;
}

export function ButtonLink({ variant = "primary", ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof BUTTON }) {
  return <Link className={buttonClass(variant)} {...props} />;
}

const TONES = {
  ok: "bg-[#e0f2e7] text-ok",
  warn: "bg-[#fdf0d5] text-warn",
  bad: "bg-[#fbe5e2] text-bad",
  info: "bg-[#dceef2] text-sea-dark",
  plain: "bg-[#e7edf0] text-muted",
};
const STATUS_TONE: Record<string, keyof typeof TONES> = {
  有効: "ok", 完了: "ok", 承認: "ok", 引渡し完了: "ok", 利用中: "ok", 成功: "ok", 受付中: "ok",
  待機中: "warn", 申請中: "warn", 追加情報要求: "warn", 再審査: "warn", 一時停止: "warn", 受付: "warn", 期限間近: "warn",
  例外: "bad", 失効: "bad", 期限切れ: "bad", 取消: "bad", 却下: "bad", 停止中: "bad", 拒否: "bad", 差異: "bad", 未登録: "bad", 未確認: "bad",
  引渡し中: "info", 下見済: "info", 確定: "info", 更正: "info",
};

export function Status({ children }: { children: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-bold whitespace-nowrap ${TONES[STATUS_TONE[children] ?? "plain"]}`}>{children}</span>;
}

export function Message({ tone, children }: { tone: "ok" | "bad" | "warn" | "info"; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`rounded-md px-4 py-3 font-medium ${TONES[tone]}`}>
      {children}
    </div>
  );
}

export function Loading({ error }: { error: string | null }) {
  return error ? <Message tone="bad">{error}</Message> : <p className="py-10 text-center text-muted" role="status">読み込み中…</p>;
}

export function Feedback({ error, notice }: { error: string | null; notice?: ReactNode }) {
  if (error) return <Message tone="bad">{error}</Message>;
  return notice ? <Message tone="ok">{notice}</Message> : null;
}

export function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold">
        {label}
        {required && <span className="ml-2 text-xs text-bad">必須</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm text-muted">{term}</dt>
          <dd className="font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type Column<T> = { head: string; cell: (row: T) => ReactNode; right?: boolean };

export function Table<T>({ columns, rows, rowKey, empty, highlight }: {
  columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string | number; empty: string; highlight?: (row: T) => boolean;
}) {
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="bg-ground text-sm text-muted">
          <tr>
            {columns.map((c) => (
              <th key={c.head} scope="col" className={`px-3 py-2 font-medium whitespace-nowrap ${c.right ? "text-right" : ""}`}>{c.head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className={`border-t border-line ${highlight?.(row) ? "bg-[#fdf6f4]" : ""}`}>
              {columns.map((c) => (
                <td key={c.head} className={`px-3 py-2.5 ${c.right ? "text-right whitespace-nowrap tabular-nums" : ""}`}>{c.cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
