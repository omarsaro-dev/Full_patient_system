-- Fix PostgREST PGRST203: an older overload also accepts the same five JSON keys.
-- Preserve its implementation and grants under a distinct name; do not delete it.
begin;
do $$
begin
  if to_regprocedure('public.book_public_appointment(text,text,date,time without time zone,uuid,text)') is not null then
    alter function public.book_public_appointment(text,text,date,time without time zone,uuid,text)
      rename to book_public_appointment_legacy_with_notes;
  end if;
end $$;
notify pgrst, 'reload schema';
commit;
