-- Acciones de administrador sobre cancelaciones:
-- editar datos, rechazar y eliminar.
-- Una cancelación rechazada deja de bloquear la nota.
-- Ejecutar en Supabase SQL Editor (Run completo).

ALTER TABLE public.cancelaciones
  ADD COLUMN IF NOT EXISTS rechazada boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS motivo_rechazo text,
  ADD COLUMN IF NOT EXISTS fecha_rechazo timestamp with time zone,
  ADD COLUMN IF NOT EXISTS rechazada_por character varying;

ALTER TABLE public.cancelaciones
  DROP CONSTRAINT IF EXISTS cancelaciones_rechazo_consistente;

ALTER TABLE public.cancelaciones
  ADD CONSTRAINT cancelaciones_rechazo_consistente CHECK (
    (rechazada = false AND motivo_rechazo IS NULL AND fecha_rechazo IS NULL AND rechazada_por IS NULL)
    OR
    (rechazada = true AND motivo_rechazo IS NOT NULL AND fecha_rechazo IS NOT NULL AND rechazada_por IS NOT NULL)
  );

DROP INDEX IF EXISTS public.idx_cancelaciones_estado;
DROP INDEX IF EXISTS public.idx_cancelaciones_pendiente_salida_notas;
DROP INDEX IF EXISTS public.idx_cancelaciones_pendiente_pnv;

ALTER TABLE public.cancelaciones DROP COLUMN IF EXISTS estado;

ALTER TABLE public.cancelaciones
  ADD COLUMN estado character varying GENERATED ALWAYS AS (
    CASE
      WHEN rechazada THEN 'rechazada'
      WHEN cancelada_salida_notas AND cancelada_pnv THEN 'completa'
      WHEN cancelada_salida_notas THEN 'pendiente_pnv'
      WHEN cancelada_pnv THEN 'pendiente_salida_notas'
      ELSE 'pendiente'
    END
  ) STORED;

ALTER TABLE public.cancelaciones
  DROP CONSTRAINT IF EXISTS cancelaciones_numero_nota_empresa_key;

DROP INDEX IF EXISTS public.cancelaciones_numero_nota_empresa_activas_key;

CREATE UNIQUE INDEX cancelaciones_numero_nota_empresa_activas_key
  ON public.cancelaciones (numero_nota, empresa)
  WHERE rechazada = false;

CREATE INDEX IF NOT EXISTS idx_cancelaciones_estado
  ON public.cancelaciones (estado);

CREATE INDEX IF NOT EXISTS idx_cancelaciones_pendiente_salida_notas
  ON public.cancelaciones (created_at DESC)
  WHERE cancelada_salida_notas = false AND rechazada = false;

CREATE INDEX IF NOT EXISTS idx_cancelaciones_pendiente_pnv
  ON public.cancelaciones (created_at DESC)
  WHERE cancelada_pnv = false AND rechazada = false;

ALTER TABLE public.cancelaciones_seguimiento
  DROP CONSTRAINT IF EXISTS cancelaciones_seguimiento_accion_check;

ALTER TABLE public.cancelaciones_seguimiento
  ADD CONSTRAINT cancelaciones_seguimiento_accion_check CHECK (
    accion::text = ANY (ARRAY[
      'registro_inicial'::character varying,
      'marcar_salida_notas'::character varying,
      'marcar_pnv'::character varying,
      'deshacer_salida_notas'::character varying,
      'deshacer_pnv'::character varying,
      'editar'::character varying,
      'rechazar'::character varying
    ]::text[])
  );

CREATE OR REPLACE FUNCTION public.nota_tiene_cancelacion(
  p_numero_nota text,
  p_empresa text,
  p_excluir_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cancelaciones c
    WHERE trim(c.numero_nota) = trim(p_numero_nota)
      AND c.empresa IS NOT DISTINCT FROM p_empresa
      AND c.rechazada = false
      AND (p_excluir_id IS NULL OR c.id <> p_excluir_id)
  );
$$;

COMMENT ON COLUMN public.cancelaciones.estado IS 'Calculado: pendiente, pendiente_pnv, pendiente_salida_notas, completa o rechazada';
COMMENT ON COLUMN public.cancelaciones.rechazada IS 'El administrador rechazó la cancelación. La nota queda libre.';

GRANT EXECUTE ON FUNCTION public.nota_tiene_cancelacion(text, text, uuid) TO anon, authenticated, service_role;
