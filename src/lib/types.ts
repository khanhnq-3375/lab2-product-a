import type { Role } from "./roles";

export type Lot = {
  id: number; code: string; business_date: string; shipper_name: string; wholesaler_id: number; wholesaler_code: string;
  wholesaler_name: string; item_name: string; unit: string; initial_qty: number; available_qty: number; evidence_ref: string;
  created_by_name: string; created_at: string; evaluation_result: string | null; status: string;
};

export type Trade = {
  id: number; code: string; kind: "相対" | "せり"; lot_id: number; lot_code: string; shipper_name: string; item_name: string; unit: string;
  buyer_id: number; buyer_code: string; buyer_name: string; buyer_kind: string; wholesaler_name: string;
  qty: number; unit_price: number; amount: number; business_date: string; status: "確定" | "取消"; day_closed: boolean;
  confirmed_by_name: string; confirmed_at: string; seri_result_at: string | null; seri_confirmer: string | null;
  cancelled_by_name: string | null; cancelled_at: string | null; cancel_reason: string | null;
  effective_qty: number; effective_amount: number; corrected: boolean; delivered_qty: number; remaining_qty: number;
  open_exceptions: number; last_delivery_at: string | null; delivery_status: string;
};

export type Delivery = {
  id: number; qty: number; receiver_name: string; business_date: string; exception_kind: string | null; exception_qty: number | null;
  exception_reason: string | null; exception_confirmed_at: string | null; exception_comment: string | null; recorded_at: string;
  recorder: { display_name: string }; confirmer: { display_name: string } | null;
};

export type Correction = {
  id: number; code: string; trade_id: number; trade_code: string; kind: "逆仕訳" | "差額"; business_date: string; status: string;
  requested_qty: number; requested_unit_price: number; reason: string; evidence_ref: string; requested_by: string;
  requested_by_name: string; requested_at: string; decided_by_name: string | null; decided_at: string | null; decision_comment: string | null;
  original_qty: number; original_unit_price: number; original_amount: number; effective_qty: number; effective_amount: number;
  delivered_qty: number; item_name: string; unit: string; lot_code: string; buyer_code: string; buyer_name: string; day_closed: boolean;
  delta_qty: number | null; delta_amount: number | null; adjustment_date: string | null;
};

export type Participant = {
  id: number; code: string; name: string; kind: string; contact: string; note: string; basis: string | null; reference_no: string | null;
  valid_from: string | null; valid_to: string | null; qualification_status: string | null; days_left: number | null; qualification_error: string | null;
};

export type ParticipantRow = Omit<Participant, "contact" | "note" | "reference_no" | "valid_from">;

/** The buyer and amount are present only for users who may open the trade list. */
export type LotTrade = Pick<Trade, "id" | "code" | "kind" | "effective_qty" | "status"> & Partial<Pick<Trade, "buyer_name" | "effective_amount">>;

export type AuditLog = {
  id: number; occurred_at: string; actor_name: string; action: string; succeeded: boolean; entity: string; entity_code: string;
  trade_code: string | null; business_date: string | null; participant_code: string | null;
  before_value: Record<string, unknown> | null; after_value: Record<string, unknown> | null; reason: string | null;
};

export type Account = {
  id: string; email: string; display_name: string; status: "active" | "suspended"; profile_roles: { role_code: Role }[];
};

export type LotOptions = {
  business_date: string;
  items: { code: string; name: string; unit: string }[];
  wholesalers: { id: number; name: string }[];
};

export type Options = {
  business_date: string;
  participants: { id: number; code: string; name: string; kind: string; basis: string | null; valid_to: string | null; qualification_error: string | null }[];
  lots: { id: number; code: string; business_date: string; item_name: string; unit: string; available_qty: number; evaluation_result: string | null }[];
};

export type Evaluation = {
  id: number; result: string; comment: string; change_reason: string | null; evaluated_at: string; profiles: { display_name: string };
};

export type Movement = {
  id: number; kind: string; delta: number; balance: number; created_at: string;
  profiles: { display_name: string }; trades: { id: number; code: string } | null;
};

export type SheetRow = {
  trade_id: number; trade_code: string; kind: Trade["kind"]; lot_code: string; item_name: string; unit: string; buyer_code: string; buyer_name: string;
  qty: number; delivered_qty: number; remaining_qty: number; open_exceptions: number; amount: number; has_difference: boolean;
};

export type Settlement = {
  business_date: string; current_date: string; sheet: SheetRow[]; pending_corrections: number;
  adjustments: {
    id: number; kind: string; delta_qty: number; delta_amount: number;
    trades: { id: number; code: string; business_date: string }; correction_requests: { id: number; code: string; reason: string };
  }[];
  days: { business_date: string; status: "open" | "closed"; closed_at: string | null; profiles: { display_name: string } | null }[];
};
