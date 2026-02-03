import React, { useState, useEffect, useRef } from 'react';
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
  Store,
  MoreVertical,
  ChevronLeft,
  UserCog,
  Receipt,
  FileText,
  Shield,
  Circle
} from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();
  const { user, hasPermission, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showHiddenPages, setShowHiddenPages] = useState(false);
  const hiddenPagesRef = useRef(null);
  const sidebarRef = useRef(null);

  // Check screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth >= 768) {
        setIsOpen(true);
      } else {
        setIsOpen(false);
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Main pages (always visible)
  const mainMenuItems = [
    { 
      path: '/', 
      label: 'Dashboard', 
      icon: <Home className="w-4 h-4" />, 
      roles: ['cashier', 'manager', 'admin']
    },
    { 
      path: '/sales', 
      label: 'Sales', 
      icon: <ShoppingCart className="w-4 h-4" />, 
      roles: ['cashier', 'manager', 'admin']
    },
    { 
      path: '/products', 
      label: 'Products', 
      icon: <Package className="w-4 h-4" />, 
      roles: ['manager', 'admin']
    },
    { 
      path: '/insights', 
      label: 'Insights', 
      icon: <BarChart3 className="w-4 h-4" />, 
      roles: ['manager', 'admin']
    },
  ];

  // Hidden pages (admin-only, shown in dropdown)
  const hiddenMenuItems = [
    { 
      path: '/employees', 
      label: 'Employees', 
      icon: <Users className="w-4 h-4" />, 
      roles: ['admin']
    },
    { 
      path: '/customers', 
      label: 'Customers', 
      icon: <UserCog className="w-4 h-4" />, 
      roles: ['admin']
    },
    { 
      path: '/reports', 
      label: 'Reports', 
      icon: <FileText className="w-4 h-4" />, 
      roles: ['admin']
    },
    { 
      path: '/receipts', 
      label: 'Receipts', 
      icon: <Receipt className="w-4 h-4" />, 
      roles: ['admin']
    },
    { 
      path: '/permissions', 
      label: 'Permissions', 
      icon: <Shield className="w-4 h-4" />, 
      roles: ['admin']
    },
    { 
      path: '/settings', 
      label: 'Settings', 
      icon: <Settings className="w-4 h-4" />, 
      roles: ['admin']
    },
  ];

  // Filter by permissions
  const filteredMainItems = mainMenuItems.filter(item => 
    item.roles.some(role => hasPermission(role))
  );

  const filteredHiddenItems = hiddenMenuItems.filter(item => 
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
      if (isMobile && isOpen && !sidebarRef.current?.contains(e.target) && !e.target.closest('.menu-toggle')) {
        setIsOpen(false);
      }
      if (showHiddenPages && hiddenPagesRef.current && !hiddenPagesRef.current.contains(e.target)) {
        setShowHiddenPages(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && showHiddenPages) {
        setShowHiddenPages(false);
      }
    });

    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleClickOutside);
    };
  }, [isMobile, isOpen, showHiddenPages]);

  // Close hidden pages on route change
  useEffect(() => {
    setShowHiddenPages(false);
  }, [location.pathname]);

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      {isMobile && (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="menu-toggle fixed top-4 left-4 z-50 bg-gray-100 text-gray-600 p-2 rounded-md hover:bg-gray-200 transition-colors border border-gray-200"
          aria-label="Toggle menu"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      )}

      {/* Sidebar Overlay (Mobile) */}
      {isMobile && isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-20 z-40 transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        ref={sidebarRef}
        className={`sidebar fixed md:static inset-y-0 left-0 z-40 w-16 md:w-20 bg-gray-50 text-gray-600 transform transition-all duration-200 ease-in-out border-r border-gray-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } hover:w-56 group`}
        onMouseEnter={() => !isMobile && setIsOpen(true)}
        onMouseLeave={() => !isMobile && setIsOpen(false)}
      >
        {/* Sidebar Header - Minimal */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="p-1.5">
              <div className="w-6 h-6 bg-gray-900 rounded-sm flex items-center justify-center">
                <Store className="w-4 h-4 text-gray-50" />
              </div>
            </div>
            <div className={`${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
              <div className="h-2 w-12 bg-gray-300 rounded mb-1"></div>
              <div className="h-1.5 w-8 bg-gray-200 rounded"></div>
            </div>
          </div>
        </div>

        {/* User Role Indicator - Very Subtle */}
        <div className="px-3 py-2 border-b border-gray-200">
          <div className="flex items-center justify-center">
            <div className={`flex items-center ${isOpen ? 'justify-start' : 'justify-center'} w-full`}>
              <div className="w-6 h-6 flex items-center justify-center">
                <Circle className="w-1.5 h-1.5 text-gray-400" fill="currentColor" />
              </div>
              <div className={`text-xs text-gray-500 ml-2 truncate ${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
                {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Staff'}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 overflow-y-auto py-4">
          <ul className="space-y-1 px-2">
            {/* Main Pages */}
            {filteredMainItems.map((item) => {
              const active = isActive(item.path);
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => isMobile && setIsOpen(false)}
                    className={`flex items-center px-2 py-2.5 rounded-md transition-all ${
                      active
                        ? 'bg-gray-100 text-gray-900'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                    title={isOpen ? '' : item.label}
                  >
                    <span className={`${active ? 'text-gray-900' : 'text-gray-500'} flex-shrink-0`}>
                      {item.icon}
                    </span>
                    <span className={`text-sm ml-3 truncate ${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            })}

            {/* Hidden Pages Section - Very Subtle */}
            {filteredHiddenItems.length > 0 && (
              <li className="relative mt-4" ref={hiddenPagesRef}>
                {/* Divider with subtle text */}
                <div className={`flex items-center px-2 py-1 ${isOpen ? 'justify-start' : 'justify-center'}`}>
                  <div className={`text-[10px] text-gray-400 uppercase tracking-wider ${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
                    Admin
                  </div>
                </div>

                {/* Hidden Pages Trigger - Extremely Subtle */}
                <button
                  onClick={() => setShowHiddenPages(!showHiddenPages)}
                  className={`w-full flex items-center px-2 py-2.5 rounded-md transition-all ${
                    showHiddenPages 
                      ? 'bg-gray-100 text-gray-900' 
                      : 'text-gray-500 hover:bg-gray-100 hover:text-gray-600'
                  }`}
                  title={isOpen ? '' : 'More'}
                >
                  <div className="relative flex-shrink-0">
                    <MoreVertical className="w-4 h-4" />
                    {/* Ultra subtle indicator dot - barely visible */}
                    <div className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5">
                      <div className="w-full h-full bg-gray-400 rounded-full opacity-40"></div>
                    </div>
                  </div>
                  <span className={`text-sm ml-3 truncate ${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
                    More
                  </span>
                  <ChevronRight className={`w-3 h-3 ml-auto transition-transform duration-150 ${showHiddenPages ? 'rotate-90' : ''} ${isOpen ? 'opacity-100' : 'opacity-0'}`} />
                </button>

                {/* Hidden Pages Dropdown */}
                {showHiddenPages && (
                  <div className="absolute left-full top-0 ml-1 w-48 bg-white border border-gray-200 rounded-md shadow-sm z-50">
                    <div className="py-1">
                      <div className="px-3 py-2 border-b border-gray-100">
                        <p className="text-xs text-gray-500">Administration</p>
                      </div>
                      <div className="py-1 max-h-64 overflow-y-auto">
                        {filteredHiddenItems.map((item) => {
                          const active = isActive(item.path);
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={() => {
                                if (isMobile) setIsOpen(false);
                                setShowHiddenPages(false);
                              }}
                              className={`flex items-center px-3 py-2 text-sm rounded-sm transition-colors mx-1 my-0.5 ${
                                active
                                  ? 'bg-gray-50 text-gray-900'
                                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                              }`}
                            >
                              <span className={`mr-3 ${active ? 'text-gray-900' : 'text-gray-500'}`}>
                                {item.icon}
                              </span>
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            )}
          </ul>
        </nav>

        {/* Logout Button - Minimal */}
        <div className="p-3 border-t border-gray-200">
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-2 py-2.5 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 rounded-md transition-colors"
            title={isOpen ? '' : 'Logout'}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span className={`ml-3 truncate ${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
              Logout
            </span>
          </button>
        </div>

        {/* System Status - Minimal */}
        <div className="px-3 py-2 border-t border-gray-200">
          <div className={`flex items-center ${isOpen ? 'justify-between' : 'justify-center'}`}>
            {isOpen ? (
              <>
                <span className="text-xs text-gray-400">Status</span>
                <div className="flex items-center">
                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full mr-1.5"></div>
                  <span className="text-xs text-gray-500">Online</span>
                </div>
              </>
            ) : (
              <div className="w-1.5 h-1.5 bg-green-400 rounded-full"></div>
            )}
          </div>
        </div>

        {/* Collapse Hint (Desktop) - Very Subtle */}
        {!isMobile && (
          <div className={`absolute -right-2 top-1/2 transform -translate-y-1/2 ${isOpen ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}>
            <div className="w-3 h-10 bg-gray-50 border border-gray-200 rounded-r flex items-center justify-center">
              <ChevronLeft className="w-2.5 h-2.5 text-gray-400" />
            </div>
          </div>
        )}
      </aside>

      {/* Hidden Pages Overlay */}
      {showHiddenPages && (
        <div 
          className="fixed inset-0 bg-transparent z-30"
          onClick={() => setShowHiddenPages(false)}
        />
      )}
    </>
  );
};

export default Sidebar;