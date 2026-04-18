"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import { verifyReceipt } from "@/features/verify/verify-api";

export default function VerifyReceiptPage() {
  const params = useSearchParams();
  const [receipt, setReceipt] = useState(params.get("receipt") || "");
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const data = await verifyReceipt(receipt);
      setResult(data.counted ? "Receipt found in ballot ledger." : "Receipt not found.");
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="stack">
      <section className="surface stack">
        <p className="kicker">Receipt Verification</p>
        <h2>Verify your ballot receipt</h2>
        <form className="stack" onSubmit={onSubmit}>
          <input
            className="input"
            value={receipt}
            onChange={(e) => setReceipt(e.target.value.trim())}
            placeholder="Paste receipt hash"
          />
          <button disabled={!receipt || loading} className="btn primary" type="submit">
            {loading ? "Verifying..." : "Verify"}
          </button>
        </form>
        {result ? <p className="status">{result}</p> : null}
      </section>
    </main>
  );
}
