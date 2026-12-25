"use client";

import { useCallback, useEffect, useState } from "react";

/** Reloads the whole page so nothing from the previous login stays in memory. */
export function enter(path: "/" | "/login") {
  window.location.assign(path);
}

export async function send<T = Record<string, unknown>>(url: string, method: "POST" | "PUT", body: unknown): Promise<T> {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return parse<T>(response);
}

async function parse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (response.status === 401 && !response.url.endsWith("/api/auth/login")) enter("/login");
  if (!response.ok) throw new Error(data?.error ?? "通信に失敗しました。再度お試しください");
  return data as T;
}

const messageOf = (error: unknown) =>
  error instanceof TypeError ? "通信できません。ネットワークを確認してください" : error instanceof Error ? error.message : String(error);

type State<T> = { url: string; data: T | null; error: string | null };

export function useApi<T>(url: string) {
  const [state, setState] = useState<State<T>>({ url, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { signal: abort.signal, cache: "no-store" })
      .then((r) => parse<T>(r))
      .then((data) => setState({ url, data, error: null }))
      .catch((error) => {
        if (!abort.signal.aborted) setState({ url, data: null, error: messageOf(error) });
      });
    return () => abort.abort();
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.url === url ? state : { data: null, error: null };
  return { data: current.data, error: current.error, reload };
}

/** Runs one submission at a time and keeps its error or success message. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (action: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice((await action()) ?? null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, notice, submit };
}
