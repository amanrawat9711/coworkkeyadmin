import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Swal from "sweetalert2";
import { CSVLink } from "react-csv";
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiSearch } from "react-icons/fi";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { getGatepasses } from "../api";
import { format, parseISO } from "date-fns";

const RGPReport = () => {
  const [rgpData, setRgpData] = useState([]);
  const [filteredRgpData, setFilteredRgpData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(100);
  const [showFilters, setShowFilters] = useState(true);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [showExportPrompt, setShowExportPrompt] = useState(false);
  const [filters, setFilters] = useState({
    company_name: "",
    source_inventory_name: "",
    status: "",
    package_status: "",
    startDate: "",
    endDate: "",
  });

  const statuses = [...new Set(rgpData.map((item) => item.status))].filter(Boolean);
  const packageStatuses = [...new Set(rgpData.map((item) => item.package_status))].filter(Boolean);
  const sourceInventories = [...new Set(rgpData.map((item) => item.source_inventory_name))].filter(Boolean);

  useEffect(() => {
    fetchRGPData();
  }, []);

  const fetchRGPData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getGatepasses();
      console.log("API Response:", response);
      if (!response.success) {
        throw new Error(response.error || "Failed to fetch RGP data");
      }
      const data = Array.isArray(response.body) ? response.body : response.body.data || [];
      const normalizedData = data.map((item) => ({
        ...item,
        id: String(item.id),
        item_name: item.item_name || "N/A",
        source_inventory_name: item.source_inventory_name || "N/A",
        company_name: item.company_name || "N/A",
        address: item.address || "N/A",
        purpose: item.purpose || "N/A",
        transporter: item.transporter || "N/A",
        vehicle_number: item.vehicle_number || "N/A",
        expected_date: item.expected_date || "N/A",
        created_at: item.created_at || "N/A",
        updated_at: item.updated_at || "N/A",
        created_by: item.created_by?.name || "N/A",
        updated_by: item.updated_by?.name || "N/A",
        outbound_serials: Array.isArray(item.outbound_serials)
          ? item.outbound_serials.map((s) => s.serial_number).join(", ") || "N/A"
          : "N/A",
        out_serials_count: item.out_serials_count || 0,
        pending_serials_count: item.pending_serials_count || 0,
        returned_serials: Array.isArray(item.returned_serials)
          ? item.returned_serials.map((s) => s.serial_number).join(", ") || "N/A"
          : "N/A",
        returned_serials_count: item.returned_serials_count || 0,
        total_serials: item.total_serials || 0,
        status: item.status || "N/A",
        package_status: item.package_status || "N/A",
        image_path: item.image_path || null, // Added image_path
      }));
      console.log("Normalize Data");
      
      setRgpData(normalizedData);
      setFilteredRgpData(normalizedData);
    } catch (error) {
      console.error("Error fetching RGP data:", error);
      setError(`Failed to fetch RGP data: ${error.message}`);
      Swal.fire({
        title: "Error",
        text: "Failed to load RGP data.",
        icon: "error",
        timer: 1500,
        showConfirmButton: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const applyFilters = () => {
      let filtered = Array.isArray(rgpData) ? rgpData : [];

      if (filters.company_name) {
        filtered = filtered.filter((rgp) =>
          rgp.company_name.toLowerCase().includes(filters.company_name.toLowerCase())
        );
      }

      if (filters.source_inventory_name) {
        filtered = filtered.filter((rgp) =>
          rgp.source_inventory_name === filters.source_inventory_name
        );
      }

      if (filters.status) {
        filtered = filtered.filter((rgp) => rgp.status === filters.status);
      }

      if (filters.package_status) {
        filtered = filtered.filter((rgp) => rgp.package_status === filters.package_status);
      }

      if (filters.startDate) {
        filtered = filtered.filter((rgp) => {
          try {
            return parseISO(rgp.expected_date) >= parseISO(filters.startDate);
          } catch {
            console.warn("Invalid date in record:", rgp);
            return false;
          }
        });
      }

      if (filters.endDate) {
        filtered = filtered.filter((rgp) => {
          try {
            return parseISO(rgp.expected_date) <= parseISO(filters.endDate);
          } catch {
            console.warn("Invalid date in record:", rgp);
            return false;
          }
        });
      }

      setFilteredRgpData(filtered);
      setCurrentPage(1);
    };

    applyFilters();
  }, [filters, rgpData]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const resetFilter = (filterName) => {
    setFilters((prev) => ({ ...prev, [filterName]: "" }));
  };

  const clearFilters = () => {
    setFilters({
      company_name: "",
      source_inventory_name: "",
      status: "",
      package_status: "",
      startDate: "",
      endDate: "",
    });
  };

  const handleSearch = () => {
    console.log("Search applied with filters:", filters);
  };

  const toggleRowExpansion = (id) => {
    const newExpandedRows = new Set(expandedRows);
    if (newExpandedRows.has(id)) {
      newExpandedRows.delete(id);
    } else {
      newExpandedRows.add(id);
    }
    setExpandedRows(newExpandedRows);
  };

  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentRecords = filteredRgpData.slice(indexOfFirstRecord, indexOfLastRecord);
  const totalPages = Math.ceil(filteredRgpData.length / recordsPerPage);

  const paginate = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  const pendingRecords = filteredRgpData.filter((rgp) => rgp.status === "pending");

  const csvHeaders = [
    { label: "S.No", key: "sno", transform: (_, index) => indexOfFirstRecord + index + 1 },
    { label: "Item Name", key: "item_name" },
    { label: "Source Inventory", key: "source_inventory_name" },
    { label: "Company Name", key: "company_name" },
    { label: "Address", key: "address" },
    { label: "Outbound Serials", key: "outbound_serials" },
    { label: "Out Serials Count", key: "out_serials_count" },
    { label: "Pending Serials Count", key: "pending_serials_count" },
    { label: "Returned Serials", key: "returned_serials" },
    { label: "Returned Serials Count", key: "returned_serials_count" },
    { label: "Total Serials", key: "total_serials" },
    { label: "Status", key: "status" },
    { label: "Package Status", key: "package_status" },
    { label: "Expected Return", key: "expected_date" },
    { label: "Purpose", key: "purpose" },
    { label: "Transporter", key: "transporter" },
    { label: "Vehicle Number", key: "vehicle_number" },
    { label: "Image Path", key: "image_path" }, // Added image_path to CSV
    { label: "Created At", key: "created_at", transform: (value) => (value !== "N/A" ? format(parseISO(value), "MMM dd, yyyy HH:mm") : "N/A") },
    { label: "Created By", key: "created_by" },
    { label: "Updated At", key: "updated_at", transform: (value) => (value !== "N/A" ? format(parseISO(value), "MMM dd, yyyy HH:mm") : "N/A") },
    { label: "Updated By", key: "updated_by" },
  ];

  const formatRGPDetails = (rgp) => {
    try {
      const createdAt = rgp.created_at !== "N/A" ? format(parseISO(rgp.created_at), "MMM dd, yyyy HH:mm") : "N/A";
      const expectedDate = rgp.expected_date !== "N/A" ? format(parseISO(rgp.expected_date), "MMM dd, yyyy") : "N/A";
      return `${rgp.item_name} | ${rgp.company_name} | Expected Return: ${expectedDate} | Created: ${createdAt}`;
    } catch (err) {
      console.warn("Invalid date in record:", rgp, err);
      return "N/A";
    }
  };

  const handleExportClick = () => {
    setShowExportPrompt(true);
  };

  const handleExportSelection = (type) => {
    setShowExportPrompt(false);
    if (type === "all") {
      document.getElementById("export-all-csv").click();
    } else if (type === "pending") {
      document.getElementById("export-pending-csv").click();
    }
  };

  const handleImageError = (e) => {
    e.target.style.display = "none"; // Hide broken image
    e.target.nextSibling.style.display = "block"; // Show fallback text
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <div
        className={`fixed inset-y-0 left-0 w-56 transform ${
          sidebarCollapsed ? "-translate-x-full" : "translate-x-0"
        } md:relative md:translate-x-0 transition-transform duration-300 ease-in-out z-30 bg-gray-100 shadow-md`}
      >
        <Sidebar />
      </div>
      <div
        className={`flex-1 w-full flex flex-col transition-all duration-300 ${
          sidebarCollapsed ? "md:ml-0" : "md:ml-20"
        }`}
      >
        <Navbar toggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <div className="p-3 sm:p-4 md:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-3 mt-16">
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-2 md:mb-0">Returnable Gate Pass Report</h1>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <select
                  value={recordsPerPage}
                  onChange={(e) => setRecordsPerPage(parseInt(e.target.value))}
                  className="py-1 pl-2 pr-8 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="50">50 per page</option>
                  <option value="100">100 per page</option>
                  <option value="250">250 per page</option>
                  <option value="500">500 per page</option>
                </select>
              </div>
              <button
                onClick={handleExportClick}
                disabled={filteredRgpData.length === 0}
                className={`flex items-center px-2 py-1 rounded-md text-xs transition-colors z-10 ${
                  filteredRgpData.length === 0
                    ? "bg-gray-400 text-white cursor-not-allowed"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                <FiDownload className="mr-1 w-3 h-3" /> Export CSV
              </button>
              <CSVLink
                id="export-all-csv"
                data={filteredRgpData}
                headers={csvHeaders}
                filename="rgp_report_all.csv"
                className="hidden"
              />
              <CSVLink
                id="export-pending-csv"
                data={pendingRecords}
                headers={csvHeaders}
                filename="rgp_report_pending.csv"
                className="hidden"
              />
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center bg-white text-gray-700 px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50 transition-colors text-xs"
              >
                <FiFilter className="mr-1 w-3 h-3" /> {showFilters ? "Hide Filters" : "Show Filters"}
                {showFilters ? <FiChevronUp className="ml-1 w-3 h-3" /> : <FiChevronDown className="ml-1 w-3 h-3" />}
              </button>
            </div>
          </div>

          {showExportPrompt && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-3 rounded-md shadow-lg max-w-sm w-full">
                <h2 className="text-sm font-semibold mb-2">Select Export Option</h2>
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleExportSelection("all")}
                    className={`flex-1 px-2 py-1 rounded-md text-xs ${
                      filteredRgpData.length === 0
                        ? "bg-gray-400 text-white cursor-not-allowed"
                        : "bg-blue-600 text-white hover:bg-blue-700"
                    }`}
                    disabled={filteredRgpData.length === 0}
                  >
                    Export All Data
                  </button>
                  <button
                    onClick={() => handleExportSelection("pending")}
                    className={`flex-1 px-2 py-1 rounded-md text-xs ${
                      pendingRecords.length === 0
                        ? "bg-gray-400 text-white cursor-not-allowed"
                        : "bg-green-600 text-white hover:bg-green-700"
                    }`}
                    disabled={pendingRecords.length === 0}
                  >
                    Export Pending Only
                  </button>
                </div>
                <button
                  onClick={() => setShowExportPrompt(false)}
                  className="mt-2 w-full px-2 py-1 rounded-md text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {showFilters && (
            <div className="mb-3 p-2 bg-white rounded-md shadow-sm border border-gray-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mb-2">
                <div className="relative">
                  <input
                    type="text"
                    name="company_name"
                    placeholder="Filter by Company Name"
                    value={filters.company_name}
                    onChange={handleFilterChange}
                    className="pl-2 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.company_name && (
                    <button
                      onClick={() => resetFilter("company_name")}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <select
                    name="source_inventory_name"
                    value={filters.source_inventory_name}
                    onChange={handleFilterChange}
                    className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Inventories</option>
                    {sourceInventories.map((inventory) => (
                      <option key={inventory} value={inventory}>
                        {inventory}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <select
                    name="status"
                    value={filters.status}
                    onChange={handleFilterChange}
                    className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Statuses</option>
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                <div className="relative">
                  <select
                    name="package_status"
                    value={filters.package_status}
                    onChange={handleFilterChange}
                    className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Package Statuses</option>
                    {packageStatuses.map((pkgStatus) => (
                      <option key={pkgStatus} value={pkgStatus}>
                        {pkgStatus}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="date"
                    name="startDate"
                    placeholder="Start Date"
                    value={filters.startDate}
                    onChange={handleFilterChange}
                    className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.startDate && (
                    <button
                      onClick={() => resetFilter("startDate")}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="date"
                    name="endDate"
                    placeholder="End Date"
                    value={filters.endDate}
                    onChange={handleFilterChange}
                    className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.endDate && (
                    <button
                      onClick={() => resetFilter("endDate")}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-2 flex justify-end space-x-2">
                <button
                  onClick={handleSearch}
                  className="flex items-center bg-blue-600 text-white px-2 py-1 rounded-md hover:bg-blue-700 transition-colors text-xs"
                >
                  <FiSearch className="mr-1 w-3 h-3" /> Search
                </button>
                <button
                  onClick={clearFilters}
                  className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mb-3">
            <div className="bg-white p-2 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Total Records</p>
              <p className="text-base font-semibold">{filteredRgpData.length}</p>
            </div>
            <div className="bg-white p-2 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Pending Records</p>
              <p className="text-base font-semibold text-red-600">{pendingRecords.length}</p>
            </div>
            <div className="bg-white p-2 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Success Records</p>
              <p className="text-base font-semibold text-green-600">
                {filteredRgpData.filter((rgp) => rgp.status === "success").length}
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="bg-white rounded-md shadow-sm p-4 text-center">
              <p className="text-gray-600 text-xs">Loading RGP records...</p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-md shadow-sm p-4 text-center">
              <p className="text-red-500 text-xs">{error}</p>
              <button
                onClick={fetchRGPData}
                className="mt-2 text-blue-600 hover:text-blue-800 text-xs"
              >
                Retry
              </button>
            </div>
          ) : filteredRgpData.length === 0 ? (
            <div className="bg-white rounded-md shadow-sm p-4 text-center">
              <p className="text-gray-600 text-xs">No records found</p>
              {Object.values(filters).some((value) => value) && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-blue-600 hover:text-blue-800 text-xs"
                >
                  Clear filters to see all records
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-md shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto max-h-[450px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <th className="px-2 py-1">S.No</th>
                      <th className="px-2 py-1">Item</th>
                      <th className="px-2 py-1">Details</th>
                      <th className="px-2 py-1">Serials</th>
                      <th className="px-2 py-1">Status</th>
                      <th className="px-2 py-1">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((rgp, index) => (
                      <React.Fragment key={rgp.id}>
                        <tr
                          className={`hover:bg-gray-50 ${
                            rgp.status === "pending"
                              ? "bg-red-50"
                              : rgp.status === "success"
                              ? "bg-green-50"
                              : ""
                          }`}
                        >
                          <td className="px-2 py-1 whitespace-nowrap text-xs text-gray-900">
                            {indexOfFirstRecord + index + 1}
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap text-xs text-gray-900">
                            {rgp.item_name}
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-6 w-6 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-800 font-medium text-xs">
                                  {rgp.company_name.charAt(0)}
                                </span>
                              </div>
                              <div className="ml-2">
                                <div className="text-xs font-medium text-gray-900">{rgp.company_name}</div>
                                <div className="text-xs text-gray-500">{formatRGPDetails(rgp)}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap text-xs text-gray-500">
                            <div>Out: {rgp.out_serials_count}</div>
                            <div>Pending: {rgp.pending_serials_count}</div>
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap text-xs text-gray-500">
                            <div>{rgp.status}</div>
                            <div className="text-xs">{rgp.package_status}</div>
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap text-xs font-medium">
                            <button
                              onClick={() => toggleRowExpansion(rgp.id)}
                              className="text-blue-600 hover:text-blue-900 text-xs"
                            >
                              {expandedRows.has(rgp.id) ? "Hide Details" : "View Details"}
                            </button>
                          </td>
                        </tr>
                        {expandedRows.has(rgp.id) && (
                          <tr>
                            <td colSpan="6" className="px-2 py-2 bg-gray-50">
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                                <div>
                                  <span className="font-medium">Item Name:</span> {rgp.item_name}
                                </div>
                                <div>
                                  <span className="font-medium">Source Inventory:</span>{" "}
                                  {rgp.source_inventory_name}
                                </div>
                                <div>
                                  <span className="font-medium">Address:</span> {rgp.address}
                                </div>
                                <div>
                                  <span className="font-medium">Purpose:</span> {rgp.purpose}
                                </div>
                                <div>
                                  <span className="font-medium">Transporter:</span> {rgp.transporter}
                                </div>
                                <div>
                                  <span className="font-medium">Vehicle Number:</span>{" "}
                                  {rgp.vehicle_number}
                                </div>
                                <div>
                                  <span className="font-medium">Outbound Serials:</span>{" "}
                                  {rgp.outbound_serials}
                                </div>
                                <div>
                                  <span className="font-medium">Returned Serials:</span>{" "}
                                  {rgp.returned_serials}
                                </div>
                                <div>
                                  <span className="font-medium">Total Serials:</span> {rgp.total_serials}
                                </div>
                                <div>
                                  <span className="font-medium">Created By:</span> {rgp.created_by}
                                </div>
                                <div>
                                  <span className="font-medium">Updated By:</span> {rgp.updated_by}
                                </div>
                                <div>
                                  <span className="font-medium">Created At:</span>{" "}
                                  {rgp.created_at !== "N/A"
                                    ? format(parseISO(rgp.created_at), "MMM dd, yyyy HH:mm")
                                    : "N/A"}
                                </div>
                                <div>
                                  <span className="font-medium">Updated At:</span>{" "}
                                  {rgp.updated_at !== "N/A"
                                    ? format(parseISO(rgp.updated_at), "MMM dd, yyyy HH:mm")
                                    : "N/A"}
                                </div>
                                <div className="col-span-2 sm:col-span-3 md:col-span-4">
                                  <span className="font-medium">Image:</span>{" "}
                                  {rgp.image_path ? (
                                    <div className="mt-1">
                                      <img
                                        src={rgp.image_path}
                                        alt="RGP Image"
                                        className="max-w-[150px] max-h-32 rounded-md border border-gray-300 dark:border-gray-600 object-contain"
                                        onError={handleImageError}
                                      />
                                      <p className="text-xs text-gray-500 mt-1 hidden">No image available</p>
                                    </div>
                                  ) : (
                                    <p className="text-xs text-gray-500 mt-1">No image available</p>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white px-2 py-1 flex items-center justify-between border-t border-gray-200 sm:px-3">
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-gray-700">
                      Showing <span className="font-medium">{indexOfFirstRecord + 1}</span> to{" "}
                      <span className="font-medium">
                        {indexOfLastRecord > filteredRgpData.length
                          ? filteredRgpData.length
                          : indexOfLastRecord}
                      </span>{" "}
                      of <span className="font-medium">{filteredRgpData.length}</span> results
                    </p>
                  </div>
                  <div>
                    <nav
                      className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px"
                      aria-label="Pagination"
                    >
                      <button
                        onClick={() => paginate(currentPage > 1 ? currentPage - 1 : 1)}
                        disabled={currentPage === 1}
                        className={`relative inline-flex items-center px-2 py-1 rounded-l-md border border-gray-300 bg-white text-xs font-medium ${
                          currentPage === 1 ? "text-gray-300" : "text-gray-500 hover:bg-gray-50"
                        }`}
                      >
                        <span className="sr-only">Previous</span>
                        <FiChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(
                          (page) =>
                            page === 1 ||
                            page === totalPages ||
                            (page >= currentPage - 1 && page <= currentPage + 1)
                        )
                        .map((pageNumber, index, array) => {
                          const showEllipsis = index > 0 && pageNumber - array[index - 1] > 1;
                          return (
                            <React.Fragment key={pageNumber}>
                              {showEllipsis && (
                                <span className="relative inline-flex items-center px-2 py-1 border border-gray-300 bg-white text-xs font-medium text-gray-700">
                                  ...
                                </span>
                              )}
                              <button
                                onClick={() => paginate(pageNumber)}
                                className={`relative inline-flex items-center px-2 py-1 border text-xs font-medium ${
                                  currentPage === pageNumber
                                    ? "z-10 bg-blue-50 border-blue-500 text-blue-600"
                                    : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                                }`}
                              >
                                {pageNumber}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      <button
                        onClick={() => paginate(currentPage < totalPages ? currentPage + 1 : totalPages)}
                        disabled={currentPage === totalPages}
                        className={`relative inline-flex items-center px-2 py-1 rounded-r-md border border-gray-300 bg-white text-xs font-medium ${
                          currentPage === totalPages ? "text-gray-300" : "text-gray-500 hover:bg-gray-50"
                        }`}
                      >
                        <span className="sr-only">Next</span>
                        <FiChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RGPReport;