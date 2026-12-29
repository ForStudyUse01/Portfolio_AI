insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-models', 'portfolio-models', true, 15728640, array['model/gltf-binary'])
on conflict (id) do nothing;
