import { apiRequest } from "@/lib/http";

export async function getSigningKey(): Promise<{ n: string; e: string }> {
  return apiRequest<{ n: string; e: string }>("/api/vote/signing-key");
}

export async function requestVoteToken(
  token: string,
  payload: { election_id: string; blinded_token: string; token_hash: string }
): Promise<{ signed_blinded_token: string }> {
  return apiRequest<{ signed_blinded_token: string }>("/api/vote/request-token", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export async function encryptVote(payload: {
  election_id: string;
  candidate_index: number;
}): Promise<{ encrypted_vote: string }> {
  return apiRequest<{ encrypted_vote: string }>("/api/vote/encrypt", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function castVote(payload: {
  election_id: string;
  encrypted_vote: string;
  signature: string;
  token: string;
}): Promise<{ receipt_hash: string; merkle_root: string }> {
  return apiRequest<{ receipt_hash: string; merkle_root: string }>("/api/vote/cast", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
