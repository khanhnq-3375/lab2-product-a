/// <reference types="vite/client" />
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, type Role, type User } from "../src/lib/roles";

const state = vi.hoisted(() => ({ user: null as unknown, tables: {} as Record<string, unknown[]>, selected: {} as Record<string, string> }));
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/session", () => ({ getUser: async () => state.user }));
vi.mock("../src/lib/supabase", () => {
  const query = (data: unknown, table = ""): unknown =>
    new Proxy({}, {
      get: (_, key) =>
        key === "then"
          ? (resolve: (value: unknown) => void) => resolve({ data, error: null, count: 0 })
          : (columns: unknown) => {
              if (key === "select") state.selected[table] = String(columns);
              return query(data, table);
            },
    });
  return { db: () => ({ from: (table: string) => query(state.tables[table] ?? [], table), rpc: () => query([]) }) };
});

const routes = import.meta.glob<{ GET?: (request: Request, context: object) => Promise<Response> }>("../src/app/api/**/route.ts");

async function get(path: string, ...roles: Role[]) {
  state.user = { id: "u", email: "u@example.com", name: "u", roles } satisfies User;
  const { GET } = await routes[`../src/app/api/${path}/route.ts`]();
  const id = path.startsWith("accounts") ? "00000000-0000-0000-0000-000000000001" : "1";
  return GET!(new Request(`http://localhost/api/${path}`), { params: Promise.resolve({ id }) });
}

const ALL = Object.keys(ROLES) as Role[];
/** Written out here instead of being read from the code, so a wrong edit there fails. */
const EXPECTED: Record<string, Role[]> = {
  home: ALL,
  options: ["ROLE-TRADE"],
  "lots/options": ["ROLE-INTAKE"],
  lots: ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE"],
  "lots/[id]": ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE"],
  trades: ["ROLE-TRADE", "ROLE-SETTLEMENT", "AUDITOR"],
  "trades/[id]": ["ROLE-TRADE", "ROLE-SETTLEMENT", "AUDITOR"],
  deliveries: ["ROLE-DELIVERY", "APPROVER"],
  "deliveries/[id]": ["ROLE-DELIVERY", "APPROVER"],
  settlement: ["ROLE-SETTLEMENT"],
  corrections: ["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"],
  "corrections/[id]": ["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"],
  participants: ["ROLE-TRADE", "ROLE-SYS-ADMIN"],
  "participants/[id]": ["ROLE-SYS-ADMIN"],
  accounts: ["ROLE-SYS-ADMIN"],
  "accounts/[id]": ["ROLE-SYS-ADMIN"],
  audit: ["AUDITOR", "ROLE-SYS-ADMIN"],
};

beforeEach(() => {
  state.tables = {};
  state.selected = {};
});

describe("who can read each API", () => {
  it("covers every route that returns data", async () => {
    const readable: string[] = [];
    for (const [file, load] of Object.entries(routes)) {
      if ((await load()).GET) readable.push(file.replace("../src/app/api/", "").replace("/route.ts", ""));
    }
    expect(readable.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))("%s", async (path, allowed) => {
    const opened: Role[] = [];
    for (const role of ALL) {
      const { status } = await get(path, role);
      expect([200, 403]).toContain(status);
      if (status === 200) opened.push(role);
    }
    expect(opened).toEqual(ALL.filter((r) => allowed.includes(r)));
  });
});

describe("home", () => {
  beforeEach(() => {
    state.tables = {
      v_lots: [{ status: "受付" }, { status: "下見済" }],
      v_trades: [{ id: 1, code: "A-1", kind: "相対", status: "確定", effective_amount: 5000, delivery_status: "例外" }],
      v_corrections: [{ id: 1, code: "C-1" }],
      v_participants: [{ id: 1, code: "N-1" }],
    };
  });
  const home = async (...roles: Role[]) => (await get("home", ...roles)).json();

  it("shows the counts to everyone", async () => {
    for (const role of ALL) {
      expect(await home(role)).toMatchObject({ lots: { count: 2, waiting: 1 }, aitai: { count: 1 }, seri: { count: 0 }, deliveries: { count: 1, exceptions: 1 } });
    }
  });

  it("sends amounts and detail tables only to the roles that may see them", async () => {
    const seen = async (pick: (h: Awaited<ReturnType<typeof home>>) => unknown) => {
      const roles: Role[] = [];
      for (const role of ALL) if (pick(await home(role)) !== null) roles.push(role);
      return roles;
    };
    expect(await seen((h) => h.aitai.amount)).toEqual(["ROLE-TRADE", "ROLE-SETTLEMENT"]);
    expect(await seen((h) => h.backlog)).toEqual(["ROLE-DELIVERY", "APPROVER"]);
    expect(await seen((h) => h.corrections)).toEqual(["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"]);
    expect(await seen((h) => h.expiring)).toEqual(["ROLE-TRADE", "ROLE-SYS-ADMIN"]);
  });
});

describe("columns sent to roles that cannot open the source screen", () => {
  const columns = async (path: string, role: Role, table: string) => {
    expect((await get(path, role)).status).toBe(200);
    return state.selected[table].split(",").map((c) => c.trim());
  };

  it.each([
    ["deliveries", "ROLE-DELIVERY"],
    ["deliveries/[id]", "ROLE-DELIVERY"],
  ] as const)("%s has no price or amount", async (path, role) => {
    const sent = await columns(path, role, "v_trades");
    expect(sent.filter((c) => c === "*" || /price|amount/.test(c))).toEqual([]);
  });

  it("lots/[id] sends the buyer and amount of a trade only to the trade role", async () => {
    const shared = ["id", "code", "kind", "effective_qty", "status"];
    expect(await columns("lots/[id]", "ROLE-INTAKE", "v_trades")).toEqual(shared);
    expect(await columns("lots/[id]", "ROLE-JUDGE", "v_trades")).toEqual(shared);
    expect(await columns("lots/[id]", "ROLE-TRADE", "v_trades")).toEqual([...shared, "buyer_name", "effective_amount"]);
  });

  it("lots/options sends wholesaler names without their qualification", async () => {
    expect(await columns("lots/options", "ROLE-INTAKE", "v_participants")).toEqual(["id", "name"]);
  });

  it("participants has no contact, note or registration number", async () => {
    const sent = await columns("participants", "ROLE-TRADE", "v_participants");
    expect(sent.filter((c) => ["*", "contact", "note", "reference_no"].includes(c))).toEqual([]);
  });
});
