import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar from "../components/common/Sidebar";
import UserNavbar from "../components/common/Navbar";
import { Bar, Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import {
  getAssetReport,
  getSpaceTypesWithAssetsByFloor,
  getConferenceRoomsByFloor,
  getSpacesByBuilding,
  getBuildings,
  getFloorsByBuilding,
} from "../api";
import {
  FiBox,
  FiCheckCircle,
  FiCircle,
  FiGrid,
  FiPieChart,
  FiBarChart2,
  FiLayers,
  FiChevronDown,
  FiMapPin,
  FiHome,
  FiPackage,
  FiDollarSign,
  FiUsers,
  FiClock,
  FiStar,
  FiDatabase,
  FiActivity,
  FiAirplay,
  FiBriefcase,
} from "react-icons/fi";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

// Normalize different API response shapes
const pickData = (res, fallback) => res?.body?.data ?? res?.data ?? res ?? fallback;

const InventoryDashboard = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // main data
  const [dashboardData, setDashboardData] = useState(null);
  const [spaceTypesData, setSpaceTypesData] = useState({});
  const [conferenceRoomsData, setConferenceRoomsData] = useState([]);
  const [spacesData, setSpacesData] = useState([]);

  // selection data
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);

  // loading/error
  const [loadingInitial, setLoadingInitial] = useState(true); // only first page load
  const [error, setError] = useState(null);
  const [loadingBuildings, setLoadingBuildings] = useState(false);
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [loadingSpaces, setLoadingSpaces] = useState(false);

  // ---------- Fetch dashboard data ----------
  const fetchDashboardData = async (floorId, buildingId) => {
    if (!floorId) return;

    try {
      setLoadingSpaces(true);
      setError(null);

      // Your example response: {success, building, floor, space_types} (NOT under .data)
      const spaceTypesRes = await getSpaceTypesWithAssetsByFloor(floorId);
      const st = spaceTypesRes?.body ?? spaceTypesRes?.data ?? spaceTypesRes ?? {};
      setSpaceTypesData(st);

      const conferenceRoomsRes = await getConferenceRoomsByFloor(floorId);
      setConferenceRoomsData(pickData(conferenceRoomsRes, []));

      if (buildingId) {
        const spacesRes = await getSpacesByBuilding(buildingId);
        setSpacesData(pickData(spacesRes, []));
      } else {
        setSpacesData([]);
      }

      const assetRes = await getAssetReport();
      setDashboardData(pickData(assetRes, assetRes));
    } catch (err) {
      console.error("Error fetching dashboard data:", err);
      setError("Failed to fetch dashboard data");
    } finally {
      setLoadingSpaces(false);
      setLoadingInitial(false);
    }
  };

  // ---------- Handle building selection (fix stale state bug) ----------
  const handleBuildingSelect = async (buildingOrId) => {
    const building =
      typeof buildingOrId === "object"
        ? buildingOrId
        : buildings.find((b) => String(b.id) === String(buildingOrId));

    if (!building) return;
    const buildingId = building.id;

    setSelectedBuilding(building);
    setSelectedFloor(null);

    // reset data so old building data doesn't flash
    setFloors([]);
    setSpaceTypesData({});
    setConferenceRoomsData([]);
    setSpacesData([]);
    setDashboardData(null);

    try {
      setLoadingFloors(true);
      const floorsRes = await getFloorsByBuilding(buildingId);
      const floorsData = pickData(floorsRes, []);
      const normalized = Array.isArray(floorsData) ? floorsData : [];
      setFloors(normalized);

      if (normalized.length > 0) {
        const firstFloor = normalized[0];
        setSelectedFloor(firstFloor);
        await fetchDashboardData(firstFloor.id, buildingId);
      } else {
        setLoadingInitial(false);
      }
    } catch (err) {
      console.error("Error fetching floors:", err);
      setLoadingInitial(false);
    } finally {
      setLoadingFloors(false);
    }
  };

  // ---------- Handle floor selection ----------
  const handleFloorSelect = async (floorId) => {
    const floor = floors.find((f) => String(f.id) === String(floorId));
    if (!floor) return;

    setSelectedFloor(floor);
    await fetchDashboardData(floor.id, selectedBuilding?.id);
  };

  // ---------- Fetch buildings on mount ----------
  useEffect(() => {
    const fetchBuildings = async () => {
      try {
        setLoadingBuildings(true);
        const res = await getBuildings();
        const buildingsData = pickData(res, []);
        const normalized = Array.isArray(buildingsData) ? buildingsData : [];
        setBuildings(normalized);

        // auto select first building
        if (normalized.length > 0) {
          await handleBuildingSelect(normalized[0]); // pass object (fixes your issue)
        } else {
          setLoadingInitial(false);
        }
      } catch (err) {
        console.error("Error fetching buildings:", err);
        setLoadingInitial(false);
      } finally {
        setLoadingBuildings(false);
      }
    };

    fetchBuildings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // IMPORTANT: do NOT setState inside render (this prevents "reload loop")
  // If you want to sync selection from API response, do it here.
  useEffect(() => {
    if (spaceTypesData?.building?.id && !selectedBuilding) {
      setSelectedBuilding(spaceTypesData.building);
    }
    if (spaceTypesData?.floor?.id && !selectedFloor) {
      setSelectedFloor(spaceTypesData.floor);
    }
  }, [spaceTypesData, selectedBuilding, selectedFloor]);

  // ---------- Calculate stats (PURE - no setState here) ----------
  const spaceStats = useMemo(() => {
    const stats = {
      totalSpaces: 0,
      availableSpaces: 0,
      utilizedSpaces: 0,
      totalCategories: 0,
      totalConferenceRooms: conferenceRoomsData.length || 0,
      spaceTypes: [],
    };

    let spaceTypes = [];
    if (Array.isArray(spaceTypesData?.space_types)) {
      spaceTypes = spaceTypesData.space_types;
    } else if (Array.isArray(spaceTypesData)) {
      spaceTypes = spaceTypesData;
    }

    spaceTypes.forEach((space) => {
      const total = Math.max(0, space.total_quantity || 0);
      const available = Math.max(0, space.available_quantity || 0);
      const utilized = space.utilized_quantity || 0;

      stats.totalSpaces += total;
      stats.availableSpaces += available;

      if (utilized > 0) {
        stats.utilizedSpaces += utilized;
      } else if (total === 0 && available === 0 && utilized < 0) {
        stats.availableSpaces += Math.abs(utilized);
      }

      let badge = space.badge;
      let badgeColor = space.badge_color;

      if (!badge) {
        if (available > 0) {
          badge = "Available";
          badgeColor = "success";
        } else if (total === 0 && utilized < 0) {
          badge = "Available (Overflow)";
          badgeColor = "warning";
        } else {
          badge = "Sold Out";
          badgeColor = "danger";
        }
      }

      stats.spaceTypes.push({
        id: space.space_type_id,
        name: space.space_type_name || space.name || `Space Type ${space.space_type_id}`,
        total,
        available,
        utilized,
        price: space.price_per_month || "0.00",
        badge,
        badge_color: badgeColor,
        amenities: space.amenities || [],
      });
    });

    stats.totalCategories = spaceTypes.length;
    return stats;
  }, [spaceTypesData, conferenceRoomsData]);

  // ---------- Chart data ----------
  const inventoryData = useMemo(
    () => ({
      labels: ["Utilized", "Available", "Total"],
      datasets: [
        {
          data: [
            Math.max(0, spaceStats.utilizedSpaces),
            Math.max(0, spaceStats.availableSpaces),
            Math.max(0, spaceStats.totalSpaces),
          ],
          backgroundColor: ["#FF6B35", "#FFB84D", "#FF8A5B"],
          hoverBackgroundColor: ["#E55A2B", "#FF9F1C", "#FF7A45"],
          borderColor: "#ffffff",
        },
      ],
    }),
    [spaceStats]
  );

  const categoryData = useMemo(
    () => ({
      labels: spaceStats.spaceTypes.map((item) => item.name) || ["No Data"],
      datasets: [
        {
          label: "Spaces Available",
          backgroundColor: [
            "#FF8A5C",
            "#FF6B35",
            "#FFA559",
            "#FFB785",
            "#FF7F50",
            "#FF9F68",
            "#FF5E00",
            "#FFB26B",
            "#FFC493",
            "#FFD8B1",
          ],
          borderColor: "#ffffff",
          borderWidth: 1,
          borderRadius: 6,
          hoverBackgroundColor: ["#E66F3E", "#D95A28", "#CC7A45", "#E25D32", "#B86A2B"],
          data: spaceStats.spaceTypes.map((item) => item.available) || [0],
        },
      ],
    }),
    [spaceStats]
  );

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: { font: { size: 12 }, color: "#2D3436" },
      },
      title: {
        display: true,
        text: "Space Distribution",
        font: { size: 16, weight: "bold" },
        color: "#2D3436",
        padding: { top: 10, bottom: 20 },
      },
      tooltip: {
        backgroundColor: "rgba(45, 52, 54, 0.95)",
        titleFont: { size: 14 },
        bodyFont: { size: 12 },
        padding: 12,
      },
    },
    animation: { duration: 1000, easing: "easeOut" },
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: "Available Spaces by Type",
        font: { size: 16, weight: "bold" },
        padding: { top: 10, bottom: 20 },
        color: "#2D3436",
      },
      tooltip: {
        backgroundColor: "rgba(45, 52, 54, 0.95)",
        titleFont: { size: 14 },
        bodyFont: { size: 12 },
        padding: 12,
        callbacks: {
          label: function (context) {
            return `${context.label}: ${context.parsed.y} spaces`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: "rgba(0,0,0,0.05)" },
        ticks: {
          font: { size: 11 },
          callback: function (value) {
            return Number.isInteger(value) ? value : "";
          },
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 }, maxRotation: 45, minRotation: 45 },
      },
    },
    animation: { duration: 1000, easing: "easeOut" },
  };

  // ---------- Animations ----------
  const cardVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  };

  const chartVariants = {
    hidden: { opacity: 0, scale: 0.98 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.5 } },
  };

  const rowVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: (i) => ({
      opacity: 1,
      x: 0,
      transition: { duration: 0.4, delay: i * 0.05 },
    }),
  };

  // ---------- Initial Loading / Error ----------
  if (loadingInitial) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900 text-red-500">
        {error}
      </div>
    );
  }

  // ✅ RESPONSIVE FIX:
  // On mobile -> ml-0, content centered
  // On md+ -> add margin for sidebar
  const contentClass = `transition-all duration-300 pt-16 px-2 sm:px-4 lg:px-6 ${
    sidebarCollapsed ? "ml-0 md:ml-16" : "ml-0 md:ml-56 lg:ml-64"
  }`;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <UserNavbar onSidebarToggle={() => setSidebarCollapsed((v) => !v)} />

      {/* ✅ Hide sidebar on mobile so it doesn't push content right.
          If you want mobile drawer sidebar, share Sidebar code and I’ll wire it. */}
      <div className="hidden md:block">
        <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((v) => !v)} />
      </div>

      <div className={contentClass}>
        {/* ✅ Center content so it doesn't look stuck on right */}
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="p-2 sm:p-4 lg:p-6"
          >
            {/* Header */}
            <div className="mb-4 sm:mb-6">
              <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-800 dark:text-white">
                Inventory & Spaces Dashboard
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                Dynamic overview of assets, spaces, and inventory status
              </p>
            </div>

            {/* Building & Floor Selection */}
            <motion.div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6"
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
            >
              {/* Building Selection */}
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4 border border-orange-100 dark:border-orange-900/20"
                variants={cardVariants}
              >
                <div className="flex items-center mb-2 sm:mb-3">
                  <div className="p-1.5 sm:p-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 mr-2 sm:mr-3">
                    <FiBriefcase className="text-orange-500" size={14} />
                  </div>
                  <h3 className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300">
                    Building
                  </h3>
                </div>

                <div className="relative">
                  <select
                    className="w-full p-1.5 sm:p-2 pl-8 sm:pl-10 pr-6 sm:pr-8 text-xs sm:text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all appearance-none"
                    value={selectedBuilding?.id || ""}
                    onChange={(e) => handleBuildingSelect(e.target.value)}
                    disabled={loadingBuildings}
                  >
                    <option value="">-- Select Building --</option>
                    {buildings.map((building) => (
                      <option key={building.id} value={building.id}>
                        {building.name} {building.location && `• ${building.location}`}
                      </option>
                    ))}
                  </select>

                  <FiChevronDown
                    className="absolute right-2 sm:right-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                    size={14}
                  />

                  {loadingBuildings && (
                    <div className="absolute left-2 sm:left-3 top-1/2 transform -translate-y-1/2">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-3 h-3 sm:w-4 sm:h-4 border-2 border-orange-500 border-t-transparent rounded-full"
                      />
                    </div>
                  )}
                </div>

                {selectedBuilding && (
                  <div className="mt-2 p-1.5 sm:p-2 bg-orange-50 dark:bg-orange-900/10 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                      <FiMapPin className="inline mr-1" size={10} />
                      {selectedBuilding.address || selectedBuilding.location || "No address"}
                    </p>
                  </div>
                )}
              </motion.div>

              {/* Floor Selection */}
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4 border border-orange-100 dark:border-orange-900/20"
                variants={cardVariants}
              >
                <div className="flex items-center mb-2 sm:mb-3">
                  <div className="p-1.5 sm:p-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 mr-2 sm:mr-3">
                    <FiLayers className="text-orange-500" size={14} />
                  </div>
                  <h3 className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300">
                    Floor
                  </h3>
                </div>

                <div className="relative">
                  <select
                    className="w-full p-1.5 sm:p-2 pl-8 sm:pl-10 pr-6 sm:pr-8 text-xs sm:text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all appearance-none"
                    value={selectedFloor?.id || ""}
                    onChange={(e) => handleFloorSelect(e.target.value)}
                    disabled={loadingFloors || !selectedBuilding}
                  >
                    <option value="">-- Select Floor --</option>
                    {floors.map((floor) => (
                      <option key={floor.id} value={floor.id}>
                        Floor {floor.floor_number} {floor.floor_name && `• ${floor.floor_name}`}
                      </option>
                    ))}
                  </select>

                  <FiChevronDown
                    className="absolute right-2 sm:right-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                    size={14}
                  />

                  {loadingFloors && (
                    <div className="absolute left-2 sm:left-3 top-1/2 transform -translate-y-1/2">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-3 h-3 sm:w-4 sm:h-4 border-2 border-orange-500 border-t-transparent rounded-full"
                      />
                    </div>
                  )}
                </div>

                {selectedFloor && (
                  <div className="mt-2 p-1.5 sm:p-2 bg-orange-50 dark:bg-orange-900/10 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 flex items-center">
                      <FiHome className="mr-1" size={10} />
                      {selectedFloor.floor_name || `Floor ${selectedFloor.floor_number}`}
                      {spaceStats.totalSpaces > 0 && (
                        <span className="ml-auto text-orange-600 dark:text-orange-400 font-medium">
                          {spaceStats.totalSpaces} spaces
                        </span>
                      )}
                    </p>
                  </div>
                )}
              </motion.div>

              {/* Current Selection Info */}
              <motion.div
                className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4"
                variants={cardVariants}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-orange-100 opacity-90">Current Selection</p>
                    <p className="text-sm sm:text-base font-bold text-white mt-1 truncate">
                      {selectedBuilding?.name || "No Building"}
                    </p>
                    <p className="text-xs text-orange-100 opacity-80 mt-1">
                      {selectedFloor ? `Floor ${selectedFloor.floor_number}` : "No Floor"}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-lg bg-white/20">
                    <FiStar className="text-white" size={14} />
                  </div>
                </div>
                {selectedFloor && (
                  <div className="mt-2 pt-2 border-t border-white/20">
                    <p className="text-xs text-orange-100 opacity-80">
                      <FiActivity className="inline mr-1" size={10} />
                      {spaceStats.spaceTypes.length} space types
                    </p>
                  </div>
                )}
              </motion.div>

              {/* Data Status Card */}
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4 border border-orange-100 dark:border-orange-900/20"
                variants={cardVariants}
              >
                <div className="flex items-center mb-2 sm:mb-3">
                  <div className="p-1.5 sm:p-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 mr-2 sm:mr-3">
                    <FiDatabase className="text-orange-500" size={14} />
                  </div>
                  <h3 className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300">
                    Data Status
                  </h3>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500 dark:text-gray-400">Last Updated</span>
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Just now</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500 dark:text-gray-400">Spaces Loaded</span>
                    <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
                      {spaceStats.spaceTypes.length}
                    </span>
                  </div>

                  <div className={`flex justify-between items-center ${loadingSpaces ? "opacity-50" : ""}`}>
                    <span className="text-xs text-gray-500 dark:text-gray-400">Status</span>
                    <div className="flex items-center">
                      {loadingSpaces || loadingFloors ? (
                        <>
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                            className="w-2 h-2 border border-orange-500 border-t-transparent rounded-full mr-1"
                          />
                          <span className="text-xs font-medium text-orange-600">Loading...</span>
                        </>
                      ) : (
                        <span className="text-xs font-medium text-green-600 dark:text-green-400">✓ Live</span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>

            {/* Space Statistics Cards */}
            <motion.div
              className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6"
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
            >
              {[
                {
                  title: "Total Spaces",
                  value: spaceStats.totalSpaces,
                  color: "text-orange-500",
                  bgColor: "bg-orange-50 dark:bg-orange-900/20",
                  icon: <FiBox className="text-orange-500" size={16} />,
                  description: "All space types",
                },
                {
                  title: "Available Spaces",
                  value: spaceStats.availableSpaces,
                  color: "text-green-500",
                  bgColor: "bg-green-50 dark:bg-green-900/20",
                  icon: <FiCheckCircle className="text-green-500" size={16} />,
                  description: "Ready for use",
                },
                {
                  title: "Utilized Spaces",
                  value: spaceStats.utilizedSpaces,
                  color: "text-purple-500",
                  bgColor: "bg-purple-50 dark:bg-purple-900/20",
                  icon: <FiCircle className="text-purple-500" size={16} />,
                  description: "Currently in use",
                },
                {
                  title: "Space Types",
                  value: spaceStats.totalCategories,
                  color: "text-orange-500",
                  bgColor: "bg-orange-50 dark:bg-orange-900/20",
                  icon: <FiGrid className="text-orange-500" size={16} />,
                  description: `${conferenceRoomsData.length} rooms`,
                },
              ].map((card, index) => (
                <motion.div
                  key={index}
                  className={`rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4 ${card.bgColor}`}
                  variants={cardVariants}
                  whileHover={{ y: -2 }}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-300">{card.title}</p>
                      <p className={`text-lg sm:text-xl font-bold mt-1 ${card.color}`}>{card.value}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{card.description}</p>
                    </div>
                    <div className="p-1.5 sm:p-2 rounded-lg bg-white dark:bg-gray-800 shadow-xs">
                      {card.icon}
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>

            {/* Charts Section */}
            <motion.div
              className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6"
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.15 } } }}
            >
              {/* Space Distribution Chart */}
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4"
                variants={chartVariants}
              >
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="flex items-center">
                    <div className="p-1.5 sm:p-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 mr-2 sm:mr-3">
                      <FiPieChart className="text-orange-500" size={14} />
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-white">
                      Space Distribution
                    </h3>
                  </div>
                  {selectedFloor && (
                    <span className="text-xs px-2 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 rounded-full">
                      Floor {selectedFloor.floor_number}
                    </span>
                  )}
                </div>
                <div className="h-48 sm:h-56 md:h-64 lg:h-72">
                  <Pie data={inventoryData} options={pieOptions} />
                </div>
              </motion.div>

              {/* Available Spaces Chart */}
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm p-3 sm:p-4"
                variants={chartVariants}
              >
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="flex items-center">
                    <div className="p-1.5 sm:p-2 rounded-lg bg-orange-50 dark:bg-orange-900/20 mr-2 sm:mr-3">
                      <FiBarChart2 className="text-orange-500" size={14} />
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-white">
                      Available Spaces
                    </h3>
                  </div>
                  {spaceStats.totalCategories > 0 && (
                    <span className="text-xs px-2 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 rounded-full">
                      {spaceStats.totalCategories} types
                    </span>
                  )}
                </div>
                <div className="h-48 sm:h-56 md:h-64 lg:h-72">
                  <Bar data={categoryData} options={barOptions} />
                </div>
              </motion.div>
            </motion.div>

            {/* Space Types Details */}
            <motion.div
              className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm overflow-hidden mb-4 sm:mb-6"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="p-3 sm:p-4 border-b dark:border-gray-700 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                <h2 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-white mb-2 sm:mb-0">
                  Space Types Details {selectedFloor && `- Floor ${selectedFloor.floor_number}`}
                </h2>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {spaceStats.spaceTypes.length} space types • {spaceStats.totalSpaces} total spaces
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Space Type
                      </th>
                      <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Total
                      </th>
                      <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Available
                      </th>
                      <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Utilized
                      </th>
                      <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Price/Month
                      </th>
                      <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>

                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    <AnimatePresence>
                      {spaceStats.spaceTypes.length > 0 ? (
                        spaceStats.spaceTypes.map((space, index) => (
                          <motion.tr
                            key={space.id || index}
                            className="hover:bg-gray-50 dark:hover:bg-gray-700"
                            variants={rowVariants}
                            initial="hidden"
                            animate="visible"
                            custom={index}
                            exit={{ opacity: 0, x: 10 }}
                          >
                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-sm">
                              <div className="flex items-center">
                                <FiPackage className="mr-2 text-gray-400 flex-shrink-0" size={12} />
                                <span className="truncate max-w-[100px] sm:max-w-[150px] text-gray-900 dark:text-white">
                                  {space.name}
                                </span>
                              </div>
                            </td>

                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                              <div className="flex items-center">
                                <FiBox className="mr-2 text-gray-400 flex-shrink-0" size={12} />
                                {space.total}
                              </div>
                            </td>

                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap">
                              <div className="flex items-center">
                                <FiCheckCircle
                                  className={`mr-2 flex-shrink-0 ${
                                    space.available > 0 ? "text-green-500" : "text-gray-400"
                                  }`}
                                  size={12}
                                />
                                <span
                                  className={`font-medium ${
                                    space.available > 0
                                      ? "text-green-600 dark:text-green-400"
                                      : "text-gray-500"
                                  }`}
                                >
                                  {space.available}
                                </span>
                              </div>
                            </td>

                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                              <div className="flex items-center">
                                <FiActivity
                                  className={`mr-2 flex-shrink-0 ${
                                    space.utilized > 0
                                      ? "text-purple-500"
                                      : space.utilized < 0
                                      ? "text-yellow-500"
                                      : "text-gray-400"
                                  }`}
                                  size={12}
                                />
                                <span className={space.utilized < 0 ? "text-yellow-600 dark:text-yellow-400" : ""}>
                                  {space.utilized}
                                </span>
                              </div>
                            </td>

                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                              <div className="flex items-center">
                                <FiDollarSign className="mr-1 text-gray-400 flex-shrink-0" size={12} />
                                {Number(space.price).toLocaleString("en-IN")}
                              </div>
                            </td>

                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap">
                              <span
                                className={`px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap
                                ${
                                  space.badge_color === "danger" || space.available === 0
                                    ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                                    : space.badge_color === "warning" || space.utilized < 0
                                    ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300"
                                    : "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                                }`}
                              >
                                {space.badge}
                              </span>
                            </td>
                          </motion.tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="6" className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                            <FiAirplay className="mx-auto mb-2 text-gray-400" size={20} />
                            <p>No space types found</p>
                            <p className="text-xs mt-1">Select a building and floor to view spaces</p>
                          </td>
                        </tr>
                      )}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            </motion.div>

            {/* Conference Rooms Section */}
            {conferenceRoomsData.length > 0 && (
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm overflow-hidden mb-4 sm:mb-6"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="p-3 sm:p-4 border-b dark:border-gray-700 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                  <h2 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-white mb-2 sm:mb-0">
                    Conference Rooms {selectedFloor && `- Floor ${selectedFloor.floor_number}`}
                  </h2>
                  <span className="text-xs px-2 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 rounded-full">
                    {conferenceRoomsData.length} rooms
                  </span>
                </div>

                <div className="p-3 sm:p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {conferenceRoomsData.slice(0, 6).map((room, index) => (
                      <motion.div
                        key={index}
                        className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/10 dark:to-orange-800/10 rounded-lg p-3 border border-orange-200 dark:border-orange-700/20"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        whileHover={{ scale: 1.02 }}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-gray-800 dark:text-white truncate">
                              {room.room_name || `Room ${index + 1}`}
                            </h3>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                              Capacity: {room.capacity || "N/A"} people
                            </p>
                          </div>
                          <div className="p-1.5 rounded-lg bg-white/50 dark:bg-orange-800/20 ml-2">
                            <FiUsers className="text-orange-500" size={14} />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-600 dark:text-gray-400 truncate">
                            <FiClock className="inline mr-1" size={10} />
                            {room.availability || "Available"}
                          </span>
                          {room.price_per_hour && (
                            <span className="font-medium text-orange-600 dark:text-orange-400 whitespace-nowrap ml-2">
                              ₹{room.price_per_hour}/hour
                            </span>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Assets Table */}
            {dashboardData?.details?.length > 0 && (
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg sm:rounded-xl shadow-sm overflow-hidden"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="p-3 sm:p-4 border-b dark:border-gray-700 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                  <h2 className="text-sm sm:text-base font-semibold text-gray-800 dark:text-white mb-2 sm:mb-0">
                    Asset Details
                  </h2>
                  <div className="flex items-center">
                    <span className="text-xs text-gray-500 dark:text-gray-400 mr-3">
                      {dashboardData.details.length} assets
                    </span>
                    <button className="text-xs sm:text-sm font-medium text-orange-500 hover:text-orange-600">
                      View all →
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Item Code
                        </th>
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Product Name
                        </th>
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Model No
                        </th>
                        <th className="px-2 sm:px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Status
                        </th>
                      </tr>
                    </thead>

                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      <AnimatePresence>
                        {dashboardData.details.slice(0, 5).map((item, index) => (
                          <motion.tr
                            key={item.id ?? index}
                            className="hover:bg-gray-50 dark:hover:bg-gray-700"
                            variants={rowVariants}
                            initial="hidden"
                            animate="visible"
                            custom={index}
                            exit={{ opacity: 0, x: 10 }}
                          >
                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-xs sm:text-sm text-gray-900 dark:text-white font-medium">
                              {item.item_code}
                            </td>
                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-xs sm:text-sm text-gray-500 dark:text-gray-300 truncate max-w-[120px] sm:max-w-[200px]">
                              {item.product_name}
                            </td>
                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap text-xs sm:text-sm text-gray-500 dark:text-gray-300">
                              {item.model_no}
                            </td>
                            <td className="px-2 sm:px-3 py-2 whitespace-nowrap">
                              <span
                                className={`px-2 py-1 text-xs font-semibold rounded-full 
                                  ${
                                    item.status === "Available"
                                      ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                                      : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300"
                                  }`}
                              >
                                {item.status}
                              </span>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default InventoryDashboard;
