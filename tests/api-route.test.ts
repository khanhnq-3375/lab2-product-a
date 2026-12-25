import { beforeEach, expect, it, vi } from "vitest";
import type { User } from "../src/lib/roles";

const session = vi.hoisted(() => ({ user: null as User | null }));
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/session", () => ({ getUser: async () => session.user }));

import { route } from "../src/lib/api";

const request = new Request("http://localhost/api/x?date=2026-12-25");
const trader: User = { id: "u", email: "trade@example.com", name: "取引", roles: ["ROLE-TRADE"] };

beforeEach(() => {
  session.user = trader;
});

it("serves a route without dynamic segments, where Next.js passes no params", async () => {
  const response = await route(async ({ id, query }) => ({ id, date: query.get("date") }))(request, {});
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ id: "", date: "2026-12-25" });
});

it("passes the id of a dynamic segment", async () => {
  const response = await route(async ({ id }) => ({ id }))(request, { params: Promise.resolve({ id: "7" }) });
  expect(await response.json()).toEqual({ id: "7" });
});

it("refuses a visitor and a user without the required role", async () => {
  const handler = route(async () => "secret", { roles: ["AUDITOR"] });
  expect((await handler(request, {})).status).toBe(403);
  session.user = null;
  expect((await handler(request, {})).status).toBe(401);
});
