-- Local development data only. Do not use this invite code in a hosted environment.
insert into public.institutions (id, name)
values ('10000000-0000-0000-0000-000000000001', 'HCT Test Pilot')
on conflict (id) do nothing;

insert into public.courses (id, institution_id, code, title)
values (
  '20000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  'HIM-2213-PILOT',
  'Intermediate Python'
)
on conflict (id) do nothing;

insert into public.course_sections (id, institution_id, course_id, term, name)
values (
  '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  'Pilot 2026',
  'Test Section'
)
on conflict (id) do nothing;

insert into public.topics (institution_id, course_id, title, sort_order)
values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Functions and modular programming', 1),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Files and exception handling', 2),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Object-oriented programming', 3),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Healthcare data parsing', 4)
on conflict (course_id, sort_order) do nothing;

insert into public.invite_codes (
  institution_id,
  section_id,
  code_hash,
  expires_at,
  max_redemptions
)
values (
  '10000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  extensions.digest(lower('PYTHON-PILOT-LOCAL'), 'sha256'),
  now() + interval '30 days',
  5
)
on conflict (code_hash) do nothing;
