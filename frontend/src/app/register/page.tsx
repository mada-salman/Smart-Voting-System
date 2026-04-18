import RegisterPageClient from "@/features/auth/RegisterPageClient";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <RegisterPageClient nextPath={params.next} />;
}
