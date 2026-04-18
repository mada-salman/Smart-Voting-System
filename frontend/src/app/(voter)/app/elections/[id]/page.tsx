import VoterElectionView from "@/features/vote/VoterElectionView";

export default async function VoterElectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VoterElectionView electionId={id} />;
}
