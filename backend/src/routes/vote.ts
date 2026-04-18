import { createHash } from "crypto";
import { Request, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { pool, query } from "../db";
import { requireAuth } from "../middleware/auth";
import {
  blindSign,
  encryptVote,
  getSigningPublicKey,
  merkleAdd,
  verifySignature,
} from "../services/cryptoClient";
import { AuthenticatedRequest } from "../types";

const router = Router();

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function receiptHash(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

router.get("/signing-key", async (_req, res, next) => {
  try {
    const key = await getSigningPublicKey();
    res.json(key);
  } catch (err) {
    next(err);
  }
});

router.post("/encrypt", async (req, res, next) => {
  try {
    const { election_id, candidate_index } = req.body as { election_id?: string; candidate_index?: number };

    if (!election_id || typeof candidate_index !== "number") {
      res.status(400).json({ error: "election_id and candidate_index are required" });
      return;
    }

    const election = await query<{ public_key: string; is_open: boolean }>(
      "SELECT public_key, is_open FROM elections WHERE election_id = $1",
      [election_id]
    );

    if (election.rowCount === 0) {
      res.status(404).json({ error: "Election not found" });
      return;
    }

    if (!election.rows[0].is_open) {
      res.status(400).json({ error: "Election is closed" });
      return;
    }

    const encrypted = await encryptVote(election.rows[0].public_key, candidate_index);
    res.json(encrypted);
  } catch (err) {
    next(err);
  }
});

router.post("/request-token", requireAuth, async (req: Request & AuthenticatedRequest, res, next) => {
  const client = await pool.connect();

  try {
    const { election_id, blinded_token, token_hash } = req.body as {
      election_id?: string;
      blinded_token?: string;
      token_hash?: string;
    };

    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }

    if (!election_id || !blinded_token || !token_hash) {
      res.status(400).json({ error: "election_id, blinded_token and token_hash are required" });
      return;
    }

    await client.query("BEGIN");

    const election = await client.query<{ is_open: boolean }>(
      "SELECT is_open FROM elections WHERE election_id = $1 FOR UPDATE",
      [election_id]
    );

    if (election.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Election not found" });
      return;
    }

    if (!election.rows[0].is_open) {
      await client.query("ROLLBACK");
      res.status(400).json({ error: "Election is closed" });
      return;
    }

    const already = await client.query(
      "SELECT 1 FROM election_votes WHERE election_id = $1 AND voter_id = $2",
      [election_id, req.user.voterId]
    );

    if ((already.rowCount ?? 0) > 0) {
      await client.query("ROLLBACK");
      res.status(409).json({ error: "Token already issued for this election" });
      return;
    }

    const signed = await blindSign(blinded_token);

    await client.query(
      `INSERT INTO election_votes (election_id, voter_id)
       VALUES ($1, $2)`,
      [election_id, req.user.voterId]
    );

    await client.query(
      `INSERT INTO vote_tokens (token_hash, election_id, voter_id, signed_blinded_token, status)
       VALUES ($1, $2, $3, $4, 'issued')`,
      [token_hash, election_id, req.user.voterId, signed.signed_blinded_token]
    );

    await client.query("COMMIT");

    res.json({ signed_blinded_token: signed.signed_blinded_token });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

router.post("/cast", async (req, res, next) => {
  const client = await pool.connect();

  try {
    const { election_id, encrypted_vote, signature, token } = req.body as {
      election_id?: string;
      encrypted_vote?: string;
      signature?: string;
      token?: string;
    };

    if (!election_id || !encrypted_vote || !signature || !token) {
      res.status(400).json({ error: "election_id, encrypted_vote, signature and token are required" });
      return;
    }

    const tokenHash = hashToken(token);

    const signatureCheck = await verifySignature(token, signature);
    if (!signatureCheck.valid) {
      res.status(401).json({ error: "Invalid signature" });
      return;
    }

    await client.query("BEGIN");

    const election = await client.query<{ is_open: boolean }>(
      "SELECT is_open FROM elections WHERE election_id = $1 FOR UPDATE",
      [election_id]
    );

    if (election.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(404).json({ error: "Election not found" });
      return;
    }

    if (!election.rows[0].is_open) {
      await client.query("ROLLBACK");
      res.status(400).json({ error: "Election is closed" });
      return;
    }

    const tokenRow = await client.query<{ status: string }>(
      `SELECT status FROM vote_tokens
       WHERE token_hash = $1 AND election_id = $2
       FOR UPDATE`,
      [tokenHash, election_id]
    );

    if (tokenRow.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(401).json({ error: "Unknown token" });
      return;
    }

    if (tokenRow.rows[0].status !== "issued") {
      await client.query("ROLLBACK");
      res.status(409).json({ error: "Token already used" });
      return;
    }

    const ballotId = uuidv4();
    const receipt = receiptHash(`${ballotId}:${encrypted_vote}:${signature}`);

    const existingHashes = await client.query<{ merkle_hash: string }>(
      "SELECT merkle_hash FROM ballots WHERE election_id = $1 ORDER BY submitted_at ASC",
      [election_id]
    );

    const merkle = await merkleAdd(
      existingHashes.rows.map((row) => row.merkle_hash),
      receipt
    );

    await client.query(
      `INSERT INTO ballots (id, election_id, encrypted_vote, admin_signature, merkle_hash, receipt_hash)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ballotId, election_id, encrypted_vote, signature, merkle.leaf_hash, receipt]
    );

    await client.query(
      `UPDATE vote_tokens
       SET status = 'used', used_at = NOW()
       WHERE token_hash = $1 AND election_id = $2`,
      [tokenHash, election_id]
    );

    await client.query("UPDATE elections SET merkle_root = $2 WHERE election_id = $1", [election_id, merkle.merkle_root]);

    await client.query("COMMIT");

    res.json({ receipt_hash: receipt, merkle_root: merkle.merkle_root });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

router.get("/verify/:receipt_hash", async (req, res, next) => {
  try {
    const { receipt_hash } = req.params;
    const found = await query("SELECT 1 FROM ballots WHERE receipt_hash = $1", [receipt_hash]);
    res.json({ counted: (found.rowCount ?? 0) > 0 });
  } catch (err) {
    next(err);
  }
});

export default router;
