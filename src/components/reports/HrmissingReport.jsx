import React, { useState, useEffect } from 'react';
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { getMergedAttendanceReport, searchEmployees } from '../../api';
import { format, parseISO, isSunday, differenceInMinutes } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiSearch } from 'react-icons/fi';

const HrmissingReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const today = format(new Date(), 'yyyy-MM-dd');
  const [filters, setFilters] = useState({
    name: '',
    personnelId: '',
    startDate: today,
    endDate: today,
    status: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(100);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [showExportPrompt, setShowExportPrompt] = useState(false);
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Process records to add calculated fields like in_time, out_time, working_hours
  const processRecords = (rawRecords) => {
    return rawRecords.map(record => {
      const first_check_in = record.in_time || record.csv_data?.first_check_in || record.api_data?.first_check_in;
      const last_check_out = record.out_time || record.csv_data?.last_check_out || record.api_data?.last_check_out;
      let working_hours = '0';
      if (first_check_in && last_check_out) {
        try {
          const inTime = parseISO(first_check_in);
          const outTime = parseISO(last_check_out);
          const minutes = differenceInMinutes(outTime, inTime);
          const hours = Math.floor(minutes / 60);
          const mins = minutes % 60;
          working_hours = `${hours}:${mins < 10 ? '0' + mins : mins}`;
        } catch (err) {
          console.warn('Error calculating working hours:', record, err);
        }
      }
      return {
        ...record,
        in_time: first_check_in,
        out_time: last_check_out,
        working_hours,
        break_hours: '0',
        total_office_hours: working_hours,
        full_name: record.full_name || 'Unknown',
        final_status: record.final_status || (first_check_in && last_check_out ? 'Correct' : 'Mismatch')
      };
    });
  };

  // Fetch records from API
  const fetchRecords = async () => {
    if (!filters.startDate || !filters.endDate) {
      setError('Please provide both start date and end date.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const response = await getMergedAttendanceReport(
        filters.startDate,
        filters.endDate,
        filters.personnelId || null
      );
      console.log('API Response:', response);

      let allRecords = [];

      // Extract data from response.body
      const data = response && response.body ? response.body : response;

      // Handle the case where data has merged_records and missing_records
      if (data && typeof data === 'object' && (data.merged_records || data.missing_records)) {
        allRecords = [
          ...(Array.isArray(data.merged_records) ? data.merged_records : []),
          ...(Array.isArray(data.missing_records) ? data.missing_records.map(missing => ({
            personnel_id: missing.personnel_id,
            date: missing.date,
            in_time: missing.event_point === 'IN' ? missing.record?.date_time : (missing.in_time || null),
            out_time: missing.event_point === 'OUT' ? missing.record?.date_time : (missing.out_time || null),
            source: missing.source,
            full_name: missing.full_name || missing.record?.full_name || 'Unknown',
            final_status: 'Mismatch',
            remarks: `Missing ${missing.event_point || 'data'}`
          })) : [])
        ];
      } else if (Array.isArray(data)) {
        // Handle the case where data is an array
        allRecords = data;
      } else {
        // Handle unexpected response types
        console.warn('Unexpected response format:', data);
        allRecords = [];
      }

      const processedRecords = processRecords(allRecords);
      setRecords(processedRecords);
      setFilteredRecords(processedRecords);
    } catch (err) {
      console.error('Fetch Error:', err);
      setError(err.message || 'Failed to fetch attendance records');
      setFilteredRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch name suggestions
  const fetchNameSuggestions = async (query) => {
    try {
      const response = await searchEmployees(query);
      const data = response.body || response || [];
      setNameSuggestions(
        Array.isArray(data)
          ? data.map(emp => ({
              name: emp.full_name || 'Unknown',
              id: emp.personnel_id
            }))
          : []
      );
    } catch (err) {
      console.error('Error fetching name suggestions:', err);
      setNameSuggestions([]);
    }
  };

  // Debounce search for suggestions
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.length > 0) {
        fetchNameSuggestions(searchQuery);
      } else {
        setNameSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Apply client-side filters (name, status)
  useEffect(() => {
    const applyFilters = () => {
      let filtered = [...records];

      if (filters.name) {
        filtered = filtered.filter(record =>
          record.full_name?.toLowerCase().includes(filters.name.toLowerCase())
        );
      }

      if (filters.status) {
        filtered = filtered.filter(record =>
          record.final_status === filters.status
        );
      }

      setFilteredRecords(filtered);
      setCurrentPage(1);
    };

    applyFilters();
  }, [filters.name, filters.status, records]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    if (name === 'name') {
      setSearchQuery(value);
      setFilters(prev => ({ ...prev, [name]: value, personnelId: '' }));
    } else {
      setFilters(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSuggestionClick = (sug) => {
    setFilters(prev => ({ ...prev, name: sug.name, personnelId: sug.id }));
    setNameSuggestions([]);
    setSearchQuery('');
  };

  const resetFilter = (filterName) => {
    setFilters(prev => ({ ...prev, [filterName]: '' }));
    if (filterName === 'name') {
      setNameSuggestions([]);
      setSearchQuery('');
    }
  };

  const clearFilters = () => {
    setFilters({
      name: '',
      personnelId: '',
      startDate: today,
      endDate: today,
      status: ''
    });
    setNameSuggestions([]);
    setSearchQuery('');
    setFilteredRecords(records); // Reset to all records
  };

  const handleSearch = () => {
    fetchRecords(); // Fetch data based on startDate, endDate, and personnelId
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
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
    { label: 'Final Status', key: 'final_status' },
    { label: 'Remarks', key: 'remarks' }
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

  // Filter for missing records (Mismatch = incomplete/missing check-in/out)
  const missingRecords = filteredRecords.filter(record => record.final_status === 'Mismatch');

  // Format date and time for display
  const formatDateTime = (record) => {
    try {
      const date = format(parseISO(record.date), 'MMM dd, yyyy');
      const inTime = record.in_time ? format(parseISO(record.in_time), 'HH:mm') : 'N/A';
      const outTime = record.out_time ? format(parseISO(record.out_time), 'HH:mm') : 'N/A';
      return `${date} | IN: ${inTime} | OUT: ${outTime}`;
    } catch (err) {
      console.warn('Invalid date or time in record:', record, err);
      return 'N/A';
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
    } else if (type === 'missing') {
      document.getElementById('export-missing-csv').click();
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
              <CSVLink
                id="export-missing-csv"
                data={missingRecords}
                headers={csvHeaders}
                filename="hrone_attendance_missing.csv"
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
                  <button
                    onClick={() => handleExportSelection('missing')}
                    className={`flex-1 px-2 py-1 rounded-md text-xs ${
                      missingRecords.length === 0
                        ? 'bg-gray-400 text-white cursor-not-allowed'
                        : 'bg-purple-600 text-white hover:bg-purple-700'
                    }`}
                    disabled={missingRecords.length === 0}
                  >
                    Export Missing Data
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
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
                  {nameSuggestions.length > 0 && (
                    <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto mt-1">
                      {nameSuggestions.map((sug, index) => (
                        <li
                          key={index}
                          onClick={() => handleSuggestionClick(sug)}
                          className="px-3 py-1 text-xs hover:bg-gray-100 cursor-pointer"
                        >
                          {sug.name} (ID: {sug.id})
                        </li>
                      ))}
                    </ul>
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
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                <select
                  name="status"
                  value={filters.status}
                  onChange={handleFilterChange}
                  className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="Correct">Correct</option>
                  <option value="Mismatch">Mismatch</option>
                  <option value="CSV Only">CSV Only</option>
                  <option value="API Only">API Only</option>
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
                    required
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
                    required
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
                  disabled={!filters.startDate || !filters.endDate}
                  className={`flex items-center px-2 py-1 rounded-md text-xs transition-colors ${
                    !filters.startDate || !filters.endDate
                      ? 'bg-gray-400 text-white cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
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
                      <th className="px-3 py-2">Date & Time</th>
                      <th className="px-3 py-2">Hours</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((record, index) => {
                      const isSundayRow = isSunday(parseISO(record.date));
                      return (
                        <tr key={`${record.personnel_id}-${record.date}-${index}`} className={`hover:bg-gray-50 ${isSundayRow ? 'bg-red-50' : ''}`}>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                            {indexOfFirstRecord + index + 1}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-7 w-7 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-800 font-medium text-xs">
                                  {record.full_name?.split(' ')?.[0]?.charAt(0) || ''}{record.full_name?.split(' ')?.[1]?.charAt(0) || ''}
                                </span>
                              </div>
                              <div className="ml-2">
                                <div className="text-xs font-medium text-gray-900">{record.full_name}</div>
                                <div className="text-xs text-gray-500">ID: {record.personnel_id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="text-xs text-gray-900">{formatDateTime(record)}</div>
                            {isSundayRow && (
                              <div className="text-xs text-red-600 font-medium">Sunday</div>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            <div>Work: {record.working_hours || '0'}</div>
                            <div>Break: {record.break_hours || '0'}</div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            {record.final_status}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            {record.remarks}
                          </td>
                        </tr>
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

export default HrmissingReport;