import { apiRequest } from "@/lib/http";

export type ElectionSummary = {
  election_id: string;
  title: string;
  candidates: string[];
  is_open: boolean;
  created_at: string;
  results: number[] | null;
  merkle_root: string | null;
};

export type ElectionDetail = {
  election_id: string;
  title: string;
  candidates: string[];
  public_key: string;
  merkle_root: string | null;
  is_open: boolean;
  created_at: string;
  results: number[] | null;
};

export async function listElections(token?: string | null): Promise<ElectionSummary[]> {
  const data = await apiRequest<{ elections: ElectionSummary[] }>("/api/election", { token });
  return data.elections;
}

export async function getElection(id: string): Promise<ElectionDetail> {
  return apiRequest<ElectionDetail>(`/api/election/${id}`);
}

export async function createElection(
  token: string,
  payload: { title: string; candidates: string[] }
): Promise<{ election_id: string; private_key: string }> {
  return apiRequest<{ election_id: string; private_key: string }>("/api/election/create", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export async function closeElection(
  token: string,
  electionId: string
): Promise<{ election_id: string; is_open: boolean; results: number[] }> {
  return apiRequest<{ election_id: string; is_open: boolean; results: number[] }>(`/api/election/${electionId}/close`, {
    method: "POST",
    token,
  });
}
