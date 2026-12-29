-- Permite leer y registrar el historial de correos desde la app.
-- La app usa la clave anónima.

ALTER TABLE public.notificaciones_log DISABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notificaciones_log TO anon, authenticated;

DO $$
DECLARE
  seq text;
BEGIN
  seq := pg_get_serial_sequence('public.notificaciones_log', 'id');
  IF seq IS NOT NULL THEN
    EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE %s TO anon, authenticated', seq);
  END IF;
END $$;
