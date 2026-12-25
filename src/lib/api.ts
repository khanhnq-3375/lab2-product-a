import "server-only";
import { hasRole, type Role, type User } from "./roles";
import { getUser } from "./session";
import { db } from "./supabase";

type Body = Record<string, unknown>;
type Context = { params?: Promise<Record<string, string>> };
type Input = { user: User; body: Body; query: URLSearchParams; id: string };

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Wraps a route handler: signs the caller in, checks roles and turns errors into JSON. */
export function route(handler: (input: Input) => Promise<unknown>, options: { roles?: Role[] } = {}) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      const user = await getUser();
      if (!user) throw new ApiError(401, "ログインしてください");
      if (options.roles && !hasRole(user, ...options.roles)) throw new ApiError(403, "この情報を参照する権限がありません");
      const body = request.method === "GET" ? {} : await readBody(request);
      const id = (await context.params)?.id ?? "";
      return Response.json(await handler({ user, body, query: new URL(request.url).searchParams, id }));
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function readBody(request: Request): Promise<Body> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new ApiError(400, "入力内容が正しくありません");
  return body as Body;
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  console.error(error);
  return Response.json({ error: "データベースに接続できないか、処理に失敗しました。しばらくしてから再度お試しください" }, { status: 503 });
}

/** Runs a business function. A refused operation becomes a 422 with the reason. */
export async function run(name: string, args: Record<string, unknown>) {
  const { data, error } = await db().rpc(name, args);
  if (error) throw error;
  if (!data.ok) throw new ApiError(422, data.error);
  return data as Record<string, unknown>;
}

export async function rows<T>(query: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function one<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw error;
  if (data === null || data === undefined) throw new ApiError(404, "データが見つかりません");
  return data;
}

export async function count(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  const { count: total, error } = await query;
  if (error) throw error;
  return total ?? 0;
}

export async function currentDate(): Promise<string> {
  const { data, error } = await db().rpc("current_business_date");
  if (error) throw error;
  return data;
}

const MAX_INT = 2_147_483_647;

export const text = (value: unknown): string => (typeof value === "string" ? value.trim().slice(0, 500) : "");
export const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null => allowed.find((a) => a === value) ?? null;

export function int(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && Math.abs(n) <= MAX_INT ? n : null;
}

export function date(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
}

export function recordId(value: string): number {
  const id = int(value);
  if (id === null || id <= 0) throw new ApiError(404, "データが見つかりません");
  return id;
}
