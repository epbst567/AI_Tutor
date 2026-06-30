import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell py-20">
      <div className="card mx-auto max-w-xl p-8 text-center">
        <p className="text-sm font-bold uppercase tracking-wider text-blue-700">404</p>
        <h1 className="mt-3 text-3xl font-bold">Page not found</h1>
        <p className="mt-3 text-slate-600">This page does not exist or is no longer available.</p>
        <Link className="button mt-6" href="/">Return home</Link>
      </div>
    </main>
  );
}
