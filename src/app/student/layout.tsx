import type { ReactNode } from "react";
import { ProtectedHeader } from "@/components/protected-header";
import { requireStudent } from "@/lib/auth/guards";

export default async function StudentLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { profile } = await requireStudent();

  return (
    <>
      <ProtectedHeader area="Student" name={profile.display_name} />
      {children}
    </>
  );
}

