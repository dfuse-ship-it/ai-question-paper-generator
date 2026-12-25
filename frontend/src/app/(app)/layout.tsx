import { AuthGuard } from "@/components/AuthGuard";
import { AppShell } from "@/components/Sidebar";

export default function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <AppShell>{children}</AppShell>
    </AuthGuard>
  );
}
