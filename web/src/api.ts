// Typed client for docs/openapi.yaml.
import { accessToken } from "./auth";
import type { Config } from "./config";

export type Direction = "debit" | "credit";

export interface Expense {
  id: string;
  booking_date: string;
  amount: string;
  currency: string;
  direction: Direction;
  counterparty: string;
  payment_type: string;
  description: string;
  category: string | null;
  source: "enablebanking" | "receipt";
}

export interface MonthlyAggregate {
  month: string;
  category: string | null;
  direction: Direction;
  currency: string;
  total: string;
  count: number;
}

export interface Connection {
  status: "active" | "expired" | "revoked" | "none";
  expires_at: string | null;
  days_left: number | null;
  expiring_soon: boolean;
}

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(status === 401 ? "Your session ended. Reload to sign in again." : `Request failed (${status}).`);
  }
}

export function createApi(config: Config) {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await accessToken(config);
    if (!token) throw new ApiError(401);
    const res = await fetch(`${config.apiUrl}${path}`, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new ApiError(res.status);
    return res;
  }
  const json = async <T>(path: string, init?: RequestInit) => (await call(path, init)).json() as Promise<T>;

  return {
    expenses: (params: Record<string, string>) =>
      json<{ items: Expense[]; total: number }>(`/expenses?${new URLSearchParams(params)}`),
    setCategory: (id: string, category: string | null) =>
      json<Expense>(`/expenses/${encodeURIComponent(id)}/category`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ category }),
      }),
    monthly: (year: number) => json<{ items: MonthlyAggregate[] }>(`/summary/monthly?year=${year}`),
    connection: () => json<Connection>("/connection"),
    startConnection: () => json<{ url: string }>("/connection", { method: "POST" }),
    refresh: async () => {
      await call("/refresh", { method: "POST" });
    },
  };
}

export type Api = ReturnType<typeof createApi>;
