import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import { useSidebar } from '../../contexts/SidebarContext';
import './DashboardLayout.css';

const DashboardLayout = () => {
  const { isCollapsed, closeSidebar, toggleSidebar } = useSidebar();

  return (
    <div className={`dashboard-layout d-flex ${isCollapsed ? 'menu-cerrado' : 'menu-abierto'}`}>
      {!isCollapsed && (
        <div
          className="sidebar-backdrop"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}
      <Sidebar />
      <header className="app-topbar">
        <button
          type="button"
          className="sidebar-hamburger"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? 'Abrir menú' : 'Cerrar menú'}
          aria-expanded={!isCollapsed}
          title={isCollapsed ? 'Abrir menú' : 'Cerrar menú'}
        >
          <Menu size={22} />
        </button>
        <div className="app-topbar-title">
          <strong>Sistema de notas</strong>
          <span>Devoluciones y cancelaciones</span>
        </div>
      </header>
      <main className="main-content flex-grow-1">
        <div className="container-fluid py-4">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
