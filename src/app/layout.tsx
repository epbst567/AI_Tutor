import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Health Informatics AI Tutor",
    template: "%s | Health Informatics AI Tutor"
  },
  description: "Course-grounded tutoring for the Intermediate Python pilot."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="shell flex min-h-16 items-center justify-between gap-4 py-3">
            <Link className="font-bold tracking-tight text-slate-950" href="/">
              Health Informatics AI Tutor
            </Link>
            <nav aria-label="Main navigation" className="flex items-center gap-2 text-sm font-semibold">
              <Link className="rounded-lg px-3 py-2 hover:bg-slate-100" href="/login">Sign in</Link>
              <Link className="button min-h-10 px-4" href="/signup">Join pilot</Link>
            </nav>
          </div>
        </header>
        <div className="border-b border-amber-200 bg-amber-50 text-amber-950">
          <p className="shell py-2 text-center text-sm font-medium">
            Do not enter patient names, identifiers, PHI, or real clinical data.
          </p>
        </div>
        {children}
        <footer className="shell py-10 text-sm text-slate-500">
          Pilot learning tool. Practice results are not official grades.
        </footer>
      </body>
    </html>
  );
}

