"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/features/auth/AuthProvider";
import { closeElection, getElection } from "@/features/elections/elections-api";

export default function ManageElectionPage() {
  const params = useParams<{ id: string }>();
  const { token } = useAuth();
  const [title, setTitle] = useState<string>("");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [results, setResults] = useState<number[] | null>(null);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);

  const electionId = params.id;

  useEffect(() => {
    if (!electionId) return;

    getElection(electionId)
      .then((data) => {
        setTitle(data.title);
        setCandidates(data.candidates);
        setIsOpen(data.is_open);
        setResults(data.results);
        setStatus(null);
      })
      .catch((error) => {
        setStatus(error instanceof Error ? error.message : "Failed to load election");
      })
      .finally(() => setLoading(false));
  }, [electionId]);

  const totalVotes = useMemo(() => (results || []).reduce((sum, item) => sum + item, 0), [results]);

  async function onCloseElection() {
    if (!token || !electionId) {
      setStatus("Session missing. Please log in again.");
      return;
    }

    setClosing(true);
    setStatus(null);

    try {
      const data = await closeElection(token, electionId);
      setResults(data.results);
      setIsOpen(data.is_open);
      setStatus("Election closed and tally published.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to close election");
    } finally {
      setClosing(false);
    }
  }

  if (loading) {
    return <section className="surface">Loading election...</section>;
  }

  return (
    <main className="stack">
      <section className="surface stack">
        <p className="kicker">Manage Election</p>
        <h2>{title || "Election"}</h2>
        <p className="muted">Election ID: {electionId}</p>
        <div><span className={isOpen ? "badge open" : "badge closed"}>{isOpen ? "Open" : "Closed"}</span></div>
        <p className="muted">Candidates: {candidates.join(", ")}</p>
        <button className="btn primary" type="button" onClick={onCloseElection} disabled={!isOpen || closing}>
          {closing ? "Closing and tallying..." : "Close election and tally"}
        </button>
        {status ? <p className="status">{status}</p> : null}
      </section>

      {results ? (
        <section className="surface stack">
          <h3>Results</h3>
          <p className="muted">Total decrypted votes: {totalVotes}</p>
          {candidates.map((candidate, index) => {
            const votes = results[index] || 0;
            const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
            return (
              <article className="results-row" key={candidate}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "0.8rem" }}>
                  <strong>{candidate}</strong>
                  <span>{votes} ({pct.toFixed(1)}%)</span>
                </div>
                <div className="results-bar">
                  <span style={{ width: `${Math.max(pct, votes > 0 ? 2 : 0)}%` }} />
                </div>
              </article>
            );
          })}
        </section>
      ) : null}
    </main>
  );
}
