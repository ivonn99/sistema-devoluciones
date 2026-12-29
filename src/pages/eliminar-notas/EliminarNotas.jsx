import { Search, X, Trash2, AlertTriangle, Package, Ban } from 'lucide-react';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import useDevolucionesStore from '../../stores/devolucionesStore';
import useCancelacionesStore, { ESTADOS_CANCELACION } from '../../stores/cancelacionesStore';
import './EliminarNotas.css';

const formatFechaNota = (fecha) => {
  if (!fecha) return '-';
  const soloFecha = String(fecha).slice(0, 10);
  const [anio, mes, dia] = soloFecha.split('-');
  if (anio && mes && dia) return `${dia}/${mes}/${anio}`;
  return soloFecha;
};

const EliminarNotas = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabActiva = searchParams.get('tab') === 'cancelaciones' ? 'cancelaciones' : 'devoluciones';

  const {
    devoluciones,
    searchResults,
    fetchDevoluciones,
    searchDevoluciones,
    resetSearch,
    loading,
    searchLoading,
    hasMore,
    searchHasMore
  } = useDevolucionesStore();

  const {
    cancelaciones,
    fetchCancelaciones,
    eliminarCancelacion,
    loading: loadingCancelaciones,
    error: errorCancelaciones
  } = useCancelacionesStore();

  const [searchTerm, setSearchTerm] = useState("");
  const [searchDebounceTimer, setSearchDebounceTimer] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const observerTarget = useRef(null);
  const isLoadingMore = useRef(false);

  useEffect(() => {
    fetchDevoluciones({}, true);
    fetchCancelaciones();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tabActiva !== 'devoluciones') return;

    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }

    isLoadingMore.current = false;

    if (searchTerm.trim() === "") {
      resetSearch();
      return;
    }

    const timer = setTimeout(() => {
      resetSearch();
      searchDevoluciones(searchTerm, {}, true);
    }, 500);

    setSearchDebounceTimer(timer);

    return () => {
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, tabActiva]);

  useEffect(() => {
    if (tabActiva !== 'devoluciones') return;

    const currentHasMore = searchTerm.trim() !== "" ? searchHasMore : hasMore;
    const isLoading = loading || searchLoading;

    if (!currentHasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoading && !isLoadingMore.current && currentHasMore) {
          isLoadingMore.current = true;

          const loadPromise = searchTerm.trim() !== ""
            ? searchDevoluciones(searchTerm, {}, false)
            : fetchDevoluciones({}, false);

          loadPromise.finally(() => {
            setTimeout(() => {
              isLoadingMore.current = false;
            }, 300);
          });
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [tabActiva, hasMore, searchHasMore, loading, searchLoading, searchTerm, fetchDevoluciones, searchDevoluciones]);

  const cambiarTab = (tab) => {
    setSearchTerm("");
    setDeleteConfirm(null);
    resetSearch();
    isLoadingMore.current = false;
    if (tab === 'cancelaciones') {
      setSearchParams({ tab: 'cancelaciones' });
      return;
    }
    setSearchParams({});
  };

  const limpiarBusqueda = () => {
    setSearchTerm("");
    resetSearch();
    isLoadingMore.current = false;
  };

  const handleDeleteDevolucion = async (id) => {
    const { deleteDevolucion } = useDevolucionesStore.getState();
    const result = await deleteDevolucion(id);

    if (result.success) {
      setDeleteConfirm(null);
      Swal.fire({
        icon: 'success',
        title: 'Eliminado',
        text: 'El registro ha sido eliminado exitosamente.',
        timer: 2000,
        showConfirmButton: false
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error al eliminar',
        text: result.error,
        confirmButtonColor: '#dc3545'
      });
      setDeleteConfirm(null);
    }
  };

  const handleDeleteCancelacion = async (id) => {
    const result = await eliminarCancelacion(id);

    if (result.success) {
      setDeleteConfirm(null);
      Swal.fire({
        icon: 'success',
        title: 'Eliminado',
        text: 'La cancelación ha sido eliminada exitosamente.',
        timer: 2000,
        showConfirmButton: false
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error al eliminar',
        text: result.error,
        confirmButtonColor: '#dc3545'
      });
      setDeleteConfirm(null);
    }
  };

  const devolucionesToShow = searchTerm.trim() !== "" ? searchResults : devoluciones;

  const cancelacionesToShow = useMemo(() => {
    const texto = searchTerm.trim().toLowerCase();
    if (!texto) return cancelaciones;
    return cancelaciones.filter((item) => {
      const estadoLabel = ESTADOS_CANCELACION[item.estado]?.label || item.estado || '';
      return (
        item.numero_nota?.toLowerCase().includes(texto)
        || item.cliente?.toLowerCase().includes(texto)
        || item.vendedor_nombre?.toLowerCase().includes(texto)
        || item.empresa?.toLowerCase().includes(texto)
        || item.motivo?.toLowerCase().includes(texto)
        || estadoLabel.toLowerCase().includes(texto)
      );
    });
  }, [cancelaciones, searchTerm]);

  const renderAcciones = (id, onDelete) => (
    deleteConfirm === id ? (
      <div className="btn-group" role="group">
        <button
          className="btn btn-sm btn-success"
          onClick={() => onDelete(id)}
        >
          Sí
        </button>
        <button
          className="btn btn-sm btn-secondary"
          onClick={() => setDeleteConfirm(null)}
        >
          No
        </button>
      </div>
    ) : (
      <button
        className="btn btn-sm btn-danger"
        onClick={() => setDeleteConfirm(id)}
        title="Eliminar registro"
      >
        <Trash2 size={18} />
      </button>
    )
  );

  const cargandoDevoluciones = loading || searchLoading;
  const sinDevoluciones = devolucionesToShow.length === 0 && !cargandoDevoluciones;
  const sinCancelaciones = cancelacionesToShow.length === 0 && !loadingCancelaciones;

  return (
    <div className="container-fluid py-4 eliminar-notas-page">
      <div className="card border-danger mb-4 shadow-sm">
        <div className="card-header bg-danger text-white">
          <h1 className="h3 mb-0 fw-bold">Eliminar Notas</h1>
          <p className="mb-0 opacity-75">
            {tabActiva === 'cancelaciones'
              ? 'Busca y elimina registros de cancelaciones'
              : 'Busca y elimina registros de devoluciones'}
          </p>
        </div>
      </div>

      <ul className="nav nav-tabs eliminar-notas-tabs mb-4">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-flex align-items-center gap-2 ${tabActiva === 'devoluciones' ? 'active' : ''}`}
            onClick={() => cambiarTab('devoluciones')}
          >
            <Package size={18} />
            Devoluciones
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-flex align-items-center gap-2 ${tabActiva === 'cancelaciones' ? 'active' : ''}`}
            onClick={() => cambiarTab('cancelaciones')}
          >
            <Ban size={18} />
            Cancelaciones
          </button>
        </li>
      </ul>

      <div className="card mb-4">
        <div className="card-body">
          <div className="input-group mb-2">
            <span className="input-group-text bg-white">
              <Search size={20} className="text-muted" />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por nota, cliente, empresa, vendedor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="btn btn-outline-secondary" type="button" onClick={limpiarBusqueda}>
                <X size={18} />
              </button>
            )}
          </div>
          <small className="text-muted">
            {tabActiva === 'devoluciones' && searchLoading
              ? '🔍 Buscando en el servidor...'
              : tabActiva === 'devoluciones'
                ? '💡 La búsqueda se realiza automáticamente. Haz scroll para cargar más registros.'
                : '💡 La búsqueda se realiza automáticamente sobre las cancelaciones.'}
          </small>
        </div>
      </div>

      {tabActiva === 'cancelaciones' && errorCancelaciones && (
        <div className="alert alert-danger mb-4">{errorCancelaciones}</div>
      )}

      <div className="card">
        <div className="card-body p-0">
          {tabActiva === 'devoluciones' ? (
            sinDevoluciones ? (
              <div className="text-center py-5">
                <p className="text-muted">No se encontraron registros</p>
              </div>
            ) : (
              <>
                <div className="table-responsive" style={{ maxHeight: 'calc(100vh - 460px)', overflowY: 'auto' }}>
                  <table className="table table-hover table-striped align-middle mb-0">
                    <thead className="table-light sticky-top">
                      <tr>
                        <th>Nota</th>
                        <th>Fecha</th>
                        <th>Cliente</th>
                        <th>Empresa</th>
                        <th>Vendedor</th>
                        <th>Estado</th>
                        <th>Proceso en</th>
                        <th className="text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {devolucionesToShow.map((dev) => (
                        <tr key={dev.id}>
                          <td className="fw-semibold">{dev.numero_nota || '-'}</td>
                          <td>{dev.fecha_devolucion ? new Date(dev.fecha_devolucion).toLocaleDateString() : '-'}</td>
                          <td>{dev.cliente || '-'}</td>
                          <td>
                            <span className="badge bg-secondary">
                              {dev.empresa || '-'}
                            </span>
                          </td>
                          <td>{dev.vendedor_nombre || '-'}</td>
                          <td>
                            <span className="badge-estado badge bg-info">
                              {dev.estado_actual?.replace(/_/g, ' ') || '-'}
                            </span>
                          </td>
                          <td>
                            <span className="badge bg-secondary">
                              {dev.proceso_en || '-'}
                            </span>
                          </td>
                          <td className="text-center">
                            {renderAcciones(dev.id, handleDeleteDevolucion)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div ref={observerTarget} style={{ height: '20px' }}></div>

                {cargandoDevoluciones && devolucionesToShow.length > 0 && (
                  <div className="card-footer text-center py-3">
                    <div className="spinner-border spinner-border-sm text-primary me-2" role="status">
                      <span className="visually-hidden">Cargando...</span>
                    </div>
                    <small className="text-muted">Cargando más registros...</small>
                  </div>
                )}

                {!cargandoDevoluciones && devolucionesToShow.length > 0 &&
                 !(searchTerm.trim() !== "" ? searchHasMore : hasMore) && (
                  <div className="card-footer text-center py-2">
                    <small className="text-success">✓ No hay más registros para mostrar</small>
                  </div>
                )}
              </>
            )
          ) : sinCancelaciones ? (
            <div className="text-center py-5">
              <p className="text-muted">No se encontraron cancelaciones</p>
            </div>
          ) : (
            <>
              {loadingCancelaciones && cancelacionesToShow.length === 0 ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-danger mb-3" role="status">
                    <span className="visually-hidden">Cargando...</span>
                  </div>
                  <p className="text-muted mb-0">Cargando cancelaciones...</p>
                </div>
              ) : (
                <div className="table-responsive" style={{ maxHeight: 'calc(100vh - 460px)', overflowY: 'auto' }}>
                  <table className="table table-hover table-striped align-middle mb-0">
                    <thead className="table-light sticky-top">
                      <tr>
                        <th>Nota</th>
                        <th>Fecha</th>
                        <th>Cliente</th>
                        <th>Empresa</th>
                        <th>Vendedor</th>
                        <th>Estado</th>
                        <th className="text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cancelacionesToShow.map((item) => {
                        const estadoInfo = ESTADOS_CANCELACION[item.estado] || ESTADOS_CANCELACION.pendiente;
                        return (
                          <tr key={item.id}>
                            <td className="fw-semibold">{item.numero_nota || '-'}</td>
                            <td>{formatFechaNota(item.fecha_nota)}</td>
                            <td>{item.cliente || '-'}</td>
                            <td>
                              <span className="badge bg-secondary">
                                {item.empresa || '-'}
                              </span>
                            </td>
                            <td>{item.vendedor_nombre || '-'}</td>
                            <td>
                              <span className={`badge ${estadoInfo.badge}`}>
                                {estadoInfo.label}
                              </span>
                            </td>
                            <td className="text-center">
                              {renderAcciones(item.id, handleDeleteCancelacion)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="alert alert-warning mt-4 d-flex align-items-center gap-2">
        <AlertTriangle size={20} />
        <div>
          <strong>Advertencia:</strong> La eliminación de registros es permanente y no se puede deshacer.
        </div>
      </div>
    </div>
  );
};

export default EliminarNotas;
