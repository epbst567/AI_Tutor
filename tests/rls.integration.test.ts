import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const shouldRun = process.env.RUN_RLS_INTEGRATION === "true";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

describe.runIf(shouldRun)("RLS with separate user JWTs", () => {
  const suffix = crypto.randomUUID();
  const password = `Pilot-test-${suffix}!`;
  let admin: SupabaseClient;
  const userIds: string[] = [];
  let institutionId = "";
  let courseId = "";
  let sectionId = "";
  let studentAUserId = "";
  let studentA: SupabaseClient;
  let studentB: SupabaseClient;
  let instructorClient: SupabaseClient;
  let outsider: SupabaseClient;
  const storagePaths: string[] = [];

  async function createUser(label: string): Promise<User> {
    const { data, error } = await admin.auth.admin.createUser({
      email: `${label}-${suffix}@example.test`, password, email_confirm: true
    });
    if (error || !data.user) throw error ?? new Error("User creation failed");
    userIds.push(data.user.id);
    return data.user;
  }

  async function signedInClient(email: string) {
    const client = createClient(url, anonKey, { auth: { persistSession: false } });
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return client;
  }

  async function createInvite(code: string, expiresAt: Date, maxRedemptions = 1) {
    const codeHash = `\\x${createHash("sha256").update(code.toLowerCase()).digest("hex")}`;
    const { data, error } = await admin.from("invite_codes").insert({
      institution_id: institutionId,
      section_id: sectionId,
      code_hash: codeHash,
      expires_at: expiresAt.toISOString(),
      max_redemptions: maxRedemptions
    }).select("id").single();
    if (error) throw error;
    return data.id as string;
  }

  beforeAll(async () => {
    if (!url || !anonKey || !serviceKey) throw new Error("RLS integration environment is incomplete");
    admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const [a, b, instructor, unrelated] = await Promise.all([
      createUser("student-a"), createUser("student-b"), createUser("instructor"), createUser("outsider")
    ]);
    studentAUserId = a.id;

    const { data: institution, error: institutionError } = await admin.from("institutions").insert({ name: `RLS ${suffix}` }).select("id").single();
    if (institutionError) throw institutionError;
    institutionId = institution.id;

    const profiles = [
      { user_id: a.id, institution_id: institutionId, display_name: "Student A", role: "student" },
      { user_id: b.id, institution_id: institutionId, display_name: "Student B", role: "student" },
      { user_id: instructor.id, institution_id: institutionId, display_name: "Instructor", role: "instructor" }
    ];
    const { error: profileError } = await admin.from("profiles").insert(profiles);
    if (profileError) throw profileError;

    const { data: course, error: courseError } = await admin.from("courses").insert({ institution_id: institutionId, code: `RLS-${suffix}`, title: "RLS Test" }).select("id").single();
    if (courseError) throw courseError;
    courseId = course.id;
    const { data: section, error: sectionError } = await admin.from("course_sections").insert({ institution_id: institutionId, course_id: courseId, term: "Test", name: "A" }).select("id").single();
    if (sectionError) throw sectionError;
    sectionId = section.id;
    const { error: setupError } = await admin.from("course_memberships").insert({ institution_id: institutionId, course_id: courseId, user_id: instructor.id, membership_role: "instructor" });
    if (setupError) throw setupError;
    const { error: enrollmentError } = await admin.from("enrollments").insert([
      { institution_id: institutionId, section_id: section.id, user_id: a.id },
      { institution_id: institutionId, section_id: section.id, user_id: b.id }
    ]);
    if (enrollmentError) throw enrollmentError;

    [studentA, studentB, instructorClient, outsider] = await Promise.all([
      signedInClient(a.email!), signedInClient(b.email!), signedInClient(instructor.email!), signedInClient(unrelated.email!)
    ]);
  }, 30_000);

  afterAll(async () => {
    if (storagePaths.length) await admin.storage.from("course-content").remove(storagePaths);
    for (const userId of userIds) await admin.auth.admin.deleteUser(userId);
    if (institutionId) await admin.from("institutions").delete().eq("id", institutionId);
  });

  it("prevents students from reading another student profile", async () => {
    const { data } = await studentA.from("profiles").select("display_name");
    expect(data?.map((row) => row.display_name)).toEqual(["Student A"]);
    const { data: bData } = await studentB.from("profiles").select("display_name");
    expect(bData?.map((row) => row.display_name)).toEqual(["Student B"]);
  });

  it("prevents a student from escalating their role", async () => {
    const { data: changed } = await studentA.from("profiles").update({ role: "admin" }).eq("display_name", "Student A").select("role");
    expect(changed).toEqual([]);
    const { data: current } = await studentA.from("profiles").select("role").single();
    expect(current?.role).toBe("student");
  });

  it("prevents an unrelated authenticated user from reading the course", async () => {
    const { data, error } = await outsider.from("courses").select("id").eq("id", courseId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("prevents students from deleting enrollment or creating instructor membership", async () => {
    const { data: deleted } = await studentA.from("enrollments").delete().eq("section_id", sectionId).select("id");
    expect(deleted).toEqual([]);

    const { error: membershipError } = await studentA.from("course_memberships").insert({
      institution_id: institutionId,
      course_id: courseId,
      user_id: studentAUserId,
      membership_role: "instructor"
    });
    expect(membershipError).not.toBeNull();

    const { count } = await admin.from("enrollments").select("id", { count: "exact", head: true }).eq("user_id", studentAUserId).eq("section_id", sectionId);
    expect(count).toBe(1);
  });

  it("rejects invalid and expired invite codes", async () => {
    const invitee = await createUser("invite-invalid");
    const client = await signedInClient(invitee.email!);
    const { error: invalidError } = await client.rpc("redeem_invite_code", { p_code: "NOT-A-REAL-CODE", p_display_name: "Invitee" });
    expect(invalidError).not.toBeNull();

    const expiredCode = `EXPIRED-${suffix}`;
    await createInvite(expiredCode, new Date(Date.now() - 60_000));
    const { error: expiredError } = await client.rpc("redeem_invite_code", { p_code: expiredCode, p_display_name: "Invitee" });
    expect(expiredError).not.toBeNull();
  });

  it("redeems a one-use invite atomically and rejects reuse", async () => {
    const [first, second] = await Promise.all([createUser("invite-first"), createUser("invite-second")]);
    const [firstClient, secondClient] = await Promise.all([signedInClient(first.email!), signedInClient(second.email!)]);
    const code = `ONE-USE-${suffix}`;
    const inviteId = await createInvite(code, new Date(Date.now() + 60_000));

    const results = await Promise.all([
      firstClient.rpc("redeem_invite_code", { p_code: code, p_display_name: "First" }),
      secondClient.rpc("redeem_invite_code", { p_code: code, p_display_name: "Second" })
    ]);
    expect(results.filter((result) => result.error === null)).toHaveLength(1);
    expect(results.filter((result) => result.error !== null)).toHaveLength(1);

    const { data: invite } = await admin.from("invite_codes").select("redemption_count").eq("id", inviteId).single();
    expect(invite?.redemption_count).toBe(1);

    const successfulClient = results[0].error === null ? firstClient : secondClient;
    const { error: reuseError } = await successfulClient.rpc("redeem_invite_code", { p_code: code, p_display_name: "Again" });
    expect(reuseError).not.toBeNull();
  });

  it("keeps answer-key files private while allowing published student material", async () => {
    const basePath = `${institutionId}/${courseId}/${suffix}`;
    const studentPath = `${basePath}/student-material.pdf`;
    const answerPath = `${basePath}/answer-key.pdf`;
    const assessmentPath = `${basePath}/assessment.pdf`;
    storagePaths.push(studentPath, answerPath, assessmentPath);

    const { error: documentError } = await admin.from("documents").insert([
      {
        institution_id: institutionId,
        course_id: courseId,
        title: `Student material ${suffix}`,
        file_path: studentPath,
        file_type: "pdf",
        classification: "student_material",
        status: "published"
      },
      {
        institution_id: institutionId,
        course_id: courseId,
        title: `Answer key ${suffix}`,
        file_path: answerPath,
        file_type: "pdf",
        classification: "answer_key",
        status: "reviewed"
      },
      {
        institution_id: institutionId,
        course_id: courseId,
        title: `Assessment ${suffix}`,
        file_path: assessmentPath,
        file_type: "pdf",
        classification: "assessment",
        status: "draft"
      }
    ]);
    if (documentError) throw documentError;

    for (const path of storagePaths.slice(-3)) {
      const { error } = await admin.storage.from("course-content").upload(path, Buffer.from("%PDF-1.4 test"), { contentType: "application/pdf" });
      if (error) throw error;
    }

    const { error: studentFileError } = await studentA.storage.from("course-content").download(studentPath);
    expect(studentFileError).toBeNull();
    const { error: answerFileError } = await studentA.storage.from("course-content").download(answerPath);
    expect(answerFileError).not.toBeNull();
    const { error: assessmentFileError } = await studentA.storage.from("course-content").download(assessmentPath);
    expect(assessmentFileError).not.toBeNull();
    const { error: signedAnswerError } = await studentA.storage.from("course-content").createSignedUrl(answerPath, 60);
    expect(signedAnswerError).not.toBeNull();

    const { data: answerDocuments } = await studentA.from("documents").select("id").eq("file_path", answerPath);
    expect(answerDocuments).toEqual([]);
    const { error: instructorAnswerError } = await instructorClient.storage.from("course-content").download(answerPath);
    expect(instructorAnswerError).toBeNull();
  });

  it("filters answer keys inside vector retrieval", async () => {
    const vector = `[1,${Array(511).fill(0).join(",")}]`;
    const { data: documents, error: documentError } = await admin.from("documents").insert([
      {
        institution_id: institutionId,
        course_id: courseId,
        title: `Vector student ${suffix}`,
        file_path: `${institutionId}/${courseId}/${suffix}/vector-student.pdf`,
        file_type: "pdf",
        classification: "student_material",
        status: "published"
      },
      {
        institution_id: institutionId,
        course_id: courseId,
        title: `Vector answer ${suffix}`,
        file_path: `${institutionId}/${courseId}/${suffix}/vector-answer.pdf`,
        file_type: "pdf",
        classification: "answer_key",
        status: "published"
      }
    ]).select("id, classification");
    if (documentError || !documents) throw documentError ?? new Error("Vector documents failed");
    const studentDocument = documents.find((document) => document.classification === "student_material")!;
    const answerDocument = documents.find((document) => document.classification === "answer_key")!;

    const { error: chunkError } = await admin.from("document_chunks").insert([
      {
        institution_id: institutionId,
        document_id: studentDocument.id,
        content: "Released explanation of Python return values.",
        embedding: vector,
        page_number: 2,
        content_hash: createHash("sha256").update("student-vector").digest("hex")
      },
      {
        institution_id: institutionId,
        document_id: answerDocument.id,
        content: "PRIVATE ANSWER KEY CONTENT",
        embedding: vector,
        page_number: 9,
        content_hash: createHash("sha256").update("answer-vector").digest("hex")
      }
    ]);
    if (chunkError) throw chunkError;

    const { data, error } = await studentA.rpc("match_student_document_chunks", {
      p_course_id: courseId,
      p_topic_id: null,
      p_query_embedding: vector,
      p_match_threshold: 0.5,
      p_match_count: 20
    });
    expect(error).toBeNull();
    expect(data?.some((chunk: { content: string }) => chunk.content.includes("Released explanation"))).toBe(true);
    expect(data?.some((chunk: { content: string }) => chunk.content.includes("PRIVATE ANSWER"))).toBe(false);
  });

  it("activates a new version only after embedded chunks exist", async () => {
    const vector = `[1,${Array(511).fill(0).join(",")}]`;
    const title = `Versioned document ${suffix}`;
    const { data: documents, error: documentError } = await admin.from("documents").insert([
      {
        institution_id: institutionId,
        course_id: courseId,
        title,
        file_path: `${institutionId}/${courseId}/${suffix}/version-1.pdf`,
        file_type: "pdf",
        classification: "student_material",
        version: 1,
        status: "published"
      },
      {
        institution_id: institutionId,
        course_id: courseId,
        title,
        file_path: `${institutionId}/${courseId}/${suffix}/version-2.pdf`,
        file_type: "pdf",
        classification: "student_material",
        version: 2,
        status: "draft"
      }
    ]).select("id, version");
    if (documentError || !documents) throw documentError ?? new Error("Version setup failed");
    const oldDocument = documents.find((document) => document.version === 1)!;
    const newDocument = documents.find((document) => document.version === 2)!;

    const { error: chunkError } = await admin.from("document_chunks").insert([
      {
        institution_id: institutionId,
        document_id: oldDocument.id,
        content: "Old searchable content",
        embedding: vector,
        content_hash: createHash("sha256").update("old-version").digest("hex")
      },
      {
        institution_id: institutionId,
        document_id: newDocument.id,
        content: "New searchable content",
        embedding: vector,
        content_hash: createHash("sha256").update("new-version").digest("hex")
      }
    ]);
    if (chunkError) throw chunkError;

    const { error: activationError } = await admin.rpc("activate_document_version", {
      p_document_id: newDocument.id,
      p_publish: true
    });
    expect(activationError).toBeNull();

    const { data: statuses } = await admin.from("documents").select("id, status").in("id", [oldDocument.id, newDocument.id]);
    expect(statuses?.find((document) => document.id === oldDocument.id)?.status).toBe("archived");
    expect(statuses?.find((document) => document.id === newDocument.id)?.status).toBe("published");
    const { data: oldChunk } = await admin.from("document_chunks").select("is_active").eq("document_id", oldDocument.id).single();
    expect(oldChunk?.is_active).toBe(false);
  });
});
