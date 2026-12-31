insert into conversations (id, kind, title, theme)
values
  ('lounge-campus', 'lounge', 'Campus Lounge', 'chai-sunset'),
  ('lounge-build', 'lounge', 'Build Club Lounge', 'chai-sunset'),
  ('lounge-placements', 'lounge', 'Placements Lounge', 'neon-night')
on conflict (id) do nothing;
