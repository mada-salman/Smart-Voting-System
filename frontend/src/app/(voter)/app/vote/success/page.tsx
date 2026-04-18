import Link from "next/link";
import ReceiptBox from "@/features/vote/ReceiptBox";

export default async function VoteSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ receipt?: string }>;
}) {
  const { receipt } = await searchParams;

  return (
    <main className="stack">
      <section className="surface stack">
        <p className="kicker">Submission Complete</p>
        <h2>Ballot submitted</h2>
        <p className="muted">Store this receipt hash. It is your proof of inclusion in the ledger.</p>
        {receipt ? <ReceiptBox receipt={receipt} /> : <pre className="surface">Missing receipt</pre>}
        <div className="public-links">
          <Link className="btn primary" href={`/app/verify${receipt ? `?receipt=${encodeURIComponent(receipt)}` : ""}`}>Verify receipt</Link>
          <Link className="btn" href="/app">Back to dashboard</Link>
        </div>
      </section>
    </main>
  );
}
