CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE elections (
  election_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  candidates JSONB NOT NULL,
  public_key TEXT NOT NULL,
  merkle_root TEXT,
  results JSONB,
  is_open BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE voters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  national_id TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  has_voted BOOLEAN DEFAULT false
);

CREATE TABLE election_votes (
  election_id UUID NOT NULL REFERENCES elections(election_id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  requested_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (election_id, voter_id)
);

CREATE TABLE vote_tokens (
  token_hash TEXT PRIMARY KEY,
  election_id UUID NOT NULL REFERENCES elections(election_id) ON DELETE CASCADE,
  voter_id UUID REFERENCES voters(id) ON DELETE SET NULL,
  signed_blinded_token TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('issued', 'used')),
  used_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE ballots (
  id UUID PRIMARY KEY,
  election_id UUID REFERENCES elections(election_id) ON DELETE CASCADE,
  encrypted_vote TEXT NOT NULL,
  admin_signature TEXT NOT NULL,
  merkle_hash TEXT,
  receipt_hash TEXT UNIQUE,
  submitted_at TIMESTAMP DEFAULT NOW()
  -- NO voter foreign key — by design
);

CREATE INDEX idx_ballots_election_id ON ballots(election_id);
CREATE INDEX idx_vote_tokens_election_id ON vote_tokens(election_id);
CREATE INDEX idx_ballots_receipt_hash ON ballots(receipt_hash);
