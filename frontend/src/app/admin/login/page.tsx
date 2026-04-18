import AdminLoginPageClient from "@/features/auth/AdminLoginPageClient";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <AdminLoginPageClient nextPath={params.next} />;
}
