import { redirect } from "next/navigation";

export default async function LegacyVoteSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ receipt?: string }>;
}) {
  const { receipt } = await searchParams;
  redirect(`/app/vote/success${receipt ? `?receipt=${encodeURIComponent(receipt)}` : ""}`);
}
