import React, { useState, useEffect } from 'react';
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { fetchAllAttendance, searchEmployees } from '../../api';
import { format, parseISO, isSunday, differenceInMinutes } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiSearch, FiEye } from 'react-icons/fi';

const MergedAttendanceReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [pagination, setPagination] = useState({ next_cursor: null, previous_cursor: null, per_page: 100 });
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [showExportPrompt, setShowExportPrompt] = useState(false);
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);

  // Process individual record
  const processRecord = (record, full_name) => {
    try {
      const first_check_in = record.in_time || record.csv_data?.first_check_in || record.api_data?.first_check_in || null;
      const last_check_out = record.out_time || record.csv_data?.last_check_out || record.api_data?.last_check_out || null;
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
          console.warn(`Error calculating working hours for ${full_name}:`, err);
        }
      }
      return {
        ...record,
        in_time: first_check_in,
        out_time: last_check_out,
        working_hours,
        break_hours: '0',
        total_office_hours: working_hours,
        full_name: full_name || 'Unknown',
        final_status: record.final_status || (first_check_in && last_check_out ? 'Correct' : 'Mismatch'),
        personnel_id: record.personnel_id || (Array.isArray(record.personnel_ids) ? record.personnel_ids[0] : 'Unknown'),
        date: record.date || 'Unknown'
      };
    } catch (err) {
      console.warn(`Error processing record for ${full_name}:`, record, err);
      return null;
    }
  };

  // Flatten and process grouped records
  const processRecords = (rawData) => {
    if (!rawData || typeof rawData !== 'object') {
      console.warn('Invalid rawData format:', rawData);
      return [];
    }
    let allRecords = [];
    Object.keys(rawData).forEach(full_name => {
      const employeeData = rawData[full_name];
      if (employeeData && Array.isArray(employeeData.records)) {
        const processedEmployeeRecords = employeeData.records
          .map(record => processRecord(record, full_name))
          .filter(record => record !== null);
        allRecords = [...allRecords, ...processedEmployeeRecords];
      } else {
        console.warn(`No valid records for ${full_name}:`, employeeData);
      }
    });
    console.log(`Processed ${allRecords.length} records from ${Object.keys(rawData).length} employees`);
    return allRecords;
  };

  // Fetch records from API
  const fetchRecords = async (cursor = null, direction = 'next') => {
    if (!filters.startDate || !filters.endDate) {
      setError('Please provide both start date and end date.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const additionalParams = {
        start_date: filters.startDate,
        end_date: filters.endDate,
        ...(filters.personnelId && { personnel_id: filters.personnelId }),
        ...(filters.name && !filters.personnelId && { name: filters.name.toLowerCase() }),
      };
      console.log('Fetching records with params:', { per_page: pagination.per_page, cursor, ...additionalParams });
      const response = await fetchAllAttendance(pagination.per_page, cursor, additionalParams);
      console.log('API Response:', response);

      if (!response || !response.body || !response.body.data) {
        throw new Error('Invalid API response: Missing body or data');
      }

      // Extract pagination info
      const paginationInfo = response.body.pagination || {
        next_cursor: null,
        previous_cursor: null,
        per_page: pagination.per_page
      };
      setPagination(paginationInfo);

      // Process grouped data
      const data = response.body.data || {};
      const processedRecords = processRecords(data);
      console.log('Processed Records:', processedRecords);

      // Apply status filter client-side
      let filtered = processedRecords;
      if (filters.status) {
        filtered = filtered.filter(record => record.final_status === filters.status);
      }
      setRecords(processedRecords);
      setFilteredRecords(filtered);
    } catch (err) {
      console.error('Fetch Error:', err);
      setError(err.message || 'Failed to fetch attendance records');
      setRecords([]);
      setFilteredRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch on mount and when per_page changes
  useEffect(() => {
    fetchRecords();
  }, [pagination.per_page]);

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
    fetchRecords();
  };

  const resetFilter = (filterName) => {
    setFilters(prev => ({ ...prev, [filterName]: filterName === 'startDate' || filterName === 'endDate' ? today : '' }));
    if (filterName === 'name') {
      setNameSuggestions([]);
      setSearchQuery('');
    }
    if (filterName === 'status') {
      setFilteredRecords([...records]);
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
    fetchRecords();
  };

  const handleSearch = () => {
    fetchRecords();
  };

  const handleViewDetails = (record) => {
    setSelectedRecord(record);
    setShowModal(true);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleNextPage = () => {
    if (pagination.next_cursor) {
      fetchRecords(pagination.next_cursor, 'next');
    }
  };

  const handlePreviousPage = () => {
    if (pagination.previous_cursor) {
      fetchRecords(pagination.previous_cursor, 'previous');
    }
  };

  const csvHeaders = [
    { label: 'S.No', key: 'sno', transform: (_, index) => index + 1 },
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

  const sundayRecords = filteredRecords.filter(record => {
    try {
      return record.date && isSunday(parseISO(record.date));
    } catch {
      console.warn('Invalid date for Sunday check:', record);
      return false;
    }
  });

  const missingRecords = filteredRecords.filter(record => record.final_status === 'Mismatch');

  const formatDateTime = (record) => {
    try {
      const date = record.date && record.date !== 'Unknown' ? format(parseISO(record.date), 'MMM dd, yyyy') : 'N/A';
      const inTime = record.in_time ? format(parseISO(record.in_time), 'HH:mm') : 'N/A';
      const outTime = record.out_time ? format(parseISO(record.out_time), 'HH:mm') : 'N/A';
      return `${date} | IN: ${inTime} | OUT: ${outTime}`;
    } catch (err) {
      console.warn('Invalid date or time in record:', record, err);
      return 'N/A';
    }
  };

  const handleExportClick = () => {
    setShowExportPrompt(true);
  };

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
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-3 md:mb-0">Merged Attendance Report</h1>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <select 
                  value={pagination.per_page}
                  onChange={(e) => setPagination(prev => ({ ...prev, per_page: parseInt(e.target.value) }))}
                  className="py-1 pl-2 pr-8 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="50">50 per page</option>
                  <option value="100">100 per page</option>
                  <option value="250">250 per page</option>
                  <option value="500">500 per page</option>
                  <option value="1000">1000 per page</option>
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
                filename="merged_attendance_all.csv"
                className="hidden"
              />
              <CSVLink
                id="export-sundays-csv"
                data={sundayRecords}
                headers={csvHeaders}
                filename="merged_attendance_sundays.csv"
                className="hidden"
              />
              <CSVLink
                id="export-missing-csv"
                data={missingRecords}
                headers={csvHeaders}
                filename="merged_attendance_missing.csv"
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

          {showModal && selectedRecord && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-4 rounded-md shadow-lg max-w-lg w-full max-h-[80vh] overflow-y-auto">
                <h2 className="text-base font-semibold mb-3">Record Details</h2>
                <div className="space-y-2 text-xs">
                  <p><strong>Personnel ID:</strong> {selectedRecord.personnel_id || 'N/A'}</p>
                  <p><strong>Full Name:</strong> {selectedRecord.full_name || 'N/A'}</p>
                  <p><strong>Date:</strong> {selectedRecord.date || 'N/A'}</p>
                  <p><strong>IN Time:</strong> {selectedRecord.in_time ? format(parseISO(selectedRecord.in_time), 'HH:mm') : 'N/A'}</p>
                  <p><strong>OUT Time:</strong> {selectedRecord.out_time ? format(parseISO(selectedRecord.out_time), 'HH:mm') : 'N/A'}</p>
                  <p><strong>Working Hours:</strong> {selectedRecord.working_hours || 'N/A'}</p>
                  <p><strong>Break Hours:</strong> {selectedRecord.break_hours || 'N/A'}</p>
                  <p><strong>Total Office Hours:</strong> {selectedRecord.total_office_hours || 'N/A'}</p>
                  <p><strong>Final Status:</strong> {selectedRecord.final_status || 'N/A'}</p>
                  <p><strong>Source:</strong> {selectedRecord.source || 'N/A'}</p>
                  <p><strong>Remarks:</strong> {selectedRecord.remarks || 'N/A'}</p>
                  {selectedRecord.csv_data && (
                    <div>
                      <strong>CSV Data:</strong>
                      <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto">{JSON.stringify(selectedRecord.csv_data, null, 2)}</pre>
                    </div>
                  )}
                  {selectedRecord.api_data && (
                    <div>
                      <strong>API Data:</strong>
                      <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto">{JSON.stringify(selectedRecord.api_data, null, 2)}</pre>
                    </div>
                  )}
                  {Object.keys(selectedRecord).filter(key => !['csv_data', 'api_data', 'full_name', 'in_time', 'out_time', 'working_hours', 'break_hours', 'total_office_hours', 'final_status', 'personnel_id', 'date']).map(key => (
                    <p key={key}><strong>{key}:</strong> {JSON.stringify(selectedRecord[key])}</p>
                  ))}
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="mt-4 w-full px-2 py-1 rounded-md text-xs bg-gray-200 hover:bg-gray-300"
                >
                  Close
                </button>
              </div>
            </div>
          )}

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
              <p className="text-xs text-gray-500">Records Per Page</p>
              <p className="text-base font-semibold">{pagination.per_page}</p>
            </div>
          </div>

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
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredRecords.map((record, index) => {
                      const isSundayRow = record.date && record.date !== 'Unknown' && isSunday(parseISO(record.date));
                      return (
                        <tr key={`${record.personnel_id}-${record.date}-${index}`} className={`hover:bg-gray-50 ${isSundayRow ? 'bg-red-50' : ''}`}>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                            {index + 1}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-7 w-7 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-800 font-medium text-xs">
                                  {record.full_name?.split(' ')?.[0]?.charAt(0) || ''}{record.full_name?.split(' ')?.[1]?.charAt(0) || ''}
                                </span>
                              </div>
                              <div className="ml-2">
                                <div className="text-xs font-medium text-gray-900">{record.full_name || 'N/A'}</div>
                                <div className="text-xs text-gray-500">ID: {record.personnel_id || 'N/A'}</div>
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
                            {record.final_status || 'N/A'}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            {record.remarks || 'N/A'}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs">
                            <button
                              onClick={() => handleViewDetails(record)}
                              className="text-blue-600 hover:text-blue-800 hover:underline flex items-center"
                            >
                              <FiEye className="mr-1 w-3 h-3" /> Details
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="bg-white px-3 py-2 flex items-center justify-between border-t border-gray-200 sm:px-4">
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-gray-700">
                      Showing <span className="font-medium">{filteredRecords.length}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={handlePreviousPage}
                        disabled={!pagination.previous_cursor}
                        className={`relative inline-flex items-center px-2 py-1 rounded-l-md border border-gray-300 bg-white text-xs font-medium ${
                          !pagination.previous_cursor ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <span className="sr-only">Previous</span>
                        <FiChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        onClick={handleNextPage}
                        disabled={!pagination.next_cursor}
                        className={`relative inline-flex items-center px-2 py-1 rounded-r-md border border-gray-300 bg-white text-xs font-medium ${
                          !pagination.next_cursor ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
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

export default MergedAttendanceReport;