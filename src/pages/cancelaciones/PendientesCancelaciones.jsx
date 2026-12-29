import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { AlertCircle, CheckCircle, Clock, FileText, Filter, RefreshCw } from 'lucide-react';
import useAuthStore from '../../stores/authStore';
import useCancelacionesStore, { ESTADOS_CANCELACION } from '../../stores/cancelacionesStore';
import CancelacionCard from './CancelacionCard';
import './cancelaciones.css';

const PendientesCancelaciones = () => {
  const { user } = useAuthStore();
  const {
    pendientes,
    loading,
    error,
    fetchPendientes,
    marcarSalidaNotas,
    marcarPnv,
    deshacerSalidaNotas,
    deshacerPnv,
    rechazarCancelacion,
    eliminarCancelacion
  } = useCancelacionesStore();

  const [filtroEmpresa, setFiltroEmpresa] = useState('todas');
  const [filtroEstado, setFiltroEstado] = useState('todos');

  useEffect(() => {
    fetchPendientes(user?.rol);
  }, [fetchPendientes, user?.rol]);

  const pendientesFiltrados = useMemo(() => {
    return pendientes.filter((item) => {
      if (filtroEmpresa !== 'todas' && item.empresa !== filtroEmpresa) return false;
      if (filtroEstado !== 'todos' && item.estado !== filtroEstado) return false;
      return true;
    });
  }, [pendientes, filtroEmpresa, filtroEstado]);

  const titulo = user?.rol === 'jefe_almacen'
    ? 'Pendientes de salida de notas'
    : user?.rol === 'credito_cobranza'
      ? 'Pendientes de PNV'
      : 'Pendientes de cancelación';

  const subtitulo = user?.rol === 'jefe_almacen'
    ? 'Notas que faltan cancelar en la página de salida de notas'
    : user?.rol === 'credito_cobranza'
      ? 'Notas que faltan cancelar en PNV'
      : 'Notas que todavía no están canceladas en ambas instancias';

  const confirmarMarca = async (cancelacion, parte) => {
    const esSalida = parte === 'salida_notas';
    const confirmacion = await Swal.fire({
      title: esSalida ? '¿Marcar salida de notas?' : '¿Marcar PNV?',
      text: `Nota ${cancelacion.numero_nota} · ${cancelacion.empresa}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, marcar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const resultado = esSalida
      ? await marcarSalidaNotas(cancelacion.id)
      : await marcarPnv(cancelacion.id);

    if (!resultado.success) {
      await Swal.fire({ icon: 'error', title: 'No se pudo marcar', text: resultado.error });
      return;
    }

    await fetchPendientes(user?.rol);
    await Swal.fire({
      icon: 'success',
      title: 'Marca registrada',
      text: resultado.data.estado === 'completa'
        ? 'La cancelación quedó completa.'
        : 'Todavía falta la otra instancia.'
    });
  };

  const confirmarDeshacer = async (cancelacion, parte) => {
    const esSalida = parte === 'salida_notas';
    const confirmacion = await Swal.fire({
      title: esSalida ? '¿Deshacer salida de notas?' : '¿Deshacer PNV?',
      input: 'text',
      inputPlaceholder: 'Motivo (opcional)',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, deshacer',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const resultado = esSalida
      ? await deshacerSalidaNotas(cancelacion.id, confirmacion.value || '')
      : await deshacerPnv(cancelacion.id, confirmacion.value || '');

    if (!resultado.success) {
      await Swal.fire({ icon: 'error', title: 'No se pudo deshacer', text: resultado.error });
      return;
    }

    await fetchPendientes(user?.rol);
    await Swal.fire({ icon: 'success', title: 'Registro deshecho' });
  };

  const confirmarRechazo = async (cancelacion) => {
    const confirmacion = await Swal.fire({
      title: '¿Rechazar cancelación?',
      text: `Nota ${cancelacion.numero_nota} · ${cancelacion.empresa}. La nota quedará libre.`,
      input: 'text',
      inputPlaceholder: 'Motivo del rechazo',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, rechazar',
      cancelButtonText: 'Cancelar',
      inputValidator: (value) => (!value?.trim() ? 'El motivo es obligatorio' : undefined)
    });

    if (!confirmacion.isConfirmed) return;

    const resultado = await rechazarCancelacion(cancelacion.id, confirmacion.value);
    if (!resultado.success) {
      await Swal.fire({ icon: 'error', title: 'No se pudo rechazar', text: resultado.error });
      return;
    }

    await fetchPendientes(user?.rol);
    await Swal.fire({ icon: 'success', title: 'Cancelación rechazada' });
  };

  const confirmarEliminar = async (cancelacion) => {
    const confirmacion = await Swal.fire({
      title: '¿Eliminar cancelación?',
      text: `Nota ${cancelacion.numero_nota} · ${cancelacion.empresa}. Esta acción no se puede deshacer.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const resultado = await eliminarCancelacion(cancelacion.id);
    if (!resultado.success) {
      await Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: resultado.error });
      return;
    }

    await fetchPendientes(user?.rol);
    await Swal.fire({ icon: 'success', title: 'Cancelación eliminada' });
  };

  if (!user) {
    return (
      <div className="alert alert-danger d-flex align-items-center gap-3">
        <AlertCircle size={24} />
        <span>Debes iniciar sesión para ver tus pendientes</span>
      </div>
    );
  }

  if (!['jefe_almacen', 'credito_cobranza', 'administrador'].includes(user.rol)) {
    return (
      <div className="alert alert-danger d-flex align-items-center gap-3">
        <AlertCircle size={24} />
        <span>No tienes permisos para ver pendientes de cancelación</span>
      </div>
    );
  }

  const encabezado = user.rol === 'credito_cobranza'
    ? { borde: 'border-primary', fondo: 'bg-primary text-white', boton: 'btn-primary', spinner: 'text-primary' }
    : user.rol === 'jefe_almacen'
      ? { borde: 'border-warning', fondo: 'bg-warning text-dark', boton: 'btn-warning', spinner: 'text-warning' }
      : { borde: 'border-danger', fondo: 'bg-danger text-white', boton: 'btn-danger', spinner: 'text-danger' };

  return (
    <div className="container-fluid py-4 cancelaciones-page">
      <div className={`card ${encabezado.borde} mb-4 shadow-sm`}>
        <div className={`card-header ${encabezado.fondo}`}>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div className="d-flex align-items-center gap-3">
              {user.rol === 'credito_cobranza' ? <FileText size={32} /> : <Clock size={32} />}
              <div>
                <h1 className="h3 mb-1 fw-bold">{titulo}</h1>
                <p className="mb-0 opacity-75">{subtitulo}</p>
              </div>
            </div>
            <div className="text-center bg-white bg-opacity-50 rounded p-3">
              <div className="display-4 fw-bold text-dark">{pendientesFiltrados.length}</div>
              <div className="small fw-semibold text-dark">Pendientes</div>
            </div>
          </div>
        </div>
        <div className="card-body bg-light">
          <div className="row g-3 align-items-end">
            <div className="col-md-6 col-lg-3">
              <label className="form-label fw-semibold d-flex align-items-center gap-2">
                <Filter size={20} />
                Empresa
              </label>
              <select className="form-select" value={filtroEmpresa} onChange={(e) => setFiltroEmpresa(e.target.value)}>
                <option value="todas">Todas las empresas</option>
                <option value="Distribuidora">Distribuidora</option>
                <option value="Rodrigo">Rodrigo</option>
              </select>
            </div>
            {user.rol === 'administrador' && (
              <div className="col-md-6 col-lg-3">
                <label className="form-label fw-semibold">Estado</label>
                <select className="form-select" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
                  <option value="todos">Todos</option>
                  <option value="pendiente">{ESTADOS_CANCELACION.pendiente.label}</option>
                  <option value="pendiente_pnv">{ESTADOS_CANCELACION.pendiente_pnv.label}</option>
                  <option value="pendiente_salida_notas">{ESTADOS_CANCELACION.pendiente_salida_notas.label}</option>
                </select>
              </div>
            )}
            <div className="col-md-12 col-lg-2">
              <button
                type="button"
                className={`btn ${encabezado.boton} w-100 d-flex align-items-center justify-content-center gap-2`}
                onClick={() => fetchPendientes(user?.rol)}
                disabled={loading}
              >
                <RefreshCw size={16} className={loading ? 'spinner-border spinner-border-sm' : ''} />
                Recargar
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger d-flex align-items-center gap-3 mb-4">
          <AlertCircle size={24} />
          <span>{error}</span>
        </div>
      )}

      {loading && pendientesFiltrados.length === 0 ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <div className={`spinner-border ${encabezado.spinner} mb-3`} role="status">
              <span className="visually-hidden">Cargando...</span>
            </div>
            <p className="text-muted mb-0">Cargando cancelaciones...</p>
          </div>
        </div>
      ) : pendientesFiltrados.length === 0 ? (
        <div className="card border-success">
          <div className="card-body text-center py-5">
            <CheckCircle size={64} className="text-success mb-3" />
            <h3 className="h4 mb-2">¡Todo al día!</h3>
            <p className="text-muted mb-0">No hay cancelaciones pendientes de validación</p>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {pendientesFiltrados.map((cancelacion) => (
            <div key={cancelacion.id} className="col-12">
              <CancelacionCard
                cancelacion={cancelacion}
                rol={user?.rol}
                onMarcarSalida={(item) => confirmarMarca(item, 'salida_notas')}
                onMarcarPnv={(item) => confirmarMarca(item, 'pnv')}
                onDeshacerSalida={(item) => confirmarDeshacer(item, 'salida_notas')}
                onDeshacerPnv={(item) => confirmarDeshacer(item, 'pnv')}
                onRechazar={confirmarRechazo}
                onEliminar={confirmarEliminar}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PendientesCancelaciones;
