import type { Metadata } from "next";
import Link from "next/link";
import { login } from "@/app/auth/actions";
import { AuthCard } from "@/components/auth-card";
import { safeNextPath } from "@/lib/auth/redirect";

export const metadata: Metadata = { title: "Sign in" };

type LoginPageProps = {
  searchParams: Promise<{ error?: string; message?: string; next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/student");

  return (
    <AuthCard eyebrow="Welcome back" title="Sign in" description="Use your verified pilot account.">
      {params.error && <p className="error-message mb-5" role="alert">{params.error}</p>}
      {params.message && <p className="success-message mb-5">{params.message}</p>}
      <form action={login} className="grid gap-5">
        <input name="next" type="hidden" value={next} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input autoComplete="email" id="email" name="email" required type="email" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input autoComplete="current-password" id="password" minLength={10} name="password" required type="password" />
        </div>
        <button className="button w-full" type="submit">Sign in</button>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        Need an account? <Link className="font-bold text-blue-700 underline" href="/signup">Join pilot</Link>
      </p>
    </AuthCard>
  );
}

