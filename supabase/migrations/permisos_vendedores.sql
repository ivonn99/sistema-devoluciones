-- Permite leer y editar el catálogo de vendedores desde la app.
-- La app usa la clave anónima, igual que clientes y cancelaciones.

ALTER TABLE public.vendedores DISABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendedores TO anon, authenticated;

DO $$
DECLARE
  seq text;
BEGIN
  seq := pg_get_serial_sequence('public.vendedores', 'id');
  IF seq IS NOT NULL THEN
    EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE %s TO anon, authenticated', seq);
    EXECUTE format(
      'SELECT setval(%L, COALESCE((SELECT MAX(id) FROM public.vendedores), 1))',
      seq
    );
  END IF;
END $$;
