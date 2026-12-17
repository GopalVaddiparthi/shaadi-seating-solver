import type { HealthResponse, SolveRequest, SolveResponse } from "./types";

declare global {
  interface Window {
    __API_BASE_URL__?: string;
  }
}

function getApiBaseUrl(): string {
  const fromWindow =
    typeof window !== "undefined" ? window.__API_BASE_URL__ : undefined;
  const fromEnv =
    process.env.VITE_API_BASE_URL || process.env.API_BASE_URL || "";
  const base = (fromWindow || fromEnv || "/api").trim();
  return base.endsWith("/") ? base.slice(0, -1) : base;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const resp = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  const text = await resp.text();
  const data = text ? JSON.parse(text) : {};

  if (!resp.ok) {
    const detail =
      typeof data?.detail === "string"
        ? data.detail
        : data?.detail
          ? JSON.stringify(data.detail)
          : data?.error || resp.statusText;
    throw new Error(`HTTP ${resp.status}: ${detail}`);
  }

  return data as T;
}

export function checkHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health");
}

export function fetchDemoPreset(): Promise<SolveRequest> {
  return requestJson<SolveRequest>("/preset/demo");
}

export function fetchStress400Preset(): Promise<SolveRequest> {
  return requestJson<SolveRequest>("/preset/stress400");
}

export function solveSeating(payload: SolveRequest): Promise<SolveResponse> {
  return requestJson<SolveResponse>("/solve", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
