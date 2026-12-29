import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { AlertCircle, FilePlus, Search } from 'lucide-react';
import useAuthStore from '../../stores/authStore';
import useCancelacionesStore from '../../stores/cancelacionesStore';
import useClientesStore from '../../stores/clientesStore';
import useVendedoresStore from '../../stores/vendedoresStore';
import { formatClienteLabel } from '../../utils/textUtils';
import './cancelaciones.css';

const NuevaCancelacion = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { createCancelacion, validarNotaParaCancelacion, loading, error } = useCancelacionesStore();
  const { clientes, searchClientes, loading: loadingClientes } = useClientesStore();
  const { vendedores, fetchVendedores, loading: loadingVendedores } = useVendedoresStore();

  const [searchCliente, setSearchCliente] = useState('');
  const [searchVendedor, setSearchVendedor] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [formData, setFormData] = useState({
    empresa: '',
    numero_nota: '',
    fecha_nota: '',
    cliente: '',
    cliente_id: '',
    vendedor_nombre: '',
    motivo: '',
    observaciones: '',
    marcar_salida_notas: user?.rol === 'administrador',
    marcar_pnv: user?.rol === 'administrador'
  });

  const esAdmin = user?.rol === 'administrador';
  const esAlmacen = user?.rol === 'jefe_almacen';
  const esCredito = user?.rol === 'credito_cobranza';

  useEffect(() => {
    fetchVendedores();
    searchClientes('');
  }, [fetchVendedores, searchClientes]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setIsSearching(true);
      await searchClientes(searchCliente);
      setIsSearching(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchCliente, searchClientes]);

  const vendedoresFiltrados = vendedores.filter((vendedor) =>
    vendedor.nombre.toLowerCase().includes(searchVendedor.toLowerCase())
  );

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleClienteChange = (e) => {
    const clienteId = e.target.value;
    const cliente = clientes.find((item) => String(item.id) === clienteId);
    setFormData((prev) => ({
      ...prev,
      cliente_id: clienteId,
      cliente: cliente ? formatClienteLabel(cliente) : ''
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (esAdmin && !formData.marcar_salida_notas && !formData.marcar_pnv) {
      await Swal.fire({
        icon: 'warning',
        title: 'Falta una marca',
        text: 'Como administrador debes marcar al menos salida de notas o PNV.'
      });
      return;
    }

    const validacion = await validarNotaParaCancelacion(formData.numero_nota, formData.empresa);
    if (!validacion.ok) {
      await Swal.fire({
        icon: 'error',
        title: 'No se puede cancelar',
        text: validacion.motivo || 'La nota no se puede cancelar'
      });
      return;
    }

    const parteAutomatica = esAlmacen
      ? 'salida de notas'
      : esCredito
        ? 'PNV'
        : [
            formData.marcar_salida_notas ? 'salida de notas' : null,
            formData.marcar_pnv ? 'PNV' : null
          ].filter(Boolean).join(' y ');

    const confirmacion = await Swal.fire({
      title: '¿Registrar cancelación?',
      html: `
        <div style="text-align:left">
          <p><strong>Empresa:</strong> ${formData.empresa}</p>
          <p><strong>Nota:</strong> ${formData.numero_nota}</p>
          <p><strong>Cliente:</strong> ${formData.cliente}</p>
          <p>Al guardar se marcará: <strong>${parteAutomatica}</strong></p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, registrar',
      cancelButtonText: 'Cancelar',
      reverseButtons: true
    });

    if (!confirmacion.isConfirmed) return;

    const resultado = await createCancelacion(formData);
    if (!resultado.success) {
      await Swal.fire({
        icon: 'error',
        title: 'No se pudo registrar',
        text: resultado.error
      });
      return;
    }

    await Swal.fire({
      icon: 'success',
      title: 'Cancelación registrada',
      text: resultado.data.estado === 'completa'
        ? 'La nota quedó cancelada en ambas instancias.'
        : 'Falta que el otro rol marque su parte.'
    });

    navigate('/cancelaciones');
  };

  if (!user) {
    return (
      <div className="alert alert-danger">Debes iniciar sesión para registrar una cancelación</div>
    );
  }

  if (!['jefe_almacen', 'credito_cobranza', 'administrador'].includes(user.rol)) {
    return (
      <div className="alert alert-danger">No tienes permisos para registrar cancelaciones</div>
    );
  }

  return (
    <div className="cancelaciones-page">
      <div className="card border-danger mb-4">
        <div className="card-header bg-danger text-white">
          <h1 className="h3 mb-0 d-flex align-items-center gap-3 fw-bold">
            <FilePlus size={32} />
            Nueva Cancelación
          </h1>
        </div>
        <div className="card-body">
          <p className="mb-0 text-muted">
            Se cancela la nota completa. Al guardar se marca tu parte; el otro rol debe marcar la suya.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger d-flex align-items-center gap-2 mb-4">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <section className="card mb-4">
          <div className="card-header">
            <h2 className="h5 mb-0 fw-bold">Datos de la nota</h2>
          </div>
          <div className="card-body">
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold">Empresa</label>
                <select name="empresa" value={formData.empresa} onChange={handleChange} required className="form-select">
                  <option value="">Selecciona una empresa</option>
                  <option value="Distribuidora">Distribuidora</option>
                  <option value="Rodrigo">Rodrigo</option>
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold">Número de nota</label>
                <input
                  type="text"
                  name="numero_nota"
                  value={formData.numero_nota}
                  onChange={handleChange}
                  required
                  className="form-control"
                  placeholder="Ej: 12345"
                />
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold">Fecha de la nota</label>
                <input
                  type="date"
                  name="fecha_nota"
                  value={formData.fecha_nota}
                  onChange={handleChange}
                  required
                  className="form-control"
                />
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold d-flex align-items-center gap-2">
                  <Search size={16} />
                  Cliente
                </label>
                <input
                  type="text"
                  placeholder="Escribe para buscar cliente..."
                  value={searchCliente}
                  onChange={(e) => setSearchCliente(e.target.value)}
                  className="form-control mb-2"
                />
                <select
                  name="cliente_id"
                  value={formData.cliente_id}
                  onChange={handleClienteChange}
                  required
                  className="form-select"
                >
                  <option value="">
                    {loadingClientes || isSearching ? 'Buscando...' : 'Selecciona un cliente'}
                  </option>
                  {clientes.map((cliente) => (
                    <option key={cliente.id} value={cliente.id}>
                      {formatClienteLabel(cliente)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold d-flex align-items-center gap-2">
                  <Search size={16} />
                  Vendedor
                </label>
                <input
                  type="text"
                  placeholder="Buscar vendedor..."
                  value={searchVendedor}
                  onChange={(e) => setSearchVendedor(e.target.value)}
                  disabled={loadingVendedores}
                  className="form-control mb-2"
                />
                <select
                  name="vendedor_nombre"
                  value={formData.vendedor_nombre}
                  onChange={handleChange}
                  required
                  className="form-select"
                >
                  <option value="">Selecciona un vendedor</option>
                  {vendedoresFiltrados.map((vendedor) => (
                    <option key={vendedor.id} value={vendedor.nombre}>
                      {vendedor.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label fw-semibold">Motivo</label>
                <input
                  type="text"
                  name="motivo"
                  value={formData.motivo}
                  onChange={handleChange}
                  required
                  className="form-control"
                  placeholder="Motivo de la cancelación"
                />
              </div>
              <div className="col-12">
                <label className="form-label fw-semibold">Observaciones</label>
                <textarea
                  name="observaciones"
                  value={formData.observaciones}
                  onChange={handleChange}
                  className="form-control"
                  rows="3"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="card mb-4">
          <div className="card-header">
            <h2 className="h5 mb-0 fw-bold">Marcas al registrar</h2>
          </div>
          <div className="card-body">
            {esAlmacen && (
              <div className="alert alert-primary mb-0">
                Al guardar se marcará la cancelación en <strong>salida de notas</strong>. Crédito deberá marcar PNV.
              </div>
            )}
            {esCredito && (
              <div className="alert alert-success mb-0">
                Al guardar se marcará la cancelación en <strong>PNV</strong>. Almacén deberá marcar salida de notas.
              </div>
            )}
            {esAdmin && (
              <div className="d-flex flex-column gap-2">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="marcar_salida_notas"
                    name="marcar_salida_notas"
                    checked={formData.marcar_salida_notas}
                    onChange={handleChange}
                  />
                  <label className="form-check-label" htmlFor="marcar_salida_notas">
                    Marcar cancelación en salida de notas
                  </label>
                </div>
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="marcar_pnv"
                    name="marcar_pnv"
                    checked={formData.marcar_pnv}
                    onChange={handleChange}
                  />
                  <label className="form-check-label" htmlFor="marcar_pnv">
                    Marcar cancelación en PNV
                  </label>
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-outline-secondary" onClick={() => navigate('/cancelaciones')}>
            Volver
          </button>
          <button type="submit" className="btn btn-danger" disabled={loading}>
            {loading ? 'Guardando...' : 'Registrar cancelación'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default NuevaCancelacion;
