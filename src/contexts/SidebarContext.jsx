import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const SidebarContext = createContext();
const STORAGE_KEY = 'sidebar-menu-cerrado';

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

const estadoInicial = () => {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth <= 768) return true;
  return window.localStorage.getItem(STORAGE_KEY) === '1';
};

export const SidebarProvider = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(estadoInicial);

  useEffect(() => {
    if (window.innerWidth > 768) {
      window.localStorage.setItem(STORAGE_KEY, isCollapsed ? '1' : '0');
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 768) {
        setIsCollapsed(true);
        return;
      }
      setIsCollapsed(window.localStorage.getItem(STORAGE_KEY) === '1');
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsCollapsed(true);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsCollapsed(prev => !prev);
  }, []);

  const closeSidebar = useCallback(() => {
    setIsCollapsed(true);
  }, []);

  const openSidebar = useCallback(() => {
    setIsCollapsed(false);
  }, []);

  const value = {
    isCollapsed,
    setIsCollapsed,
    toggleSidebar,
    closeSidebar,
    openSidebar,
  };

  return (
    <SidebarContext.Provider value={value}>
      {children}
    </SidebarContext.Provider>
  );
};
