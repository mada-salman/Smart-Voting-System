"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { RequireAnonymous, resolvePostLoginRoute } from "@/features/auth/guards";
import { getErrorMessage } from "@/lib/http";
import { useAuth } from "@/features/auth/AuthProvider";

export default function RegisterPageClient({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const { registerVoter } = useAuth();
  const [email, setEmail] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus(null);
    setLoading(true);

    try {
      const user = await registerVoter(email, nationalId, password);
      router.replace(resolvePostLoginRoute(user.isAdmin, nextPath));
    } catch (error) {
      setStatus(getErrorMessage(error, "Registration failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="public-auth">
      <RequireAnonymous nextPath={nextPath}>
        <form className="surface stack auth-card" onSubmit={onSubmit}>
          <p className="kicker">Voter Registration</p>
          <h1>Create voter account</h1>
          <input className="input" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <input className="input" placeholder="National ID" value={nationalId} onChange={(e) => setNationalId(e.target.value)} />
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <button disabled={loading} className="btn primary" type="submit">{loading ? "Creating account..." : "Register"}</button>
          {status ? <p className="status error">{status}</p> : null}
          <p className="muted">Already registered? <Link href="/login">Sign in</Link></p>
        </form>
      </RequireAnonymous>
    </main>
  );
}
