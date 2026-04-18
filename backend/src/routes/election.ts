import { Router } from "express";
import { query } from "../db";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { generateKeypair, tallyVotes } from "../services/cryptoClient";

const router = Router();

const privateKeyStore = new Map<string, string>();

router.get("/", async (_req, res, next) => {
  try {
    const elections = await query<{
      election_id: string;
      title: string;
      candidates: string[];
      is_open: boolean;
      created_at: string;
      results: number[] | null;
      merkle_root: string | null;
    }>(
      `SELECT election_id, title, candidates, is_open, created_at, results, merkle_root
       FROM elections
       ORDER BY created_at DESC`
    );

    res.json({ elections: elections.rows });
  } catch (err) {
    next(err);
  }
});

router.post("/create", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { title, candidates } = req.body as { title?: string; candidates?: string[] };

    if (!title || !Array.isArray(candidates) || candidates.length < 2) {
      res.status(400).json({ error: "title and at least 2 candidates are required" });
      return;
    }

    const keypair = await generateKeypair();

    const created = await query<{ election_id: string }>(
      `INSERT INTO elections (title, candidates, public_key)
       VALUES ($1, $2::jsonb, $3)
       RETURNING election_id`,
      [title, JSON.stringify(candidates), keypair.public_key]
    );

    const electionId = created.rows[0].election_id;
    privateKeyStore.set(electionId, keypair.private_key);

    res.json({ election_id: electionId, private_key: keypair.private_key });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const election = await query<{
      election_id: string;
      title: string;
      candidates: string[];
      public_key: string;
      merkle_root: string | null;
      is_open: boolean;
      created_at: string;
      results: number[] | null;
    }>(
      `SELECT election_id, title, candidates, public_key, merkle_root, is_open, created_at, results
       FROM elections
       WHERE election_id = $1`,
      [req.params.id]
    );

    if (election.rowCount === 0) {
      res.status(404).json({ error: "Election not found" });
      return;
    }

    res.json(election.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/close", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const electionId = String(req.params.id);

    const election = await query<{ public_key: string; candidates: string[]; is_open: boolean }>(
      "SELECT public_key, candidates, is_open FROM elections WHERE election_id = $1",
      [electionId]
    );

    if (election.rowCount === 0) {
      res.status(404).json({ error: "Election not found" });
      return;
    }

    const electionRow = election.rows[0];
    if (!electionRow.is_open) {
      res.status(400).json({ error: "Election already closed" });
      return;
    }

    const privateKey = privateKeyStore.get(electionId);
    if (!privateKey) {
      res.status(409).json({ error: "Private key unavailable in memory for this election" });
      return;
    }

    const ballots = await query<{ encrypted_vote: string }>(
      "SELECT encrypted_vote FROM ballots WHERE election_id = $1 ORDER BY submitted_at ASC",
      [electionId]
    );

    const tally = await tallyVotes(
      electionRow.public_key,
      privateKey,
      ballots.rows.map((row) => row.encrypted_vote),
      electionRow.candidates.length
    );

    await query("UPDATE elections SET is_open = false, results = $2::jsonb WHERE election_id = $1", [
      electionId,
      JSON.stringify(tally.results),
    ]);

    res.json({ election_id: electionId, is_open: false, results: tally.results });
  } catch (err) {
    next(err);
  }
});

export default router;
