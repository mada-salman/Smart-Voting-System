import LoginPageClient from "@/features/auth/LoginPageClient";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <LoginPageClient nextPath={params.next} />;
}
