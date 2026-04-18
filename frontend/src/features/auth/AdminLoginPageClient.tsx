"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { RequireAnonymous, resolvePostLoginRoute } from "@/features/auth/guards";
import { getErrorMessage } from "@/lib/http";
import { useAuth } from "@/features/auth/AuthProvider";

export default function AdminLoginPageClient({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const { loginAdmin } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus(null);
    setLoading(true);

    try {
      const user = await loginAdmin(email, password);
      router.replace(resolvePostLoginRoute(user.isAdmin, nextPath));
    } catch (error) {
      setStatus(getErrorMessage(error, "Admin login failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="public-auth">
      <RequireAnonymous nextPath={nextPath}>
        <form className="surface stack auth-card" onSubmit={onSubmit}>
          <p className="kicker">Admin Operations</p>
          <h1>Sign in to admin portal</h1>
          <input className="input" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button disabled={loading} className="btn primary" type="submit">{loading ? "Signing in..." : "Sign in"}</button>
          {status ? <p className="status error">{status}</p> : null}
          <p className="muted">Voter access? <Link href="/login">Use voter login</Link></p>
        </form>
      </RequireAnonymous>
    </main>
  );
}
