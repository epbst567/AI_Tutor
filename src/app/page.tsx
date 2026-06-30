import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <section className="shell grid gap-10 py-20 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
        <div>
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">Intermediate Python pilot</p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-6xl">
            Learn Python with help grounded in your course.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
            Ask questions, work through ideas, and practice at your pace. Course access requires a verified email and pilot invite code.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link className="button" href="/signup">Create pilot account</Link>
            <Link className="button button-secondary" href="/login">Sign in</Link>
          </div>
        </div>
        <aside className="card p-6 sm:p-8">
          <h2 className="text-xl font-bold">Pilot boundaries</h2>
          <ul className="mt-5 grid gap-4 text-slate-600">
            <li><strong className="text-slate-900">Course-based:</strong> answers use released Intermediate Python material.</li>
            <li><strong className="text-slate-900">Learning help:</strong> guidance and hints support your own work.</li>
            <li><strong className="text-slate-900">Formative:</strong> practice progress is not an official grade.</li>
            <li><strong className="text-slate-900">Privacy:</strong> real patient data does not belong here.</li>
          </ul>
        </aside>
      </section>
    </main>
  );
}

