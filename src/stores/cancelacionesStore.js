import { create } from 'zustand';
import { supabase } from '../config/supabase';
import useAuthStore from './authStore';
import { enviarNotificacionCancelacion } from '../utils/emailServiceSimple';

export const ESTADOS_CANCELACION = {
  pendiente: { label: 'Pendiente', badge: 'bg-secondary' },
  pendiente_pnv: { label: 'Pendiente PNV', badge: 'bg-warning text-dark' },
  pendiente_salida_notas: { label: 'Pendiente salida de notas', badge: 'bg-info text-dark' },
  completa: { label: 'Completa', badge: 'bg-success' },
  rechazada: { label: 'Rechazada', badge: 'bg-danger' }
};

export const calcularEstadoCancelacion = (cancelacion) => {
  if (cancelacion?.rechazada) return 'rechazada';

  const salida = Boolean(cancelacion?.cancelada_salida_notas);
  const pnv = Boolean(cancelacion?.cancelada_pnv);

  if (salida && pnv) return 'completa';
  if (salida) return 'pendiente_pnv';
  if (pnv) return 'pendiente_salida_notas';
  return 'pendiente';
};

export const getAreaPorRol = (rol) => {
  if (rol === 'jefe_almacen') return 'almacen';
  if (rol === 'credito_cobranza') return 'credito';
  if (rol === 'administrador') return 'administrador';
  return null;
};

export const puedeMarcarSalidaNotas = (rol) =>
  rol === 'jefe_almacen' || rol === 'administrador';

export const puedeMarcarPnv = (rol) =>
  rol === 'credito_cobranza' || rol === 'administrador';

export const puedeDeshacerCancelacion = (rol) => rol === 'administrador';

export const puedeAdministrarCancelacion = (rol) => rol === 'administrador';

export const cancelacionEstaActiva = (cancelacion) =>
  Boolean(cancelacion) && !cancelacion.rechazada && cancelacion.estado !== 'rechazada';

const parseSupabaseError = (error) => {
  if (typeof error === 'string') return error;
  if (typeof error !== 'object' || error === null) {
    return 'Error desconocido al procesar la cancelación';
  }

  if (error.code === '23505') {
    return 'Esa nota ya tiene una cancelación para esta empresa';
  }

  if (error.code === '23514' || String(error.message || '').includes('cancelaciones_seguimiento_accion_check')) {
    return 'Falta actualizar la base de datos. Ejecuta el SQL de acciones de administrador de cancelaciones.';
  }

  if (String(error.message || '').includes('rechazada') || error.code === '42703') {
    return 'Falta actualizar la base de datos. Ejecuta el SQL de acciones de administrador de cancelaciones.';
  }

  if (error.message) {
    if (typeof error.message === 'string') {
      if (error.message.trim().startsWith('{') && error.message.trim().endsWith('}')) {
        try {
          const parsed = JSON.parse(error.message);
          return parsed.msg || parsed.message || JSON.stringify(parsed);
        } catch {
          return error.message;
        }
      }
      return error.message;
    }
    return String(error.message);
  }

  if (error.error_description) return String(error.error_description);
  if (error.details) return String(error.details);
  if (error.hint) return String(error.hint);

  return 'Error desconocido al procesar la cancelación';
};

const obtenerUsuarioActual = () => {
  const user = useAuthStore.getState().user;
  return {
    user,
    rol: user?.rol || null,
    nombre: user?.username || user?.nombre_completo || 'sistema'
  };
};

const enriquecerCancelacion = (cancelacion) => ({
  ...cancelacion,
  estado: cancelacion?.estado || calcularEstadoCancelacion(cancelacion)
});

const registrarSeguimiento = async ({
  cancelacionId,
  estadoAnterior,
  estadoNuevo,
  cambiadoPor,
  area,
  accion,
  motivo = null,
  observaciones = null,
  datosAdicionales = null
}) => {
  const { error } = await supabase
    .from('cancelaciones_seguimiento')
    .insert([{
      cancelacion_id: cancelacionId,
      estado_anterior: estadoAnterior,
      estado_nuevo: estadoNuevo,
      cambiado_por: cambiadoPor,
      area,
      accion,
      motivo,
      observaciones,
      datos_adicionales: datosAdicionales
    }]);

  if (error) throw error;
};

const actualizarLista = (lista, cancelacion) => {
  const existe = lista.some((item) => item.id === cancelacion.id);
  if (!existe) return [cancelacion, ...lista];
  return lista.map((item) => (item.id === cancelacion.id ? cancelacion : item));
};

const useCancelacionesStore = create((set, get) => ({
  cancelaciones: [],
  pendientes: [],
  seguimiento: [],
  loading: false,
  error: null,

  fetchCancelaciones: async (filtros = {}) => {
    set({ loading: true, error: null });
    try {
      let query = supabase
        .from('cancelaciones')
        .select('*')
        .order('created_at', { ascending: false });

      if (filtros.empresa) query = query.eq('empresa', filtros.empresa);
      if (filtros.estado) query = query.eq('estado', filtros.estado);
      if (filtros.numero_nota) query = query.ilike('numero_nota', `%${filtros.numero_nota}%`);

      const { data, error } = await query;
      if (error) throw error;

      const cancelaciones = (data || []).map(enriquecerCancelacion);
      set({ cancelaciones, loading: false });
      return { success: true, data: cancelaciones };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  fetchPendientes: async (rol = null) => {
    set({ loading: true, error: null });
    try {
      const rolActual = rol || obtenerUsuarioActual().rol;
      let query = supabase
        .from('cancelaciones')
        .select('*')
        .neq('estado', 'completa')
        .neq('estado', 'rechazada')
        .order('created_at', { ascending: false });

      if (rolActual === 'jefe_almacen') {
        query = query.eq('cancelada_salida_notas', false);
      } else if (rolActual === 'credito_cobranza') {
        query = query.eq('cancelada_pnv', false);
      }

      const { data, error } = await query;
      if (error) throw error;

      const pendientes = (data || []).map(enriquecerCancelacion);
      set({ pendientes, loading: false });
      return { success: true, data: pendientes };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  fetchSeguimiento: async (cancelacionId) => {
    try {
      const { data, error } = await supabase
        .from('cancelaciones_seguimiento')
        .select('*')
        .eq('cancelacion_id', cancelacionId)
        .order('fecha_cambio', { ascending: true });

      if (error) throw error;

      set({ seguimiento: data || [] });
      return { success: true, data: data || [] };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage });
      return { success: false, error: errorMessage };
    }
  },

  validarNotaParaCancelacion: async (numeroNota, empresa) => {
    try {
      const { data, error } = await supabase.rpc('validar_nota_para_cancelacion', {
        p_numero_nota: numeroNota,
        p_empresa: empresa
      });

      if (error) throw error;
      return {
        success: true,
        ok: Boolean(data?.ok),
        motivo: data?.motivo || null
      };
    } catch (error) {
      return { success: false, ok: false, motivo: parseSupabaseError(error) };
    }
  },

  createCancelacion: async (datos) => {
    set({ loading: true, error: null });
    try {
      const { user, rol, nombre } = obtenerUsuarioActual();
      if (!user) throw new Error('Debes iniciar sesión para registrar una cancelación');

      const area = getAreaPorRol(rol);
      if (!area) throw new Error('No tienes permisos para registrar cancelaciones');

      const numeroNota = String(datos.numero_nota || '').trim();
      const empresa = datos.empresa;
      const cliente = String(datos.cliente || '').trim();
      const vendedor = String(datos.vendedor_nombre || '').trim();
      const motivo = String(datos.motivo || '').trim();

      if (!numeroNota || !empresa || !cliente || !vendedor || !datos.fecha_nota || !motivo) {
        throw new Error('Completa empresa, número de nota, cliente, vendedor, fecha y motivo');
      }

      let marcarSalida = Boolean(datos.marcar_salida_notas);
      let marcarPnv = Boolean(datos.marcar_pnv);

      if (rol === 'jefe_almacen') {
        marcarSalida = true;
        marcarPnv = false;
      } else if (rol === 'credito_cobranza') {
        marcarSalida = false;
        marcarPnv = true;
      } else if (rol === 'administrador' && !marcarSalida && !marcarPnv) {
        throw new Error('El administrador debe marcar al menos una de las dos cancelaciones');
      }

      const validacion = await get().validarNotaParaCancelacion(numeroNota, empresa);
      if (!validacion.ok) {
        throw new Error(validacion.motivo || 'La nota no se puede cancelar');
      }

      const ahora = new Date().toISOString();
      const registro = {
        numero_nota: numeroNota,
        empresa,
        cliente,
        vendedor_nombre: vendedor,
        fecha_nota: datos.fecha_nota,
        motivo,
        observaciones: datos.observaciones?.trim() || null,
        cancelada_salida_notas: marcarSalida,
        fecha_salida_notas: marcarSalida ? ahora : null,
        salida_notas_por: marcarSalida ? nombre : null,
        cancelada_pnv: marcarPnv,
        fecha_pnv: marcarPnv ? ahora : null,
        pnv_por: marcarPnv ? nombre : null,
        creado_por: nombre,
        actualizado_por: nombre
      };

      const { data, error } = await supabase
        .from('cancelaciones')
        .insert([registro])
        .select()
        .single();

      if (error) throw error;

      const cancelacion = enriquecerCancelacion(data);
      const partesMarcadas = [
        marcarSalida ? 'salida de notas' : null,
        marcarPnv ? 'PNV' : null
      ].filter(Boolean).join(' y ');

      await registrarSeguimiento({
        cancelacionId: cancelacion.id,
        estadoAnterior: null,
        estadoNuevo: cancelacion.estado,
        cambiadoPor: nombre,
        area,
        accion: 'registro_inicial',
        motivo,
        observaciones: `Cancelación registrada. Se marcó: ${partesMarcadas}.`,
        datosAdicionales: {
          marcar_salida_notas: marcarSalida,
          marcar_pnv: marcarPnv
        }
      });

      set((state) => ({
        cancelaciones: [cancelacion, ...state.cancelaciones],
        pendientes: cancelacion.estado === 'completa'
          ? state.pendientes
          : [cancelacion, ...state.pendientes],
        loading: false
      }));

      if (cancelacion.estado !== 'completa') {
        enviarNotificacionCancelacion(cancelacion).catch((error) => {
          console.error('No se pudo enviar el aviso de cancelación:', error);
        });
      }

      return { success: true, data: cancelacion };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  marcarSalidaNotas: async (id, observaciones = '') => {
    return get().marcarParte(id, 'salida_notas', observaciones);
  },

  marcarPnv: async (id, observaciones = '') => {
    return get().marcarParte(id, 'pnv', observaciones);
  },

  marcarParte: async (id, parte, observaciones = '') => {
    set({ loading: true, error: null });
    try {
      const { user, rol, nombre } = obtenerUsuarioActual();
      if (!user) throw new Error('Debes iniciar sesión para marcar una cancelación');

      if (parte === 'salida_notas' && !puedeMarcarSalidaNotas(rol)) {
        throw new Error('Solo almacén o el administrador pueden marcar la salida de notas');
      }
      if (parte === 'pnv' && !puedeMarcarPnv(rol)) {
        throw new Error('Solo crédito y cobranza o el administrador pueden marcar PNV');
      }

      const { data: actual, error: errorActual } = await supabase
        .from('cancelaciones')
        .select('*')
        .eq('id', id)
        .single();

      if (errorActual) throw errorActual;

      if (actual.rechazada) {
        throw new Error('No se puede marcar una cancelación rechazada');
      }

      if (parte === 'salida_notas' && actual.cancelada_salida_notas) {
        throw new Error('La salida de notas ya está marcada en esta cancelación');
      }
      if (parte === 'pnv' && actual.cancelada_pnv) {
        throw new Error('PNV ya está marcado en esta cancelación');
      }

      const ahora = new Date().toISOString();
      const updateData = {
        actualizado_por: nombre,
        updated_at: ahora
      };

      if (parte === 'salida_notas') {
        updateData.cancelada_salida_notas = true;
        updateData.fecha_salida_notas = ahora;
        updateData.salida_notas_por = nombre;
      } else {
        updateData.cancelada_pnv = true;
        updateData.fecha_pnv = ahora;
        updateData.pnv_por = nombre;
      }

      const { data, error } = await supabase
        .from('cancelaciones')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const cancelacion = enriquecerCancelacion(data);
      const area = getAreaPorRol(rol);

      await registrarSeguimiento({
        cancelacionId: id,
        estadoAnterior: actual.estado || calcularEstadoCancelacion(actual),
        estadoNuevo: cancelacion.estado,
        cambiadoPor: nombre,
        area,
        accion: parte === 'salida_notas' ? 'marcar_salida_notas' : 'marcar_pnv',
        observaciones: observaciones?.trim()
          || (parte === 'salida_notas'
            ? 'Cancelación registrada en salida de notas'
            : 'Cancelación registrada en PNV')
      });

      set((state) => ({
        cancelaciones: actualizarLista(state.cancelaciones, cancelacion),
        pendientes: cancelacion.estado === 'completa'
          ? state.pendientes.filter((item) => item.id !== id)
          : actualizarLista(state.pendientes, cancelacion).filter((item) => {
              if (rol === 'jefe_almacen') return !item.cancelada_salida_notas;
              if (rol === 'credito_cobranza') return !item.cancelada_pnv;
              return item.estado !== 'completa';
            }),
        loading: false
      }));

      return { success: true, data: cancelacion };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  deshacerSalidaNotas: async (id, motivo = '') => {
    return get().deshacerParte(id, 'salida_notas', motivo);
  },

  deshacerPnv: async (id, motivo = '') => {
    return get().deshacerParte(id, 'pnv', motivo);
  },

  deshacerParte: async (id, parte, motivo = '') => {
    set({ loading: true, error: null });
    try {
      const { user, rol, nombre } = obtenerUsuarioActual();
      if (!user) throw new Error('Debes iniciar sesión para deshacer un registro');
      if (!puedeDeshacerCancelacion(rol)) {
        throw new Error('Solo el administrador puede deshacer un registro de cancelación');
      }

      const { data: actual, error: errorActual } = await supabase
        .from('cancelaciones')
        .select('*')
        .eq('id', id)
        .single();

      if (errorActual) throw errorActual;

      if (actual.rechazada) {
        throw new Error('No se puede deshacer una cancelación rechazada');
      }

      if (parte === 'salida_notas' && !actual.cancelada_salida_notas) {
        throw new Error('La salida de notas no está marcada');
      }
      if (parte === 'pnv' && !actual.cancelada_pnv) {
        throw new Error('PNV no está marcado');
      }

      const ahora = new Date().toISOString();
      const updateData = {
        actualizado_por: nombre,
        updated_at: ahora
      };

      if (parte === 'salida_notas') {
        updateData.cancelada_salida_notas = false;
        updateData.fecha_salida_notas = null;
        updateData.salida_notas_por = null;
      } else {
        updateData.cancelada_pnv = false;
        updateData.fecha_pnv = null;
        updateData.pnv_por = null;
      }

      const { data, error } = await supabase
        .from('cancelaciones')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const cancelacion = enriquecerCancelacion(data);

      await registrarSeguimiento({
        cancelacionId: id,
        estadoAnterior: actual.estado || calcularEstadoCancelacion(actual),
        estadoNuevo: cancelacion.estado,
        cambiadoPor: nombre,
        area: 'administrador',
        accion: parte === 'salida_notas' ? 'deshacer_salida_notas' : 'deshacer_pnv',
        motivo: motivo?.trim() || null,
        observaciones: parte === 'salida_notas'
          ? 'El administrador deshizo la marca de salida de notas'
          : 'El administrador deshizo la marca de PNV'
      });

      set((state) => ({
        cancelaciones: actualizarLista(state.cancelaciones, cancelacion),
        pendientes: actualizarLista(state.pendientes, cancelacion).filter(
          (item) => item.estado !== 'completa'
        ),
        loading: false
      }));

      return { success: true, data: cancelacion };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  editarCancelacion: async (id, datos) => {
    set({ loading: true, error: null });
    try {
      const { user, rol, nombre } = obtenerUsuarioActual();
      if (!user) throw new Error('Debes iniciar sesión para editar una cancelación');
      if (!puedeAdministrarCancelacion(rol)) {
        throw new Error('Solo el administrador puede editar una cancelación');
      }

      const { data: actual, error: errorActual } = await supabase
        .from('cancelaciones')
        .select('*')
        .eq('id', id)
        .single();

      if (errorActual) throw errorActual;
      if (actual.rechazada) throw new Error('No se puede editar una cancelación rechazada');

      const cliente = String(datos.cliente || '').trim();
      const vendedor = String(datos.vendedor_nombre || '').trim();
      const motivo = String(datos.motivo || '').trim();
      if (!cliente || !vendedor || !datos.fecha_nota || !motivo) {
        throw new Error('Completa cliente, vendedor, fecha y motivo');
      }

      const { data, error } = await supabase
        .from('cancelaciones')
        .update({
          cliente,
          vendedor_nombre: vendedor,
          fecha_nota: datos.fecha_nota,
          motivo,
          observaciones: datos.observaciones?.trim() || null,
          actualizado_por: nombre,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const cancelacion = enriquecerCancelacion(data);

      await registrarSeguimiento({
        cancelacionId: id,
        estadoAnterior: actual.estado || calcularEstadoCancelacion(actual),
        estadoNuevo: cancelacion.estado,
        cambiadoPor: nombre,
        area: 'administrador',
        accion: 'editar',
        motivo,
        observaciones: 'El administrador editó los datos de la cancelación',
        datosAdicionales: {
          cliente_anterior: actual.cliente,
          vendedor_anterior: actual.vendedor_nombre,
          fecha_anterior: actual.fecha_nota,
          motivo_anterior: actual.motivo
        }
      });

      set((state) => ({
        cancelaciones: actualizarLista(state.cancelaciones, cancelacion),
        pendientes: actualizarLista(state.pendientes, cancelacion),
        loading: false
      }));

      return { success: true, data: cancelacion };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  rechazarCancelacion: async (id, motivoRechazo) => {
    set({ loading: true, error: null });
    try {
      const { user, rol, nombre } = obtenerUsuarioActual();
      if (!user) throw new Error('Debes iniciar sesión para rechazar una cancelación');
      if (!puedeAdministrarCancelacion(rol)) {
        throw new Error('Solo el administrador puede rechazar una cancelación');
      }

      const motivo = String(motivoRechazo || '').trim();
      if (!motivo) throw new Error('El motivo del rechazo es obligatorio');

      const { data: actual, error: errorActual } = await supabase
        .from('cancelaciones')
        .select('*')
        .eq('id', id)
        .single();

      if (errorActual) throw errorActual;
      if (actual.rechazada) throw new Error('Esta cancelación ya está rechazada');

      const ahora = new Date().toISOString();
      const { data, error } = await supabase
        .from('cancelaciones')
        .update({
          rechazada: true,
          motivo_rechazo: motivo,
          fecha_rechazo: ahora,
          rechazada_por: nombre,
          actualizado_por: nombre,
          updated_at: ahora
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const cancelacion = enriquecerCancelacion(data);

      await registrarSeguimiento({
        cancelacionId: id,
        estadoAnterior: actual.estado || calcularEstadoCancelacion(actual),
        estadoNuevo: 'rechazada',
        cambiadoPor: nombre,
        area: 'administrador',
        accion: 'rechazar',
        motivo,
        observaciones: 'El administrador rechazó la cancelación. La nota queda libre.'
      });

      set((state) => ({
        cancelaciones: actualizarLista(state.cancelaciones, cancelacion),
        pendientes: state.pendientes.filter((item) => item.id !== id),
        loading: false
      }));

      return { success: true, data: cancelacion };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  eliminarCancelacion: async (id) => {
    set({ loading: true, error: null });
    try {
      const { user, rol } = obtenerUsuarioActual();
      if (!user) throw new Error('Debes iniciar sesión para eliminar una cancelación');
      if (!puedeAdministrarCancelacion(rol)) {
        throw new Error('Solo el administrador puede eliminar una cancelación');
      }

      const { error } = await supabase
        .from('cancelaciones')
        .delete()
        .eq('id', id);

      if (error) throw error;

      set((state) => ({
        cancelaciones: state.cancelaciones.filter((item) => item.id !== id),
        pendientes: state.pendientes.filter((item) => item.id !== id),
        loading: false
      }));

      return { success: true };
    } catch (error) {
      const errorMessage = parseSupabaseError(error);
      set({ error: errorMessage, loading: false });
      return { success: false, error: errorMessage };
    }
  },

  clearError: () => set({ error: null })
}));

export default useCancelacionesStore;
