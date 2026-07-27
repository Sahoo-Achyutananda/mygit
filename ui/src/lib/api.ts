import type {
  BranchesResponse,
  GraphResponse,
  LogResponse,
  StatusResponse,
} from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data && typeof data.error === "string" ? data.error : `request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export function getStatus(): Promise<StatusResponse> {
  return request<StatusResponse>("/status");
}

export function getLog(): Promise<LogResponse> {
  return request<LogResponse>("/log");
}

export function getBranches(): Promise<BranchesResponse> {
  return request<BranchesResponse>("/branches");
}

export function getGraph(): Promise<GraphResponse> {
  return request<GraphResponse>("/graph");
}

export function getDiff(file: string, mode: "staged" | "unstaged"): Promise<{ diff: string }> {
  return request(`/diff?file=${encodeURIComponent(file)}&mode=${mode}`);
}

export function stageFile(filePath: string): Promise<{ ok: true }> {
  return request("/stage", { method: "POST", body: JSON.stringify({ filePath }) });
}

export function unstageFile(filePath: string): Promise<{ ok: true }> {
  return request("/unstage", { method: "POST", body: JSON.stringify({ filePath }) });
}

export function commit(message: string): Promise<{ hash: string }> {
  return request("/commit", { method: "POST", body: JSON.stringify({ message }) });
}

export function pull(): Promise<{ ok: true }> {
  return request("/pull", { method: "POST" });
}

export function push(): Promise<{ ok: true }> {
  return request("/push", { method: "POST" });
}

export function checkoutBranch(branch: string): Promise<{ ok: true }> {
  return request("/checkout", { method: "POST", body: JSON.stringify({ branch }) });
}

export function createBranch(name: string): Promise<{ ok: true }> {
  return request("/branch", { method: "POST", body: JSON.stringify({ name }) });
}
