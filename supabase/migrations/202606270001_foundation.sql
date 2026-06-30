begin;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

create type public.app_role as enum ('student', 'instructor', 'admin');
create type public.membership_role as enum ('instructor', 'teaching_assistant');
create type public.document_classification as enum ('student_material', 'practice_questions', 'answer_key', 'assessment');
create type public.document_status as enum ('draft', 'reviewed', 'published', 'archived', 'failed');
create type public.conversation_mode as enum ('tutor', 'quiz_review');
create type public.message_role as enum ('student', 'assistant', 'system');
create type public.quiz_status as enum ('generating', 'active', 'completed', 'failed');
create type public.quiz_item_type as enum ('multiple_choice', 'short_answer', 'code_reading', 'debugging');

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  created_at timestamptz not null default now()
);

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete restrict,
  display_name text not null check (char_length(display_name) between 1 and 120),
  role public.app_role not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  code text not null check (char_length(code) between 2 and 40),
  title text not null check (char_length(title) between 2 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, code)
);

create table public.course_memberships (
  institution_id uuid not null references public.institutions(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  membership_role public.membership_role not null default 'instructor',
  created_at timestamptz not null default now(),
  primary key (course_id, user_id)
);

create table public.course_sections (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  term text not null check (char_length(term) between 2 and 80),
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (course_id, term, name)
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  section_id uuid not null references public.course_sections(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, section_id)
);

create table public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  section_id uuid not null references public.course_sections(id) on delete cascade,
  code_hash bytea not null unique,
  expires_at timestamptz not null,
  max_redemptions integer not null check (max_redemptions between 1 and 10000),
  redemption_count integer not null default 0 check (redemption_count >= 0 and redemption_count <= max_redemptions),
  created_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  sort_order integer not null check (sort_order >= 0),
  created_at timestamptz not null default now(),
  unique (course_id, sort_order)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null check (char_length(title) between 1 and 240),
  file_path text not null unique,
  file_type text not null check (file_type in ('pdf', 'docx')),
  classification public.document_classification not null,
  version integer not null default 1 check (version > 0),
  status public.document_status not null default 'draft',
  content_hash text,
  created_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  content text not null check (char_length(content) > 0),
  embedding extensions.vector(512),
  page_number integer check (page_number is null or page_number > 0),
  section_name text,
  content_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.tutor_profiles (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.topic_mastery (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  score integer not null default 50 check (score between 0 and 100),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_evidence numeric(2,1) check (last_evidence in (0, 0.5, 1)),
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete restrict,
  mode public.conversation_mode not null default 'tutor',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role public.message_role not null,
  content text not null check (char_length(content) between 1 and 50000),
  created_at timestamptz not null default now()
);

create table public.message_citations (
  message_id uuid not null references public.messages(id) on delete cascade,
  chunk_id uuid not null references public.document_chunks(id) on delete restrict,
  citation_order integer not null check (citation_order >= 0),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  primary key (message_id, chunk_id),
  unique (message_id, citation_order)
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete restrict,
  status public.quiz_status not null default 'generating',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.quiz_items (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  item_type public.quiz_item_type not null,
  prompt text not null,
  answer_spec jsonb not null check (jsonb_typeof(answer_spec) = 'object'),
  rubric jsonb not null check (jsonb_typeof(rubric) = 'object'),
  difficulty integer not null check (difficulty between 1 and 5),
  source_chunk_ids uuid[] not null check (cardinality(source_chunk_ids) > 0),
  sort_order integer not null check (sort_order >= 0),
  unique (quiz_id, sort_order)
);

create table public.quiz_responses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  quiz_item_id uuid not null references public.quiz_items(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  response text not null,
  evidence_score numeric(2,1) check (evidence_score in (0, 0.5, 1)),
  feedback text,
  evaluation jsonb,
  created_at timestamptz not null default now(),
  unique (quiz_item_id, user_id)
);

create table public.usage_log (
  id bigint generated always as identity primary key,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid references public.profiles(user_id) on delete set null,
  operation text not null,
  provider text not null,
  model text not null,
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  estimated_cost numeric(12,6) not null check (estimated_cost >= 0),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  actor_id uuid references public.profiles(user_id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index course_memberships_user_idx on public.course_memberships(user_id);
create index course_sections_course_idx on public.course_sections(course_id);
create index enrollments_user_idx on public.enrollments(user_id);
create index enrollments_section_idx on public.enrollments(section_id);
create index topics_course_idx on public.topics(course_id, sort_order);
create index documents_course_topic_idx on public.documents(course_id, topic_id, status, classification);
create index chunks_document_active_idx on public.document_chunks(document_id, is_active);
create index conversations_user_idx on public.conversations(user_id, updated_at desc);
create index messages_conversation_idx on public.messages(conversation_id, created_at);
create index quizzes_user_topic_idx on public.quizzes(user_id, topic_id, created_at desc);
create index usage_log_institution_date_idx on public.usage_log(institution_id, created_at desc);

create or replace function app.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function app.set_updated_at();
create trigger courses_set_updated_at before update on public.courses for each row execute function app.set_updated_at();
create trigger documents_set_updated_at before update on public.documents for each row execute function app.set_updated_at();
create trigger conversations_set_updated_at before update on public.conversations for each row execute function app.set_updated_at();

create or replace function app.current_institution_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.institution_id from public.profiles p where p.user_id = auth.uid()
$$;

create or replace function app.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.user_id = auth.uid()
$$;

create or replace function app.is_course_instructor(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.course_memberships cm
    where cm.course_id = target_course_id
      and cm.user_id = auth.uid()
  ) or app.current_role() = 'admin'
$$;

create or replace function app.is_enrolled_in_course(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.course_sections s on s.id = e.section_id
    where s.course_id = target_course_id
      and e.user_id = auth.uid()
  )
$$;

create or replace function app.can_view_student(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_user_id = auth.uid()
    or app.current_role() = 'admin'
    or exists (
      select 1
      from public.enrollments e
      join public.course_sections s on s.id = e.section_id
      join public.course_memberships cm on cm.course_id = s.course_id
      where e.user_id = target_user_id and cm.user_id = auth.uid()
    )
$$;

create or replace function app.owns_conversation(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = target_conversation_id and c.user_id = auth.uid()
  )
$$;

create or replace function app.can_view_conversation(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    join public.topics t on t.id = c.topic_id
    where c.id = target_conversation_id
      and (c.user_id = auth.uid() or app.is_course_instructor(t.course_id))
  )
$$;

revoke all on all functions in schema app from public;
grant execute on function app.current_institution_id() to authenticated;
grant execute on function app.current_role() to authenticated;
grant execute on function app.is_course_instructor(uuid) to authenticated;
grant execute on function app.is_enrolled_in_course(uuid) to authenticated;
grant execute on function app.can_view_student(uuid) to authenticated;
grant execute on function app.owns_conversation(uuid) to authenticated;
grant execute on function app.can_view_conversation(uuid) to authenticated;

alter table public.institutions enable row level security;
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_memberships enable row level security;
alter table public.course_sections enable row level security;
alter table public.enrollments enable row level security;
alter table public.invite_codes enable row level security;
alter table public.topics enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.tutor_profiles enable row level security;
alter table public.topic_mastery enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_citations enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_items enable row level security;
alter table public.quiz_responses enable row level security;
alter table public.usage_log enable row level security;
alter table public.audit_log enable row level security;

create policy institutions_select on public.institutions for select to authenticated
  using (id = app.current_institution_id());

create policy profiles_select on public.profiles for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_student(user_id));

create policy courses_select on public.courses for select to authenticated
  using (institution_id = app.current_institution_id() and (app.is_course_instructor(id) or app.is_enrolled_in_course(id)));

create policy course_memberships_select on public.course_memberships for select to authenticated
  using (institution_id = app.current_institution_id() and (user_id = auth.uid() or app.is_course_instructor(course_id)));

create policy course_sections_select on public.course_sections for select to authenticated
  using (institution_id = app.current_institution_id() and (app.is_course_instructor(course_id) or app.is_enrolled_in_course(course_id)));
create policy course_sections_manage on public.course_sections for all to authenticated
  using (app.is_course_instructor(course_id))
  with check (institution_id = app.current_institution_id() and app.is_course_instructor(course_id));

create policy enrollments_select on public.enrollments for select to authenticated
  using (
    institution_id = app.current_institution_id()
    and (user_id = auth.uid() or exists (
      select 1 from public.course_sections s where s.id = section_id and app.is_course_instructor(s.course_id)
    ))
  );

create policy invite_codes_instructor_select on public.invite_codes for select to authenticated
  using (exists (select 1 from public.course_sections s where s.id = section_id and app.is_course_instructor(s.course_id)));
create policy invite_codes_instructor_manage on public.invite_codes for all to authenticated
  using (exists (select 1 from public.course_sections s where s.id = section_id and app.is_course_instructor(s.course_id)))
  with check (
    institution_id = app.current_institution_id()
    and exists (select 1 from public.course_sections s where s.id = section_id and app.is_course_instructor(s.course_id))
  );

create policy topics_select on public.topics for select to authenticated
  using (institution_id = app.current_institution_id() and (app.is_course_instructor(course_id) or app.is_enrolled_in_course(course_id)));
create policy topics_manage on public.topics for all to authenticated
  using (app.is_course_instructor(course_id))
  with check (institution_id = app.current_institution_id() and app.is_course_instructor(course_id));

create policy documents_select on public.documents for select to authenticated
  using (
    institution_id = app.current_institution_id()
    and (
      app.is_course_instructor(course_id)
      or (
        app.is_enrolled_in_course(course_id)
        and status = 'published'
        and classification in ('student_material', 'practice_questions')
      )
    )
  );
create policy documents_manage on public.documents for all to authenticated
  using (app.is_course_instructor(course_id))
  with check (institution_id = app.current_institution_id() and app.is_course_instructor(course_id));

create policy document_chunks_select on public.document_chunks for select to authenticated
  using (
    institution_id = app.current_institution_id()
    and is_active
    and exists (
      select 1 from public.documents d
      where d.id = document_id
        and (
          app.is_course_instructor(d.course_id)
          or (
            app.is_enrolled_in_course(d.course_id)
            and d.status = 'published'
            and d.classification in ('student_material', 'practice_questions')
          )
        )
    )
  );

create policy tutor_profiles_select on public.tutor_profiles for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_student(user_id));
create policy tutor_profiles_insert_self on public.tutor_profiles for insert to authenticated
  with check (user_id = auth.uid() and institution_id = app.current_institution_id());
create policy tutor_profiles_update_self on public.tutor_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and institution_id = app.current_institution_id());

create policy topic_mastery_select on public.topic_mastery for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_student(user_id));

create policy conversations_select on public.conversations for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_conversation(id));
create policy conversations_insert_self on public.conversations for insert to authenticated
  with check (
    user_id = auth.uid()
    and institution_id = app.current_institution_id()
    and exists (select 1 from public.topics t where t.id = topic_id and app.is_enrolled_in_course(t.course_id))
  );

create policy messages_select on public.messages for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_conversation(conversation_id));
create policy messages_insert_student on public.messages for insert to authenticated
  with check (institution_id = app.current_institution_id() and role = 'student' and app.owns_conversation(conversation_id));

create policy message_citations_select on public.message_citations for select to authenticated
  using (
    institution_id = app.current_institution_id()
    and exists (select 1 from public.messages m where m.id = message_id and app.can_view_conversation(m.conversation_id))
  );

create policy quizzes_select on public.quizzes for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_student(user_id));
create policy quizzes_insert_self on public.quizzes for insert to authenticated
  with check (
    user_id = auth.uid()
    and institution_id = app.current_institution_id()
    and exists (select 1 from public.topics t where t.id = topic_id and app.is_enrolled_in_course(t.course_id))
  );

create policy quiz_items_select on public.quiz_items for select to authenticated
  using (
    institution_id = app.current_institution_id()
    and exists (select 1 from public.quizzes q where q.id = quiz_id and app.can_view_student(q.user_id))
  );

create policy quiz_responses_select on public.quiz_responses for select to authenticated
  using (institution_id = app.current_institution_id() and app.can_view_student(user_id));
create policy quiz_responses_insert_self on public.quiz_responses for insert to authenticated
  with check (
    user_id = auth.uid()
    and institution_id = app.current_institution_id()
    and evidence_score is null
    and feedback is null
    and evaluation is null
  );

create policy usage_log_select on public.usage_log for select to authenticated
  using (
    institution_id = app.current_institution_id()
    and (user_id = auth.uid() or app.current_role() in ('instructor', 'admin'))
  );

create policy audit_log_instructor_select on public.audit_log for select to authenticated
  using (institution_id = app.current_institution_id() and app.current_role() in ('instructor', 'admin'));

create or replace function public.redeem_invite_code(p_code text, p_display_name text)
returns table (section_id uuid, course_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.invite_codes%rowtype;
  v_course_id uuid;
  v_existing_institution uuid;
  v_enrollment_rows integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  if char_length(trim(coalesce(p_code, ''))) < 6 then
    raise exception 'Invite code is invalid';
  end if;

  if char_length(trim(coalesce(p_display_name, ''))) not between 1 and 120 then
    raise exception 'Display name is required';
  end if;

  select * into v_invite
  from public.invite_codes i
  where i.code_hash = extensions.digest(lower(trim(p_code)), 'sha256')
  for update;

  if not found or v_invite.expires_at <= now() or v_invite.redemption_count >= v_invite.max_redemptions then
    raise exception 'Invite code is invalid, expired, or fully used';
  end if;

  select p.institution_id into v_existing_institution
  from public.profiles p where p.user_id = auth.uid();

  if v_existing_institution is not null and v_existing_institution <> v_invite.institution_id then
    raise exception 'This account belongs to another institution';
  end if;

  insert into public.profiles (user_id, institution_id, display_name, role)
  values (auth.uid(), v_invite.institution_id, left(trim(p_display_name), 120), 'student')
  on conflict (user_id) do update
    set display_name = excluded.display_name, updated_at = now()
    where public.profiles.institution_id = excluded.institution_id
      and public.profiles.role = 'student';

  insert into public.enrollments (institution_id, user_id, section_id)
  values (v_invite.institution_id, auth.uid(), v_invite.section_id)
  on conflict (user_id, section_id) do nothing;
  get diagnostics v_enrollment_rows = row_count;

  if v_enrollment_rows > 0 then
    update public.invite_codes
    set redemption_count = redemption_count + 1
    where id = v_invite.id;
  end if;

  select s.course_id into v_course_id
  from public.course_sections s where s.id = v_invite.section_id;

  insert into public.audit_log (institution_id, actor_id, action, entity_type, entity_id)
  values (v_invite.institution_id, auth.uid(), 'invite.redeemed', 'course_section', v_invite.section_id::text);

  return query select v_invite.section_id, v_course_id;
end;
$$;

revoke all on function public.redeem_invite_code(text, text) from public;
grant execute on function public.redeem_invite_code(text, text) to authenticated;

create or replace function public.update_own_display_name(p_display_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if char_length(trim(coalesce(p_display_name, ''))) not between 1 and 120 then
    raise exception 'Display name is invalid';
  end if;
  update public.profiles
  set display_name = trim(p_display_name), updated_at = now()
  where user_id = auth.uid();
end;
$$;

revoke all on function public.update_own_display_name(text) from public;
grant execute on function public.update_own_display_name(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-content',
  'course-content',
  false,
  26214400,
  array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do nothing;

create policy course_content_select on storage.objects for select to authenticated
using (
  bucket_id = 'course-content'
  and exists (
    select 1 from public.documents d
    where d.file_path = name
      and d.institution_id = app.current_institution_id()
      and (
        app.is_course_instructor(d.course_id)
        or (
          app.is_enrolled_in_course(d.course_id)
          and d.status = 'published'
          and d.classification in ('student_material', 'practice_questions')
        )
      )
  )
);

commit;
