"use client";

import { useMemo, useState } from "react";
import { getElection } from "@/features/elections/elections-api";
import { useEffect } from "react";
import { ElectionDetail } from "@/features/elections/elections-api";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthProvider";
import { blindToken, generateToken, sha256Hex, unblindSignature } from "@/lib/crypto";
import { castVote, encryptVote, getSigningKey, requestVoteToken } from "./vote-api";

export default function VoterElectionView({ electionId }: { electionId: string }) {
  const router = useRouter();
  const { token } = useAuth();
  const [election, setElection] = useState<ElectionDetail | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getElection(electionId)
      .then((data) => {
        setElection(data);
        setStatus(null);
      })
      .catch((err) => {
        setStatus(err instanceof Error ? err.message : "Failed to load election");
      })
      .finally(() => setLoading(false));
  }, [electionId]);

  const totalVotes = useMemo(
    () => (election?.results || []).reduce((sum, item) => sum + item, 0),
    [election?.results]
  );

  async function onCastVote() {
    if (!token) {
      setStatus("Session missing. Please log in again.");
      router.replace(`/login?next=${encodeURIComponent(`/app/elections/${electionId}`)}`);
      return;
    }

    if (!election?.is_open) {
      setStatus("Election is already closed.");
      return;
    }

    if (selected === null) {
      setStatus("Select a candidate first.");
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      const signingKey = await getSigningKey();
      const n = BigInt(signingKey.n);
      const e = BigInt(signingKey.e);

      const tokenValue = generateToken(n);
      const { blinded, r } = blindToken(tokenValue, n, e);
      const tokenHash = await sha256Hex(tokenValue.toString());

      const signed = await requestVoteToken(token, {
        election_id: election.election_id,
        blinded_token: blinded.toString(),
        token_hash: tokenHash,
      });

      const signature = unblindSignature(BigInt(signed.signed_blinded_token), r, n);

      const encrypted = await encryptVote({ election_id: election.election_id, candidate_index: selected });

      const cast = await castVote({
        election_id: election.election_id,
        encrypted_vote: encrypted.encrypted_vote,
        signature: signature.toString(),
        token: tokenValue.toString(),
      });

      router.push(`/app/vote/success?receipt=${encodeURIComponent(cast.receipt_hash)}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to cast vote");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <section className="surface">Loading election...</section>;
  }

  if (!election) {
    return <section className="surface status error">Election not found.</section>;
  }

  return (
    <main className="stack">
      <section className="surface stack">
        <p className="kicker">Election</p>
        <h2>{election.title}</h2>
        <p className="muted">Election ID: {election.election_id}</p>
        <div>
          <span className={election.is_open ? "badge open" : "badge closed"}>{election.is_open ? "Open" : "Closed"}</span>
        </div>
      </section>

      {election.is_open ? (
        <section className="surface stack">
          <h3>Ballot</h3>
          <p className="muted">Choose one candidate. Vote encryption and blind-signature checks run before submission.</p>
          <div className="stack">
            {election.candidates.map((candidate, index) => (
              <button
                key={candidate}
                type="button"
                className="btn"
                style={{
                  justifyContent: "space-between",
                  borderColor: selected === index ? "var(--brand)" : undefined,
                  background: selected === index ? "#f2fffb" : undefined,
                }}
                onClick={() => setSelected(index)}
              >
                <span>{candidate}</span>
                <span className="muted">Candidate #{index + 1}</span>
              </button>
            ))}
          </div>
          <div className="public-links">
            <button type="button" className="btn primary" onClick={onCastVote} disabled={submitting || !election.is_open}>
              {submitting ? "Submitting secure ballot..." : "Cast Secure Vote"}
            </button>
          </div>
          {status ? <p className="status error">{status}</p> : null}
        </section>
      ) : (
        <section className="surface stack">
          <h3>Election Results</h3>
          {election.results ? <p className="muted">Total decrypted votes: {totalVotes}</p> : null}
          {election.results ? (
            election.candidates.map((candidate, index) => {
              const votes = election.results?.[index] || 0;
              const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
              return (
                <article className="results-row" key={candidate}>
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
            })
          ) : (
            <p className="muted">Results are not published yet.</p>
          )}
        </section>
      )}
    </main>
  );
}
