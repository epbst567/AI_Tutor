import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Verify email" };

type VerifyEmailPageProps = {
  searchParams: Promise<{ sent?: string }>;
};

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const { sent } = await searchParams;

  return (
    <AuthCard
      eyebrow="One more step"
      title="Verify your email"
      description={sent === "1" ? "Check your inbox and open the verification link." : "Course access requires a verified email address."}
    >
      <p className="notice">Verification links expire. If yours no longer works, create the account again to request a new link.</p>
      <Link className="button mt-6 w-full" href="/login">Return to sign in</Link>
    </AuthCard>
  );
}
