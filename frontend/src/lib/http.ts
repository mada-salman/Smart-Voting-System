export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export const SERVER_API_URL = process.env.INTERNAL_API_URL || API_URL;

export type ApiError = {
  code: number;
  message: string;
  details?: string;
};

export function getErrorMessage(error: unknown, fallback = "Request failed"): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const candidate = (error as { message?: unknown }).message;
    if (typeof candidate === "string" && candidate.trim()) return candidate;
  }
  return fallback;
}

export type ApiOptions = RequestInit & {
  token?: string | null;
};

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { token, headers, ...rest } = options;

  const finalHeaders: HeadersInit = {
    "Content-Type": "application/json",
    ...(headers || {}),
  };

  if (token) {
    (finalHeaders as Record<string, string>).Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error: ApiError = {
      code: response.status,
      message: payload.error || `Request failed with status ${response.status}`,
      details: payload.detail,
    };
    throw error;
  }

  return payload as T;
}
