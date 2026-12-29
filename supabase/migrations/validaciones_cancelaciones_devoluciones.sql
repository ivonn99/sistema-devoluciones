-- Validaciones cruzadas entre cancelaciones y devoluciones.
-- Una nota se identifica por numero_nota + empresa.
-- No se puede cancelar dos veces (UNIQUE de cancelaciones).
-- No se puede cancelar si hay una devolución que no esté rechazada.
-- No se puede devolver si esa nota ya tiene cancelación.
-- Si la devolución fue rechazada, la nota sí se puede cancelar.
--
-- Ejecutar en Supabase SQL Editor (Run completo).

-- =============================================================================
-- 1. Consultas de apoyo para el frontend
-- =============================================================================

CREATE OR REPLACE FUNCTION public.nota_tiene_devolucion_bloqueante(
  p_numero_nota text,
  p_empresa text
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.devoluciones d
    WHERE trim(d.numero_nota) = trim(p_numero_nota)
      AND d.empresa IS NOT DISTINCT FROM p_empresa
      AND d.estado_actual IS DISTINCT FROM 'rechazada'
  );
$$;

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
      AND COALESCE(c.rechazada, false) = false
      AND (p_excluir_id IS NULL OR c.id <> p_excluir_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.validar_nota_para_cancelacion(
  p_numero_nota text,
  p_empresa text,
  p_excluir_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  nota text := trim(p_numero_nota);
BEGIN
  IF nota IS NULL OR nota = '' THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'El número de nota es obligatorio');
  END IF;

  IF p_empresa IS NULL OR p_empresa NOT IN ('Distribuidora', 'Rodrigo') THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'La empresa es obligatoria');
  END IF;

  IF public.nota_tiene_cancelacion(nota, p_empresa, p_excluir_id) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'motivo', 'Esa nota ya tiene una cancelación para esta empresa'
    );
  END IF;

  IF public.nota_tiene_devolucion_bloqueante(nota, p_empresa) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'motivo', 'Esa nota ya tiene una devolución activa o registrada. No se puede cancelar'
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'motivo', NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.validar_nota_para_devolucion(
  p_numero_nota text,
  p_empresa text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  nota text := trim(p_numero_nota);
BEGIN
  IF nota IS NULL OR nota = '' THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'El número de nota es obligatorio');
  END IF;

  IF public.nota_tiene_cancelacion(nota, p_empresa) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'motivo', 'Esa nota ya tiene una cancelación para esta empresa. No se puede registrar una devolución'
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'motivo', NULL);
END;
$$;

-- =============================================================================
-- 2. Triggers: la base impide el cruce aunque falle el frontend
-- =============================================================================

CREATE OR REPLACE FUNCTION public.trg_validar_cancelacion_vs_devolucion()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  resultado jsonb;
BEGIN
  NEW.numero_nota := trim(NEW.numero_nota);
  resultado := public.validar_nota_para_cancelacion(
    NEW.numero_nota,
    NEW.empresa,
    CASE WHEN TG_OP = 'UPDATE' THEN NEW.id ELSE NULL END
  );

  IF COALESCE((resultado->>'ok')::boolean, false) = false THEN
    RAISE EXCEPTION '%', resultado->>'motivo';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_validar_devolucion_vs_cancelacion()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  resultado jsonb;
BEGIN
  IF TG_OP = 'UPDATE'
     AND trim(NEW.numero_nota) IS NOT DISTINCT FROM trim(OLD.numero_nota)
     AND NEW.empresa IS NOT DISTINCT FROM OLD.empresa THEN
    RETURN NEW;
  END IF;

  resultado := public.validar_nota_para_devolucion(NEW.numero_nota, NEW.empresa);

  IF COALESCE((resultado->>'ok')::boolean, false) = false THEN
    RAISE EXCEPTION '%', resultado->>'motivo';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cancelaciones_validar_nota ON public.cancelaciones;

CREATE TRIGGER trg_cancelaciones_validar_nota
  BEFORE INSERT OR UPDATE OF numero_nota, empresa
  ON public.cancelaciones
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_validar_cancelacion_vs_devolucion();

DROP TRIGGER IF EXISTS trg_devoluciones_validar_cancelacion ON public.devoluciones;

CREATE TRIGGER trg_devoluciones_validar_cancelacion
  BEFORE INSERT OR UPDATE OF numero_nota, empresa
  ON public.devoluciones
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_validar_devolucion_vs_cancelacion();

-- =============================================================================
-- 3. Permisos
-- =============================================================================

GRANT EXECUTE ON FUNCTION public.nota_tiene_devolucion_bloqueante(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nota_tiene_cancelacion(text, text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validar_nota_para_cancelacion(text, text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validar_nota_para_devolucion(text, text) TO anon, authenticated, service_role;
