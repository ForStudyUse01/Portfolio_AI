-- Template names and descriptions after the visual redesign. Ids are unchanged.
update public.portfolio_templates set name = v.name, description = v.description, position = v.position
from (values
  ('swiss', 'Premium Editorial', 'Serif masthead, asymmetric grid and space.', 1),
  ('obsidian', 'Interactive 3D', 'Navy with one studio-lit 3D object.', 2),
  ('minimal', 'Modern Minimal', 'Clear hierarchy and tidy project cards.', 3),
  ('creative', 'Creative Showcase', 'Very large type and stacking project panels.', 4),
  ('brutalist', 'Dark Technical', 'Navy, monospace headings and a shell session.', 5)
) as v (id, name, description, position)
where public.portfolio_templates.id = v.id;
