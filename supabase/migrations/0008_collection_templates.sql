insert into public.portfolio_templates (id, name, description, position) values
  ('field-journal', 'Field Journal', 'Earth tones, a masthead and a full-width lead project.', 18),
  ('title-sequence', 'Title Sequence', 'A dark opening frame and widescreen project stills.', 19),
  ('daylight', 'Daylight Studio', 'Warm color, a split introduction and offset project pairs.', 20)
on conflict (id) do update
  set name = excluded.name, description = excluded.description, position = excluded.position;
