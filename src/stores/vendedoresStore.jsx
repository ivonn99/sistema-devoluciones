import { create } from 'zustand';
import { supabase } from '../config/supabase';

const useVendedoresStore = create((set) => ({
  vendedores: [],
  loading: false,
  error: null,

  // Obtener todos los vendedores
  fetchVendedores: async () => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('vendedores')
        .select('*')
        .order('nombre', { ascending: true });

      if (error) {
        console.error('❌ [vendedoresStore] Error de Supabase:', error);
        throw error;
      }

      set({ vendedores: data || [], loading: false });
      return { success: true, data };
    } catch (error) {
      console.error('❌ [vendedoresStore] Error catch:', error.message);
      set({ error: error.message, loading: false });
      return { success: false, error: error.message };
    }
  },

  // Agregar un nuevo vendedor
  createVendedor: async (nombre) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('vendedores')
        .insert([{ nombre }])
        .select()
        .single();

      if (error) throw error;
      if (!data) throw new Error('No se pudo crear el vendedor. Revisa los permisos de la tabla.');

      set((state) => ({
        vendedores: [...state.vendedores, data].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        loading: false
      }));
      return { success: true, data };
    } catch (error) {
      set({ error: error.message, loading: false });
      return { success: false, error: error.message };
    }
  },

  // Actualizar el nombre de un vendedor
  updateVendedor: async (id, nombre) => {
    set({ loading: true, error: null });
    try {
      const nombreLimpio = String(nombre || '').trim();
      if (!nombreLimpio) {
        throw new Error('El nombre del vendedor es obligatorio');
      }

      const { data: actual, error: errorActual } = await supabase
        .from('vendedores')
        .select('id, nombre')
        .eq('id', id)
        .single();

      if (errorActual) throw errorActual;

      const { data, error } = await supabase
        .from('vendedores')
        .update({ nombre: nombreLimpio })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      if (!data) throw new Error('No se pudo actualizar el vendedor. Revisa los permisos de la tabla.');

      if (actual?.nombre && actual.nombre !== nombreLimpio) {
        const { error: errorDevoluciones } = await supabase
          .from('devoluciones')
          .update({ vendedor_nombre: nombreLimpio })
          .eq('vendedor_nombre', actual.nombre);

        if (errorDevoluciones) throw errorDevoluciones;

        const { error: errorCancelaciones } = await supabase
          .from('cancelaciones')
          .update({ vendedor_nombre: nombreLimpio })
          .eq('vendedor_nombre', actual.nombre);

        if (errorCancelaciones) throw errorCancelaciones;
      }

      set((state) => ({
        vendedores: state.vendedores
          .map((vendedor) => (vendedor.id === id ? data : vendedor))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        loading: false
      }));
      return { success: true, data };
    } catch (error) {
      set({ error: error.message, loading: false });
      return { success: false, error: error.message };
    }
  },

  // Eliminar un vendedor
  deleteVendedor: async (id) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('vendedores')
        .delete()
        .eq('id', id)
        .select('id');

      if (error) throw error;
      if (!data?.length) throw new Error('No se pudo eliminar el vendedor. Revisa los permisos de la tabla.');

      set((state) => ({
        vendedores: state.vendedores.filter(v => v.id !== id),
        loading: false
      }));
      return { success: true };
    } catch (error) {
      set({ error: error.message, loading: false });
      return { success: false, error: error.message };
    }
  }
}));

export default useVendedoresStore;