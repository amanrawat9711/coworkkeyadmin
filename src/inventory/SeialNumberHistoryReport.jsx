import React, { useState, useEffect } from 'react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { getSerialNumberHistories } from '../api';
import { format, parseISO } from 'date-fns';
import { CSVLink } from 'react-csv';
import { 
  FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, 
  FiCalendar, FiMapPin, FiSearch, FiUser 
} from 'react-icons/fi';

const SerialNumberHistoryReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    assigned: '',
    status: '',
    location: ''
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(100);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [expandedRows, setExpandedRows] = useState(new Set());

  // Get unique values for filter dropdowns
  const statuses = [...new Set(records.map(item => item.status))].filter(Boolean);
  const locations = [...new Set(records.map(item => item.source_inventory?.name || item.destination_inventory?.name))].filter(Boolean);
  const assignedUsers = [...new Set(records.map(item => item.assigned_user?.name))].filter(Boolean);

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        setLoading(true);
        const response = await getSerialNumberHistories();
        console.log('API Response:', response);
        // Extract and normalize the data array
        const recordsArray = Array.isArray(response?.body?.data) 
          ? response.body.data.map(record => ({
              ...record,
              date: record.created_at, // Map created_at to date
              location: record.source_inventory?.name || record.destination_inventory?.name || 'N/A', // Map location
            }))
          : [];
        console.log('Normalized Records:', recordsArray);
        setRecords(recordsArray);
        setFilteredRecords(recordsArray);
      } catch (err) {
        console.error('Fetch Error:', err);
        setError('Failed to fetch serial number histories. Please try again later.');
        setFilteredRecords([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRecords();
  }, []);

  useEffect(() => {
    const applyFilters = () => {
      let filtered = Array.isArray(records) ? [...records] : [];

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

      if (filters.assigned) {
        filtered = filtered.filter(record => 
          record.assigned_user?.name?.toLowerCase().includes(filters.assigned.toLowerCase())
        );
      }

      if (filters.status) {
        filtered = filtered.filter(record => record.status === filters.status);
      }

      if (filters.location) {
        filtered = filtered.filter(record => 
          (record.source_inventory?.name || record.destination_inventory?.name || 'N/A') === filters.location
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
      startDate: '',
      endDate: '',
      assigned: '',
      status: '',
      location: ''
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
    { label: 'Serial Number', key: 'serial_number' },
    { label: 'Date', key: 'date', transform: (value) => value ? format(parseISO(value), 'MMM dd, yyyy') : 'N/A' },
    { label: 'Status', key: 'status' },
    { label: 'Location', key: 'location' },
    { label: 'Assigned User', key: 'assigned_user.name' },
    { label: 'Item Code', key: 'move_order.item_code' },
  ];

  const formatDate = (date) => {
    try {
      return format(parseISO(date), 'MMM dd, yyyy');
    } catch (err) {
      console.warn('Invalid date in record:', date, err);
      return 'N/A';
    }
  };

  const isFailedRow = (record) => {
    return record.status === 'failed'; // Adjust if other failure statuses exist
  };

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
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-3 md:mb-0">Serial Number History Report</h1>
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
                filename="serial_number_history.csv"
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
            <div className="mb-4 p-2 bg-white rounded-md shadow-sm border border-gray-200">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[120px]">
                  <div className="absolute inset-y-0 left-0 pl-1.5 flex items-center pointer-events-none">
                    <FiCalendar className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="date"
                    name="startDate"
                    value={filters.startDate}
                    onChange={handleFilterChange}
                    className="pl-6 pr-6 py-0.5 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                  />
                  {filters.startDate && (
                    <button
                      onClick={() => resetFilter('startDate')}
                      className="absolute inset-y-0 right-0 pr-1.5 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative flex-1 min-w-[120px]">
                  <div className="absolute inset-y-0 left-0 pl-1.5 flex items-center pointer-events-none">
                    <FiCalendar className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="date"
                    name="endDate"
                    value={filters.endDate}
                    onChange={handleFilterChange}
                    className="pl-6 pr-6 py-0.5 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                  />
                  {filters.endDate && (
                    <button
                      onClick={() => resetFilter('endDate')}
                      className="absolute inset-y-0 right-0 pr-1.5 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative flex-1 min-w-[120px]">
                  <div className="absolute inset-y-0 left-0 pl-1.5 flex items-center pointer-events-none">
                    <FiUser className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="assigned"
                    placeholder="Assigned User"
                    value={filters.assigned}
                    onChange={handleFilterChange}
                    className="pl-6 pr-6 py-0.5 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                  />
                  {filters.assigned && (
                    <button
                      onClick={() => resetFilter('assigned')}
                      className="absolute inset-y-0 right-0 pr-1.5 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative flex-1 min-w-[120px]">
                  <select
                    name="status"
                    value={filters.status}
                    onChange={handleFilterChange}
                    className="pl-2 pr-6 py-0.5 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Statuses</option>
                    {statuses.map(status => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>
                <div className="relative flex-1 min-w-[120px]">
                  <div className="absolute inset-y-0 left-0 pl-1.5 flex items-center pointer-events-none">
                    <FiMapPin className="text-gray-400 w-3 h-3" />
                  </div>
                  <select
                    name="location"
                    value={filters.location}
                    onChange={handleFilterChange}
                    className="pl-6 pr-6 py-0.5 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Locations</option>
                    {locations.map(location => (
                      <option key={location} value={location}>{location}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleSearch}
                  className="flex items-center bg-blue-600 text-white px-2 py-0.5 rounded-md hover:bg-blue-700 transition-colors text-xs"
                >
                  <FiSearch className="mr-1 w-3 h-3" /> Search
                </button>
                <button
                  onClick={clearFilters}
                  className="px-2 py-0.5 text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md transition-colors"
                >
                  Clear Filters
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
              <p className="text-xs text-gray-500">Assigned Records</p>
              <p className="text-base font-semibold">{filteredRecords.filter(r => r.status === 'assigned').length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Completed Records</p>
              <p className="text-base font-semibold">{filteredRecords.filter(r => r.move_order?.status === 'completed').length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Current Page</p>
              <p className="text-base font-semibold">{currentPage} of {totalPages}</p>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">Loading serial number histories...</p>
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
                      <th className="px-3 py-2">Serial Number</th>
                      <th className="px-3 py-2">Item Code</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Assigned User</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((record, index) => {
                      const isFailed = isFailedRow(record);
                      const statusClass = isFailed ? 'text-red-600' : 'text-green-600';

                      return (
                        <React.Fragment key={record.id}>
                          <tr className={`hover:bg-gray-50 ${isFailed ? 'bg-red-50' : ''}`}>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                              {indexOfFirstRecord + index + 1}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                              {record.serial_number || 'N/A'}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {record.move_order?.item_code || 'N/A'}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {formatDate(record.date)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs">
                              <span className={statusClass}>{record.status || 'N/A'}</span>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                              {record.assigned_user?.name || 'N/A'}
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
                              <td colSpan="7" className="px-3 py-3 bg-gray-50">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-xs">
                                  <div><span className="font-medium">ID:</span> {record.id}</div>
                                  <div><span className="font-medium">Serial Number:</span> {record.serial_number || 'N/A'}</div>
                                  <div><span className="font-medium">Item Code:</span> {record.move_order?.item_code || 'N/A'}</div>
                                  <div><span className="font-medium">Date:</span> {formatDate(record.date)}</div>
                                  <div><span className="font-medium">Status:</span> {record.status || 'N/A'}</div>
                                  <div><span className="font-medium">Location:</span> {record.location || 'N/A'}</div>
                                  <div><span className="font-medium">Assigned User:</span> {record.assigned_user?.name || 'N/A'}</div>
                                  <div><span className="font-medium">Move Order Status:</span> {record.move_order?.status || 'N/A'}</div>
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

export default SerialNumberHistoryReport;