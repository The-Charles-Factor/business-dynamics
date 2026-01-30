import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  Home,
  ShoppingCart,
  Package,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Store
} from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();
  const { user, hasPermission, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Check screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth >= 768) {
        setIsOpen(true); // Auto-open on desktop
      } else {
        setIsOpen(false); // Auto-close on mobile
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Menu items
  const menuItems = [
    { 
      path: '/', 
      label: 'Dashboard', 
      icon: <Home className="w-5 h-5" />, 
      roles: ['cashier', 'manager', 'admin'] 
    },
    { 
      path: '/sales', 
      label: 'Sales', 
      icon: <ShoppingCart className="w-5 h-5" />, 
      roles: ['cashier', 'manager', 'admin'] 
    },
    { 
      path: '/products', 
      label: 'Products', 
      icon: <Package className="w-5 h-5" />, 
      roles: ['manager', 'admin'] 
    },
    { 
      path: '/insights', 
      label: 'Insights', 
      icon: <BarChart3 className="w-5 h-5" />, 
      roles: ['manager', 'admin'] 
    },
    { 
      path: '/employees', 
      label: 'Employees', 
      icon: <Users className="w-5 h-5" />, 
      roles: ['admin'] 
    },
    { 
      path: '/settings', 
      label: 'Settings', 
      icon: <Settings className="w-5 h-5" />, 
      roles: ['admin'] 
    },
  ];

  // Filter by permissions
  const filteredItems = menuItems.filter(item => 
    item.roles.some(role => hasPermission(role))
  );

  const isActive = (path) => location.pathname === path;

  // Handle logout
  const handleLogout = () => {
    logout();
    if (isMobile) setIsOpen(false);
  };

  // Close sidebar when clicking outside on mobile
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (isMobile && isOpen && !e.target.closest('.sidebar') && !e.target.closest('.menu-toggle')) {
        setIsOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isMobile, isOpen]);

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      {isMobile && (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="menu-toggle fixed top-4 left-4 z-50 bg-gray-800 text-gray-300 p-2 rounded-md hover:bg-gray-700 transition-colors"
          aria-label="Toggle menu"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      )}

      {/* Sidebar Overlay (Mobile) */}
      {isMobile && isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`sidebar fixed md:static inset-y-0 left-0 z-40 w-64 bg-gray-800 text-gray-300 transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="bg-gray-700 p-2 rounded-lg">
              <Store className="w-6 h-6 text-gray-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-200">POS System</h2>
              <p className="text-xs text-gray-400">Business Management</p>
            </div>
          </div>
        </div>

        {/* User Info */}
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center">
              <span className="font-medium text-gray-300">
                {user?.fullName?.charAt(0) || 'U'}
              </span>
            </div>
            <div>
              <p className="font-medium text-gray-200 text-sm truncate">
                {user?.fullName || 'User'}
              </p>
              <p className="text-xs text-gray-400 capitalize">
                {user?.role || 'Staff'}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 overflow-y-auto py-4">
          <ul className="space-y-1 px-3">
            {filteredItems.map((item) => {
              const active = isActive(item.path);
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => isMobile && setIsOpen(false)}
                    className={`flex items-center px-3 py-3 text-sm rounded-lg transition-colors ${
                      active
                        ? 'bg-gray-900 text-gray-200 border-l-4 border-blue-500'
                        : 'text-gray-400 hover:bg-gray-700 hover:text-gray-200'
                    }`}
                  >
                    <span className={`mr-3 ${active ? 'text-blue-400' : 'text-gray-500'}`}>
                      {item.icon}
                    </span>
                    <span className="flex-1">{item.label}</span>
                    {active && (
                      <ChevronRight className="w-4 h-4 text-blue-400" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Logout Section */}
        <div className="p-4 border-t border-gray-700">
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-3 py-3 text-sm text-gray-400 hover:bg-gray-700 hover:text-gray-200 rounded-lg transition-colors"
          >
            <LogOut className="w-5 h-5 mr-3" />
            Logout
          </button>
        </div>

        {/* System Status */}
        <div className="p-4 border-t border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">System Status</span>
            <div className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
              <span className="text-xs text-green-400">Online</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Adjust main content margin when sidebar is open on mobile */}
      <style jsx>{`
        @media (max-width: 767px) {
          main {
            margin-left: ${isOpen ? '16rem' : '0'};
            transition: margin-left 0.3s ease-in-out;
          }
        }
      `}</style>
    </>
  );
};

export default Sidebar;