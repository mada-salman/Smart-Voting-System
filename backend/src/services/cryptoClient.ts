import axios from "axios";

const baseUrl = process.env.CRYPTO_SERVICE_URL;

if (!baseUrl) {
  throw new Error("CRYPTO_SERVICE_URL is required");
}

const client = axios.create({
  baseURL: baseUrl,
  timeout: 10000,
});

export async function getSigningPublicKey(): Promise<{ n: string; e: string }> {
  const { data } = await client.get("/signing-public-key");
  return data;
}

export async function generateKeypair(): Promise<{ public_key: string; private_key: string }> {
  const { data } = await client.post("/generate-keypair", {});
  return data;
}

export async function encryptVote(public_key: string, candidate_index: number): Promise<{ encrypted_vote: string }> {
  const { data } = await client.post("/encrypt-vote", { public_key, candidate_index });
  return data;
}

export async function tallyVotes(
  public_key: string,
  private_key: string,
  encrypted_votes: string[],
  candidate_count: number
): Promise<{ results: number[] }> {
  const { data } = await client.post("/tally", {
    public_key,
    private_key,
    encrypted_votes,
    candidate_count,
  });
  return data;
}

export async function blindSign(blinded_token: string): Promise<{ signed_blinded_token: string }> {
  const { data } = await client.post("/blind-sign", { blinded_token });
  return data;
}

export async function verifySignature(token: string, signature: string): Promise<{ valid: boolean }> {
  const { data } = await client.post("/verify-signature", { token, signature });
  return data;
}

export async function merkleAdd(existing_hashes: string[], new_data: string): Promise<{ merkle_root: string; leaf_hash: string }> {
  const { data } = await client.post("/merkle-add", { existing_hashes, new_data });
  return data;
}

export async function merkleVerify(merkle_root: string, leaf_hash: string, all_hashes: string[]): Promise<{ verified: boolean }> {
  const { data } = await client.post("/merkle-verify", { merkle_root, leaf_hash, all_hashes });
  return data;
}
