import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { List, CheckCircle, Clock, Filter, RefreshCw, Search, Warehouse, CreditCard, X } from 'lucide-react';
import useAuthStore from '../stores/authStore';
import useCancelacionesStore, { ESTADOS_CANCELACION } from '../stores/cancelacionesStore';
import TablaCancelaciones from './cancelaciones/TablaCancelaciones';
import './Dashboard.css';
import './cancelaciones/cancelaciones.css';

const DashboardCancelaciones = () => {
  const { user } = useAuthStore();
  const {
    cancelaciones,
    loading,
    error,
    fetchCancelaciones,
    marcarSalidaNotas,
    marcarPnv,
    deshacerSalidaNotas,
    deshacerPnv
  } = useCancelacionesStore();

  const [busqueda, setBusqueda] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    empresa: '',
    estado: '',
    fecha_desde: '',
    fecha_hasta: ''
  });

  useEffect(() => {
    fetchCancelaciones();
  }, [fetchCancelaciones]);

  const hayFiltrosActivos = Object.values(filters).some((value) => value !== '');

  const cancelacionesFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return cancelaciones.filter((item) => {
      const estadoLabel = ESTADOS_CANCELACION[item.estado]?.label || item.estado;
      const coincideTexto = !texto
        || item.numero_nota?.toLowerCase().includes(texto)
        || item.cliente?.toLowerCase().includes(texto)
        || item.vendedor_nombre?.toLowerCase().includes(texto)
        || item.empresa?.toLowerCase().includes(texto)
        || item.motivo?.toLowerCase().includes(texto)
        || estadoLabel.toLowerCase().includes(texto);
      const coincideEmpresa = !filters.empresa || item.empresa === filters.empresa;
      const coincideEstado = !filters.estado || item.estado === filters.estado;
      const fechaNota = String(item.fecha_nota || '').slice(0, 10);
      const coincideDesde = !filters.fecha_desde || fechaNota >= filters.fecha_desde;
      const coincideHasta = !filters.fecha_hasta || fechaNota <= filters.fecha_hasta;
      return coincideTexto && coincideEmpresa && coincideEstado && coincideDesde && coincideHasta;
    });
  }, [cancelaciones, busqueda, filters]);

  const metricas = {
    total: cancelacionesFiltradas.length,
    completas: cancelacionesFiltradas.filter((item) => item.estado === 'completa').length,
    pendientesSalida: cancelacionesFiltradas.filter((item) => !item.rechazada && !item.cancelada_salida_notas).length,
    pendientesPnv: cancelacionesFiltradas.filter((item) => !item.rechazada && !item.cancelada_pnv).length,
    tusPendientes: cancelacionesFiltradas.filter((item) => {
      if (item.rechazada) return false;
      if (user?.rol === 'jefe_almacen') return !item.cancelada_salida_notas;
      if (user?.rol === 'credito_cobranza') return !item.cancelada_pnv;
      return item.estado !== 'completa';
    }).length
  };

  const etiquetaTusPendientes = user?.rol === 'jefe_almacen'
    ? 'Tus pendientes (salida de notas)'
    : user?.rol === 'credito_cobranza'
      ? 'Tus pendientes (PNV)'
      : 'Pendientes de ambas instancias';

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const limpiarFiltros = () => {
    setFilters({
      empresa: '',
      estado: '',
      fecha_desde: '',
      fecha_hasta: ''
    });
  };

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

    await fetchCancelaciones();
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

    await fetchCancelaciones();
    await Swal.fire({ icon: 'success', title: 'Registro deshecho' });
  };

  return (
    <div className="cancelaciones-page">
      <section className="mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 fw-semibold text-dark mb-0">
            {hayFiltrosActivos ? 'Resumen de Filtros Aplicados' : 'Resumen de Cancelaciones'}
          </h2>
          {hayFiltrosActivos && (
            <span className="text-danger small fw-medium d-flex align-items-center gap-2">
              <Filter size={16} />
              Filtros activos
            </span>
          )}
        </div>
        <div className="row g-3 mb-3">
          <div className="col-12 col-sm-6 col-lg">
            <div className="card hover-lift border-0 shadow-sm">
              <div className="card-body d-flex align-items-center gap-3">
                <List size={24} color="#dc3545" />
                <div>
                  <div className="h4 mb-0 fw-bold text-danger">{metricas.total}</div>
                  <div className="small text-muted">{busqueda.trim() ? 'Resultados' : 'Total'}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-12 col-sm-6 col-lg">
            <div className="card hover-lift border-0 shadow-sm">
              <div className="card-body d-flex align-items-center gap-3">
                <CheckCircle size={24} color="#10b981" />
                <div>
                  <div className="h4 mb-0 fw-bold text-success">{metricas.completas}</div>
                  <div className="small text-muted">Completas</div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-12 col-sm-6 col-lg">
            <div className="card hover-lift border-0 shadow-sm">
              <div className="card-body d-flex align-items-center gap-3">
                <Warehouse size={24} color="#f59e0b" />
                <div>
                  <div className="h4 mb-0 fw-bold text-warning">{metricas.pendientesSalida}</div>
                  <div className="small text-muted">Pendientes salida de notas</div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-12 col-sm-6 col-lg">
            <div className="card hover-lift border-0 shadow-sm">
              <div className="card-body d-flex align-items-center gap-3">
                <CreditCard size={24} color="#8b5cf6" />
                <div>
                  <div className="h4 mb-0 fw-bold" style={{ color: '#8b5cf6' }}>{metricas.pendientesPnv}</div>
                  <div className="small text-muted">Pendientes PNV</div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-12 col-sm-6 col-lg">
            <div className="card hover-lift border-0 shadow-sm">
              <div className="card-body d-flex align-items-center gap-3">
                <Clock size={24} color="#0dcaf0" />
                <div>
                  <div className="h4 mb-0 fw-bold text-info">{metricas.tusPendientes}</div>
                  <div className="small text-muted">{etiquetaTusPendientes}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 fw-semibold text-dark mb-0">Filtros Avanzados</h2>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`btn btn-sm d-flex align-items-center gap-2 ${showFilters ? 'btn-danger' : 'btn-outline-secondary'}`}
          >
            <Filter size={16} />
            {showFilters ? 'Ocultar Filtros' : 'Mostrar Filtros'}
          </button>
        </div>

        {showFilters && (
          <div className="card mb-3">
            <div className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-6 col-lg-3">
                  <label className="form-label small fw-medium">Empresa</label>
                  <select name="empresa" value={filters.empresa} onChange={handleFilterChange} className="form-select form-select-sm">
                    <option value="">Todas</option>
                    <option value="Distribuidora">Distribuidora</option>
                    <option value="Rodrigo">Rodrigo</option>
                  </select>
                </div>
                <div className="col-12 col-md-6 col-lg-3">
                  <label className="form-label small fw-medium">Estado</label>
                  <select name="estado" value={filters.estado} onChange={handleFilterChange} className="form-select form-select-sm">
                    <option value="">Todos</option>
                    {Object.entries(ESTADOS_CANCELACION).map(([value, info]) => (
                      <option key={value} value={value}>{info.label}</option>
                    ))}
                  </select>
                </div>
                <div className="col-12 col-md-6 col-lg-3">
                  <label className="form-label small fw-medium">Fecha Desde</label>
                  <input type="date" name="fecha_desde" value={filters.fecha_desde} onChange={handleFilterChange} className="form-control form-control-sm" />
                </div>
                <div className="col-12 col-md-6 col-lg-3">
                  <label className="form-label small fw-medium">Fecha Hasta</label>
                  <input type="date" name="fecha_hasta" value={filters.fecha_hasta} onChange={handleFilterChange} className="form-control form-control-sm" />
                </div>
              </div>
              {hayFiltrosActivos && (
                <button type="button" onClick={limpiarFiltros} className="btn btn-danger btn-sm d-flex align-items-center gap-2">
                  <RefreshCw size={16} />
                  Limpiar Filtros
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="mb-4">
        <h2 className="h5 fw-semibold text-dark mb-3 pb-2 border-bottom">Buscar Cancelaciones</h2>
        <div className="busqueda-container mb-2">
          <Search className="busqueda-icon" size={20} color="#dc3545" />
          <input
            type="text"
            className="busqueda-input"
            placeholder="Buscar por nota, cliente, empresa, vendedor, motivo, estado..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          {busqueda && (
            <button type="button" className="busqueda-clear" onClick={() => setBusqueda('')}>
              <X size={18} />
            </button>
          )}
        </div>
        <small className="text-muted d-block">
          {hayFiltrosActivos
            ? 'La búsqueda se aplica sobre los filtros activos'
            : 'La búsqueda se realiza sobre las cancelaciones cargadas'}
        </small>
      </section>

      {error && <div className="alert alert-danger">{error}</div>}

      <section>
        <TablaCancelaciones
          cancelaciones={cancelacionesFiltradas}
          loading={loading}
          searchTerm={busqueda}
          rol={user?.rol}
          onMarcarSalida={(item) => confirmarMarca(item, 'salida_notas')}
          onMarcarPnv={(item) => confirmarMarca(item, 'pnv')}
          onDeshacerSalida={(item) => confirmarDeshacer(item, 'salida_notas')}
          onDeshacerPnv={(item) => confirmarDeshacer(item, 'pnv')}
        />
      </section>
    </div>
  );
};

export default DashboardCancelaciones;
