import type { SolveRequest, SolveResponse } from "../types/solver";

function normalizeBaseUrl(apiUrl: string): string {
  return apiUrl.trim().replace(/\/+$/, "");
}

export async function checkHealth(apiUrl: string): Promise<boolean> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) return false;
  try {
    const res = await fetch(`${base}/health`, { method: "GET" });
    return res.ok;
  } catch {
    return false;
  }
}

export async function solveSeatingApi(
  apiUrl: string,
  payload: SolveRequest
): Promise<SolveResponse> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) {
    throw new Error("Please enter an API endpoint URL.");
  }

  const res = await fetch(`${base}/solve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Server returned non-JSON response (${res.status})`);
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; details?: Array<{ msg?: string; loc?: unknown[] }> } | null;
    const firstDetail = errObj?.details?.[0]?.msg;
    const message = firstDetail
      ? `${errObj?.error ?? "Validation failed"}: ${firstDetail}`
      : errObj?.error ?? `Request failed with HTTP ${res.status}`;
    throw new Error(message);
  }

  return parsed as SolveResponse;
}
