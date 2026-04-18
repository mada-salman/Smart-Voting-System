"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ElectionSummary, listElections } from "@/features/elections/elections-api";

export default function AdminDashboardPage() {
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listElections()
      .then((items) => {
        setElections(items);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load elections");
      })
      .finally(() => setLoading(false));
  }, []);

  const metrics = useMemo(() => {
    const open = elections.filter((e) => e.is_open).length;
    const closed = elections.length - open;
    return { total: elections.length, open, closed };
  }, [elections]);

  return (
    <main className="stack">
      <section className="surface stack">
        <p className="kicker">Admin Dashboard</p>
        <h2>Election operations</h2>
        <div className="grid three">
          <article className="surface"><strong>{metrics.total}</strong><p className="muted">Total Elections</p></article>
          <article className="surface"><strong>{metrics.open}</strong><p className="muted">Open</p></article>
          <article className="surface"><strong>{metrics.closed}</strong><p className="muted">Closed</p></article>
        </div>
      </section>

      <section className="surface stack">
        <div style={{ display: "flex", justifyContent: "space-between", gap: "0.8rem", flexWrap: "wrap" }}>
          <h3>Election list</h3>
          <Link className="btn primary" href="/admin/elections/new">Create election</Link>
        </div>

        {loading ? <p className="muted">Loading elections...</p> : null}
        {error ? <p className="status error">{error}</p> : null}

        {!loading && !error ? (
          <div className="grid two">
            {elections.map((election) => (
              <article key={election.election_id} className="surface stack">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h4>{election.title}</h4>
                  <span className={election.is_open ? "badge open" : "badge closed"}>{election.is_open ? "Open" : "Closed"}</span>
                </div>
                <p className="muted">Election ID: {election.election_id}</p>
                <p className="muted">Candidates: {election.candidates.join(", ")}</p>
                <Link className="btn" href={`/admin/elections/${election.election_id}`}>Manage election</Link>
              </article>
            ))}
            {elections.length === 0 ? <p className="muted">No elections created yet.</p> : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
