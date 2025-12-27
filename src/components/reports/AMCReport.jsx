import React, { useState, useEffect } from 'react';
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { getAllAMC } from '../../api';
import { format, parseISO } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiMapPin, FiSearch } from 'react-icons/fi';

const AMCReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [filters, setFilters] = useState({
    contact_person: '',
    id: '',
    startDate: '',
    endDate: '',
    amc_type: '',
    status: '',
    service_provider: ''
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
  const amcTypes = [...new Set(records.map(item => item.is_expired ? 'Expired' : item.amc_type))].filter(Boolean);
  const statuses = [...new Set(records.map(item => item.is_expired ? 'Expired' : item.status))].filter(Boolean);
  const serviceProviders = [...new Set(records.map(item => item.service_provider))].filter(Boolean);

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        setLoading(true);
        const response = await getAllAMC();
        console.log('API Response:', response);
        const recordsArray = response?.body?.data && Array.isArray(response.body.data) ? response.body.data : [];
        console.log('Records Array:', recordsArray);
        setRecords(recordsArray);
        setFilteredRecords(recordsArray);
      } catch (err) {
        console.error('Fetch Error:', err);
        setError('Failed to fetch AMC records');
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

      if (filters.contact_person) {
        filtered = filtered.filter(record =>
          record.contact_person?.toLowerCase().includes(filters.contact_person.toLowerCase())
        );
      }

      if (filters.id) {
        filtered = filtered.filter(record => {
          const idStr = record.id?.toString() || '';
          return idStr.includes(filters.id);
        });
      }

      if (filters.startDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.start_date) >= parseISO(filters.startDate);
          } catch {
            console.warn('Invalid date in record:', record);
            return false;
          }
        });
      }

      if (filters.endDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.end_date) <= parseISO(filters.endDate);
          } catch {
            console.warn('Invalid date in record:', record);
            return false;
          }
        });
      }

      if (filters.amc_type) {
        filtered = filtered.filter(record =>
          (record.is_expired ? 'Expired' : record.amc_type) === filters.amc_type
        );
      }

      if (filters.status) {
        filtered = filtered.filter(record =>
          (record.is_expired ? 'Expired' : record.status) === filters.status
        );
      }

      if (filters.service_provider) {
        filtered = filtered.filter(record =>
          record.service_provider === filters.service_provider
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
      contact_person: '',
      id: '',
      startDate: '',
      endDate: '',
      amc_type: '',
      status: '',
      service_provider: ''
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

  // CSV headers for export
  const csvHeaders = [
    { label: 'S.No', key: 'sno', transform: (_, index) => indexOfFirstRecord + index + 1 },
    { label: 'AMC ID', key: 'id' },
    { label: 'Contact Person', key: 'contact_person' },
    { label: 'Contact Number', key: 'contact_number' },
    { label: 'AMC Type', key: 'amc_type', transform: (value, _, record) => record.is_expired ? 'Expired' : value || 'N/A' },
    { label: 'Contract Value', key: 'contract_value' },
    { label: 'Duration (Years)', key: 'duration' },
    { label: 'Start Date', key: 'start_date', transform: (value) => value ? format(parseISO(value), 'yyyy-MM-dd') : 'N/A' },
    { label: 'End Date', key: 'end_date', transform: (value) => value ? format(parseISO(value), 'yyyy-MM-dd') : 'N/A' },
    { label: 'Service Frequency', key: 'service_frequency' },
    { label: 'Service Provider', key: 'service_provider' },
    { label: 'Status', key: 'status', transform: (value, _, record) => record.is_expired ? 'Expired' : value || 'N/A' },
    { label: 'Serial Number', key: 'serial_number', fallback: 'serial.serial_number' },
    { label: 'Notes', key: 'notes' },
    { label: 'Payment Terms', key: 'payment_terms' },
    { label: 'Is Expired', key: 'is_expired', transform: (value) => value ? 'Yes' : 'No' },
    { label: 'Free Extension', key: 'free_extension', transform: (value) => value ? 'Yes' : 'No' }
  ].map(header => ({
    ...header,
    transform: header.transform ? (value, _, record, index) => {
      const actualKey = record[header.key] !== undefined ? header.key : (header.fallback ? record[header.fallback] || record.serial?.[header.fallback.split('.')[1]] : undefined);
      return header.transform ? header.transform(actualKey || value, _, record, index) : (actualKey || value || 'N/A');
    } : undefined
  }));

  // Format date for display
  const formatDate = (date) => {
    try {
      return format(parseISO(date), 'MMM dd, yyyy');
    } catch (err) {
      console.warn('Invalid date:', date, err);
      return 'N/A';
    }
  };

  // Handle export button click
  const handleExportClick = () => {
    setShowExportPrompt(true);
  };

  // Export data
  const handleExportSelection = (type) => {
    setShowExportPrompt(false);
    if (type === 'all') {
      document.getElementById('export-all-csv').click();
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
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-3 md:mb-0">AMC Report</h1>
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
                filename="amc_report.csv"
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
                    name="contact_person"
                    placeholder="Filter by Contact Person"
                    value={filters.contact_person}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.contact_person && (
                    <button
                      onClick={() => resetFilter('contact_person')}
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
                    name="id"
                    placeholder="Filter by AMC ID"
                    value={filters.id}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.id && (
                    <button
                      onClick={() => resetFilter('id')}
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
                    name="service_provider"
                    value={filters.service_provider}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Service Providers</option>
                    {serviceProviders.map(provider => (
                      <option key={provider} value={provider}>{provider}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                <select
                  name="amc_type"
                  value={filters.amc_type}
                  onChange={handleFilterChange}
                  className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  <option value="">All AMC Types</option>
                  {amcTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
                <select
                  name="status"
                  value={filters.status}
                  onChange={handleFilterChange}
                  className="p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  <option value="">All Statuses</option>
                  {statuses.map(status => (
                    <option key={status} value={status}>{status}</option>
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
              <p className="text-xs text-gray-500">Active Contracts</p>
              <p className="text-base font-semibold text-green-600">
                {filteredRecords.filter(r => !r.is_expired && r.status === 'active').length}
              </p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Expired Contracts</p>
              <p className="text-base font-semibold text-red-600">
                {filteredRecords.filter(r => r.is_expired).length}
              </p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Current Page</p>
              <p className="text-base font-semibold">{currentPage} of {totalPages}</p>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">Loading AMC records...</p>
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
                      <th className="px-3 py-2">Contact</th>
                      <th className="px-3 py-2">Dates</th>
                      <th className="px-3 py-2">Contract Details</th>
                      <th className="px-3 py-2">AMC Type</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((record, index) => (
                      <React.Fragment key={record.id || index}>
                        <tr className={`hover:bg-gray-50 ${record.is_expired ? 'bg-red-50' : ''}`}>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                            {indexOfFirstRecord + index + 1}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-7 w-7 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-800 font-medium text-xs">
                                  {(record.contact_person || '').charAt(0) || '?'}
                                </span>
                              </div>
                              <div className="ml-2">
                                <div className="text-xs font-medium text-gray-900">
                                  {record.contact_person || 'Unknown'}
                                </div>
                                <div className="text-xs text-gray-500">
                                  ID: {record.id}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            <div>Start: {formatDate(record.start_date)}</div>
                            <div>End: {formatDate(record.end_date)}</div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            <div>Value: Rs.{parseFloat(record.contract_value || 0).toFixed(2)}</div>
                            <div>Duration: {record.duration} years</div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            <div>{record.is_expired ? 'Expired' : record.amc_type}</div>
                            <div className={record.is_expired ? 'text-red-600' : (record.status === 'active' ? 'text-green-600' : 'text-red-600')}>
                              {record.is_expired ? 'Expired' : record.status}
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs font-medium">
                            <button
                              onClick={() => toggleRowExpansion(record.id || index)}
                              className="text-blue-600 hover:text-blue-900 text-xs"
                            >
                              {expandedRows.has(record.id || index) ? 'Hide Details' : 'View Details'}
                            </button>
                          </td>
                        </tr>
                        {expandedRows.has(record.id || index) && (
                          <tr>
                            <td colSpan="6" className="px-3 py-3 bg-gray-50">
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                                <div>
                                  <span className="font-medium">Contact Number:</span> {record.contact_number || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Service Provider:</span> {record.service_provider || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Service Frequency:</span> {record.service_frequency || 'N/A'} times/year
                                </div>
                                <div>
                                  <span className="font-medium">Payment Terms:</span> {record.payment_terms || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Serial Number:</span> {record.serial?.serial_number || record.serial_number || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Is Expired:</span> {record.is_expired ? 'Yes' : 'No'}
                                </div>
                                <div>
                                  <span className="font-medium">Free Extension:</span> {record.free_extension ? 'Yes' : 'No'}
                                </div>
                                {record.notes && (
                                  <div className="col-span-2">
                                    <span className="font-medium">Notes:</span> {record.notes}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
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

export default AMCReport;