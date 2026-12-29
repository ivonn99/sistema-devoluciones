import { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { CheckCircle, Clock, Eye, FileText, List, Pencil, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { supabase } from '../../config/supabase';
import useCancelacionesStore, {
  ESTADOS_CANCELACION,
  cancelacionEstaActiva,
  puedeAdministrarCancelacion,
  puedeDeshacerCancelacion,
  puedeMarcarPnv,
  puedeMarcarSalidaNotas
} from '../../stores/cancelacionesStore';
import '../devoluciones/TablaDevoluciones.css';
import './cancelaciones.css';

const formatFechaNota = (fecha) => {
  if (!fecha) return '-';
  const soloFecha = String(fecha).slice(0, 10);
  const [anio, mes, dia] = soloFecha.split('-');
  if (anio && mes && dia) return `${dia}/${mes}/${anio}`;
  return soloFecha;
};

const formatFechaHora = (fechaUTC) => {
  if (!fechaUTC) return '-';
  const fecha = new Date(fechaUTC);
  const partes = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(fecha);
  const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
  return `${valores.day}/${valores.month}/${valores.year}, ${valores.hour}:${valores.minute}`;
};

const MarcaBadge = ({ marcada }) => (
  marcada ? (
    <span className="badge bg-success d-inline-flex align-items-center gap-1">
      <CheckCircle size={12} />
      Sí
    </span>
  ) : (
    <span className="badge bg-warning text-dark d-inline-flex align-items-center gap-1">
      <Clock size={12} />
      Pendiente
    </span>
  )
);

const TablaCancelaciones = ({
  cancelaciones,
  loading,
  searchTerm,
  rol,
  onMarcarSalida,
  onMarcarPnv,
  onDeshacerSalida,
  onDeshacerPnv
}) => {
  const [seleccionada, setSeleccionada] = useState(null);
  const hayBusqueda = Boolean(searchTerm?.trim());

  const estadisticas = {
    total: cancelaciones.length,
    completas: cancelaciones.filter((item) => item.estado === 'completa').length,
    pendientes: cancelaciones.filter((item) => cancelacionEstaActiva(item) && item.estado !== 'completa').length
  };

  const getEstadoBadge = (estado) => {
    const info = ESTADOS_CANCELACION[estado] || ESTADOS_CANCELACION.pendiente;
    return <span className={`badge ${info.badge}`}>{info.label}</span>;
  };

  const renderTabla = (items) => (
    <div className="table-responsive">
      <table className="table table-hover table-striped align-middle cancelaciones-table">
        <thead className="table-light">
          <tr>
            <th>Número de nota</th>
            <th>Fecha nota</th>
            <th>Cliente</th>
            <th>Vendedor</th>
            <th>Empresa</th>
            <th>Motivo</th>
            <th>Salida de notas</th>
            <th>PNV</th>
            <th>Estado</th>
            <th className="text-center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className={`estado-cancelacion-${item.estado}`}>
              <td data-label="Número de nota">
                <span className="td-content">{item.numero_nota || '-'}</span>
              </td>
              <td data-label="Fecha nota">
                <span className="td-content">{formatFechaNota(item.fecha_nota)}</span>
              </td>
              <td data-label="Cliente">
                <span className="td-content">{item.cliente}</span>
              </td>
              <td data-label="Vendedor">
                <span className="td-content">{item.vendedor_nombre || '-'}</span>
              </td>
              <td data-label="Empresa">
                <span className="td-content">{item.empresa}</span>
              </td>
              <td data-label="Motivo">
                <span className="td-content">{item.motivo}</span>
              </td>
              <td data-label="Salida de notas">
                <MarcaBadge marcada={item.cancelada_salida_notas} />
              </td>
              <td data-label="PNV">
                <MarcaBadge marcada={item.cancelada_pnv} />
              </td>
              <td data-label="Estado">
                {getEstadoBadge(item.estado)}
              </td>
              <td data-label="Acciones" className="text-center">
                <button
                  type="button"
                  className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => setSeleccionada(item)}
                  title="Ver detalles completos"
                >
                  <Eye size={16} />
                  <span className="d-none d-md-inline">Detalles</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderCards = (items) => (
    <div className="cards-view">
      {items.map((item) => (
        <div key={item.id} className={`card-devolucion estado-cancelacion-${item.estado}`}>
          <div className="card-devolucion-header">
            <div>
              <div className="card-devolucion-id">#{item.numero_nota}</div>
              <div className="card-devolucion-cliente">{item.cliente}</div>
            </div>
            <div className="card-devolucion-estado">
              {getEstadoBadge(item.estado)}
            </div>
          </div>
          <div className="card-devolucion-body">
            <div className="card-devolucion-field">
              <span className="card-devolucion-label">Fecha</span>
              <span className="card-devolucion-value">{formatFechaNota(item.fecha_nota)}</span>
            </div>
            <div className="card-devolucion-field">
              <span className="card-devolucion-label">Vendedor</span>
              <span className="card-devolucion-value">{item.vendedor_nombre || '-'}</span>
            </div>
            <div className="card-devolucion-field">
              <span className="card-devolucion-label">Empresa</span>
              <span className="card-devolucion-value">{item.empresa}</span>
            </div>
            <div className="card-devolucion-field" style={{ gridColumn: '1 / -1' }}>
              <span className="card-devolucion-label">Motivo</span>
              <span className="card-devolucion-value">{item.motivo}</span>
            </div>
            <div className="card-devolucion-field">
              <span className="card-devolucion-label">Salida de notas</span>
              <MarcaBadge marcada={item.cancelada_salida_notas} />
            </div>
            <div className="card-devolucion-field">
              <span className="card-devolucion-label">PNV</span>
              <MarcaBadge marcada={item.cancelada_pnv} />
            </div>
          </div>
          <div className="card-devolucion-footer">
            <button
              type="button"
              className="btn btn-primary btn-sm w-100 d-inline-flex align-items-center justify-content-center gap-2"
              onClick={() => setSeleccionada(item)}
            >
              <Eye size={16} />
              Ver Detalles Completos
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="tabla-container">
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="row align-items-center g-3">
            <div className="col-12 col-md-6">
              <div className="d-flex align-items-center gap-3">
                <List size={28} className="text-danger" />
                <div>
                  <h2 className="h5 mb-0 fw-bold">
                    {hayBusqueda ? 'Resultados de Búsqueda' : 'Todas las Cancelaciones'}
                  </h2>
                  <small className="text-muted">
                    {cancelaciones.length} {cancelaciones.length === 1 ? 'registro' : 'registros'}
                  </small>
                </div>
              </div>
            </div>

            {hayBusqueda && (
              <div className="col-12 col-md-6">
                <div className="d-flex align-items-center gap-2 justify-content-md-end">
                  <span className="badge bg-info fs-6 px-3 py-2">
                    Buscando: <strong>{searchTerm}</strong>
                  </span>
                </div>
              </div>
            )}

            {!hayBusqueda && cancelaciones.length > 0 && (
              <div className="col-12">
                <div className="row g-2">
                  <div className="col-6 col-md-auto">
                    <div className="d-flex align-items-center gap-2 text-success">
                      <CheckCircle size={16} />
                      <small className="fw-semibold">{estadisticas.completas} Completas</small>
                    </div>
                  </div>
                  <div className="col-6 col-md-auto">
                    <div className="d-flex align-items-center gap-2 text-warning">
                      <Clock size={16} />
                      <small className="fw-semibold">{estadisticas.pendientes} Pendientes</small>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {cancelaciones.length === 0 && !loading ? (
        <div className="alert alert-info text-center py-5 mb-0">
          {hayBusqueda
            ? `No se encontraron resultados para "${searchTerm}"`
            : 'No hay cancelaciones registradas.'}
        </div>
      ) : (
        <div className="tabla-scroll">
          {loading && cancelaciones.length === 0 ? (
            <div className="text-center py-5">
              <div className="spinner-border text-danger" role="status" />
              <p className="text-muted mt-3 mb-0">Cargando cancelaciones...</p>
            </div>
          ) : (
            <>
              {renderTabla(cancelaciones)}
              {renderCards(cancelaciones)}
            </>
          )}
        </div>
      )}

      {seleccionada && (
        <ModalDetallesCancelacion
          cancelacion={seleccionada}
          rol={rol}
          onClose={() => setSeleccionada(null)}
          onMarcarSalida={onMarcarSalida}
          onMarcarPnv={onMarcarPnv}
          onDeshacerSalida={onDeshacerSalida}
          onDeshacerPnv={onDeshacerPnv}
        />
      )}
    </div>
  );
};

const ModalDetallesCancelacion = ({
  cancelacion,
  rol,
  onClose,
  onMarcarSalida,
  onMarcarPnv,
  onDeshacerSalida,
  onDeshacerPnv
}) => {
  const [seguimiento, setSeguimiento] = useState([]);
  const [loadingSeguimiento, setLoadingSeguimiento] = useState(true);
  const { editarCancelacion, rechazarCancelacion, eliminarCancelacion } = useCancelacionesStore();
  const [editando, setEditando] = useState(false);
  const [formulario, setFormulario] = useState({
    cliente: cancelacion.cliente || '',
    vendedor_nombre: cancelacion.vendedor_nombre || '',
    fecha_nota: String(cancelacion.fecha_nota || '').slice(0, 10),
    motivo: cancelacion.motivo || '',
    observaciones: cancelacion.observaciones || ''
  });
  const estadoInfo = ESTADOS_CANCELACION[cancelacion.estado] || ESTADOS_CANCELACION.pendiente;
  const activa = cancelacionEstaActiva(cancelacion);
  const puedeMarcarSalida = activa && puedeMarcarSalidaNotas(rol) && !cancelacion.cancelada_salida_notas;
  const puedeMarcarPnvAhora = activa && puedeMarcarPnv(rol) && !cancelacion.cancelada_pnv;
  const esAdmin = puedeDeshacerCancelacion(rol);
  const puedeAdmin = puedeAdministrarCancelacion(rol);

  useEffect(() => {
    const fetchSeguimiento = async () => {
      setLoadingSeguimiento(true);
      const { data, error } = await supabase
        .from('cancelaciones_seguimiento')
        .select('*')
        .eq('cancelacion_id', cancelacion.id)
        .order('fecha_cambio', { ascending: false });

      if (!error) setSeguimiento(data || []);
      setLoadingSeguimiento(false);
    };

    fetchSeguimiento();
  }, [cancelacion.id]);

  const ejecutarYCerrar = async (accion) => {
    await accion?.(cancelacion);
    onClose();
  };

  const guardarEdicion = async () => {
    const resultado = await editarCancelacion(cancelacion.id, formulario);
    if (!resultado.success) {
      await Swal.fire({ icon: 'error', title: 'No se pudo editar', text: resultado.error });
      return;
    }
    await Swal.fire({ icon: 'success', title: 'Cancelación actualizada' });
    onClose();
  };

  const confirmarRechazo = async () => {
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
    await Swal.fire({ icon: 'success', title: 'Cancelación rechazada' });
    onClose();
  };

  const confirmarEliminar = async () => {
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
    await Swal.fire({ icon: 'success', title: 'Cancelación eliminada' });
    onClose();
  };

  return (
    <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} onClick={onClose} tabIndex="-1" role="dialog">
      <div className="modal-dialog modal-dialog-scrollable modal-xl" onClick={(e) => e.stopPropagation()} role="document">
        <div className="modal-content">
          <div className="modal-header bg-danger text-white">
            <div className="d-flex align-items-center gap-3">
              <FileText size={28} />
              <div>
                <h2 className="modal-title h4 mb-0 fw-bold">Detalles de Cancelación</h2>
                <small className="opacity-75">Nota: {cancelacion.numero_nota}</small>
              </div>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} aria-label="Cerrar" />
          </div>

          <div className="modal-body">
            <section className="mb-4">
              <div className="d-flex align-items-center gap-2 mb-3 pb-2 border-bottom">
                <FileText size={20} className="text-danger" />
                <h3 className="h5 mb-0 fw-bold">Información General</h3>
              </div>
              <div className="row g-3">
                <div className="col-md-6">
                  <ul className="list-unstyled mb-0">
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Empresa:</strong>
                      <span className="badge bg-primary">{cancelacion.empresa}</span>
                    </li>
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Cliente:</strong>
                      <span className="fw-semibold">{cancelacion.cliente}</span>
                    </li>
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Vendedor:</strong>
                      <span>{cancelacion.vendedor_nombre || '-'}</span>
                    </li>
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Fecha de la nota:</strong>
                      <span>{formatFechaNota(cancelacion.fecha_nota)}</span>
                    </li>
                  </ul>
                </div>
                <div className="col-md-6">
                  <ul className="list-unstyled mb-0">
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Estado actual:</strong>
                      <span className={`badge ${estadoInfo.badge}`}>{estadoInfo.label}</span>
                    </li>
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Salida de notas:</strong>
                      <MarcaBadge marcada={cancelacion.cancelada_salida_notas} />
                    </li>
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">PNV:</strong>
                      <MarcaBadge marcada={cancelacion.cancelada_pnv} />
                    </li>
                    <li className="d-flex justify-content-between align-items-start py-2 border-bottom">
                      <strong className="text-muted">Registro:</strong>
                      <span>{formatFechaHora(cancelacion.created_at)}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-4">
              <h3 className="h6 fw-bold mb-2">Motivo</h3>
              {editando ? (
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Cliente</label>
                    <input className="form-control" value={formulario.cliente} onChange={(e) => setFormulario((prev) => ({ ...prev, cliente: e.target.value }))} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Vendedor</label>
                    <input className="form-control" value={formulario.vendedor_nombre} onChange={(e) => setFormulario((prev) => ({ ...prev, vendedor_nombre: e.target.value }))} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Fecha de la nota</label>
                    <input type="date" className="form-control" value={formulario.fecha_nota} onChange={(e) => setFormulario((prev) => ({ ...prev, fecha_nota: e.target.value }))} />
                  </div>
                  <div className="col-12">
                    <label className="form-label">Motivo</label>
                    <textarea className="form-control" rows="2" value={formulario.motivo} onChange={(e) => setFormulario((prev) => ({ ...prev, motivo: e.target.value }))} />
                  </div>
                  <div className="col-12">
                    <label className="form-label">Observaciones</label>
                    <textarea className="form-control" rows="2" value={formulario.observaciones} onChange={(e) => setFormulario((prev) => ({ ...prev, observaciones: e.target.value }))} />
                  </div>
                </div>
              ) : (
                <>
                  <p className="mb-2">{cancelacion.motivo}</p>
                  {cancelacion.observaciones && (
                    <p className="text-muted mb-0">{cancelacion.observaciones}</p>
                  )}
                  {cancelacion.rechazada && (
                    <p className="text-danger mb-0 mt-2">
                      Rechazada por {cancelacion.rechazada_por}: {cancelacion.motivo_rechazo}
                    </p>
                  )}
                </>
              )}
            </section>

            <section className="mb-4">
              <div className="cancelacion-marcas mb-3">
                <div className={`cancelacion-marca border rounded p-2 ${cancelacion.cancelada_salida_notas ? 'marcada border-success bg-success-subtle' : 'pendiente border-warning bg-warning-subtle'}`}>
                  <div className="d-flex align-items-center gap-2 fw-semibold">
                    {cancelacion.cancelada_salida_notas ? <CheckCircle size={16} className="text-success" /> : <Clock size={16} className="text-warning" />}
                    <span>Salida de notas</span>
                  </div>
                  <small className="text-muted d-block mt-1">
                    {cancelacion.cancelada_salida_notas
                      ? `${cancelacion.salida_notas_por || 'Registrado'} · ${formatFechaHora(cancelacion.fecha_salida_notas)}`
                      : 'Pendiente'}
                  </small>
                </div>
                <div className={`cancelacion-marca border rounded p-2 ${cancelacion.cancelada_pnv ? 'marcada border-success bg-success-subtle' : 'pendiente border-warning bg-warning-subtle'}`}>
                  <div className="d-flex align-items-center gap-2 fw-semibold">
                    {cancelacion.cancelada_pnv ? <CheckCircle size={16} className="text-success" /> : <Clock size={16} className="text-warning" />}
                    <span>PNV</span>
                  </div>
                  <small className="text-muted d-block mt-1">
                    {cancelacion.cancelada_pnv
                      ? `${cancelacion.pnv_por || 'Registrado'} · ${formatFechaHora(cancelacion.fecha_pnv)}`
                      : 'Pendiente'}
                  </small>
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2">
                {puedeMarcarSalida && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => ejecutarYCerrar(onMarcarSalida)}>
                    Marcar salida de notas
                  </button>
                )}
                {puedeMarcarPnvAhora && (
                  <button type="button" className="btn btn-success btn-sm" onClick={() => ejecutarYCerrar(onMarcarPnv)}>
                    Marcar PNV
                  </button>
                )}
                {esAdmin && activa && cancelacion.cancelada_salida_notas && (
                  <button type="button" className="btn btn-outline-danger btn-sm d-flex align-items-center gap-1" onClick={() => ejecutarYCerrar(onDeshacerSalida)}>
                    <RotateCcw size={14} />
                    Deshacer salida de notas
                  </button>
                )}
                {esAdmin && activa && cancelacion.cancelada_pnv && (
                  <button type="button" className="btn btn-outline-danger btn-sm d-flex align-items-center gap-1" onClick={() => ejecutarYCerrar(onDeshacerPnv)}>
                    <RotateCcw size={14} />
                    Deshacer PNV
                  </button>
                )}
                {puedeAdmin && activa && !editando && (
                  <button type="button" className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1" onClick={() => setEditando(true)}>
                    <Pencil size={14} />
                    Editar
                  </button>
                )}
                {puedeAdmin && editando && (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={guardarEdicion}>
                      Guardar cambios
                    </button>
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditando(false)}>
                      Cancelar edición
                    </button>
                  </>
                )}
                {puedeAdmin && activa && !editando && (
                  <button type="button" className="btn btn-warning btn-sm d-flex align-items-center gap-1" onClick={confirmarRechazo}>
                    <XCircle size={14} />
                    Rechazar
                  </button>
                )}
                {puedeAdmin && !editando && (
                  <button type="button" className="btn btn-danger btn-sm d-flex align-items-center gap-1" onClick={confirmarEliminar}>
                    <Trash2 size={14} />
                    Eliminar
                  </button>
                )}
              </div>
            </section>

            <section>
              <h3 className="h6 fw-bold mb-3">Historial de Seguimiento</h3>
              {loadingSeguimiento ? (
                <p className="text-muted mb-0">Cargando historial...</p>
              ) : seguimiento.length === 0 ? (
                <p className="text-muted mb-0">Sin movimientos registrados.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {seguimiento.map((movimiento) => (
                    <div key={movimiento.id} className="border rounded p-2">
                      <div className="d-flex justify-content-between flex-wrap gap-2">
                        <strong>{movimiento.accion}</strong>
                        <small className="text-muted">{formatFechaHora(movimiento.fecha_cambio)}</small>
                      </div>
                      <small className="text-muted d-block">
                        {movimiento.cambiado_por} · {movimiento.area}
                      </small>
                      {movimiento.motivo && <div className="small mt-1">{movimiento.motivo}</div>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TablaCancelaciones;
