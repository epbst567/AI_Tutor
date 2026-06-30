import type { Metadata } from "next";
import Link from "next/link";
import { signup } from "@/app/auth/actions";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Join pilot" };

type SignupPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { error } = await searchParams;

  return (
    <AuthCard eyebrow="Five-user pilot" title="Create account" description="Verify your email before entering a course invite code.">
      {error && <p className="error-message mb-5" role="alert">{error}</p>}
      <form action={signup} className="grid gap-5">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input autoComplete="email" id="email" name="email" required type="email" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input aria-describedby="password-help" autoComplete="new-password" id="password" minLength={10} name="password" required type="password" />
          <p className="text-sm text-slate-500" id="password-help">Use at least 10 characters.</p>
        </div>
        <button className="button w-full" type="submit">Create account</button>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        Already registered? <Link className="font-bold text-blue-700 underline" href="/login">Sign in</Link>
      </p>
    </AuthCard>
  );
}

