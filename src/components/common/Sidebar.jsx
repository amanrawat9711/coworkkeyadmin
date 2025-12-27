import { useState, useEffect, Children } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NavLink, useLocation } from "react-router-dom";
import { patch } from "@mui/material";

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

    filteredNavItems.forEach((item) => {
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
  }, [location.pathname, user]);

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
        filteredNavItems.forEach((item) => {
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
        const parentItem = filteredNavItems.find(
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

  // Base navItems array
  const navItems = [
    {
      name: "Dashboard",
      icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
      path: "/dashboard",
    },
    {
      name: "Customer",
      icon: "M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222",
      children: [{ name: "Add Customer", path: "/addCustomer" }],
    },

    {
name: "Employee & Department",
  icon: "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-3.33 0-6 2-6 4v2h12v-2c0-2-2.67-4-6-4z",

children: [
  { name: "Add Department", path: "/addDepartment" },
  {name :"Add Employee", path:"/addEmployee"},
  {name:"View Employee", path:"/viewEmployee"}
],

    },

    {
      name: "Lead Management",
      icon: "M15 12c2.7 0 8 1.34 8 4v2h-6v-2c0-.37-.09-.7-.23-1H15zm-6 0c2.7 0 8 1.34 8 4v2H1v-2c0-2.66 5.3-4 8-4zm6-2a4 4 0 10-8 0 4 4 0 008 0zM21 6h-2V4h-2v2h-2v2h2v2h2V8h2z",
       children:[
        {name:"Lead Dashboard", path:"/leads-dashboard"},
         { name: "Lead Add", path: "/addLead" },
        {name:"Lead Assign Report",path:"/leadReport"},
       ]
    },
    
    {
  name:"Proposal Management",
  icon:"M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-5 10H9v-2h6v2zm4-4H9v-2h10v2z",
  children:[
    {name:"Create Propsal",path:"/proposal"},
    {name:"Proposal Report",path:"/proposal-report"},
    {name:"Security Deposit",path:"/security-deposit"},
  ]

},
    {
      name: "Space Allocation",
      icon: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9zm9-4.5L6 9v10h4V14h4v5h4V9l-6-4.5z",
      children: [
        { name: "Space Type", path: "/space-type" }
      ],
    },





    {
      name: "Generate Agreement",
      icon: "M6 2h7l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 1.5V7h4.5",
      children: [{ name: "Generate Agreement", path: "/generate" }],
    },

    {
  name: "Coworkkey Application",
  icon: "M4 2h10l6 6v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm10 0v6h6M7 12h10M7 16h8",
  path: "/application",
},


{
  name: "Conference Room",
  icon: "M4 2h12v20H4V2zm3 3v2h2V5H7zm0 4v2h2V9H7zm0 4v2h2v-2H7zm4-8v2h2V5h-2zm0 4v2h2V9h-2zm0 4v2h2v-2h-2z",
  children: [
    {name: "Building Manage",path: "/building"},
    {name:"Add Floor", path:"/floor"},
    {name:"Add Room", path:"/room"},
    {name:"Book Room",path:"/bookroom"},
    {name:"Book Room Report" , path:"/bookreport"}
  ]
},
   {
      name: 'Incident',
      icon: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z',
      children: [
        {
          name: 'All Incident',
          children: [
            { name: 'Dashboard', path: '/incident-dashboard' },
            { name: 'Create Incident', path: '/incident' },
            { name: 'Incident Report', path: '/Incidents' },
          ], 
        },
        {
          name: 'Management',
          children: [
            { name: 'Group management', path: '/groups' },
            { name: 'Assign group', path: '/assign-group' },
            { name: 'Incident type', path: '/incident-type' },
            { name: 'Severities', path: '/severities' },
          ],
        },
      ],
    },
    



    {
      name: "Inventory Manage",
      icon: "M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4",
      children: [
        { name: "Space Inventory Dashboard", path: "/Inventory-dashboard" },
        { name: "Space Item master", path: "/item-master" },
        { name: "Create Supplier", path: "/createvendor" },
        { name: "Create Inventory", path: "/inventory" },
        { name: "Sapce Inward", path: "/miscellaneous" },
        { name: "Serial Report", path: "/serial-report" },
        { name: "Inventory Assign", path: "/assign-item" },
        { name: "AMC Form", path: "/amc-create" },
        { name: "AMC Renew", path: "/amc" },
        { name: "AMC Report", path: "/amcReport" },
        { name: "Space Assign Report", path: "/assign-report" },
        { name: "Space Asset Report", path: "/assetreport" },
        { name: "Space Move order form", path: "/moveorder" },
        { name: "Returnable gate pass", path: "/Returnable-Gate-pass" },
        {
          name: "Returnable gate pass report",
          path: "/Returnable-Gate-pass-report",
        },
        { name: "Space Move order Report", path: "/moveorder-report" },
        { name: "Serial Number Track", path: "/getserialtrack" },
        { name: "Serial Number History", path: "/serialHistory" },
        { name: "Add category", path: "/add-category" },
        { name: "Add sub category", path: "/sub-category" },
        { name: "QR scanner", path: "/qr-scanner" },
      ],
    },
    {
      name: "Role and Permission",
      icon: "M9 12l2 2 4-4m4.5-2.5l-7.5-3-7.5 3v3.75c0 5.25 3.75 9.75 7.5 10.5 3.75-.75 7.5-5.25 7.5-10.5V7.5z",
      children:[
        {name:'Role Create',path: "/role"},
           {name:'View Role',path: "/viewrole"},
      ]
    },
  ];

  // Filter navItems based on user email and department
  const filteredNavItems = user
    ? navItems
        .filter((item) => {
          if (
            item.name === "Interval Time" &&
            user.email !== "antosh.pandey@algo2botsinfotech.com"
          ) {
            return false;
          }
          return true;
        })
        .map((item) => {
          if (
            item.name === "Reports" &&
            user.email !== "antosh.pandey@algo2botsinfotech.com"
          ) {
            return {
              ...item,
              children: item.children.filter(
                (child) =>
                  child.name !== "HRONE Report" &&
                  child.name !== "Failed staging Report"
              ),
            };
          }
          return item;
        })
    : navItems;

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
            {filteredNavItems.map((item) => (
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
            v1.0.0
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
