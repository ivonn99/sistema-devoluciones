-- Cancelaciones de notas completas.
-- Proceso independiente de las devoluciones.
-- Una nota se identifica por numero_nota + empresa.
-- Queda completa solo cuando están marcadas las dos instancias:
--   salida de notas (jefe de almacén) y PNV (crédito y cobranza).
-- El administrador puede marcar o deshacer cualquiera de las dos.
--
-- Ejecutar en Supabase SQL Editor (Run completo).

-- =============================================================================
-- 1. Tabla principal
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.cancelaciones (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  numero_nota character varying NOT NULL,
  empresa text NOT NULL CHECK (empresa = ANY (ARRAY['Distribuidora'::text, 'Rodrigo'::text])),
  cliente character varying NOT NULL,
  vendedor_nombre character varying NOT NULL,
  fecha_nota date NOT NULL,
  motivo text NOT NULL,
  observaciones text,

  cancelada_salida_notas boolean NOT NULL DEFAULT false,
  fecha_salida_notas timestamp with time zone,
  salida_notas_por character varying,

  cancelada_pnv boolean NOT NULL DEFAULT false,
  fecha_pnv timestamp with time zone,
  pnv_por character varying,

  estado character varying GENERATED ALWAYS AS (
    CASE
      WHEN cancelada_salida_notas AND cancelada_pnv THEN 'completa'
      WHEN cancelada_salida_notas THEN 'pendiente_pnv'
      WHEN cancelada_pnv THEN 'pendiente_salida_notas'
      ELSE 'pendiente'
    END
  ) STORED,

  creado_por character varying,
  actualizado_por character varying,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),

  CONSTRAINT cancelaciones_pkey PRIMARY KEY (id),
  CONSTRAINT cancelaciones_numero_nota_empresa_key UNIQUE (numero_nota, empresa),
  CONSTRAINT cancelaciones_numero_nota_no_vacio CHECK (length(trim(numero_nota)) > 0),
  CONSTRAINT cancelaciones_salida_notas_consistente CHECK (
    (cancelada_salida_notas = false AND fecha_salida_notas IS NULL AND salida_notas_por IS NULL)
    OR
    (cancelada_salida_notas = true AND fecha_salida_notas IS NOT NULL AND salida_notas_por IS NOT NULL)
  ),
  CONSTRAINT cancelaciones_pnv_consistente CHECK (
    (cancelada_pnv = false AND fecha_pnv IS NULL AND pnv_por IS NULL)
    OR
    (cancelada_pnv = true AND fecha_pnv IS NOT NULL AND pnv_por IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_cancelaciones_estado
  ON public.cancelaciones (estado);

CREATE INDEX IF NOT EXISTS idx_cancelaciones_created_at
  ON public.cancelaciones (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cancelaciones_pendiente_salida_notas
  ON public.cancelaciones (created_at DESC)
  WHERE cancelada_salida_notas = false;

CREATE INDEX IF NOT EXISTS idx_cancelaciones_pendiente_pnv
  ON public.cancelaciones (created_at DESC)
  WHERE cancelada_pnv = false;

COMMENT ON TABLE public.cancelaciones IS 'Cancelaciones de notas completas. Únicas por numero_nota + empresa.';
COMMENT ON COLUMN public.cancelaciones.estado IS 'Calculado: pendiente, pendiente_pnv, pendiente_salida_notas o completa';
COMMENT ON COLUMN public.cancelaciones.cancelada_salida_notas IS 'Marca del jefe de almacén: ya se canceló en la página externa de salida de notas';
COMMENT ON COLUMN public.cancelaciones.cancelada_pnv IS 'Marca de crédito y cobranza: ya se canceló en PNV';

-- =============================================================================
-- 2. Seguimiento
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.cancelaciones_seguimiento (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cancelacion_id uuid NOT NULL,
  estado_anterior character varying,
  estado_nuevo character varying NOT NULL,
  fecha_cambio timestamp with time zone DEFAULT now(),
  cambiado_por character varying NOT NULL,
  area character varying NOT NULL CHECK (area::text = ANY (ARRAY['almacen'::character varying, 'credito'::character varying, 'administrador'::character varying]::text[])),
  accion character varying NOT NULL CHECK (accion::text = ANY (ARRAY[
    'registro_inicial'::character varying,
    'marcar_salida_notas'::character varying,
    'marcar_pnv'::character varying,
    'deshacer_salida_notas'::character varying,
    'deshacer_pnv'::character varying
  ]::text[])),
  motivo text,
  observaciones text,
  datos_adicionales jsonb,
  CONSTRAINT cancelaciones_seguimiento_pkey PRIMARY KEY (id),
  CONSTRAINT cancelaciones_seguimiento_cancelacion_id_fkey
    FOREIGN KEY (cancelacion_id) REFERENCES public.cancelaciones(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cancelaciones_seguimiento_cancelacion
  ON public.cancelaciones_seguimiento (cancelacion_id, fecha_cambio DESC);

COMMENT ON TABLE public.cancelaciones_seguimiento IS 'Historial de altas, marcas y deshacer de cancelaciones';

-- =============================================================================
-- 3. updated_at automático
-- =============================================================================

CREATE OR REPLACE FUNCTION public.set_cancelaciones_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cancelaciones_updated_at ON public.cancelaciones;

CREATE TRIGGER trg_cancelaciones_updated_at
  BEFORE UPDATE ON public.cancelaciones
  FOR EACH ROW
  EXECUTE FUNCTION public.set_cancelaciones_updated_at();

-- =============================================================================
-- 4. Permisos para el cliente de Supabase
-- =============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cancelaciones TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cancelaciones_seguimiento TO anon, authenticated, service_role;
