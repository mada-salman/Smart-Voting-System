import { apiRequest } from "@/lib/http";
import { SessionUser } from "./types";

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  email: string;
  national_id: string;
  password: string;
};

export async function login(payload: LoginPayload): Promise<{ token: string }> {
  return apiRequest<{ token: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function register(payload: RegisterPayload): Promise<{ token: string }> {
  return apiRequest<{ token: string }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getMe(token: string): Promise<SessionUser> {
  return apiRequest<SessionUser>("/api/auth/me", { token });
}
