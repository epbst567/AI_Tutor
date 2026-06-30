begin;

create unique index documents_version_unique_idx
on public.documents (course_id, title, classification, version);

create index document_chunks_embedding_hnsw_idx
on public.document_chunks
using hnsw (embedding extensions.vector_cosine_ops)
where embedding is not null and is_active;

create or replace function public.activate_document_version(p_document_id uuid, p_publish boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_document public.documents%rowtype;
  v_status public.document_status;
begin
  select * into v_document
  from public.documents
  where id = p_document_id
  for update;

  if not found then raise exception 'Document not found'; end if;
  if v_document.status <> 'draft' then raise exception 'Only draft documents can be activated'; end if;
  if not exists (
    select 1 from public.document_chunks c
    where c.document_id = p_document_id and c.is_active and c.embedding is not null
  ) then raise exception 'Document has no active embedded chunks'; end if;

  v_status := case
    when p_publish and v_document.classification in ('student_material', 'practice_questions') then 'published'::public.document_status
    else 'reviewed'::public.document_status
  end;

  update public.document_chunks c
  set is_active = false
  where c.document_id in (
    select d.id from public.documents d
    where d.course_id = v_document.course_id
      and d.title = v_document.title
      and d.classification = v_document.classification
      and d.id <> v_document.id
      and d.status <> 'archived'
  );

  update public.documents d
  set status = 'archived', updated_at = now()
  where d.course_id = v_document.course_id
    and d.title = v_document.title
    and d.classification = v_document.classification
    and d.id <> v_document.id
    and d.status <> 'archived';

  update public.documents
  set status = v_status, updated_at = now()
  where id = v_document.id;
end;
$$;

revoke all on function public.activate_document_version(uuid, boolean) from public;
grant execute on function public.activate_document_version(uuid, boolean) to service_role;

create or replace function public.match_student_document_chunks(
  p_course_id uuid,
  p_topic_id uuid,
  p_query_embedding extensions.vector(512),
  p_match_threshold double precision default 0.55,
  p_match_count integer default 8
)
returns table (
  chunk_id uuid,
  document_id uuid,
  document_title text,
  content text,
  page_number integer,
  section_name text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.id,
    d.id,
    d.title,
    c.content,
    c.page_number,
    c.section_name,
    1 - (c.embedding <=> p_query_embedding) as similarity
  from public.document_chunks c
  join public.documents d on d.id = c.document_id
  where d.course_id = p_course_id
    and (p_topic_id is null or d.topic_id = p_topic_id)
    and d.status = 'published'
    and d.classification in ('student_material', 'practice_questions')
    and c.is_active
    and c.embedding is not null
    and 1 - (c.embedding <=> p_query_embedding) >= greatest(0, least(p_match_threshold, 1))
  order by c.embedding <=> p_query_embedding
  limit greatest(1, least(p_match_count, 20));
$$;

revoke all on function public.match_student_document_chunks(uuid, uuid, extensions.vector, double precision, integer) from public;
grant execute on function public.match_student_document_chunks(uuid, uuid, extensions.vector, double precision, integer) to authenticated;

commit;
