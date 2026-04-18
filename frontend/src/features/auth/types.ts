export type UserRole = "admin" | "voter";

export type SessionUser = {
  voterId: string;
  email: string;
  isAdmin: boolean;
};

export type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: SessionUser };
