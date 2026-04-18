import PortalShell from "@/components/ui/PortalShell";
import { RequireAuth } from "@/features/auth/guards";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth role="admin">
      <PortalShell
        title="Admin Portal"
        subtitle="Operate election lifecycle with explicit controls."
        links={[
          { href: "/admin", label: "Dashboard" },
          { href: "/admin/elections/new", label: "Create Election" },
        ]}
      >
        {children}
      </PortalShell>
    </RequireAuth>
  );
}
