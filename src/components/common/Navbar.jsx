import { motion } from 'framer-motion';
import { logoutUser } from '../../api';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { message } from 'antd';

export default function UserNavbar({ onSidebarToggle }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('User');

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem('user'));
    if (userData && userData.username) {
      setUsername(userData.username);
    } else {
      console.warn('No username found in localStorage');
    }
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      message.success('Logged out successfully');
      navigate('/', { replace: true });
    } catch (error) {
      console.error('Logout failed:', error);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      message.warning('Logout failed, but local session cleared.');
      navigate('/', { replace: true });
    }
  };

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed top-0 left-0 right-0 bg-white border-b border-orange-200 shadow-sm z-50 h-16 flex items-center px-4"
    >
      <div className="flex items-center justify-between w-full">
      <div className="flex items-center space-x-3 mt-3">
  <motion.button
    whileHover={{ scale: 1.1, backgroundColor: 'rgba(249, 115, 22, 0.1)' }}
    whileTap={{ scale: 0.9 }}
    onClick={onSidebarToggle}
    className="p-2 rounded-full hover:bg-orange-50 text-orange-500 transition-colors"
    aria-label="Toggle sidebar"
  >
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  </motion.button>

  {/* ✅ SHOW ONLY LOGO — REMOVED ICON + NAME */}
  <img
    src="/images/coworkkey.png"   // <-- Make sure file exists in public/images
    alt="COWORKKEY Logo"
    className="h-12 mb-2 w-auto object-contain"
  />
</div>


        <div className="flex items-center space-x-4">
          <motion.button
            whileHover={{ scale: 1.1, backgroundColor: 'rgba(249, 115, 22, 0.1)' }}
            whileTap={{ scale: 0.9 }}
            className="relative p-2 rounded-full hover:bg-orange-50 text-orange-500 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
          </motion.button>

          <div className="relative group">
            <motion.div
              whileHover={{ scale: 1.1 }}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center text-white font-semibold text-sm border border-orange-400 shadow-sm"
              aria-label={`User: ${username}`}
            >
              {username.charAt(0).toUpperCase() || 'U'}
            </motion.div>
            <div className="absolute top-full mt-2 right-0 bg-white text-gray-700 text-xs font-medium px-3 py-2 rounded-md shadow-lg border border-gray-200 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50">
              {username}
              <div className="absolute -top-1 right-3 w-2 h-2 bg-white border-l border-t border-gray-200 transform rotate-45"></div>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.05, backgroundColor: 'rgba(249, 115, 22, 0.1)' }}
            whileTap={{ scale: 0.95 }}
            onClick={handleLogout}
            className="px-4 py-2 bg-white text-orange-600 rounded-lg hover:bg-orange-50 transition-colors text-sm font-medium border border-orange-300 flex items-center gap-2 shadow-sm"
            aria-label="Logout"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout
          </motion.button>
        </div>
      </div>
    </motion.nav>
  );
}