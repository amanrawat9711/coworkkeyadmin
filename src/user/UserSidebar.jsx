import { useState, useEffect, Children } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NavLink, useLocation } from "react-router-dom";

export default function Sidebar({ collapsed, onToggle }) {
  const [openDropdown, setOpenDropdown] = useState({});
  const [isHovered, setIsHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [user, setUser] = useState(null);
  const location = useLocation();

  // Retrieve user data from localStorage
  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (err) {
        console.error("Error parsing user data:", err);
      }
    }
  }, []);

  // Update mobile state on window resize
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth < 768 && !collapsed) {
        onToggle();
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [collapsed, onToggle]);

  // Close all dropdowns when sidebar collapses
  useEffect(() => {
    if (collapsed) {
      setOpenDropdown({});
    }
  }, [collapsed]);

  // Auto-expand dropdown for current active item
  useEffect(() => {
    const activeDropdowns = {};

    navItems.forEach((item) => {
      if (item.children) {
        const hasActiveChild = checkActiveChild(item, location.pathname);
        if (hasActiveChild) {
          activeDropdowns[item.name] = true;
        }

        item.children.forEach((child) => {
          if (child.children) {
            const hasActiveGrandchild = checkActiveChild(
              child,
              location.pathname
            );
            if (hasActiveGrandchild) {
              activeDropdowns[child.name] = true;
              activeDropdowns[item.name] = true;
            }
          }
        });
      }
    });

    setOpenDropdown((prev) => ({ ...prev, ...activeDropdowns }));
  }, [location.pathname]);

  const checkActiveChild = (parentItem, currentPath) => {
    if (parentItem.path) {
      return parentItem.path === currentPath;
    }

    if (parentItem.children) {
      return parentItem.children.some((child) => {
        if (child.path) {
          return child.path === currentPath;
        }

        if (child.children) {
          return child.children.some(
            (grandchild) => grandchild.path === currentPath
          );
        }

        return false;
      });
    }

    return false;
  };

  const toggleDropdown = (name, parentName = null, event = null) => {
    if (event) {
      event.stopPropagation();
    }
    setOpenDropdown((prev) => {
      const newState = { ...prev };

      if (!parentName) {
        navItems.forEach((item) => {
          if (item.name !== name) {
            newState[item.name] = false;
            if (item.children) {
              item.children.forEach((child) => {
                if (child.children) {
                  newState[child.name] = false;
                }
              });
            }
          }
        });
        newState[name] = !prev[name];
      } else {
        const parentItem = navItems.find(
          (item) => item.name === parentName
        );
        if (parentItem && parentItem.children) {
          parentItem.children.forEach((child) => {
            if (child.children && child.name !== name) {
              newState[child.name] = false;
            }
          });
        }
        newState[name] = !prev[name];
        newState[parentName] = true;
      }

      return newState;
    });
  };

  // Only keep Dashboard and Lead Management
  const navItems = [

    {
      name:"Dashboard",
    icon:"",
      path:"/userDashboard"
    },
    {
      name: "Lead Management",
      icon: "M15 12c2.7 0 8 1.34 8 4v2h-6v-2c0-.37-.09-.7-.23-1H15zm-6 0c2.7 0 8 1.34 8 4v2H1v-2c0-2.66 5.3-4 8-4zm6-2a4 4 0 10-8 0 4 4 0 008 0zM21 6h-2V4h-2v2h-2v2h2v2h2V8h2z",
      children: [
       {name:"Lead Status",path:"/userReport"},
        {name:"Proposal Create", path:"/proposal"}
      ]
    },
  ];

  const sidebarVariants = {
    collapsed: { width: isMobile ? 0 : 64 },
    expanded: { width: isMobile ? "85%" : 240 },
  };

  const itemVariants = {
    collapsed: { opacity: 0, x: -10 },
    expanded: { opacity: 1, x: 0 },
  };

  const dropdownVariants = {
    open: { height: "auto", opacity: 1 },
    closed: { height: 0, opacity: 0 },
  };

  const childItemVariants = {
    open: { opacity: 1, y: 0 },
    closed: { opacity: 0, y: -5 },
  };

  return (
    <>
      <AnimatePresence>
        {!collapsed && isMobile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black z-30 md:hidden"
            onClick={onToggle}
          />
        )}
      </AnimatePresence>

      <motion.div
        initial={collapsed ? "collapsed" : "expanded"}
        animate={collapsed ? "collapsed" : "expanded"}
        variants={sidebarVariants}
        className={`fixed top-16 bottom-0 bg-gradient-to-b from-orange-50 to-amber-50 text-gray-800 shadow-lg flex flex-col z-40 border-r border-orange-200 ${
          collapsed && isMobile ? "pointer-events-none" : ""
        }`}
        onMouseEnter={() => !isMobile && setIsHovered(true)}
        onMouseLeave={() => !isMobile && setIsHovered(false)}
        style={{ height: "calc(100vh - 80px)" }}
      >
        <nav className="flex-1 mt-2 overflow-y-auto custom-scrollbar py-2">
          <ul className="space-y-1 px-2">
            {navItems.map((item) => (
              <li key={item.name} className="relative">
                {item.children ? (
                  <>
                    <motion.button
                      onClick={(e) => toggleDropdown(item.name, null, e)}
                      className={`flex items-center w-full p-2 rounded-lg transition-colors text-left ${
                        checkActiveChild(item, location.pathname)
                          ? "bg-orange-100 font-semibold border-l-4 border-orange-500 text-orange-700"
                          : "hover:bg-orange-50 text-gray-700"
                      }`}
                      whileHover={{
                        backgroundColor: "rgba(254, 215, 170, 0.5)",
                      }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <svg
                        className="w-5 h-5 flex-shrink-0 text-orange-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d={item.icon}
                        />
                      </svg>
                      {(!collapsed || isHovered) && (
                        <>
                          <motion.span
                            className="ml-3 flex-1 text-base font-medium"
                            initial="collapsed"
                            animate={
                              collapsed && !isHovered ? "collapsed" : "expanded"
                            }
                            variants={itemVariants}
                          >
                            {item.name}
                          </motion.span>
                          <motion.svg
                            className="w-4 h-4 flex-shrink-0 text-orange-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            animate={{
                              rotate: openDropdown[item.name] ? 180 : 0,
                            }}
                            transition={{ duration: 0.2 }}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </motion.svg>
                        </>
                      )}
                    </motion.button>
                    <AnimatePresence>
                      {(!collapsed || isHovered) && openDropdown[item.name] && (
                        <motion.ul
                          variants={dropdownVariants}
                          initial="closed"
                          animate="open"
                          exit="closed"
                          className="ml-6 mt-1 space-y-1 overflow-hidden border-l border-orange-200 pl-2"
                        >
                          {item.children.map((child) => (
                            <motion.li
                              key={child.name}
                              variants={childItemVariants}
                            >
                              {child.children ? (
                                <>
                                  <motion.button
                                    onClick={(e) =>
                                      toggleDropdown(child.name, item.name, e)
                                    }
                                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-sm font-medium ${
                                      checkActiveChild(child, location.pathname)
                                        ? "bg-orange-100 font-semibold border-l-2 border-orange-400 text-orange-700"
                                        : "hover:bg-orange-50 text-gray-700"
                                    }`}
                                    whileHover={{
                                      backgroundColor:
                                        "rgba(254, 215, 170, 0.5)",
                                    }}
                                    whileTap={{ scale: 0.98 }}
                                  >
                                    <span>{child.name}</span>
                                    <motion.svg
                                      className="w-3 h-3 text-orange-500"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                      animate={{
                                        rotate: openDropdown[child.name]
                                          ? 180
                                          : 0,
                                      }}
                                      transition={{ duration: 0.15 }}
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M19 9l-7 7-7-7"
                                      />
                                    </motion.svg>
                                  </motion.button>
                                  <AnimatePresence>
                                    {openDropdown[child.name] && (
                                      <motion.ul
                                        variants={dropdownVariants}
                                        initial="closed"
                                        animate="open"
                                        exit="closed"
                                        className="ml-3 mt-1 space-y-1 overflow-hidden border-l border-orange-100 pl-2"
                                      >
                                        {child.children.map((subItem) => (
                                          <motion.li
                                            key={subItem.name}
                                            variants={childItemVariants}
                                          >
                                            <NavLink
                                              to={subItem.path}
                                              className={({ isActive }) =>
                                                `block px-2 py-1.5 rounded-md transition-colors text-sm ${
                                                  isActive
                                                    ? "bg-orange-100 font-semibold border-l-2 border-orange-400 text-orange-700"
                                                    : "hover:bg-orange-50 text-gray-700"
                                                }`
                                              }
                                              onClick={() =>
                                                isMobile && onToggle()
                                              }
                                            >
                                              {subItem.name}
                                            </NavLink>
                                          </motion.li>
                                        ))}
                                      </motion.ul>
                                    )}
                                  </AnimatePresence>
                                </>
                              ) : (
                                <NavLink
                                  to={child.path}
                                  className={({ isActive }) =>
                                    `block px-2 py-1.5 rounded-md transition-colors text-sm ${
                                      isActive
                                        ? "bg-orange-100 font-semibold border-l-2 border-orange-400 text-orange-700"
                                        : "hover:bg-orange-50 text-gray-700"
                                    }`
                                  }
                                  onClick={() => isMobile && onToggle()}
                                >
                                  {child.name}
                                </NavLink>
                              )}
                            </motion.li>
                          ))}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <motion.div
                    whileHover={{ backgroundColor: "rgba(254, 215, 170, 0.5)" }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <NavLink
                      to={item.path}
                      className={({ isActive }) =>
                        `flex items-center p-2 rounded-lg transition-colors ${
                          isActive
                            ? "bg-orange-100 font-semibold border-l-4 border-orange-500 text-orange-700"
                            : "hover:bg-orange-50 text-gray-700"
                        }`
                      }
                      onClick={() => isMobile && onToggle()}
                    >
                      <svg
                        className="w-5 h-5 flex-shrink-0 text-orange-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d={item.icon}
                        />
                      </svg>
                      {(!collapsed || isHovered) && (
                        <motion.span
                          className="ml-3 text-base font-medium"
                          initial="collapsed"
                          animate={
                            collapsed && !isHovered ? "collapsed" : "expanded"
                          }
                          variants={itemVariants}
                        >
                          {item.name}
                        </motion.span>
                      )}
                    </NavLink>
                  </motion.div>
                )}
              </li>
            ))}
          </ul>
        </nav>
        {(!collapsed || isHovered) && (
          <motion.div
            className="p-3 border-t border-orange-300 text-xs text-black/70 text-center bg-white/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            Lead Management v1.0.0
          </motion.div>
        )}
      </motion.div>

      <motion.button
        onClick={onToggle}
        className={`fixed z-50 p-2 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white hover:from-orange-400 hover:to-amber-400 shadow-lg transition-all ${
          isMobile
            ? "bottom-4 right-4 md:hidden"
            : `top-24 ${
                collapsed ? "left-4" : "left-52"
              } transition-left duration-300`
        }`}
        animate={{ rotate: collapsed ? 0 : 180 }}
        transition={{ duration: 0.3 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Toggle sidebar"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5l7 7-7 7"
          />
        </svg>
      </motion.button>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(249, 115, 22, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(249, 115, 22, 0.3);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(249, 115, 22, 0.5);
        }
      `}</style>
    </>
  );
}