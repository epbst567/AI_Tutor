import Link from "next/link";
import { signout } from "@/app/auth/actions";

type ProtectedHeaderProps = {
  area: "Student" | "Instructor";
  name: string;
};

export function ProtectedHeader({ area, name }: ProtectedHeaderProps) {
  return (
    <div className="border-b border-slate-200 bg-slate-950 text-white">
      <div className="shell flex flex-wrap items-center justify-between gap-4 py-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-300">{area} area</p>
          <p className="mt-1 font-semibold">{name}</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Link className="rounded-lg px-3 py-2 hover:bg-white/10" href={area === "Student" ? "/student" : "/instructor"}>
            Home
          </Link>
          <form action={signout}>
            <button className="rounded-lg border border-white/25 px-3 py-2 hover:bg-white/10" type="submit">Sign out</button>
          </form>
        </div>
      </div>
    </div>
  );
}

