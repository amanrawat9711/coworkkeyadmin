import React, { useState, useEffect, useRef } from 'react';
import { FaBars, FaTimes } from 'react-icons/fa';
import Sidebar from '../components/common/Sidebar';
import Navbar from '../components/common/Navbar';
import { uploadAttendanceData } from '../api'; // Adjust the import path

const ViewEmployee = () => {
  const [data, setData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(50);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [fetchStatus, setFetchStatus] = useState(null); // New state for fetch feedback
  const [scheduleTime, setScheduleTime] = useState('01:00'); // Default fetch time
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [fromDate, setFromDate] = useState('2025-06-01');
  const [toDate, setToDate] = useState('2025-06-15');
  const [selectedStatuses, setSelectedStatuses] = useState(['compensatory off', 'Present']);
  const [employeeCodeFilter, setEmployeeCodeFilter] = useState('');
  const [fullNameFilter, setFullNameFilter] = useState('');
  const [codeSuggestions, setCodeSuggestions] = useState([]);
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [showCodeSuggestions, setShowCodeSuggestions] = useState(false);
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const codeInputRef = useRef(null);
  const nameInputRef = useRef(null);

  const statusOptions = [
    'Present',
    'Absent',
    'compensatory off',
    'Late',
    'Early Departure',
    'Half Day',
    'On Leave'
  ];

  // Handle window resize for mobile detection
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle click outside for suggestions and sidebar
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        isMobileSidebarOpen &&
        isMobile &&
        !e.target.closest('.sidebar') &&
        !e.target.closest('.sidebar-toggle')
      ) {
        setIsMobileSidebarOpen(false);
      }
      if (
        !e.target.closest('.code-suggestions') &&
        !e.target.closest('.code-input') &&
        codeInputRef.current
      ) {
        setShowCodeSuggestions(false);
      }
      if (
        !e.target.closest('.name-suggestions') &&
        !e.target.closest('.name-input') &&
        nameInputRef.current
      ) {
        setShowNameSuggestions(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.addEventListener('click', handleClickOutside);
  }, [isMobileSidebarOpen, isMobile]);

  // Fetch current schedule time
  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const response = await fetch('/api/schedule/fetch', {
          headers: { 'Content-Type': 'application/json' },
        });
        const result = await response.json();
        setScheduleTime(result.time || '01:00');
      } catch (error) {
        console.error('Error fetching schedule:', error);
      }
    };
    fetchSchedule();
  }, []);

  // Fetch data from API
  const fetchData = async () => {
    setLoading(true);
    setError(null);

    try {
      if (new Date(toDate) < new Date(fromDate)) {
        throw new Error('To Date cannot be before From Date');
      }

      const response = await fetch('/api/proxy/daily-attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'domainCode': 'blackboarduat',
          'apiKey': 'vcsdswO7nnRygZtheXVXxpGDDRhSyb',
          'userId': 'BL1330',
          'Ocp-Apim-Trace': 'true',
        },
        body: JSON.stringify({
          AttendanceDay: {
            FromDate: fromDate,
            ToDate: toDate
          },
          AttendanceStatus: selectedStatuses,
        }),
      });

      const responseText = await response.text();
      console.log('Raw API Response:', responseText);

      if (!response.ok) {
        try {
          const errorData = JSON.parse(responseText);
          throw new Error(errorData.message || `HTTP error! Status: ${response.status}`);
        } catch {
          throw new Error(responseText || `HTTP error! Status: ${response.status}`);
        }
      }

      const result = JSON.parse(responseText);
      console.log('Parsed API Response:', result);

      let responseData = [];
      if (Array.isArray(result)) {
        responseData = result;
      } else if (result && Array.isArray(result.data)) {
        responseData = result.data;
      } else if (result && result.attendanceRecords) {
        responseData = result.attendanceRecords;
      } else {
        const keys = Object.keys(result);
        if (keys.length > 0 && Array.isArray(result[keys[0]])) {
          responseData = result[keys[0]];
        } else {
          throw new Error('Unexpected API response format');
        }
      }

      const normalizedData = responseData.map(item => {
        const normalizedItem = {};
        for (const key in item) {
          let normalizedKey = key.toLowerCase().replace(/\s+/g, '_').replace(/\//g, '_');
          if (['employee_name'].includes(normalizedKey)) {
            normalizedKey = 'name';
          }
          normalizedItem[normalizedKey] = item[key];
        }

        if (normalizedItem.full_name && normalizedItem.full_name.trim()) {
          normalizedItem.name = normalizedItem.full_name;
        } else {
          const nameParts = [
            normalizedItem.first_name,
            normalizedItem.middle_name,
            normalizedItem.last_name
          ].filter(part => part && part.trim());
          normalizedItem.name = nameParts.length > 0 ? nameParts.join(' ') : normalizedItem.name || normalizedItem.last_name || 'N/A';
        }

        console.log('Normalized Item:', normalizedItem);
        return normalizedItem;
      });

      setData(normalizedData);
    } catch (error) {
      console.error('Error fetching data:', error);
      setError(error.message || 'Failed to fetch data. Please check the console for details.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch test data
  const fetchTestData = async () => {
    setLoading(true);
    setError(null);
    setFetchStatus(null);

    try {
      const response = await fetch('/api/test/attendance', {
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      const result = await response.json();
      const records = result.records || [];
      setData(records);

      // Automatically upload to backend
      await uploadAttendanceData(records);
      setFetchStatus({ type: 'success', message: `Successfully fetched and uploaded ${records.length} records` });
    } catch (error) {
      console.error('Error fetching test data:', error);
      setFetchStatus({ type: 'error', message: error.message || 'Failed to fetch test data.' });
    } finally {
      setLoading(false);
    }
  };

  // Set schedule time
  const handleSetSchedule = async () => {
    try {
      const response = await fetch('/api/schedule/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ time: scheduleTime }),
      });

      if (!response.ok) {
        throw new Error('Failed to set schedule time');
      }

      setFetchStatus({ type: 'success', message: `API fetch scheduled for ${scheduleTime}` });
    } catch (error) {
      console.error('Error setting schedule:', error);
      setFetchStatus({ type: 'error', message: error.message || 'Failed to set schedule time.' });
    }
  };

  // Upload data to backend
  const handleUploadData = async () => {
    if (filteredData.length === 0) {
      setUploadStatus({ type: 'error', message: 'No data to upload' });
      return;
    }

    const isValidData = filteredData.every(record =>
      record.employee_code && record.attendance_date
    );
    if (!isValidData) {
      setUploadStatus({ type: 'error', message: 'Some records are missing required fields (employee_code or attendance_date)' });
      return;
    }

    setLoading(true);
    setUploadStatus(null);

    try {
      await uploadAttendanceData(filteredData);
      setUploadStatus({ type: 'success', message: `Successfully uploaded ${filteredData.length} records` });
    } catch (error) {
      console.error('Error uploading data:', error);
      setUploadStatus({ type: 'error', message: error.message || 'Failed to upload data.' });
    } finally {
      setLoading(false);
    }
  };

  // Clear status messages
  useEffect(() => {
    if (uploadStatus || fetchStatus) {
      const timer = setTimeout(() => {
        setUploadStatus(null);
        setFetchStatus(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [uploadStatus, fetchStatus]);

  // Autosuggestion logic for employee code
  useEffect(() => {
    if (employeeCodeFilter) {
      const suggestions = data
        .filter(item => item.employee_code && item.employee_code.toLowerCase().includes(employeeCodeFilter.toLowerCase()))
        .map(item => item.employee_code)
        .filter((value, index, self) => self.indexOf(value) === index)
        .slice(0, 5);
      setCodeSuggestions(suggestions);
      setShowCodeSuggestions(suggestions.length > 0);
    } else {
      setCodeSuggestions([]);
      setShowCodeSuggestions(false);
    }
  }, [employeeCodeFilter, data]);

  // Autosuggestion logic for full name
  useEffect(() => {
    if (fullNameFilter) {
      const suggestions = data
        .filter(item => item.name && item.name.toLowerCase().includes(fullNameFilter.toLowerCase()))
        .map(item => item.name)
        .filter((value, index, self) => self.indexOf(value) === index)
        .slice(0, 5);
      setNameSuggestions(suggestions);
      setShowNameSuggestions(suggestions.length > 0);
    } else {
      setNameSuggestions([]);
      setShowNameSuggestions(false);
    }
  }, [fullNameFilter, data]);

  // Fetch data when filters change
  useEffect(() => {
    fetchData();
  }, [fromDate, toDate, selectedStatuses]);

  // Filter data based on employee code and name
  const filteredData = data.filter(item =>
    (!employeeCodeFilter || (item.employee_code && item.employee_code.toLowerCase().includes(employeeCodeFilter.toLowerCase()))) &&
    (!fullNameFilter || (item.name && item.name.toLowerCase().includes(fullNameFilter.toLowerCase())))
  );

  // Pagination logic
  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = filteredData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const handleStatusChange = (status) => {
    setSelectedStatuses(prev =>
      prev.includes(status)
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  const resetFilters = () => {
    setFromDate('2025-06-01');
    setToDate('2025-06-15');
    setSelectedStatuses(['compensatory off', 'Present']);
    setEmployeeCodeFilter('');
    setFullNameFilter('');
    setShowCodeSuggestions(false);
    setShowNameSuggestions(false);
    setCurrentPage(1);
  };

  const exportToCSV = (singleEmployee = null) => {
    if (filteredData.length === 0 && !singleEmployee) {
      setError('No data to export');
      return;
    }

    const exportData = singleEmployee ? [singleEmployee] : filteredData;
    const headers = Object.keys(exportData[0] || {});
    const rows = exportData.map(item =>
      headers.map(header => {
        const value = item[header];
        if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/)) {
          return new Date(value).toISOString().split('T')[0];
        }
        return value !== null ? value : '';
      })
    );

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = singleEmployee
      ? `employee_${singleEmployee.employee_code || singleEmployee.name || 'details'}_${fromDate}_to_${toDate}.csv`
      : `attendance_${fromDate}_to_${toDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatCellValue = (value) => {
    if (value === null || value === undefined) return 'N/A';
    if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/)) {
      return new Date(value).toLocaleDateString();
    }
    if (typeof value === 'string' && value.match(/^\d{2}:\d{2}\s*\|\s*\d{2}:\d{2}$/)) {
      return value.replace(/\|/, ' - ');
    }
    if (typeof value === 'string' && value.match(/^\d{2}:\d{2}$/)) {
      return value.replace(':', 'h ') + 'm';
    }
    return value;
  };

  const handleViewMore = (employee) => {
    setSelectedEmployee(employee);
  };

  const handleSidebarToggle = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const closeModal = () => {
    setSelectedEmployee(null);
  };

  const isCorsError = error && (
    error.includes('CORS') ||
    error.includes('Access-Control') ||
    error.includes('cross-origin')
  );

  const keyFields = [
    'employee_code',
    'full_name',
    'branch',
    'attendance_date',
    'punch_clocking_time',
    'working_hour',
    'department',
    'reporting_manager',
  ];

  return (
    <div className="flex min-h-screen bg-gray-100 font-sans mt-15">
      {/* Sidebar */}
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
        className={`sidebar fixed inset-y-0 left-0 z-50 bg-gray-800 text-white transition-all duration-300 ease-in-out ${
          isMobile
            ? isMobileSidebarOpen
              ? 'translate-x-0 w-64'
              : '-translate-x-full w-0'
            : sidebarCollapsed
            ? 'w-16'
            : 'w-64'
        }`}
      />

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          isMobile ? 'ml-0' : sidebarCollapsed ? 'ml-16' : 'ml-64'
        }`}
      >
        {/* Navbar */}
        <Navbar
          onSidebarToggle={handleSidebarToggle}
          showHamburger={isMobile || !sidebarCollapsed}
          className="bg-white shadow-md sticky top-0 z-40 px-3 py-2"
        />

        {/* Main Content Area */}
        <main className="flex-1 p-3 md:p-4 overflow-y-auto">
          {/* CORS Error Message */}
          {isCorsError && (
            <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 rounded-lg">
              <p className="font-semibold text-sm">CORS Error Detected</p>
              <p className="text-xs">This error occurs when the API server doesn't allow requests from your domain.</p>
              <p className="mt-1 text-xs font-medium">Solutions:</p>
              <ul className="list-disc ml-5 text-xs">
                <li>Ensure your proxy endpoint is correctly configured</li>
                <li>Check that the API server sends proper CORS headers</li>
                <li>Verify the proxy server is running and accessible</li>
              </ul>
              <p className="mt-1 text-xs">Error details: {error}</p>
            </div>
          )}

          {/* Status Messages */}
          {uploadStatus && (
            <div
              className={`mb-4 p-3 rounded-lg border-l-4 text-xs ${
                uploadStatus.type === 'success'
                  ? 'bg-green-50 border-green-500 text-green-700'
                  : 'bg-red-50 border-red-500 text-red-700'
              }`}
            >
              {uploadStatus.message}
            </div>
          )}
          {fetchStatus && (
            <div
              className={`mb-4 p-3 rounded-lg border-l-4 text-xs ${
                fetchStatus.type === 'success'
                  ? 'bg-green-50 border-green-500 text-green-700'
                  : 'bg-red-50 border-red-500 text-red-700'
              }`}
            >
              {fetchStatus.message}
            </div>
          )}

          {/* Schedule and Fetch Section */}
          <div className="bg-white p-4 rounded-lg shadow-md mb-4">
            <h2 className="text-sm font-semibold text-gray-800 mb-2">API Fetch Schedule</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Set Fetch Time</label>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleSetSchedule}
                  disabled={loading}
                  className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center text-xs"
                >
                  Set Schedule
                </button>
              </div>
            </div>
            <button
              onClick={fetchTestData}
              disabled={loading}
              className="px-3 py-1 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors disabled:opacity-50 flex items-center text-xs"
            >
              Fetch Test Data
            </button>
          </div>

          {/* Filter Section */}
          <div className="bg-white p-4 rounded-lg shadow-md mb-4">
            <h2 className="text-sm font-semibold text-gray-800 mb-2">Filters</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Employee Code</label>
                <div className="relative">
                  <input
                    type="text"
                    value={employeeCodeFilter}
                    onChange={(e) => setEmployeeCodeFilter(e.target.value)}
                    className="code-input w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs"
                    placeholder="Enter employee code"
                    ref={codeInputRef}
                  />
                  {showCodeSuggestions && (
                    <ul className="code-suggestions absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-md mt-1 max-h-32 overflow-y-auto">
                      {codeSuggestions.map((code, index) => (
                        <li
                          key={index}
                          onClick={() => {
                            setEmployeeCodeFilter(code);
                            setShowCodeSuggestions(false);
                          }}
                          className="px-3 py-1 hover:bg-blue-50 cursor-pointer text-xs"
                        >
                          {code}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                <div className="relative">
                  <input
                    type="text"
                    value={fullNameFilter}
                    onChange={(e) => setFullNameFilter(e.target.value)}
                    className="name-input w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs"
                    placeholder="Enter full name"
                    ref={nameInputRef}
                  />
                  {showNameSuggestions && (
                    <ul className="name-suggestions absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-md mt-1 max-h-32 overflow-y-auto">
                      {nameSuggestions.map((name, index) => (
                        <li
                          key={index}
                          onClick={() => {
                            setFullNameFilter(name);
                            setShowNameSuggestions(false);
                          }}
                          className="px-3 py-1 hover:bg-blue-50 cursor-pointer text-xs"
                        >
                          {name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-xs"
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-medium text-gray-700 mb-1">Status Filter</label>
              <div className="flex flex-wrap gap-1">
                {statusOptions.map(status => (
                  <button
                    key={status}
                    onClick={() => handleStatusChange(status)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      selectedStatuses.includes(status)
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={fetchData}
                disabled={loading}
                className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center text-xs"
              >
                {loading ? (
                  <>
                    <svg
                      className="animate-spin -ml-1 mr-1 h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Loading...
                  </>
                ) : (
                  'Apply Filters'
                )}
              </button>

              <button
                onClick={resetFilters}
                className="px-3 py-1 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors flex items-center text-xs"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 mr-1"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Reset Filters
              </button>

              <button
                onClick={() => exportToCSV()}
                disabled={filteredData.length === 0}
                className={`px-3 py-1 flex items-center rounded-md transition-colors text-xs ${
                  filteredData.length === 0
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-green-600 hover:bg-green-700 text-white'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 mr-1"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
                Export All to CSV
              </button>

              <button
                onClick={handleUploadData}
                disabled={loading || filteredData.length === 0}
                className={`px-3 py-1 flex items-center rounded-md transition-colors text-xs ${
                  loading || filteredData.length === 0
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-purple-600 hover:bg-purple-700 text-white'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 mr-1"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 0116 8a5 5 0 014 4.9m-4-8v8m-4 4h8"
                  />
                </svg>
                Upload to Backend
              </button>
            </div>
          </div>

          {/* Error Message (Non-CORS) */}
          {error && !isCorsError && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md border-l-4 border-red-500 text-xs">
              {error}
            </div>
          )}

          {/* Data Table */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            {loading ? (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mb-2"></div>
                <p className="text-gray-600 text-xs">Loading attendance data...</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto max-h-[70vh]">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50 sticky top-0 z-10">
                      <tr>
                        {keyFields.map((key) => (
                          <th
                            key={key}
                            className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider"
                          >
                            {key.replace(/_/g, ' ')}
                          </th>
                        ))}
                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {paginatedData.map((item, index) => (
                        <tr
                          key={index}
                          className={index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50 hover:bg-gray-100'}
                        >
                          {keyFields.map((key) => (
                            <td
                              key={`${index}-${key}`}
                              className="px-3 py-2 text-xs text-gray-700 whitespace-nowrap"
                            >
                              {formatCellValue(item[key] || 'N/A')}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-xs text-gray-700">
                            <div className="flex space-x-1">
                              <button
                                onClick={() => handleViewMore(item)}
                                className="px-2 py-1 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors text-xs"
                              >
                                View More
                              </button>
                              <button
                                onClick={() => exportToCSV(item)}
                                className="px-2 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs"
                              >
                                Export
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {filteredData.length === 0 && !loading && (
                  <div className="text-center py-8 text-gray-500 text-xs">
                    No attendance records found for the selected filters
                  </div>
                )}
              </>
            )}
          </div>

          {/* Modal for View More */}
          {selectedEmployee && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-3">
              <div className="bg-white rounded-lg shadow-md max-w-lg w-full max-h-[80vh] overflow-y-auto">
                <div className="p-4 border-b border-gray-200">
                  <div className="flex justify-between items-center">
                    <h2 className="text-sm font-bold text-gray-800">Employee Details</h2>
                    <button
                      onClick={closeModal}
                      className="p-1 text-gray-600 hover:text-gray-800"
                    >
                      <FaTimes className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.entries(selectedEmployee).map(([key, value]) => (
                      <div key={key} className="mb-2">
                        <span className="block text-xs font-medium text-gray-700 capitalize">
                          {key.replace(/_/g, ' ')}
                        </span>
                        <span className="text-gray-600 text-xs">{formatCellValue(value)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button
                      onClick={() => exportToCSV(selectedEmployee)}
                      className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-xs"
                    >
                      Export Employee Data
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pagination */}
          {filteredData.length > 0 && !loading && (
            <div className="flex flex-col sm:flex-row items-center justify-between mt-4 bg-white p-3 rounded-lg shadow-md">
              <div className="mb-2 sm:mb-0 text-xs text-gray-700">
                Showing <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span> to{' '}
                <span className="font-medium">{Math.min(currentPage * pageSize, filteredData.length)}</span> of{' '}
                <span className="font-medium">{filteredData.length}</span> records
              </div>

              <div className="flex space-x-1">
                <button
                  onClick={() => handlePageChange(1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-100 transition-colors text-xs"
                >
                  First
                </button>

                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-100 transition-colors text-xs"
                >
                  Previous
                </button>

                <span className="px-3 py-1 bg-blue-600 text-white rounded-md text-xs">{currentPage}</span>

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-100 transition-colors text-xs"
                >
                  Next
                </button>

                <button
                  onClick={() => handlePageChange(totalPages)}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 hover:bg-gray-100 transition-colors text-xs"
                >
                  Last
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ViewEmployee;