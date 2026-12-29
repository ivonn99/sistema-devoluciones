import { useEffect, useMemo, useState } from 'react';
import { UserCheck, Search, PlusCircle, X, Trash2, Edit2, AlertCircle } from 'lucide-react';
import Swal from 'sweetalert2';
import useAuthStore from '../../stores/authStore';
import useVendedoresStore from '../../stores/vendedoresStore';
import { estandarizarMayusculas } from '../../utils/textUtils';
import '../clientes/Clientes.css';

const Vendedores = () => {
  const { user } = useAuthStore();
  const {
    vendedores,
    loading,
    error,
    fetchVendedores,
    createVendedor,
    updateVendedor,
    deleteVendedor
  } = useVendedoresStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [vendedorEditando, setVendedorEditando] = useState(null);
  const [nombre, setNombre] = useState('');

  useEffect(() => {
    fetchVendedores();
  }, [fetchVendedores]);

  const vendedoresFiltrados = useMemo(() => {
    const texto = searchTerm.trim().toLowerCase();
    if (!texto) return vendedores;
    return vendedores.filter((vendedor) => vendedor.nombre?.toLowerCase().includes(texto));
  }, [vendedores, searchTerm]);

  const abrirModalNuevo = () => {
    setVendedorEditando(null);
    setNombre('');
    setModalAbierto(true);
  };

  const abrirModalEditar = (vendedor) => {
    setVendedorEditando(vendedor);
    setNombre(vendedor.nombre || '');
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setVendedorEditando(null);
    setNombre('');
  };

  const nombreDuplicado = (nombreBuscado, idActual = null) => {
    const clave = nombreBuscado.trim().toUpperCase();
    return vendedores.some((vendedor) =>
      vendedor.id !== idActual && vendedor.nombre?.trim().toUpperCase() === clave
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nombreLimpio = estandarizarMayusculas(nombre);

    if (!nombreLimpio) {
      Swal.fire({
        icon: 'warning',
        title: 'Campo requerido',
        text: 'El nombre del vendedor es obligatorio',
        confirmButtonColor: '#f59e0b'
      });
      return;
    }

    if (nombreDuplicado(nombreLimpio, vendedorEditando?.id || null)) {
      Swal.fire({
        icon: 'warning',
        title: 'Vendedor duplicado',
        text: 'Ya existe un vendedor con ese nombre',
        confirmButtonColor: '#f59e0b'
      });
      return;
    }

    const esEdicion = Boolean(vendedorEditando);
    const result = await Swal.fire({
      title: esEdicion ? '¿Guardar cambios?' : '¿Crear nuevo vendedor?',
      html: esEdicion
        ? `<p>El vendedor <strong>${vendedorEditando.nombre}</strong> pasará a llamarse <strong>${nombreLimpio}</strong>.</p>`
        : `<p>Se creará el vendedor <strong>${nombreLimpio}</strong>.</p>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#6b7280',
      confirmButtonText: esEdicion ? 'Sí, guardar' : 'Sí, crear',
      cancelButtonText: 'Cancelar',
      reverseButtons: true
    });

    if (!result.isConfirmed) return;

    cerrarModal();

    Swal.fire({
      title: esEdicion ? 'Guardando...' : 'Creando vendedor...',
      html: 'Por favor espera',
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const resultado = esEdicion
      ? await updateVendedor(vendedorEditando.id, nombreLimpio)
      : await createVendedor(nombreLimpio);

    if (!resultado.success) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: resultado.error || 'No se pudo guardar el vendedor',
        confirmButtonColor: '#ef4444'
      });
      return;
    }

    await Swal.fire({
      icon: 'success',
      title: esEdicion ? 'Vendedor actualizado' : 'Vendedor creado',
      text: esEdicion
        ? `El vendedor ahora se llama ${nombreLimpio}`
        : `El vendedor ${nombreLimpio} ha sido creado`,
      confirmButtonColor: '#10b981',
      timer: 2200,
      timerProgressBar: true
    });
  };

  const handleEliminar = async (vendedor) => {
    const result = await Swal.fire({
      title: '¿Eliminar vendedor?',
      html: `
        <div style="text-align: left; padding: 10px;">
          <p>Se quitará del catálogo. Las notas ya registradas conservarán el nombre.</p>
          <p><strong>${vendedor.nombre}</strong></p>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      reverseButtons: true
    });

    if (!result.isConfirmed) return;

    Swal.fire({
      title: 'Eliminando...',
      html: 'Por favor espera',
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const resultado = await deleteVendedor(vendedor.id);
    if (!resultado.success) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: resultado.error || 'No se pudo eliminar el vendedor',
        confirmButtonColor: '#ef4444'
      });
      return;
    }

    Swal.fire({
      icon: 'success',
      title: 'Vendedor eliminado',
      timer: 1800,
      showConfirmButton: false
    });
  };

  if (!user) {
    return (
      <div className="loading-container">
        <AlertCircle size={48} style={{ color: '#ef4444', marginBottom: '1rem' }} />
        <h2>Debes iniciar sesión para acceder a esta página</h2>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4">
      <div className="card border-primary mb-4 shadow-sm">
        <div className="card-header bg-primary text-white">
          <div className="d-flex align-items-center gap-3">
            <UserCheck size={32} />
            <div>
              <h1 className="h3 mb-0 fw-bold">Gestión de Vendedores</h1>
              <p className="mb-0 opacity-75">Busca, crea y edita vendedores del sistema</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-8">
              <label className="form-label fw-semibold">Buscar vendedor</label>
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <Search size={20} className="text-muted" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Buscar vendedor por nombre..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    className="btn btn-outline-secondary"
                    type="button"
                    onClick={() => setSearchTerm('')}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            </div>
            <div className="col-md-4 d-flex justify-content-md-end">
              <button
                type="button"
                onClick={abrirModalNuevo}
                className="btn btn-primary d-flex align-items-center gap-2"
              >
                <PlusCircle size={20} />
                Nuevo vendedor
              </button>
            </div>
          </div>
          <div className="mt-3">
            <small className="text-muted">
              {loading ? (
                'Cargando...'
              ) : (
                <>
                  Mostrando <strong>{vendedoresFiltrados.length}</strong> vendedor{vendedoresFiltrados.length !== 1 ? 'es' : ''}
                  {searchTerm && ` para "${searchTerm}"`}
                </>
              )}
            </small>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading && vendedores.length === 0 ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <div className="spinner-border text-primary mb-3" role="status">
              <span className="visually-hidden">Cargando...</span>
            </div>
            <p className="text-muted mb-0">Cargando vendedores...</p>
          </div>
        </div>
      ) : vendedoresFiltrados.length === 0 ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <UserCheck size={64} className="text-muted mb-3" />
            <h3 className="h5">No se encontraron vendedores</h3>
            <p className="text-muted mb-0">
              {searchTerm ? `No hay resultados para "${searchTerm}"` : 'No hay vendedores registrados'}
            </p>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-body p-0">
            <div className="table-responsive clientes-tabla-container" style={{ maxHeight: 'calc(100vh - 400px)', overflowY: 'auto' }}>
              <table className="table table-hover table-striped align-middle mb-0">
                <thead className="table-light sticky-top">
                  <tr>
                    <th>ID</th>
                    <th>Nombre</th>
                    <th className="text-center" style={{ width: '140px' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {vendedoresFiltrados.map((vendedor) => (
                    <tr key={vendedor.id}>
                      <td className="fw-semibold">{vendedor.id}</td>
                      <td>{vendedor.nombre}</td>
                      <td className="text-center">
                        <div className="d-flex justify-content-center gap-2">
                          <button
                            type="button"
                            onClick={() => abrirModalEditar(vendedor)}
                            className="btn btn-outline-primary btn-sm"
                            title="Editar vendedor"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminar(vendedor)}
                            className="btn btn-danger btn-sm"
                            title="Eliminar vendedor"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {modalAbierto && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} onClick={cerrarModal} tabIndex="-1">
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title d-flex align-items-center gap-2">
                  {vendedorEditando ? <Edit2 size={22} /> : <PlusCircle size={22} />}
                  {vendedorEditando ? 'Editar vendedor' : 'Nuevo vendedor'}
                </h5>
                <button type="button" className="btn-close" onClick={cerrarModal}></button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <label className="form-label fw-semibold">Nombre del vendedor *</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    onBlur={(e) => setNombre(estandarizarMayusculas(e.target.value))}
                    placeholder="Ej: AARON ESPINOZA"
                    className="form-control"
                    required
                    autoFocus
                  />
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={cerrarModal}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {vendedorEditando ? 'Guardar cambios' : 'Crear vendedor'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Vendedores;
