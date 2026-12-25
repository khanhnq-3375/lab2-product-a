import { at } from "@/lib/format";
import type { AuditLog } from "@/lib/types";
import { Status, Table, type Column } from "./ui";

const HIDDEN = new Set(["id", "updated_at", "created_at"]);
const show = (value: unknown) => (value === null || value === undefined || value === "" ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value));

export function Changes({ log }: { log: AuditLog }) {
  const before = log.before_value ?? {};
  const after = log.after_value ?? {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (k) => !HIDDEN.has(k) && show(before[k]) !== show(after[k]),
  );
  if (keys.length === 0) return <span className="text-muted">—</span>;
  return (
    <details>
      <summary className="cursor-pointer text-sea">{keys.length}項目</summary>
      <ul className="mt-1 space-y-1 text-sm break-all">
        {keys.map((k) => (
          <li key={k}><span className="text-muted">{k}：</span>{show(before[k])} → <b>{show(after[k])}</b></li>
        ))}
      </ul>
    </details>
  );
}

const BASE: Column<AuditLog>[] = [
  { head: "日時", cell: (l) => <span className="whitespace-nowrap">{at(l.occurred_at)}</span> },
  { head: "実行者", cell: (l) => l.actor_name },
  { head: "操作", cell: (l) => l.action },
  { head: "結果", cell: (l) => <Status>{l.succeeded ? "成功" : "拒否"}</Status> },
];
const DETAIL: Column<AuditLog>[] = [
  { head: "変更前 → 変更後", cell: (l) => <Changes log={l} /> },
  { head: "理由", cell: (l) => l.reason ?? "—" },
];

export function History({ logs, extra = [] }: { logs: AuditLog[]; extra?: Column<AuditLog>[] }) {
  return <Table columns={[...BASE, ...extra, ...DETAIL]} rows={logs} rowKey={(l) => l.id} empty="該当する履歴はありません" />;
}
