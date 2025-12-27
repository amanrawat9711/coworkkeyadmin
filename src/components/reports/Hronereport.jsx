import React, { useState, useEffect } from 'react';
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { getApiAttendanceRecords } from '../../api';
import { format, parseISO, isSunday } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiMapPin, FiSearch } from 'react-icons/fi';

const HRoneReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [filters, setFilters] = useState({
    name: '',
    personnelId: '',
    startDate: '',
    endDate: '',
    department: '',
    designation: '',
    branch: ''
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(100);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [showExportPrompt, setShowExportPrompt] = useState(false);

  // Get unique values for filter dropdowns
  const departments = [...new Set(records.map(item => item.department))].filter(Boolean);
  const designations = [...new Set(records.map(item => item.designation))].filter(Boolean);
  const branches = [...new Set(records.map(item => item.branch))].filter(Boolean);

  // Preprocess records to combine IN and OUT events
  const preprocessRecords = (rawRecords) => {
    const groupedRecords = {};

    rawRecords.forEach(record => {
      if (!record.personnel_id || !record.concat_key || !record.event_point) {
        console.warn('Skipping invalid record:', record);
        return;
      }

      try {
        // Extract date from concat_key (e.g., "2025-07-19 10:00:00|1141|IN" -> "2025-07-19")
        const timestamp = record.concat_key.split('|')[0];
        const date = format(parseISO(timestamp), 'yyyy-MM-dd');
        const key = `${record.personnel_id}_${date}`;
        const eventTime = parseISO(timestamp).getTime();

        if (!groupedRecords[key]) {
          groupedRecords[key] = {
            id: key,
            personnel_id: record.personnel_id,
            full_name: record.full_name || 'Unknown',
            first_name: record.first_name || '',
            last_name: record.last_name || '',
            date: date,
            in_time: null,
            out_time: null,
            in_time_ms: null,
            out_time_ms: null,
            working_hours: record.working_hours || '0',
            break_hours: record.break_hours || '0',
            total_office_hours: record.total_office_hours || '0',
            department: record.department || '',
            designation: record.designation || '',
            branch: record.branch || '',
            status: record.status || '',
            shift_code: record.shift_code || '',
            shift_timings: record.shift_timings || '',
            reporting_manager: record.reporting_manager || '',
            employment_status: record.employment_status || '',
            date_of_joining: record.date_of_joining || '',
            cost_centre: record.cost_centre || ''
          };
        }

        // Update IN or OUT time based on earliest IN and latest OUT
        if (record.event_point === 'IN') {
          if (!groupedRecords[key].in_time_ms || eventTime < groupedRecords[key].in_time_ms) {
            groupedRecords[key].in_time = timestamp;
            groupedRecords[key].in_time_ms = eventTime;
          }
        } else if (record.event_point === 'OUT') {
          if (!groupedRecords[key].out_time_ms || eventTime > groupedRecords[key].out_time_ms) {
            groupedRecords[key].out_time = timestamp;
            groupedRecords[key].out_time_ms = eventTime;
          }
        }
      } catch (err) {
        console.warn('Error processing record:', record, err);
      }
    });

    // Remove temporary millisecond fields and return processed records
    const processedRecords = Object.values(groupedRecords).map(record => {
      const { in_time_ms, out_time_ms, ...rest } = record;
      return rest;
    });

    console.log('Processed Records:', processedRecords);
    return processedRecords;
  };

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        setLoading(true);
        const response = await getApiAttendanceRecords();
        console.log('API Response:', response);
        const recordsArray = response?.body?.data && Array.isArray(response.body.data) ? response.body.data : [];
        console.log('Records Array:', recordsArray);
        const processedRecords = preprocessRecords(recordsArray);
        setRecords(processedRecords);
        setFilteredRecords(processedRecords);
      } catch (err) {
        console.error('Fetch Error:', err);
        setError('Failed to fetch attendance records');
        setFilteredRecords([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRecords();
  }, []);

  useEffect(() => {
    const applyFilters = () => {
      let filtered = Array.isArray(records) ? records : [];

      if (filters.name) {
        filtered = filtered.filter(record =>
          record.full_name?.toLowerCase().includes(filters.name.toLowerCase())
        );
      }

      if (filters.personnelId) {
        filtered = filtered.filter(record => {
          const personnelIdStr = record.personnel_id?.toString() || '';
          return personnelIdStr.includes(filters.personnelId);
        });
      }

      if (filters.startDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.date) >= parseISO(filters.startDate);
          } catch {
            console.warn('Invalid date in record:', record);
            return false;
          }
        });
      }

      if (filters.endDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.date) <= parseISO(filters.endDate);
          } catch {
            console.warn('Invalid date in record:', record);
            return false;
          }
        });
      }

      if (filters.department) {
        filtered = filtered.filter(record =>
          record.department === filters.department
        );
      }

      if (filters.designation) {
        filtered = filtered.filter(record =>
          record.designation === filters.designation
        );
      }

      if (filters.branch) {
        filtered = filtered.filter(record =>
          record.branch === filters.branch
        );
      }

      setFilteredRecords(filtered);
      setCurrentPage(1);
      console.log('Filtered Records:', filtered);
      console.log('Sunday Records:', filtered.filter(record => {
        try {
          return isSunday(parseISO(record.date));
        } catch {
          console.warn('Invalid date for Sunday check:', record);
          return false;
        }
      }));
    };

    applyFilters();
  }, [filters, records]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const resetFilter = (filterName) => {
    setFilters(prev => ({ ...prev, [filterName]: '' }));
  };

  const clearFilters = () => {
    setFilters({
      name: '',
      personnelId: '',
      startDate: '',
      endDate: '',
      department: '',
      designation: '',
      branch: ''
    });
  };

  const handleSearch = () => {
    console.log('Search applied with filters:', filters);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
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

  // Pagination logic
  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentRecords = filteredRecords.slice(indexOfFirstRecord, indexOfLastRecord);
  const totalPages = Math.ceil(filteredRecords.length / recordsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  const csvHeaders = [
    { label: 'S.No', key: 'sno', transform: (_, index) => indexOfFirstRecord + index + 1 },
    { label: 'Personnel ID', key: 'personnel_id' },
    { label: 'Full Name', key: 'full_name' },
    { label: 'Date', key: 'date' },
    { label: 'IN Time', key: 'in_time', transform: (value) => value ? format(parseISO(value), 'HH:mm') : 'N/A' },
    { label: 'OUT Time', key: 'out_time', transform: (value) => value ? format(parseISO(value), 'HH:mm') : 'N/A' },
    { label: 'Working Hours', key: 'working_hours' },
    { label: 'Break Hours', key: 'break_hours' },
    { label: 'Total Office Hours', key: 'total_office_hours' },
    { label: 'Department', key: 'department' },
    { label: 'Designation', key: 'designation' },
    { label: 'Branch', key: 'branch' },
    { label: 'Status', key: 'status' }
  ];

  // Filter for Sunday records
  const sundayRecords = filteredRecords.filter(record => {
    try {
      return isSunday(parseISO(record.date));
    } catch {
      console.warn('Invalid date for Sunday check:', record);
      return false;
    }
  });

  // Format date for display
  const formatDisplayDate = (date) => {
    try {
      return format(parseISO(date), 'MMM dd, yyyy');
    } catch (err) {
      console.warn('Invalid date in record:', date, err);
      return 'N/A';
    }
  };

  // Format time for display
  const formatDisplayTime = (timestamp) => {
    try {
      return format(parseISO(timestamp), 'HH:mm');
    } catch (err) {
      console.warn('Invalid time in record:', timestamp, err);
      return 'N/A';
    }
  };

  // Check if the record has IN time at 10:00 and OUT time at 18:00
  const isHighlightedRow = (record) => {
    try {
      const inTime = record.in_time ? format(parseISO(record.in_time), 'HH:mm') : null;
      const outTime = record.out_time ? format(parseISO(record.out_time), 'HH:mm') : null;
      return inTime === '10:00' && outTime === '18:00';
    } catch (err) {
      console.warn('Error checking times for highlight:', record, err);
      return false;
    }
  };

  // Handle export button click
  const handleExportClick = () => {
    setShowExportPrompt(true);
  };

  // Export data based on user selection
  const handleExportSelection = (type) => {
    setShowExportPrompt(false);
    if (type === 'all') {
      document.getElementById('export-all-csv').click();
    } else if (type === 'sundays') {
      document.getElementById('export-sundays-csv').click();
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <div className={`fixed inset-y-0 left-0 w-56 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 transition-transform duration-300 ease-in-out z-30 bg-gray-100 shadow-md`}>
        <Sidebar />
      </div>
      <div className={`flex-1 w-full flex flex-col transition-all duration-300 ${isSidebarOpen ? 'md:ml-20' : 'md:ml-0'}`}>
        <Navbar toggleSidebar={toggleSidebar} />
        <div className="p-3 sm:p-4 md:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 mt-16">
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-3 md:mb-0">HRone Attendance Report</h1>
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
                disabled={filteredRecords.length === 0}
                className={`flex items-center px-2 py-1 rounded-md text-xs transition-colors z-10 ${
                  filteredRecords.length === 0
                    ? 'bg-gray-400 text-white cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                <FiDownload className="mr-1 w-3 h-3" /> Export CSV
              </button>
              <CSVLink
                id="export-all-csv"
                data={filteredRecords}
                headers={csvHeaders}
                filename="hrone_attendance_all.csv"
                className="hidden"
              />
              <CSVLink
                id="export-sundays-csv"
                data={sundayRecords}
                headers={csvHeaders}
                filename="hrone_attendance_sundays.csv"
                className="hidden"
              />
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center bg-white text-gray-700 px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50 transition-colors text-xs"
              >
                <FiFilter className="mr-1 w-3 h-3" /> {showFilters ? 'Hide Filters' : 'Show Filters'}
                {showFilters ? <FiChevronUp className="ml-1 w-3 h-3" /> : <FiChevronDown className="ml-1 w-3 h-3" />}
              </button>
            </div>
          </div>

          {/* Export Prompt Modal */}
          {showExportPrompt && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-4 rounded-md shadow-lg max-w-sm w-full">
                <h2 className="text-base font-semibold mb-3">Select Export Option</h2>
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleExportSelection('all')}
                    className={`flex-1 px-2 py-1 rounded-md text-xs ${
                      filteredRecords.length === 0
                        ? 'bg-gray-400 text-white cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                    disabled={filteredRecords.length === 0}
                  >
                    Export All Data
                  </button>
                  <button
                    onClick={() => handleExportSelection('sundays')}
                    className={`flex-1 px-2 py-1 rounded-md text-xs ${
                      sundayRecords.length === 0
                        ? 'bg-gray-400 text-white cursor-not-allowed'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    }`}
                    disabled={sundayRecords.length === 0}
                  >
                    Export Sundays Only
                  </button>
                </div>
                <button
                  onClick={() => setShowExportPrompt(false)}
                  className="mt-3 w-full px-2 py-1 rounded-md text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Filters Panel */}
          {showFilters && (
            <div className="mb-4 p-3 bg-white rounded-md shadow-sm border border-gray-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mb-3">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiUser className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="name"
                    placeholder="Filter by Name"
                    value={filters.name}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.name && (
                    <button
                      onClick={() => resetFilter('name')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiHash className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="personnelId"
                    placeholder="Filter by Personnel ID"
                    value={filters.personnelId}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.personnelId && (
                    <button
                      onClick={() => resetFilter('personnelId')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiMapPin className="text-gray-400 w-3 h-3" />
                  </div>
                  <select
                    name="branch"
                    value={filters.branch}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Branches</option>
                    {branches.map(branch => (
                      <option key={branch} value={branch}>{branch}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                <select
                  name="department"
                  value={filters.department}
                  onChange={handleFilterChange}
                  className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  <option value="">All Departments</option>
                  {departments.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
                <select
                  name="designation"
                  value={filters.designation}
                  onChange={handleFilterChange}
                  className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  <option value="">All Designations</option>
                  {designations.map(designation => (
                    <option key={designation} value={designation}>{designation}</option>
                  ))}
                </select>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiCalendar className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="date"
                    name="startDate"
                    placeholder="Start Date"
                    value={filters.startDate}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.startDate && (
                    <button
                      onClick={() => resetFilter('startDate')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiCalendar className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="date"
                    name="endDate"
                    placeholder="End Date"
                    value={filters.endDate}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.endDate && (
                    <button
                      onClick={() => resetFilter('endDate')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-3 flex justify-end space-x-2">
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

          {/* Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Total Records</p>
              <p className="text-base font-semibold">{filteredRecords.length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Sundays Worked</p>
              <p className="text-base font-semibold text-red-600">{sundayRecords.length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Current Page</p>
              <p className="text-base font-semibold">{currentPage} of {totalPages}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Records Per Page</p>
              <p className="text-base font-semibold">{recordsPerPage}</p>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">Loading attendance records...</p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-red-500 text-sm">{error}</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">No records found</p>
              {Object.values(filters).some(value => value) && (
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
              <div className="overflow-x-auto max-h-[500px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <th className="px-3 py-2">S.No</th>
                      <th className="px-3 py-2">Personnel</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">IN Time</th>
                      <th className="px-3 py-2">OUT Time</th>
                      <th className="px-3 py-2">Hours</th>
                      <th className="px-3 py-2">Department</th>
                      <th className="px-3 py-2">Designation</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((record, index) => {
                      const isSundayRow = isSunday(parseISO(record.date));
                      const isHighlighted = isHighlightedRow(record);
                      return (
                        <React.Fragment key={record.id}>
                          <tr className={`hover:bg-gray-50 ${isSundayRow ? 'bg-red-50' : ''} ${isHighlighted ? 'bg-yellow-100' : ''}`}>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                              {indexOfFirstRecord + index + 1}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="flex items-center">
                                <div className="flex-shrink-0 h-7 w-7 bg-blue-100 rounded-full flex items-center justify-center">
                                  <span className="text-blue-800 font-medium text-xs">
                                    {record.first_name?.charAt(0) || ''}{record.last_name?.charAt(0) || ''}
                                  </span>
                                </div>
                                <div className="ml-2">
                                  <div className="text-xs font-medium text-gray-900">{record.full_name}</div>
                                  <div className="text-xs text-gray-500">ID: {record.personnel_id}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                              {formatDisplayDate(record.date)}
                              {isSundayRow && (
                                <span className="text-xs text-red-600 font-medium ml-2">(Sunday)</span>
                              )}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {formatDisplayTime(record.in_time)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {formatDisplayTime(record.out_time)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              <div>Work: {record.working_hours || '0'}</div>
                              <div>Break: {record.break_hours || '0'}</div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {record.department}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {record.designation}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs font-medium">
                              <button
                                onClick={() => toggleRowExpansion(record.id)}
                                className="text-blue-600 hover:text-blue-900 text-xs"
                              >
                                {expandedRows.has(record.id) ? 'Hide Details' : 'View Details'}
                              </button>
                            </td>
                          </tr>
                          {expandedRows.has(record.id) && (
                            <tr>
                              <td colSpan="9" className="px-3 py-3 bg-gray-50">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                                  <div>
                                    <span className="font-medium">Shift:</span> {record.shift_code} ({record.shift_timings})
                                  </div>
                                  <div>
                                    <span className="font-medium">Manager:</span> {record.reporting_manager}
                                  </div>
                                  <div>
                                    <span className="font-medium">Branch:</span> {record.branch}
                                  </div>
                                  <div>
                                    <span className="font-medium">Status:</span> {record.employment_status}
                                  </div>
                                  <div>
                                    <span className="font-medium">Joined:</span> {record.date_of_joining ? format(parseISO(record.date_of_joining), 'MMM dd, yyyy') : 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Cost Center:</span> {record.cost_centre}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="bg-white px-3 py-2 flex items-center justify-between border-t border-gray-200 sm:px-4">
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-gray-700">
                      Showing <span className="font-medium">{indexOfFirstRecord + 1}</span> to{' '}
                      <span className="font-medium">
                        {indexOfLastRecord > filteredRecords.length ? filteredRecords.length : indexOfLastRecord}
                      </span> of{' '}
                      <span className="font-medium">{filteredRecords.length}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={() => paginate(currentPage > 1 ? currentPage - 1 : 1)}
                        disabled={currentPage === 1}
                        className={`relative inline-flex items-center px-2 py-1 rounded-l-md border border-gray-300 bg-white text-xs font-medium ${
                          currentPage === 1 ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <span className="sr-only">Previous</span>
                        <FiChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page => 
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
                                    ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                    : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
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
                          currentPage === totalPages ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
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

export default HRoneReport;