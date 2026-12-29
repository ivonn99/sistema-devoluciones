import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  Clock,
  UserCheck,
  Users,
  BarChart3,
  LogOut,
  ChevronDown,
  UsersRound,
  Trash2,
  FileSpreadsheet,
  Mail,
  Moon,
  Sun,
  Ban,
  List,
  FilePlus,
  Hourglass,
  FolderOpen,
  Settings
} from 'lucide-react';
import { useRef, useEffect, useMemo, useState } from 'react';
import useAuthStore from "../../stores/authStore";
import useThemeStore from "../../stores/themeStore";
import { useSidebar } from '../../contexts/SidebarContext';
import './Sidebar.css';

const getMenuGroups = (rol) => {
  const groups = [
    {
      id: 'inicio',
      label: 'Inicio',
      icon: LayoutDashboard,
      items: [
        { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }
      ]
    },
    {
      id: 'cancelaciones',
      label: 'Cancelaciones',
      icon: Ban,
      items: [
        { path: '/cancelaciones', label: 'Listado', icon: List, end: true }
      ]
    }
  ];

  if (!rol) return groups;

  const devolucionesItems = [
    { path: '/devoluciones/nueva', label: 'Nueva devolución', icon: Package }
  ];

  if (rol === 'jefe_almacen' || rol === 'administrador') {
    devolucionesItems.push({
      path: '/devoluciones/pendientes-almacen',
      label: rol === 'administrador' ? 'Pendientes almacén' : 'Pendientes',
      icon: ClipboardList
    });
  }

  if (rol === 'credito_cobranza' || rol === 'administrador') {
    devolucionesItems.push({
      path: '/devoluciones/pendientes-credito',
      label: rol === 'administrador' ? 'Pendientes crédito' : 'Pendientes',
      icon: Clock
    });
  }

  if (rol === 'administrador') {
    devolucionesItems.push({
      path: '/devoluciones/pendientes-representante',
      label: 'Pendientes representante',
      icon: UserCheck
    });
  }

  groups.splice(1, 0, {
    id: 'devoluciones',
    label: 'Devoluciones',
    icon: Package,
    items: devolucionesItems
  });

  groups[2].items.push(
    { path: '/cancelaciones/nueva', label: 'Nueva cancelación', icon: FilePlus },
    { path: '/cancelaciones/pendientes', label: 'Pendientes', icon: Hourglass }
  );

  const catalogos = [
    { path: '/clientes', label: 'Clientes', icon: UsersRound },
    { path: '/vendedores', label: 'Vendedores', icon: UserCheck }
  ];

  if (rol === 'credito_cobranza' || rol === 'administrador') {
    catalogos.push({
      path: '/clientes-plantilla',
      label: 'Clientes plantilla',
      icon: FileSpreadsheet
    });
  }

  groups.push({
    id: 'catalogos',
    label: 'Catálogos',
    icon: FolderOpen,
    items: catalogos
  });

  if (rol === 'administrador') {
    groups.push({
      id: 'administracion',
      label: 'Administración',
      icon: Settings,
      items: [
        { path: '/reportes', label: 'Reportes', icon: BarChart3 },
        { path: '/usuarios', label: 'Usuarios', icon: Users },
        { path: '/notificaciones/destinatarios', label: 'Notificaciones', icon: Mail },
        { path: '/eliminar-notas', label: 'Eliminar notas', icon: Trash2 }
      ]
    });
  }

  return groups;
};

const pathMatches = (pathname, item) => {
  if (item.end) return pathname === item.path;
  return pathname === item.path || pathname.startsWith(`${item.path}/`);
};

const Sidebar = () => {
  const { user, signOut } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { isCollapsed, closeSidebar } = useSidebar();
  const location = useLocation();
  const sidebarRef = useRef(null);

  const menuGroups = useMemo(() => getMenuGroups(user?.rol), [user?.rol]);

  const grupoActivo = useMemo(() => {
    return menuGroups.find((group) =>
      group.items.some((item) => pathMatches(location.pathname, item))
    )?.id || 'inicio';
  }, [menuGroups, location.pathname]);

  const [gruposAbiertos, setGruposAbiertos] = useState(() => new Set([grupoActivo]));

  useEffect(() => {
    setGruposAbiertos((actual) => {
      if (actual.has(grupoActivo)) return actual;
      const siguiente = new Set(actual);
      siguiente.add(grupoActivo);
      return siguiente;
    });
  }, [grupoActivo]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isCollapsed) return;
      if (event.target.closest('.sidebar-hamburger')) return;
      if (sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        closeSidebar();
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [isCollapsed, closeSidebar]);

  const handleNavClick = () => {
    if (window.innerWidth <= 768) {
      closeSidebar();
    }
  };

  const handleLogout = () => {
    signOut();
    window.location.href = '/login';
  };

  const toggleGrupo = (groupId) => {
    setGruposAbiertos((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(groupId)) {
        siguiente.delete(groupId);
      } else {
        siguiente.add(groupId);
      }
      return siguiente;
    });
  };

  const nombreUsuario = user?.nombre_completo || user?.nombre || user?.username || 'Usuario';

  return (
    <aside ref={sidebarRef} className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      {user && (
        <div className="sidebar-user">
          <div className="user-avatar">
            {nombreUsuario.charAt(0).toUpperCase()}
          </div>
          <div className="user-info">
            <p className="user-name">{nombreUsuario}</p>
            <p className="user-role">{user.rol || 'Sin rol'}</p>
          </div>
        </div>
      )}

      <nav className="sidebar-nav">
        {menuGroups.map((group) => {
          const GroupIcon = group.icon;
          const abierto = gruposAbiertos.has(group.id);
          const grupoTieneActivo = group.items.some((item) => pathMatches(location.pathname, item));
          const unSoloItem = group.items.length === 1;

          if (unSoloItem) {
            const item = group.items[0];
            const Icon = item.icon;
            return (
              <NavLink
                key={group.id}
                to={item.path}
                end={Boolean(item.end)}
                onClick={handleNavClick}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={20} className="nav-icon" />
                <span className="nav-label">{item.label}</span>
              </NavLink>
            );
          }

          return (
            <div key={group.id} className={`nav-group ${abierto ? 'open' : ''} ${grupoTieneActivo ? 'active' : ''}`}>
              <button
                type="button"
                className="nav-group-toggle"
                onClick={() => toggleGrupo(group.id)}
              >
                <GroupIcon size={20} className="nav-icon" />
                <span className="nav-label">{group.label}</span>
                <ChevronDown size={16} className={`nav-group-chevron ${abierto ? 'open' : ''}`} />
              </button>

              {abierto && (
                <div className="nav-group-items">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end={Boolean(item.end)}
                        onClick={handleNavClick}
                        className={({ isActive }) => `nav-item nav-subitem ${isActive ? 'active' : ''}`}
                      >
                        <Icon size={18} className="nav-icon" />
                        <span className="nav-label">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          onClick={toggleTheme}
          className="theme-toggle-btn"
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          <span>{theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}</span>
        </button>
        {user && (
          <button
            onClick={handleLogout}
            className="logout-btn"
          >
            <LogOut size={20} />
            <span>Cerrar Sesión</span>
          </button>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
