import PortalShell from "@/components/ui/PortalShell";
import { RequireAuth } from "@/features/auth/guards";

export default function VoterLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth role="voter">
      <PortalShell
        title="Voter Portal"
        subtitle="Cast encrypted ballots and verify ledger receipts."
        links={[
          { href: "/app", label: "Dashboard" },
          { href: "/app/verify", label: "Verify Receipt" },
        ]}
      >
        {children}
      </PortalShell>
    </RequireAuth>
  );
}
