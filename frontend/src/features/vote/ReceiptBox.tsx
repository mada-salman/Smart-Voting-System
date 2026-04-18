"use client";

import { useState } from "react";

type ReceiptBoxProps = {
  receipt: string;
};

export default function ReceiptBox({ receipt }: ReceiptBoxProps) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(receipt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="receipt-box">
      <pre className="surface receipt-value">{receipt}</pre>
      <button
        type="button"
        className="btn receipt-copy"
        onClick={onCopy}
        aria-label="Copy receipt hash"
        title={copied ? "Copied" : "Copy receipt hash"}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M9 9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V9Zm-6 4V5a2 2 0 0 1 2-2h8v2H5v8H3Z"
            fill="currentColor"
          />
        </svg>
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
