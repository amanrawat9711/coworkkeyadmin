import React, { useState, useEffect } from 'react';
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { fetchAllAttendance } from '../../api';
import { format, parseISO, isSunday, differenceInMinutes } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiSearch, FiEye } from 'react-icons/fi';

const MergedAttendanceReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [pagination, setPagination] = useState({ per_page: 10000, current_page: 1, last_page: 1, total: 0 });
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
      const first_check_in = record.in_time || record.csv_data?.first_check_in || record.api_data?.first_check_in || record.date_time || null;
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
      const recordDate = record.date || (record.date_time ? format(parseISO(record.date_time), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
      const fullName = full_name || `${record.first_name || ''} ${record.last_name || ''}`.trim() || 'Unknown';
      return {
        ...record,
        date: recordDate,
        in_time: first_check_in,
        out_time: last_check_out,
        working_hours,
        break_hours: '0',
        total_office_hours: working_hours,
        full_name: fullName,
        personnel_id: record.personnel_id || (Array.isArray(record.personnel_ids) ? record.personnel_ids[0] : 'Unknown'),
        final_status: record.final_status || (first_check_in && last_check_out ? 'Correct' : first_check_in ? 'Partial' : 'Mismatch'),
        remarks: record.remarks || `CSV Entry - ${record.csv_file_name || 'new.csv'}`
      };
    } catch (err) {
      console.warn(`Error processing record for ${full_name}:`, record, err);
      return null;
    }
  };

  // Process grouped records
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

  // Fetch records from API with page number
  const fetchRecords = async (page = 1) => {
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
        page,
        per_page: 10000,
        ...(filters.personnelId && { personnel_id: filters.personnelId }),
        ...(filters.name && !filters.personnelId && { name: filters.name.toLowerCase() }),
      };
      console.log('Fetching records with params:', additionalParams);
      const response = await fetchAllAttendance(additionalParams);
      console.log('API Response:', JSON.stringify(response, null, 2));

      if (!response || !response.body || !response.body.data) {
        throw new Error('Invalid API response: Missing body or data');
      }

      const allRecords = processRecords(response.body.data);
      console.log('Processed records length:', allRecords.length);
      if (allRecords.length > 0) {
        console.log('Sample processed record:', allRecords[0]);
      }

      setPagination(response.body.pagination || { per_page: 10000, current_page: page, last_page: 1, total: 0 });
      console.log('Updated pagination:', response.body.pagination);
      setRecords(allRecords);
      let filtered = allRecords;
      if (filters.status && filters.status !== '') {
        filtered = filtered.filter(record => record.final_status === filters.status);
        console.log('Applied status filter:', filters.status, 'Result count:', filtered.length);
      }
      console.log('Final filtered records length:', filtered.length);
      setFilteredRecords(filtered);
    } catch (err) {
      console.error('❌ Fetch Error:', err);
      setError(err.message || 'Failed to fetch attendance records');
      setRecords([]);
      setFilteredRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch on mount
  useEffect(() => {
    fetchRecords(1);
  }, []);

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
    fetchRecords(1);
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
    if (filterName !== 'status') {
      fetchRecords(1);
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
    fetchRecords(1);
  };

  const handleSearch = () => {
    fetchRecords(1);
  };

  const handleViewDetails = (record) => {
    setSelectedRecord(record);
    setShowModal(true);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handlePrev = () => {
    if (pagination.current_page > 1) {
      console.log('Navigating to previous page:', pagination.current_page - 1);
      fetchRecords(pagination.current_page - 1);
    }
  };

  const handleNext = () => {
    if (pagination.current_page < pagination.last_page) {
      console.log('Navigating to next page:', pagination.current_page + 1);
      fetchRecords(pagination.current_page + 1);
    }
  };

  const handlePageClick = (page) => {
    console.log('Navigating to page:', page);
    fetchRecords(page);
  };

  const csvHeaders = [
    { label: 'S.No', key: 'sno', transform: (_, index) => (pagination.current_page - 1) * pagination.per_page + index + 1 },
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
      const date = record.date ? format(parseISO(record.date), 'MMM dd, yyyy') : 'N/A';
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

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pages = [];
    const maxPagesToShow = 5;
    const startPage = Math.max(1, pagination.current_page - Math.floor(maxPagesToShow / 2));
    const endPage = Math.min(pagination.last_page, startPage + maxPagesToShow - 1);

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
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

          {/* Debug Info */}
          <div className="mb-2 p-2 bg-yellow-100 border border-yellow-300 rounded text-xs">
            <strong>Debug:</strong> Records: {records.length}, Filtered: {filteredRecords.length}, Loading: {loading.toString()}, Error: {error || 'None'}, Current Page: {pagination.current_page}, Total Pages: {pagination.last_page}, Total Records: {pagination.total}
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
                    Export All Data ({filteredRecords.length})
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
                    Sundays ({sundayRecords.length})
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
                    Missing ({missingRecords.length})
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
                  <p><strong>Personnel ID:</strong> {selectedRecord.personnel_id}</p>
                  <p><strong>Full Name:</strong> {selectedRecord.full_name}</p>
                  <p><strong>Date:</strong> {selectedRecord.date}</p>
                  <p><strong>IN Time:</strong> {selectedRecord.in_time ? format(parseISO(selectedRecord.in_time), 'HH:mm') : 'N/A'}</p>
                  <p><strong>OUT Time:</strong> {selectedRecord.out_time ? format(parseISO(selectedRecord.out_time), 'HH:mm') : 'N/A'}</p>
                  <p><strong>Working Hours:</strong> {selectedRecord.working_hours}</p>
                  <p><strong>Break Hours:</strong> {selectedRecord.break_hours}</p>
                  <p><strong>Total Office Hours:</strong> {selectedRecord.total_office_hours}</p>
                  <p><strong>Final Status:</strong> {selectedRecord.final_status}</p>
                  <p><strong>Source:</strong> {selectedRecord.source || 'CSV'}</p>
                  <p><strong>Remarks:</strong> {selectedRecord.remarks || 'N/A'}</p>
                  <div>
                    <strong>Raw Data:</strong>
                    <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto max-h-40 overflow-y-auto">
                      {JSON.stringify(selectedRecord, null, 2)}
                    </pre>
                  </div>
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
                  <option value="Partial">Partial</option>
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
              <p className="text-base font-semibold text-blue-600">{pagination.total}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Sundays Worked</p>
              <p className="text-base font-semibold text-red-600">{sundayRecords.length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Current Page</p>
              <p className="text-base font-semibold">{pagination.current_page} of {pagination.last_page}</p>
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
              <button 
                onClick={() => fetchRecords(1)}
                className="mt-2 text-blue-600 hover:text-blue-800 text-xs underline"
              >
                Retry
              </button>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">No records found</p>
              {Object.values(filters).some(value => value !== '' && value !== today) && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-blue-600 hover:text-blue-800 text-xs underline"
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
                      const isSundayRow = record.date ? isSunday(parseISO(record.date)) : false;
                      return (
                        <tr key={`${record.personnel_id}-${record.date}-${index}`} className={`hover:bg-gray-50 ${isSundayRow ? 'bg-red-50' : ''}`}>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                            {(pagination.current_page - 1) * pagination.per_page + index + 1}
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
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              record.final_status === 'Correct' ? 'bg-green-100 text-green-800' :
                              record.final_status === 'Partial' ? 'bg-yellow-100 text-yellow-800' :
                              record.final_status === 'Mismatch' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {record.final_status}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500 max-w-xs truncate" title={record.remarks}>
                            {record.remarks}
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
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handlePrev}
                    disabled={pagination.current_page === 1}
                    className={`flex items-center px-2 py-1 rounded-md text-xs border border-gray-300 ${
                      pagination.current_page === 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    <FiChevronLeft className="mr-1 w-4 h-4" /> Previous
                  </button>
                  {getPageNumbers().map(page => (
                    <button
                      key={page}
                      onClick={() => handlePageClick(page)}
                      className={`px-2 py-1 rounded-md text-xs border border-gray-300 ${
                        pagination.current_page === page
                          ? 'bg-blue-50 border-blue-500 text-blue-600'
                          : 'text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    onClick={handleNext}
                    disabled={pagination.current_page === pagination.last_page}
                    className={`flex items-center px-2 py-1 rounded-md text-xs border border-gray-300 ${
                      pagination.current_page === pagination.last_page ? 'text-gray-300 cursor-not-allowed' : 'text-gray-500  hover:bg-gray-50'
                    }`}
                  >
                    Next <FiChevronRight className="ml-1 w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-gray-700">
                  Page {pagination.current_page} of {pagination.last_page} ({pagination.total} total records)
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