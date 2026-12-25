import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Result } from "./db";

const DAY = "2026-12-25";
let ctx: Awaited<ReturnType<typeof createDb>>;
let ids: Record<string, number>;
let lot: number;

const rpc = (name: string, args: Record<string, unknown>) => ctx.db.rpc(name, args);
const available = async (id = lot) =>
  (await ctx.db.all<{ available_qty: number }>("select available_qty from lots where id = $1", [id]))[0].available_qty;
const tradeRow = async (id: number) => (await ctx.db.all("select * from v_trades where id = $1", [id]))[0];
const confirm = (over: Record<string, unknown> = {}) =>
  rpc("confirm_trade", { p_actor: ctx.actors.trade, p_kind: "相対", p_lot: lot, p_buyer: ids["N-1"], p_qty: 30, p_unit_price: 1000, ...over });
const deliver = (trade: number, qty: number, over: Record<string, unknown> = {}) =>
  rpc("record_delivery", { p_actor: ctx.actors.delivery, p_trade: trade, p_qty: qty, p_receiver: "受取人", ...over });
const close = (date = DAY) => rpc("close_business_day", { p_actor: ctx.actors.settlement, p_date: date });
const correct = (trade: number, over: Record<string, unknown> = {}) =>
  rpc("submit_correction", {
    p_actor: ctx.actors.settlement, p_trade: trade, p_kind: "差額", p_qty: 30, p_unit_price: 900,
    p_reason: "単価誤り", p_evidence: "E-1", ...over,
  });
const decide = (request: number, decision: string, over: Record<string, unknown> = {}) =>
  rpc("decide_correction", { p_actor: ctx.actors.approver, p_request: request, p_decision: decision, p_comment: "確認", ...over });
const ok = async (p: Promise<Result>) => {
  const r = await p;
  expect(r).toMatchObject({ ok: true });
  return r as Result & { id: number };
};
const refused = async (p: Promise<Result>, message: string) => {
  const r = await p;
  expect(r.ok).toBe(false);
  expect(r.error).toContain(message);
};
const setQualification = (code: string, status: string, to = "2027-12-31") =>
  rpc("save_qualification", {
    p_actor: ctx.actors.admin, p_participant: ids[code], p_reference: "R", p_from: "2026-01-01", p_to: to, p_status: status, p_reason: "試験",
  });

beforeEach(async () => {
  ctx = await createDb();
  await ctx.db.insert("items", [{ code: "F1", name: "真鯛", unit: "kg" }]);
  await ctx.db.insert("business_days", [
    { business_date: DAY, status: "open" },
    { business_date: "2026-12-26", status: "scheduled" },
  ]);
  ids = {};
  for (const [code, kind] of [["W-1", "卸売業者"], ["N-1", "仲卸"], ["B-1", "売買参加者"], ["K-1", "買出人"]]) {
    ids[code] = (await ok(rpc("save_participant", {
      p_actor: ctx.actors.admin, p_id: null, p_code: code, p_name: code, p_kind: kind, p_contact: "", p_note: "",
    }))).id;
    await ok(setQualification(code, "有効"));
  }
  lot = (await ok(rpc("create_lot", {
    p_actor: ctx.actors.intake, p_shipper: "丸", p_wholesaler: ids["W-1"], p_item: "F1", p_qty: 100, p_evidence: "U-1",
  }))).id;
  await ok(rpc("record_evaluation", { p_actor: ctx.actors.judge, p_lot: lot, p_result: "良好", p_comment: "", p_change_reason: null }));
});

afterEach(() => ctx.pg.close());

describe("参加資格 (US-02, US-03)", () => {
  it("keeps 許可 for 仲卸 and 承認 for 売買参加者 apart", async () => {
    const rows = await ctx.db.all("select kind, basis from v_participants order by code");
    expect(rows).toEqual([
      { kind: "売買参加者", basis: "承認" }, { kind: "買出人", basis: "取引地点登録" },
      { kind: "仲卸", basis: "許可" }, { kind: "卸売業者", basis: "市場登録" },
    ]);
    await expect(ctx.pg.query("update qualifications set basis = '承認' where participant_kind = '仲卸'")).rejects.toThrow("basis_matches_kind");
  });

  it.each([["一時停止", "2027-12-31", "一時停止"], ["失効", "2027-12-31", "失効"], ["再審査", "2027-12-31", "再審査"], ["有効", "2026-12-24", "期限切れ"]])(
    "refuses a buyer whose qualification is %s until %s, leaving no trade and a log entry",
    async (status, to, message) => {
      await ok(setQualification("N-1", status, to));
      await refused(confirm(), message);
      expect(await available()).toBe(100);
      expect(await ctx.db.all("select 1 from trades")).toHaveLength(0);
      expect(await ctx.db.all("select 1 from audit_logs where action = '相対取引確定' and not succeeded and participant_code = 'N-1'")).toHaveLength(1);
    },
  );

  it("accepts a qualification on its last valid day", async () => {
    await ok(setQualification("N-1", "有効", DAY));
    await ok(confirm());
  });

  it("refuses when the seller's market registration is suspended", async () => {
    await ok(setQualification("W-1", "一時停止"));
    await refused(confirm(), "市場登録");
  });
});

describe("数量 (US-06, US-07)", () => {
  it("reduces the lot, issues unique codes and never oversells", async () => {
    const a = await ok(confirm({ p_qty: 60 }));
    const b = await ok(confirm({ p_qty: 40, p_buyer: ids["B-1"] }));
    expect(a.code).not.toBe(b.code);
    expect(await available()).toBe(0);
    await refused(confirm({ p_qty: 1 }), "利用可能数量が不足");
    const moves = await ctx.db.all("select kind, delta, balance from lot_movements order by id");
    expect(moves).toEqual([
      { kind: "受付", delta: 100, balance: 100 }, { kind: "売買", delta: -60, balance: 40 }, { kind: "売買", delta: -40, balance: 0 },
    ]);
  });

  it.each([0, -1, null])("refuses quantity %s", async (qty) => refused(confirm({ p_qty: qty }), "数量"));

  it("refuses a lot nobody has evaluated", async () => {
    const raw = await ok(rpc("create_lot", {
      p_actor: ctx.actors.intake, p_shipper: "丸", p_wholesaler: ids["W-1"], p_item: "F1", p_qty: 10, p_evidence: "U-2",
    }));
    await refused(confirm({ p_lot: raw.id, p_qty: 5 }), "下見");
  });

  it("requires a reason to change the evaluation of a traded lot", async () => {
    await ok(confirm());
    const evaluate = (reason: string | null) =>
      rpc("record_evaluation", { p_actor: ctx.actors.judge, p_lot: lot, p_result: "普通", p_comment: "", p_change_reason: reason });
    await refused(evaluate(null), "変更理由");
    await ok(evaluate("再確認"));
    expect(await ctx.db.all("select 1 from audit_logs where action = '評価変更' and before_value->>'result' = '良好' and reason = '再確認'")).toHaveLength(1);
  });
});

describe("せり (US-09)", () => {
  it("refuses a missing trade kind with a reason", async () => refused(confirm({ p_kind: null }), "取引種別"));

  it("needs the result time and confirmer, then appears in the daily sheet", async () => {
    await refused(confirm({ p_kind: "せり" }), "確認者");
    await ok(confirm({ p_kind: "せり", p_seri_result_at: "2026-12-25T05:00:00+09:00", p_seri_confirmer: "進行役" }));
    expect(await ctx.db.all("select kind, qty from reconciliation($1)", [DAY])).toEqual([{ kind: "せり", qty: 30 }]);
  });
});

describe("取消 (US-08)", () => {
  it("requires a reason and restores the quantity once", async () => {
    const t = await ok(confirm());
    const cancel = (reason: string) => rpc("cancel_trade", { p_actor: ctx.actors.trade, p_trade: t.id, p_reason: reason });
    await refused(cancel(" "), "取消理由");
    await ok(cancel("入力誤り"));
    expect(await available()).toBe(100);
    await refused(cancel("再度"), "取消済み");
    expect(await available()).toBe(100);
    expect(await ctx.db.all("select 1 from reconciliation($1)", [DAY])).toHaveLength(0);
  });

  it("is refused after the day is locked or goods were delivered", async () => {
    const t = await ok(confirm());
    const cancel = () => rpc("cancel_trade", { p_actor: ctx.actors.trade, p_trade: t.id, p_reason: "誤り" });
    await ok(deliver(t.id, 10));
    await refused(cancel(), "引渡し記録");
    await refused(correct(t.id, { p_kind: null }), "訂正区分");
    const u = await ok(confirm());
    await ok(close());
    await refused(rpc("cancel_trade", { p_actor: ctx.actors.trade, p_trade: u.id, p_reason: "誤り" }), "訂正申請");
  });
});

describe("引渡し (US-11, US-12)", () => {
  it("accumulates split deliveries and completes only at the exact quantity", async () => {
    const t = await ok(confirm());
    expect(await tradeRow(t.id)).toMatchObject({ delivery_status: "待機中", remaining_qty: 30 });
    await ok(deliver(t.id, 10));
    expect(await tradeRow(t.id)).toMatchObject({ delivery_status: "引渡し中", delivered_qty: 10, remaining_qty: 20 });
    await refused(deliver(t.id, 21), "残数");
    await ok(deliver(t.id, 20));
    expect(await tradeRow(t.id)).toMatchObject({ delivery_status: "完了", remaining_qty: 0 });
  });

  it("keeps an exception open until an approver other than the recorder confirms it", async () => {
    const t = await ok(confirm());
    await refused(deliver(t.id, 5, { p_exception_kind: "不足" }), "理由");
    const e = await ok(deliver(t.id, 5, { p_exception_kind: "不足", p_exception_reason: "5kg不足" }));
    expect(await tradeRow(t.id)).toMatchObject({ delivery_status: "例外", delivered_qty: 0 });
    const check = (actor: string) => rpc("confirm_delivery_exception", { p_actor: actor, p_delivery: e.id, p_comment: "確認済み" });
    await refused(check(ctx.actors.delivery), "権限");
    await ok(check(ctx.actors.approver));
    expect(await tradeRow(t.id)).toMatchObject({ delivery_status: "待機中" });
  });
});

describe("締めと訂正 (US-14, US-15)", () => {
  it("opens the next day and blocks direct edits of a locked day, even in SQL", async () => {
    const t = await ok(confirm());
    expect(await ok(close())).toMatchObject({ next_business_date: "2026-12-26" });
    await refused(close(), "受付中の業務日ではありません");
    await expect(ctx.pg.query("update trades set qty = 1 where id = $1", [t.id])).rejects.toThrow("ロック済み");
    await expect(ctx.pg.query("delete from trades where id = $1", [t.id])).rejects.toThrow("ロック済み");
    expect(await ok(confirm())).toMatchObject({ code: "A-20261226-0001" });
  });

  it("leaves the original and the closed sheet alone, posting a delta on the open day", async () => {
    const t = await ok(confirm());
    await ok(close());
    const before = await ctx.db.all("select * from reconciliation($1)", [DAY]);
    const request = await ok(correct(t.id, { p_qty: 25 }));
    expect(await tradeRow(t.id)).toMatchObject({ effective_qty: 30, corrected: false });
    await ok(decide(request.id, "承認"));
    expect(await tradeRow(t.id)).toMatchObject({ qty: 30, amount: 30000, effective_qty: 25, effective_amount: 22500, corrected: true });
    expect(await ctx.db.all("select delta_qty, delta_amount, business_date::text from trade_adjustments")).toEqual([
      { delta_qty: -5, delta_amount: -7500, business_date: "2026-12-26" },
    ]);
    expect(await available()).toBe(75);
    expect(await ctx.db.all("select * from reconciliation($1)", [DAY])).toEqual(before);
  });

  it("reverses a trade in full", async () => {
    const t = await ok(confirm());
    await ok(close());
    const request = await ok(correct(t.id, { p_kind: "逆仕訳" }));
    await ok(decide(request.id, "承認"));
    expect(await tradeRow(t.id)).toMatchObject({ effective_qty: 0, effective_amount: 0, delivery_status: "対象外" });
    expect(await available()).toBe(100);
  });

  it("computes a second correction from the corrected figures", async () => {
    const t = await ok(confirm());
    await ok(close());
    await ok(decide((await ok(correct(t.id))).id, "承認"));
    await ok(decide((await ok(correct(t.id, { p_qty: 20, p_unit_price: 1000 }))).id, "承認"));
    expect(await tradeRow(t.id)).toMatchObject({ effective_qty: 20, effective_amount: 20000 });
  });

  it("does not let the requester approve, nor anyone approve below the delivered quantity", async () => {
    await ctx.pg.query("insert into profile_roles values ($1, 'APPROVER')", [ctx.actors.settlement]);
    const t = await ok(confirm());
    await ok(deliver(t.id, 20));
    const request = await ok(correct(t.id, { p_qty: 10 }));
    await refused(decide(request.id, "承認", { p_actor: ctx.actors.settlement }), "申請者本人");
    await refused(decide(request.id, "承認"), "引渡済数量");
    await refused(correct(t.id), "処理中");
    await refused(rpc("decide_correction", { p_actor: ctx.actors.approver, p_request: request.id, p_decision: null, p_comment: "" }), "処理結果");
    await refused(decide(request.id, "却下", { p_comment: "" }), "コメント");
    await ok(decide(request.id, "却下"));
    await ok(correct(t.id));
  });

  it("returns a request for more information and accepts the resubmission", async () => {
    const t = await ok(confirm());
    const request = await ok(correct(t.id));
    await ok(decide(request.id, "追加情報要求"));
    await refused(correct(t.id, { p_request: request.id, p_actor: ctx.actors.trade }), "申請者本人");
    await ok(correct(t.id, { p_request: request.id, p_evidence: "E-2" }));
    await ok(decide(request.id, "承認"));
  });
});

describe("権限・監査 (US-01, US-21)", () => {
  it("refuses every write from a suspended account and from the wrong role", async () => {
    await refused(confirm({ p_actor: ctx.actors.suspended }), "権限");
    await refused(confirm({ p_actor: ctx.actors.intake }), "権限");
    await refused(rpc("close_business_day", { p_actor: ctx.actors.trade, p_date: DAY }), "権限");
    expect(await ctx.db.all("select 1 from audit_logs where not succeeded")).toHaveLength(3);
  });

  it("records role changes with before and after, and never on oneself", async () => {
    const save = (profile: string, roles: string[], status = "active") =>
      rpc("save_account", { p_actor: ctx.actors.admin, p_profile: profile, p_roles: roles, p_status: status, p_reason: "異動" });
    await refused(save(ctx.actors.admin, []), "自分自身");
    await ok(save(ctx.actors.trade, ["ROLE-JUDGE"], "suspended"));
    const [log] = await ctx.db.all("select before_value, after_value from audit_logs where action = '権限変更' and succeeded");
    expect(log).toEqual({ before_value: { status: "active", roles: ["ROLE-TRADE"] }, after_value: { status: "suspended", roles: ["ROLE-JUDGE"] } });
  });

  it("refuses and logs a non-admin before revealing whether an account exists", async () => {
    const missing = "00000000-0000-0000-0000-000000000999";
    await refused(rpc("save_account", { p_actor: ctx.actors.trade, p_profile: missing, p_roles: [], p_status: "active", p_reason: "x" }), "権限がありません");
    const logs = await ctx.db.all("select entity_code from audit_logs where action = '権限変更' and not succeeded");
    expect(logs).toEqual([{ entity_code: missing }]);
  });

  it("cannot edit or delete the log", async () => {
    await expect(ctx.pg.query("update audit_logs set reason = 'x'")).rejects.toThrow("変更・削除できません");
    await expect(ctx.pg.query("delete from audit_logs")).rejects.toThrow("変更・削除できません");
  });

  it("locks a login after five failures and clears on success", async () => {
    const locked = async () => (await ctx.db.all<{ l: boolean }>("select login_locked('Trade@example.com') as l"))[0].l;
    const attempt = (succeeded: boolean) => ctx.pg.query("select record_login('trade@example.com', $1)", [succeeded]);
    for (let i = 0; i < 4; i++) await attempt(false);
    expect(await locked()).toBe(false);
    await attempt(false);
    expect(await locked()).toBe(true);
    await attempt(true);
    expect(await locked()).toBe(false);
  });

  it("gives browsers no direct access to tables or functions", async () => {
    const [grants] = await ctx.db.all<{ tables: number; functions: number }>(`
      select (select count(*)::int from information_schema.role_table_grants where grantee in ('anon', 'authenticated', 'PUBLIC') and table_schema = 'public') as tables,
        (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
          and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) as functions`);
    expect(grants).toEqual({ tables: 0, functions: 0 });
  });
});
