begin;

drop policy if exists course_content_select on storage.objects;

create policy course_content_student_select
on storage.objects for select to authenticated
using (
  bucket_id = 'course-content'
  and exists (
    select 1
    from public.documents d
    where d.file_path = name
      and d.institution_id = app.current_institution_id()
      and app.is_enrolled_in_course(d.course_id)
      and d.status = 'published'
      and d.classification in ('student_material', 'practice_questions')
  )
);

create policy course_content_instructor_select
on storage.objects for select to authenticated
using (
  bucket_id = 'course-content'
  and exists (
    select 1
    from public.documents d
    where d.file_path = name
      and d.institution_id = app.current_institution_id()
      and app.is_course_instructor(d.course_id)
  )
);

commit;
