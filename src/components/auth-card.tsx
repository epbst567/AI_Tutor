import type { ReactNode } from "react";

type AuthCardProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthCard({ eyebrow, title, description, children }: AuthCardProps) {
  return (
    <main className="shell py-16">
      <section className="card mx-auto max-w-md p-6 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-3 leading-7 text-slate-600">{description}</p>
        <div className="mt-7">{children}</div>
      </section>
    </main>
  );
}

