"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthProvider";
import { createElection } from "@/features/elections/elections-api";

export default function CreateElectionPage() {
  const router = useRouter();
  const { token } = useAuth();
  const [title, setTitle] = useState("");
  const [candidates, setCandidates] = useState("Alice\nBob\nCarol");
  const [status, setStatus] = useState<string | null>(null);
  const [privateKey, setPrivateKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) {
      setStatus("Session missing. Please log in again.");
      return;
    }

    setStatus(null);
    setPrivateKey(null);
    setLoading(true);

    try {
      const parsed = candidates
        .split("\n")
        .map((candidate) => candidate.trim())
        .filter(Boolean);

      const data = await createElection(token, { title, candidates: parsed });
      setPrivateKey(data.private_key);
      setStatus(`Election created: ${data.election_id}`);
      router.prefetch(`/admin/elections/${data.election_id}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to create election");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="stack">
      <form className="surface stack" onSubmit={onSubmit}>
        <p className="kicker">Create Election</p>
        <h2>Open a new election</h2>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Election title" required />
        <textarea className="textarea" value={candidates} onChange={(e) => setCandidates(e.target.value)} placeholder="One candidate per line" />
        <button className="btn primary" disabled={loading} type="submit">{loading ? "Creating..." : "Create election"}</button>
        {status ? <p className="status">{status}</p> : null}
        {privateKey ? (
          <section className="surface stack">
            <p className="kicker">Critical</p>
            <p className="muted">Store this private key securely. It is required for election close and tally.</p>
            <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", margin: 0 }}>{privateKey}</pre>
          </section>
        ) : null}
      </form>
    </main>
  );
}
