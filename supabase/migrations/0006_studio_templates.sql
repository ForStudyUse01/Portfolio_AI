insert into public.portfolio_templates (id, name, description, position) values
  ('signal', 'Night Signal', 'A luminous waveform beside your name and alternating project spreads.', 16),
  ('pressbook', 'Pressbook', 'A serif masthead, numbered sections and paired project covers.', 17)
on conflict (id) do update
  set name = excluded.name, description = excluded.description, position = excluded.position;
