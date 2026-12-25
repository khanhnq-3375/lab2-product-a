import { at, day, num } from "@/lib/format";
import type { Delivery } from "@/lib/types";
import { Status, Table } from "./ui";

export function DeliveryList({ deliveries, unit }: { deliveries: Delivery[]; unit: string }) {
  return (
    <Table
      rows={deliveries} rowKey={(d) => d.id} empty="引渡し記録はありません"
      columns={[
        { head: "日時", cell: (d) => at(d.recorded_at) },
        { head: "業務日", cell: (d) => day(d.business_date) },
        { head: "区分", cell: (d) => (d.exception_kind ? `例外：${d.exception_kind}` : "引渡し") },
        { head: "数量", right: true, cell: (d) => `${num(d.exception_qty ?? d.qty)} ${unit}` },
        { head: "確認者", cell: (d) => d.receiver_name },
        { head: "記録者", cell: (d) => d.recorder.display_name },
        { head: "例外の理由", cell: (d) => d.exception_reason ?? "—" },
        {
          head: "例外の確認",
          cell: (d) => (!d.exception_kind ? "—" : d.confirmer ? `${d.confirmer.display_name}：${d.exception_comment}` : <Status>未確認</Status>),
        },
      ]}
    />
  );
}
