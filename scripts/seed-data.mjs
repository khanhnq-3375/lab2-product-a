export const CLOSED_DAYS = ["2026-12-22", "2026-12-23", "2026-12-24"];
export const OPEN_DAY = "2026-12-25";
const LAST_SCHEDULED_DAY = "2027-06-30";

export const ACCOUNTS = [
  { key: "demo", email: "demo@example.com", name: "デモ 全業務", roles: ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE", "ROLE-DELIVERY", "ROLE-SETTLEMENT"] },
  { key: "approver", email: "approver@example.com", name: "承認 花子", roles: ["APPROVER"] },
  { key: "admin", email: "admin@example.com", name: "管理 太郎", roles: ["ROLE-SYS-ADMIN"] },
  { key: "auditor", email: "auditor@example.com", name: "監査 次郎", roles: ["AUDITOR"] },
  { key: "intake", email: "intake@example.com", name: "受付 一郎", roles: ["ROLE-INTAKE"] },
  { key: "judge", email: "judge@example.com", name: "目利 三郎", roles: ["ROLE-JUDGE"] },
  { key: "trade", email: "trade@example.com", name: "取引 四郎", roles: ["ROLE-TRADE"] },
  { key: "delivery", email: "delivery@example.com", name: "引渡 五郎", roles: ["ROLE-DELIVERY"] },
  { key: "settlement", email: "settlement@example.com", name: "照合 六子", roles: ["ROLE-SETTLEMENT"] },
  { key: "suspended", email: "suspended@example.com", name: "停止 七子", roles: ["ROLE-TRADE"], status: "suspended" },
];

const ITEMS = [
  ["F001", "本まぐろ", "kg", 6800],
  ["F002", "真鯛", "kg", 2100],
  ["F003", "ぶり", "kg", 1400],
  ["F004", "さば", "kg", 520],
  ["F005", "するめいか", "kg", 980],
  ["F006", "ほたて貝", "kg", 1650],
  ["F007", "ずわいがに", "kg", 5200],
  ["F008", "あじ", "kg", 760],
];

const PARTICIPANTS = [
  ["W-001", "青波水産卸", "卸売業者", "2026-04-01", "2027-09-30", "有効"],
  ["W-002", "北湾魚類卸", "卸売業者", "2026-04-01", "2027-09-30", "有効"],
  ["N-001", "仲卸 まるさ", "仲卸", "2026-04-01", "2027-09-30", "有効"],
  ["N-002", "仲卸 みなと屋", "仲卸", "2026-04-01", "2027-09-30", "有効"],
  ["N-003", "仲卸 かねよし", "仲卸", "2026-01-15", "2027-01-14", "有効"],
  ["N-004", "仲卸 やまと", "仲卸", "2025-12-01", "2026-11-30", "有効"],
  ["B-001", "鮮魚スーパー汐見", "売買参加者", "2026-04-01", "2027-09-30", "有効"],
  ["B-002", "割烹はまゆう", "売買参加者", "2026-04-01", "2027-09-30", "有効"],
  ["B-003", "桜浜食品加工", "売買参加者", "2026-04-01", "2027-09-30", "一時停止"],
  ["B-004", "寿司処いそべ", "売買参加者", "2026-01-05", "2027-01-04", "有効"],
  ["K-001", "魚政商店", "買出人", "2026-04-01", "2027-09-30", "有効"],
  ["K-002", "浜田鮮魚店", "買出人", "2026-04-01", "2027-09-30", "有効"],
  ["K-003", "小川食堂", "買出人", "2026-04-01", "2027-09-30", "再審査"],
];
const BASIS = { 卸売業者: "市場登録", 仲卸: "許可", 売買参加者: "承認", 買出人: "取引地点登録" };
const SHIPPERS = ["第八汐風丸", "岬漁業協同組合", "東浜定置網", "大島漁港出荷組合"];
const RESULTS = ["鮮度良好、身質しっかり", "脂のり良好", "小ぶりだが鮮度良好", "表面に軽いスレあり"];
const ACTIVE_BUYERS = ["N-001", "B-001", "N-002", "K-001", "B-002", "N-003", "K-002", "B-004"];

function scheduledDays() {
  const days = [];
  for (const d = new Date(`${OPEN_DAY}T00:00:00Z`); ; ) {
    d.setUTCDate(d.getUTCDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    if (iso > LAST_SCHEDULED_DAY) return days;
    if (d.getUTCDay() !== 0) days.push(iso);
  }
}

/**
 * Fills the business tables through the same database functions the app calls.
 * `db.rpc(name, args)` returns the function result; `db.insert(table, rows)` returns the inserted rows.
 * `actors` maps an account key to its profile id.
 */
export async function seedBusiness(db, actors) {
  const call = async (name, args) => {
    const result = await db.rpc(name, args);
    if (!result?.ok) throw new Error(`${name}: ${result?.error ?? "no result"}`);
    return result;
  };

  await db.insert("items", ITEMS.map(([code, name, unit]) => ({ code, name, unit })));
  const participants = await db.insert(
    "participants",
    PARTICIPANTS.map(([code, name, kind]) => ({ code, name, kind, contact: "", note: "架空データ" })),
  );
  const idOf = Object.fromEntries(participants.map((p) => [p.code, p.id]));
  await db.insert(
    "qualifications",
    PARTICIPANTS.map(([code, , kind, valid_from, valid_to, status]) => ({
      participant_id: idOf[code], participant_kind: kind, basis: BASIS[kind],
      reference_no: `R-${code}`, valid_from, valid_to, status,
    })),
  );

  const days = [...CLOSED_DAYS, OPEN_DAY];
  await db.insert("business_days", [
    { business_date: days[0], status: "open" },
    ...[...days.slice(1), ...scheduledDays()].map((business_date) => ({ business_date, status: "scheduled" })),
  ]);

  const tradesByDay = {};
  for (const [dayIndex, day] of days.entries()) {
    const isOpenDay = day === OPEN_DAY;
    const trades = [];
    for (let i = 0; i < 8; i++) {
      const [item, , , price] = ITEMS[(i + dayIndex) % ITEMS.length];
      const lot = await call("create_lot", {
        p_actor: actors.intake, p_shipper: SHIPPERS[(i + dayIndex) % SHIPPERS.length],
        p_wholesaler: idOf[i % 2 ? "W-002" : "W-001"], p_item: item,
        p_qty: 80 + ((i * 37 + dayIndex * 13) % 9) * 20, p_evidence: `UKE-${day.replaceAll("-", "")}-${i + 1}`,
      });
      if (isOpenDay && i >= 6) continue;
      await call("record_evaluation", {
        p_actor: actors.judge, p_lot: lot.id, p_result: RESULTS[(i + dayIndex) % RESULTS.length], p_comment: "", p_change_reason: null,
      });
      if (isOpenDay && i === 5) continue;
      for (let n = 0; n < 2; n++) {
        const isSeri = i === 3 && n === 0;
        const trade = await call("confirm_trade", {
          p_actor: actors.trade, p_kind: isSeri ? "せり" : "相対", p_lot: lot.id,
          p_buyer: idOf[ACTIVE_BUYERS[(i * 2 + n + dayIndex) % ACTIVE_BUYERS.length]],
          p_qty: 20 + ((i + n * 3 + dayIndex) % 3) * 10, p_unit_price: price + ((i + n) % 4) * 20,
          p_seri_result_at: isSeri ? `${day}T05:10:00+09:00` : null, p_seri_confirmer: isSeri ? "せり進行役 港" : null,
        });
        trades.push({ ...trade, qty: 20 + ((i + n * 3 + dayIndex) % 3) * 10, price: price + ((i + n) % 4) * 20 });
      }
    }
    tradesByDay[day] = trades;

    const deliver = (trade, qty) => call("record_delivery", {
      p_actor: actors.delivery, p_trade: trade.id, p_qty: qty, p_receiver: "受取担当者",
      p_exception_kind: null, p_exception_reason: null,
    });
    for (const [i, trade] of trades.entries()) {
      if (isOpenDay && i >= 6) continue;
      if (i % 5 === 1) {
        await deliver(trade, trade.qty - 10);
        if (!isOpenDay && i !== 11) await deliver(trade, 10);
      } else if (!(isOpenDay && i === 4)) {
        await deliver(trade, trade.qty);
      }
    }
    if (isOpenDay) {
      await call("record_delivery", {
        p_actor: actors.delivery, p_trade: trades[4].id, p_qty: 5, p_receiver: "受取担当者",
        p_exception_kind: "不足", p_exception_reason: "引渡し場所で5kg不足を確認",
      });
    } else {
      await call("close_business_day", { p_actor: actors.settlement, p_date: day });
    }
  }

  const correct = (trade, args) => call("submit_correction", {
    p_actor: actors.settlement, p_trade: trade.id, p_kind: "差額", p_qty: trade.qty, p_unit_price: trade.price,
    p_reason: "", p_evidence: "", p_request: null, ...args,
  });
  const [first, second, third] = CLOSED_DAYS.map((day) => tradesByDay[day]);
  const approved = await correct(first[2], { p_unit_price: first[2].price - 100, p_reason: "取引票の単価と入力値が相違", p_evidence: "TORI-0001" });
  await call("decide_correction", { p_actor: actors.approver, p_request: approved.id, p_decision: "承認", p_comment: "取引票と一致を確認" });
  const returned = await correct(second[5], { p_unit_price: second[5].price + 50, p_reason: "単価の入力誤り", p_evidence: "TORI-0002" });
  await call("decide_correction", { p_actor: actors.approver, p_request: returned.id, p_decision: "追加情報要求", p_comment: "取引票の写しの番号を確認してください" });
  await correct(third[0], { p_unit_price: third[0].price - 50, p_reason: "買い手との合意単価と相違", p_evidence: "TORI-0003" });
}
