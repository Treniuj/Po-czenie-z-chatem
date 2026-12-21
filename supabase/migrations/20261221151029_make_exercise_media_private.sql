update public.exercises
set
  photo1_url = case
    when photo1_url like '%/storage/v1/object/public/exercise-media/%'
    then regexp_replace(photo1_url, '^https?://[^/]+/storage/v1/object/public/exercise-media/', '')
    else photo1_url
  end,
  photo2_url = case
    when photo2_url like '%/storage/v1/object/public/exercise-media/%'
    then regexp_replace(photo2_url, '^https?://[^/]+/storage/v1/object/public/exercise-media/', '')
    else photo2_url
  end
where photo1_url like '%/storage/v1/object/public/exercise-media/%'
   or photo2_url like '%/storage/v1/object/public/exercise-media/%';

update public.exercise_media_drafts
set
  photo1_url = case
    when photo1_url like '%/storage/v1/object/public/exercise-media/%'
    then regexp_replace(photo1_url, '^https?://[^/]+/storage/v1/object/public/exercise-media/', '')
    else photo1_url
  end,
  photo2_url = case
    when photo2_url like '%/storage/v1/object/public/exercise-media/%'
    then regexp_replace(photo2_url, '^https?://[^/]+/storage/v1/object/public/exercise-media/', '')
    else photo2_url
  end
where photo1_url like '%/storage/v1/object/public/exercise-media/%'
   or photo2_url like '%/storage/v1/object/public/exercise-media/%';

drop policy if exists "Public read exercise media" on storage.objects;

create policy "Admins can read all exercise media"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'exercise-media'
  and (select private.is_admin())
);

create policy "Members can read published exercise media"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'exercise-media'
  and (select private.has_access())
  and exists (
    select 1
    from public.exercises e
    where e.published = true
      and (
        e.photo1_url = storage.objects.name
        or e.photo2_url = storage.objects.name
      )
  )
);

update storage.buckets
set public = false
where id = 'exercise-media';
