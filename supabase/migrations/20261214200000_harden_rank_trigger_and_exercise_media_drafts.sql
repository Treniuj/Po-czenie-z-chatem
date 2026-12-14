-- Trigger functions are invoked by PostgreSQL triggers; clients must not call this function via PostgREST.
REVOKE EXECUTE ON FUNCTION public.assign_beginner_rank_on_access() FROM PUBLIC, anon, authenticated;

-- Evaluate auth.uid() once per statement instead of once per candidate row.
DROP POLICY IF EXISTS "Admins can manage exercise media drafts" ON public.exercise_media_drafts;
CREATE POLICY "Admins can manage exercise media drafts"
ON public.exercise_media_drafts
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.admins a
    WHERE a.user_id = (SELECT auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.admins a
    WHERE a.user_id = (SELECT auth.uid())
  )
);

-- Support FK lookups when a user referenced by updated_by is deleted.
CREATE INDEX IF NOT EXISTS exercise_media_drafts_updated_by_idx
ON public.exercise_media_drafts (updated_by);
