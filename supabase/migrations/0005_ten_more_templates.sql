-- Ten more templates. portfolios.template_id references this table, so a
-- portfolio cannot be saved with a template that is not listed here.
insert into public.portfolio_templates (id, name, description, position) values
  ('dossier', 'Sidebar Résumé', 'Your details stay beside the record as it scrolls.', 6),
  ('timeline', 'Career Timeline', 'One rail runs down the page with everything on it.', 7),
  ('bento', 'Bento Board', 'Tiles of different widths, seen at a glance.', 8),
  ('register', 'Project Index', 'A wide index of your work, one row each.', 9),
  ('gallery', 'Image Gallery', 'Large, staggered project images.', 10),
  ('poster', 'Cobalt Poster', 'Solid cobalt, very wide type and heavy rules.', 11),
  ('letter', 'Open Letter', 'One quiet sheet, read from top to bottom.', 12),
  ('chapters', 'Full-Screen Chapters', 'Each section fills its own coloured panel.', 13),
  ('journal', 'Research Paper', 'Title block, abstract and numbered sections.', 14),
  ('blueprint', 'Spec Sheet', 'A drawing title block and framed parts on a grid.', 15)
on conflict (id) do update
  set name = excluded.name, description = excluded.description, position = excluded.position;
