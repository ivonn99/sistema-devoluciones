import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import { List, Filter, Plus, RefreshCw, Search, X } from 'lucide-react';
import useAuthStore from '../../stores/authStore';
import useCancelacionesStore, { ESTADOS_CANCELACION } from '../../stores/cancelacionesStore';
import TablaCancelaciones from './TablaCancelaciones';
import '../Dashboard.css';
import './cancelaciones.css';

const Cancelaciones = () => {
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
      <div className="card border-danger mb-4">
        <div className="card-header bg-danger text-white">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div className="d-flex align-items-center gap-3">
              <List size={32} />
              <div>
                <h1 className="h3 mb-1 fw-bold">Cancelaciones</h1>
                <p className="mb-0 opacity-75">Consulta el estado de las notas canceladas</p>
              </div>
            </div>
            {user && (
              <Link to="/cancelaciones/nueva" className="btn btn-light d-flex align-items-center gap-2">
                <Plus size={16} />
                Nueva cancelación
              </Link>
            )}
          </div>
        </div>
      </div>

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
    </div>
  );
};

export default Cancelaciones;
