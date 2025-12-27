import React, { useState, useEffect } from 'react';
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { getFailedApiRecords } from '../../api';
import { format, parseISO } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiMapPin, FiSearch } from 'react-icons/fi';

const FailedRecordsReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [filters, setFilters] = useState({
    name: '',
    employeeCode: '',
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

  // Get unique values for filter dropdowns
  const departments = [...new Set(records.map(item => item.department))].filter(Boolean);
  const designations = [...new Set(records.map(item => item.designation))].filter(Boolean);
  const branches = [...new Set(records.map(item => item.branch))].filter(Boolean);

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        setLoading(true);
        const response = await getFailedApiRecords();
        console.log('API Response:', response);
        // Extract the data array from response.body.data
        const recordsArray = Array.isArray(response?.body?.data) ? response.body.data : [];
        console.log('Records Array:', recordsArray);
        setRecords(recordsArray);
        setFilteredRecords(recordsArray);
      } catch (err) {
        console.error('Fetch Error:', err);
        setError('Failed to fetch records. Please try again later.');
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

      if (filters.employeeCode) {
        filtered = filtered.filter(record =>
          record.employee_code?.includes(filters.employeeCode)
        );
      }

      if (filters.startDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.attendance_date) >= parseISO(filters.startDate);
          } catch {
            console.warn('Invalid date in record:', record);
            return false;
          }
        });
      }

      if (filters.endDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.attendance_date) <= parseISO(filters.endDate);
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
      employeeCode: '',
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
    { label: 'Employee Code', key: 'employee_code' },
    { label: 'Full Name', key: 'full_name' },
    { label: 'Attendance Date', key: 'attendance_date', transform: (value) => value ? format(parseISO(value), 'MMM dd, yyyy') : 'N/A' },
    { label: 'Punch Clocking Time', key: 'punch_clocking_time' },
    { label: 'Status', key: 'status' },
    { label: 'Working Hours', key: 'working_hour' },
    { label: 'Break Hours', key: 'break_hours' },
    { label: 'Total Office Hours', key: 'total_office_hours' },
    { label: 'Out Hours', key: 'out_hours' },
    { label: 'Department', key: 'department' },
    { label: 'Designation', key: 'designation' },
    { label: 'Branch', key: 'branch' },
    { label: 'Processing Status', key: 'processing_status' },
    { label: 'Error Message', key: 'error_message' }
  ];

  // Format date and time for display
  const formatDate = (date) => {
    try {
      return format(parseISO(date), 'MMM dd, yyyy');
    } catch (err) {
      console.warn('Invalid date in record:', date, err);
      return 'N/A';
    }
  };

  const formatDateTime = (date) => {
    try {
      return format(parseISO(date), 'MMM dd, yyyy HH:mm:ss');
    } catch (err) {
      console.warn('Invalid date in record:', date, err);
      return 'N/A';
    }
  };

  const isFailedRow = (record) => {
    return record.processing_status === 'failed';
  };

  // Handle export button click
  const handleExportClick = () => {
    document.getElementById('export-all-csv').click();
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
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-3 md:mb-0">Failed Records Report</h1>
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
                filename="failed_records.csv"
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
                    name="employeeCode"
                    placeholder="Filter by Employee Code"
                    value={filters.employeeCode}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.employeeCode && (
                    <button
                      onClick={() => resetFilter('employeeCode')}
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
              <p className="text-xs text-gray-500">Pending Records</p>
              <p className="text-base font-semibold">{filteredRecords.filter(r => r.processing_status === 'pending').length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Failed Records</p>
              <p className="text-base font-semibold text-red-600">{filteredRecords.filter(r => r.processing_status === 'failed').length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Current Page</p>
              <p className="text-base font-semibold">{currentPage} of {totalPages}</p>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">Loading failed records...</p>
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
                      <th className="px-3 py-2">Employee</th>
                      <th className="px-3 py-2">Date & Time</th>
                      <th className="px-3 py-2">Hours</th>
                      <th className="px-3 py-2">Department</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((record, index) => {
                      const isFailed = isFailedRow(record);
                      const statusClass = record.status.includes('A') ? 'text-red-600' : 'text-green-600';
                      const processingClass = record.processing_status === 'failed' ? 'text-red-600' : 'text-green-600';
                      const errorClass = record.error_message ? 'text-red-600' : 'text-gray-600';
                      const punchClass = 'font-bold';

                      return (
                        <React.Fragment key={record.id}>
                          <tr className={`hover:bg-gray-50 ${isFailed ? 'bg-red-50' : ''}`}>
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
                                  <div className="text-xs text-gray-500">Code: {record.employee_code}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="text-xs text-gray-900">{formatDate(record.attendance_date)}</div>
                              <div className="text-xs text-gray-500">Punch: {record.punch_clocking_time}</div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              <div>Work: {record.working_hour || '0'}</div>
                              <div>Break: {record.break_hours || '0'}</div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              <div>{record.department}</div>
                              <div className="text-xs">{record.designation}</div>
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
                              <td colSpan="6" className="px-3 py-3 bg-gray-50">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-xs">
                                  <div>
                                    <span className="font-medium">ID:</span> {record.id}
                                  </div>
                                  <div>
                                    <span className="font-medium">Full Name:</span> {record.full_name}
                                  </div>
                                  <div>
                                    <span className="font-medium">First Name:</span> {record.first_name}
                                  </div>
                                  <div>
                                    <span className="font-medium">Last Name:</span> {record.last_name}
                                  </div>
                                  <div>
                                    <span className="font-medium">Employee Code:</span> {record.employee_code}
                                  </div>
                                  <div>
                                    <span className="font-medium">Department:</span> {record.department}
                                  </div>
                                  <div>
                                    <span className="font-medium">Designation:</span> {record.designation}
                                  </div>
                                  <div>
                                    <span className="font-medium">Branch:</span> {record.branch}
                                  </div>
                                  <div>
                                    <span className="font-medium">Cost Centre:</span> {record.cost_centre}
                                  </div>
                                  <div>
                                    <span className="font-medium">Reporting Manager:</span> {record.reporting_manager}
                                  </div>
                                  <div>
                                    <span className="font-medium">Employment Status:</span> {record.employment_status}
                                  </div>
                                  <div>
                                    <span className="font-medium">Date of Joining:</span> {formatDate(record.date_of_joining)}
                                  </div>
                                  <div>
                                    <span className="font-medium">Attendance Date:</span> {formatDate(record.attendance_date)}
                                  </div>
                                  <div className={punchClass}>
                                    <span className="font-medium">Punch Clocking Time:</span> {record.punch_clocking_time || 'N/A'}
                                  </div>
                                  <div className={statusClass}>
                                    <span className="font-medium">Status:</span> {record.status}
                                  </div>
                                  <div>
                                    <span className="font-medium">Shift Code:</span> {record.shift_code}
                                  </div>
                                  <div>
                                    <span className="font-medium">Shift Timings:</span> {record.shift_timings}
                                  </div>
                                  <div>
                                    <span className="font-medium">Working Hour:</span> {record.working_hour || 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Break Hours:</span> {record.break_hours || 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Out Hours:</span> {record.out_hours || 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Total Office Hours:</span> {record.total_office_hours || 'N/A'}
                                  </div>
                                  <div className={processingClass}>
                                    <span className="font-medium">Processing Status:</span> {record.processing_status}
                                  </div>
                                  <div className={errorClass}>
                                    <span className="font-medium">Error Message:</span> {record.error_message || 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Fetched At:</span> {record.fetched_At ? formatDateTime(record.fetched_At) : 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Processed At:</span> {record.processed_at ? formatDateTime(record.processed_at) : 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Created At:</span> {formatDateTime(record.created_at)}
                                  </div>
                                  <div>
                                    <span className="font-medium">Created By:</span> {record.created_by || 'N/A'}
                                  </div>
                                  <div>
                                    <span className="font-medium">Updated At:</span> {formatDateTime(record.updated_at)}
                                  </div>
                                  <div>
                                    <span className="font-medium">Updated By:</span> {record.updated_by || 'N/A'}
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

export default FailedRecordsReport;