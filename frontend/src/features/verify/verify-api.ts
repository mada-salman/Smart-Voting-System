import { apiRequest } from "@/lib/http";

export async function verifyReceipt(receiptHash: string): Promise<{ counted: boolean }> {
  return apiRequest<{ counted: boolean }>(`/api/verify/${receiptHash}`);
}
