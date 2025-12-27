import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';

export default function Sidebar({ collapsed, onToggle, isMobileSidebarOpen, onMobileSidebarToggle }) {
  const [openDropdown, setOpenDropdown] = useState(null);

  const toggleDropdown = (name) => {
    setOpenDropdown((prev) => (prev === name ? null : name));
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isMobileSidebarOpen && !event.target.closest('.sidebar')) {
        onMobileSidebarToggle(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMobileSidebarOpen, onMobileSidebarToggle]);

  const navItems = [
    {
      name: 'Dashboard',
      icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
      path: '/',
    },
    {
      name: 'Upload CSV',
      icon: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12',
      path: '/upload',
    },
    {
      name: 'Reports',
      icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
      children: [
        { name: 'User ID Report', path: '/reports/break-reports' },
        { name: 'Detail Report', path: '/reports/Daily-reports' },
        { name: 'Summary Report', path: '/reports/date-report' },
      ],
    },
    {
      name: 'Interval Time',
      icon: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12',
      children: [
        { name: 'Add Time', path: '/add-time' },
        { name: 'Update Time', path: '/update-time' },
      ],
    },
  ];

  const sidebarClasses = [
    'fixed top-16 bottom-0 bg-gray-800 text-white z-40 shadow-lg flex flex-col',
    'sidebar',
    collapsed ? 'w-20' : 'w-64',
    isMobileSidebarOpen ? 'left-0' : '-left-64 md:left-0',
    'transition-all duration-300'
  ].join(' ');

  return (
    <motion.div
      initial={{ x: -300 }}
      animate={{ x: isMobileSidebarOpen ? 0 : collapsed ? -300 : -300 }}
      transition={{ duration: 0.3 }}
      className={sidebarClasses}
    >
      <div className="p-4 flex justify-end">
        <button
          onClick={onToggle}
          className="p-2 rounded-full hover:bg-gray-700"
        >
          {collapsed ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          )}
        </button>
      </div>

      <nav className="flex-1 mt-4 overflow-y-auto">
        <ul className="space-y-2 px-4">
          {navItems.map((item) => (
            <li key={item.name}>
              {item.children ? (
                <>
                  <button
                    onClick={() => toggleDropdown(item.name)}
                    className="flex items-center w-full p-3 rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                    </svg>
                    {!collapsed && (
                      <>
                        <span className="ml-3 flex-1 text-left">{item.name}</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d={openDropdown === item.name ? 'M5 15l7-7 7 7' : 'M19 9l-7 7-7-7'}
                          />
                        </svg>
                      </>
                    )}
                  </button>
                  {!collapsed && openDropdown === item.name && (
                    <ul className="ml-8 mt-1 space-y-1">
                      {item.children.map((child) => (
                        <li key={child.name}>
                          <NavLink
                            to={child.path}
                            className={({ isActive }) =>
                              `block px-3 py-2 rounded hover:bg-gray-700 ${
                                isActive ? 'bg-blue-600' : ''
                              }`
                            }
                          >
                            {child.name}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <NavLink
                  to={item.path}
                  className={({ isActive }) =>
                    `flex items-center p-3 rounded-lg hover:bg-gray-700 transition-colors ${
                      isActive ? 'bg-blue-600' : ''
                    }`
                  }
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                  </svg>
                  {!collapsed && <span className="ml-3">{item.name}</span>}
                </NavLink>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </motion.div>
  );
}