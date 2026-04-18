"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ElectionSummary, listElections } from "@/features/elections/elections-api";

export default function VoterDashboardPage() {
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

  return (
    <main className="stack">
      <section className="surface stack">
        <p className="kicker">Voter Dashboard</p>
        <h2>Available ballots</h2>
        <p className="muted">Open elections are ready for secure vote submission.</p>
      </section>

      {loading ? <section className="surface">Loading elections...</section> : null}
      {error ? <section className="surface status error">{error}</section> : null}

      {!loading && !error ? (
        <section className="grid two">
          {elections.map((election) => (
            <article key={election.election_id} className="surface stack">
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "center" }}>
                <h3>{election.title}</h3>
                <span className={election.is_open ? "badge open" : "badge closed"}>{election.is_open ? "Open" : "Closed"}</span>
              </div>
              <p className="muted">{election.candidates.length} candidates</p>
              <p className="muted">Election ID: {election.election_id}</p>
              <div className="public-links">
                <Link className="btn primary" href={`/app/elections/${election.election_id}`}>
                  {election.is_open ? "Open Ballot" : "View Details"}
                </Link>
              </div>
            </article>
          ))}
          {elections.length === 0 ? <p className="muted">No elections published yet.</p> : null}
        </section>
      ) : null}
    </main>
  );
}
