-- Only the authenticated server can issue upload tickets. No client write policy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-videos', 'portfolio-videos', true, 26214400, array['video/mp4','video/webm'])
on conflict (id) do nothing;
