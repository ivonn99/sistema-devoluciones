import {
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  FileText,
  RotateCcw,
  Trash2,
  User,
  XCircle
} from 'lucide-react';
import {
  ESTADOS_CANCELACION,
  cancelacionEstaActiva,
  puedeAdministrarCancelacion,
  puedeDeshacerCancelacion,
  puedeMarcarPnv,
  puedeMarcarSalidaNotas
} from '../../stores/cancelacionesStore';

const formatFechaNota = (fecha) => {
  if (!fecha) return '-';
  const soloFecha = String(fecha).slice(0, 10);
  const [anio, mes, dia] = soloFecha.split('-');
  if (anio && mes && dia) return `${dia}/${mes}/${anio}`;
  return soloFecha;
};

const formatFechaHora = (fecha) => {
  if (!fecha) return '-';
  return new Date(fecha).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const MarcaEstado = ({ marcada, titulo, fecha, usuario }) => (
  <div className={`cancelacion-marca border rounded p-3 ${marcada ? 'marcada border-success bg-success-subtle' : 'pendiente border-warning bg-warning-subtle'}`}>
    <div className="d-flex align-items-center gap-2 fw-semibold">
      {marcada ? <CheckCircle size={16} className="text-success" /> : <Clock size={16} className="text-warning" />}
      <span>{titulo}</span>
    </div>
    <small className="text-muted d-block mt-1">
      {marcada ? `${usuario || 'Registrado'} · ${formatFechaHora(fecha)}` : 'Pendiente'}
    </small>
  </div>
);

const CancelacionCard = ({
  cancelacion,
  rol,
  onMarcarSalida,
  onMarcarPnv,
  onDeshacerSalida,
  onDeshacerPnv,
  onRechazar,
  onEliminar
}) => {
  const estadoInfo = ESTADOS_CANCELACION[cancelacion.estado] || ESTADOS_CANCELACION.pendiente;
  const activa = cancelacionEstaActiva(cancelacion);
  const puedeMarcarSalida = activa && puedeMarcarSalidaNotas(rol) && !cancelacion.cancelada_salida_notas;
  const puedeMarcarPnvAhora = activa && puedeMarcarPnv(rol) && !cancelacion.cancelada_pnv;
  const esAdmin = puedeDeshacerCancelacion(rol);
  const puedeAdmin = puedeAdministrarCancelacion(rol);

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-body">
        <div className="row g-4 mb-4">
          <div className="col-md-4">
            <div className="d-flex align-items-center gap-2 text-muted mb-2">
              <FileText size={16} />
              <span className="fw-semibold">Nota de Venta</span>
            </div>
            <div className="h5 mb-2">{cancelacion.numero_nota}</div>
            <span className="badge bg-primary">{cancelacion.empresa}</span>
          </div>

          <div className="col-md-4">
            <div className="d-flex align-items-center gap-2 text-muted mb-2">
              <Building2 size={16} />
              <span className="fw-semibold">Cliente</span>
            </div>
            <div className="fw-bold mb-2">{cancelacion.cliente}</div>
            <div className="text-muted small d-flex align-items-center gap-1">
              <User size={14} />
              {cancelacion.vendedor_nombre}
            </div>
          </div>

          <div className="col-md-4">
            <div className="d-flex align-items-center gap-2 text-muted mb-2">
              <Calendar size={16} />
              <span className="fw-semibold">Fechas</span>
            </div>
            <div className="small">
              <div>Nota: {formatFechaNota(cancelacion.fecha_nota)}</div>
              <div>Registro: {formatFechaHora(cancelacion.created_at)}</div>
              <span className={`badge mt-1 ${estadoInfo.badge}`}>{estadoInfo.label}</span>
            </div>
          </div>
        </div>

        <div className="mb-4">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <div className="d-flex align-items-center gap-2 fw-semibold">
              <CheckCircle size={18} />
              Marcas de cancelación
            </div>
          </div>
          <div className="cancelacion-marcas">
            <MarcaEstado
              marcada={cancelacion.cancelada_salida_notas}
              titulo="Salida de notas"
              fecha={cancelacion.fecha_salida_notas}
              usuario={cancelacion.salida_notas_por}
            />
            <MarcaEstado
              marcada={cancelacion.cancelada_pnv}
              titulo="PNV"
              fecha={cancelacion.fecha_pnv}
              usuario={cancelacion.pnv_por}
            />
          </div>
        </div>

        <div className="p-3 bg-light rounded mb-4">
          <strong>Motivo:</strong> {cancelacion.motivo}
          {cancelacion.observaciones && (
            <div className="small text-muted mt-1">{cancelacion.observaciones}</div>
          )}
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {puedeMarcarSalida && (
            <button
              type="button"
              className="btn btn-success flex-grow-1 d-flex align-items-center justify-content-center gap-2"
              onClick={() => onMarcarSalida?.(cancelacion)}
            >
              <CheckCircle size={20} />
              Marcar salida de notas
            </button>
          )}
          {puedeMarcarPnvAhora && (
            <button
              type="button"
              className="btn btn-success flex-grow-1 d-flex align-items-center justify-content-center gap-2"
              onClick={() => onMarcarPnv?.(cancelacion)}
            >
              <CheckCircle size={20} />
              Marcar PNV
            </button>
          )}
          {esAdmin && activa && cancelacion.cancelada_salida_notas && (
            <button
              type="button"
              className="btn btn-outline-danger d-flex align-items-center gap-2"
              onClick={() => onDeshacerSalida?.(cancelacion)}
            >
              <RotateCcw size={18} />
              Deshacer salida de notas
            </button>
          )}
          {esAdmin && activa && cancelacion.cancelada_pnv && (
            <button
              type="button"
              className="btn btn-outline-danger d-flex align-items-center gap-2"
              onClick={() => onDeshacerPnv?.(cancelacion)}
            >
              <RotateCcw size={18} />
              Deshacer PNV
            </button>
          )}
          {puedeAdmin && activa && (
            <button
              type="button"
              className="btn btn-warning d-flex align-items-center gap-2"
              onClick={() => onRechazar?.(cancelacion)}
            >
              <XCircle size={18} />
              Rechazar
            </button>
          )}
          {puedeAdmin && (
            <button
              type="button"
              className="btn btn-danger d-flex align-items-center gap-2"
              onClick={() => onEliminar?.(cancelacion)}
            >
              <Trash2 size={18} />
              Eliminar
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CancelacionCard;
