ALTER TABLE public.tenders
  ADD COLUMN import_id uuid,
  ADD COLUMN import_row integer;

ALTER TABLE public.tenders
  ADD CONSTRAINT tenders_import_pair_check CHECK ((import_id IS NULL) = (import_row IS NULL));

CREATE UNIQUE INDEX tenders_import_record_idx
  ON public.tenders (organization_id, import_id, import_row);