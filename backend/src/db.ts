import { Pool, QueryResult, QueryResultRow } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

export const pool = new Pool({ connectionString });

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, values);
}

export async function checkDbConnection(): Promise<void> {
  await query("SELECT 1");
}

export async function waitForDbConnection(attempts = 15, delayMs = 2000): Promise<void> {
  let lastError: unknown;

  for (let i = 1; i <= attempts; i += 1) {
    try {
      await checkDbConnection();
      return;
    } catch (err) {
      lastError = err;
      if (i < attempts) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Database connection failed");
}

export async function ensureSchema(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS election_votes (
      election_id UUID NOT NULL REFERENCES elections(election_id) ON DELETE CASCADE,
      voter_id UUID NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
      requested_at TIMESTAMP DEFAULT NOW(),
      PRIMARY KEY (election_id, voter_id)
    )
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS vote_tokens (
      token_hash TEXT PRIMARY KEY,
      election_id UUID NOT NULL REFERENCES elections(election_id) ON DELETE CASCADE,
      voter_id UUID REFERENCES voters(id) ON DELETE SET NULL,
      signed_blinded_token TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('issued', 'used')),
      used_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await query("ALTER TABLE elections ADD COLUMN IF NOT EXISTS results JSONB");
  await query("ALTER TABLE ballots ADD COLUMN IF NOT EXISTS receipt_hash TEXT");

  await query("CREATE UNIQUE INDEX IF NOT EXISTS idx_ballots_receipt_hash ON ballots(receipt_hash)");
  await query("CREATE INDEX IF NOT EXISTS idx_ballots_election_id ON ballots(election_id)");
  await query("CREATE INDEX IF NOT EXISTS idx_vote_tokens_election_id ON vote_tokens(election_id)");
}
