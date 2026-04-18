import Link from "next/link";
import { SERVER_API_URL } from "@/lib/http";
import { ElectionSummary } from "@/features/elections/elections-api";

async function getElections(): Promise<ElectionSummary[]> {
  const response = await fetch(`${SERVER_API_URL}/api/election`, { cache: "no-store" });
  if (!response.ok) return [];
  const payload = (await response.json()) as { elections: ElectionSummary[] };
  return payload.elections;
}

export default async function HomePage() {
  const elections = await getElections();
  const open = elections.filter((e) => e.is_open);
  const closed = elections.filter((e) => !e.is_open);

  return (
    <main className="public-home">
      <div className="public-wrap stack">
        <header className="public-nav">
          <Link href="/" className="public-brand">Smart Voting System</Link>
          <nav className="public-links">
            <Link className="btn" href="/login">Voter Login</Link>
            <Link className="btn" href="/register">Register</Link>
            <Link className="btn primary" href="/admin/login">Admin Portal</Link>
          </nav>
        </header>

        <section className="hero stack">
          <p className="kicker">National Election Platform</p>
          <h1>Secure voting experience with separate admin and voter portals.</h1>
          <p className="muted">
            Voters use the citizen portal for ballot casting and receipt checks. Administrators use the operations portal to create,
            close, and tally elections.
          </p>
          <div className="public-links">
            <Link className="btn primary" href="/login">Enter Voter Portal</Link>
            <Link className="btn" href="/admin/login">Enter Admin Portal</Link>
          </div>
        </section>

        <section className="surface stack">
          <h2>Live Elections</h2>
          {open.length === 0 ? <p className="muted">No active elections right now.</p> : null}
          {open.length > 0 ? (
            <div className="grid two">
              {open.map((election) => (
                <article key={election.election_id} className="surface">
                  <h3>{election.title}</h3>
                  <p className="muted">{election.candidates.length} candidates</p>
                  <p className="muted">Election ID: {election.election_id}</p>
                </article>
              ))}
            </div>
          ) : null}
        </section>

        <section className="surface stack">
          <h2>Closed Elections & Results</h2>
          {closed.length === 0 ? <p className="muted">No closed elections yet.</p> : null}
          {closed.length > 0 ? (
            <div className="grid two">
              {closed.map((election) => {
                const totalVotes = (election.results || []).reduce((sum, voteCount) => sum + voteCount, 0);
                return (
                  <article key={election.election_id} className="surface stack">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "center" }}>
                      <h3>{election.title}</h3>
                      <span className="badge closed">Closed</span>
                    </div>
                    <p className="muted">Election ID: {election.election_id}</p>
                    {election.results ? (
                      <div className="stack">
                        <p className="muted">Total votes: {totalVotes}</p>
                        {election.candidates.map((candidate, index) => {
                          const votes = election.results?.[index] || 0;
                          const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
                          return (
                            <article className="results-row" key={`${election.election_id}-${candidate}`}>
                              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.8rem" }}>
                                <strong>{candidate}</strong>
                                <span>
                                  {votes} ({pct.toFixed(1)}%)
                                </span>
                              </div>
                              <div className="results-bar">
                                <span style={{ width: `${Math.max(pct, votes > 0 ? 2 : 0)}%` }} />
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="muted">Results pending publication.</p>
                    )}
                  </article>
                );
              })}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
