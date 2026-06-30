import type { ReactNode } from "react";
import { ProtectedHeader } from "@/components/protected-header";
import { requireInstructor } from "@/lib/auth/guards";

export default async function InstructorLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { profile } = await requireInstructor();

  return (
    <>
      <ProtectedHeader area="Instructor" name={profile.display_name} />
      {children}
    </>
  );
}

