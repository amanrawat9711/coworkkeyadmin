import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchCsvData } from '../api';
import { EyeIcon } from '@heroicons/react/24/outline';
import toast, { Toaster } from 'react-hot-toast';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { DatePicker } from 'antd';
import moment from 'moment';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const { RangePicker } = DatePicker;

const CsvReport = () => {
  const { fileName } = useParams();
  const decodedFileName = decodeURIComponent(fileName);
  const [csvData, setCsvData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedViewPersonnel, setSelectedViewPersonnel] = useState(null);
  const [employeePage, setEmployeePage] = useState(1);
  const [viewPage, setViewPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [viewItemsPerPage, setViewItemsPerPage] = useState(10);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [searchPersonnelId, setSearchPersonnelId] = useState('');
  const [searchName, setSearchName] = useState('');
  const [viewDateRange, setViewDateRange] = useState(null);
  const navigate = useNavigate();

  // Toggle sidebar
  const toggleSidebar = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  // Detect mobile view
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch CSV data
  const fetchData = async () => {
    setLoading(true);
    setEmployeePage(1);
    try {
      const response = await fetchCsvData(decodedFileName);
      const data = response?.body;
      if (!data?.csv_file_name || !Array.isArray(data?.employees)) {
        throw new Error('Invalid CSV data');
      }
      console.log('Fetched CSV Data:', data);
      setCsvData(data);
      setError(null);
      toast.success(`Loaded data for ${decodedFileName}`);
    } catch (err) {
      const errorMsg = `Failed to load CSV data: ${err.message || 'Unknown error'}`;
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [decodedFileName]);

  // Handle view modal open
  const handleOpenViewModal = (employee) => {
    if (!employee) return;
    console.log('Selected Employee:', employee);
    console.log('Employee Records:', employee.records);
    setSelectedViewPersonnel(employee);
    setViewPage(1);
    setViewDateRange(null);
    setShowViewModal(true);
  };

  // Handle view modal close
  const handleCloseViewModal = () => {
    setShowViewModal(false);
    setSelectedViewPersonnel(null);
    setViewDateRange(null);
    setViewPage(1);
  };

  const handleSidebarToggle = useCallback(() => {
    if (window.innerWidth < 768) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobileSidebarOpen, sidebarCollapsed]);

  // Filter employees
  const filteredEmployees = csvData?.employees?.filter((emp) => {
    const matchesId = String(emp.personnel_id || '').includes(searchPersonnelId);
    const fullName = `${emp.first_name || ''} ${emp.last_name || ''}`.toLowerCase();
    const matchesName = fullName.includes(searchName.toLowerCase());
    return matchesId && matchesName;
  }) || [];

  // Get record count for employee
  const getRecordCount = (emp) => {
    return emp.records?.length || 0;
  };

  // Pagination for main table
  const effectiveItemsPerPage = itemsPerPage === 'All' ? 999999 : itemsPerPage;
  const totalEmployeePages = Math.ceil(filteredEmployees.length / effectiveItemsPerPage);
  const paginatedEmployees = filteredEmployees.slice(
    (employeePage - 1) * effectiveItemsPerPage,
    employeePage * effectiveItemsPerPage
  );

  // Handle items per page change
  const handleItemsPerPageChange = (value) => {
    setItemsPerPage(value);
    setEmployeePage(1);
  };

  // Handle page jump
  const handlePageJump = (e) => {
    const page = parseInt(e.target.value, 10);
    if (page >= 1 && page <= totalEmployeePages) {
      setEmployeePage(page);
    }
  };

  // Get filtered records for view modal
  const getFilteredRecords = (emp) => {
    let records = emp?.records || [];
    console.log('All Records for Employee:', records);
    if (viewDateRange && viewDateRange[0] && viewDateRange[1]) {
      const startStr = viewDateRange[0].format('YYYY-MM-DD');
      const endStr = viewDateRange[1].format('YYYY-MM-DD');
      console.log('Filter Start:', startStr);
      console.log('Filter End:', endStr);

      records = records.filter((rec) => {
        if (!rec.date_time) return false;
        // Extract date string directly for comparison (avoids timezone issues)
        const recordDateStr = rec.date_time.substring(0, 10);
        console.log(`Record Date: ${rec.date_time}, Extracted: ${recordDateStr}`);
        return recordDateStr >= startStr && recordDateStr <= endStr;
      });
      console.log('Filtered Records:', records);
    }
    return records;
  };

  // Pagination for view modal
  const filteredViewRecords = getFilteredRecords(selectedViewPersonnel);
  const effectiveViewItemsPerPage = viewItemsPerPage === 'All' ? 999999 : viewItemsPerPage;
  const totalViewPages = Math.ceil(filteredViewRecords.length / effectiveViewItemsPerPage);
  const paginatedViewRecords = filteredViewRecords.slice(
    (viewPage - 1) * effectiveViewItemsPerPage,
    viewPage * effectiveViewItemsPerPage
  );

  // Handle view items per page change
  const handleViewItemsPerPageChange = (value) => {
    setViewItemsPerPage(value);
    setViewPage(1);
  };

  // Handle view page jump
  const handleViewPageJump = (e) => {
    const page = parseInt(e.target.value, 10);
    if (page >= 1 && page <= totalViewPages) {
      setViewPage(page);
    }
  };

  // Reset view page when date range changes
  useEffect(() => {
    setViewPage(1);
  }, [viewDateRange]);

  // Export to CSV
  const handleExport = () => {
    if (!filteredEmployees.length) {
      toast.info('No data to export');
      return;
    }
    let records = filteredEmployees.flatMap((emp) => {
      return emp.records.map((rec) => ({
        personnel_id: emp.personnel_id,
        first_name: emp.first_name,
        last_name: emp.last_name,
        card_number: emp.card_number,
        cost_centre: emp.cost_centre || '',
        date: moment.utc(rec.date_time, 'YYYY-MM-DD HH:mm:ss').isValid()
          ? moment.utc(rec.date_time, 'YYYY-MM-DD HH:mm:ss').format('YYYY-MM-DD')
          : 'N/A',
        time: moment.utc(rec.date_time, 'YYYY-MM-DD HH:mm:ss').isValid()
          ? moment.utc(rec.date_time, 'YYYY-MM-DD HH:mm:ss').format('HH:mm:ss')
          : 'N/A',
        event_point: rec.event_point,
        device_name: rec.device_name,
        verify_type: rec.verify_type,
        in_out_status: rec.in_out_status,
        event_description: rec.event_description,
        remarks: rec.remarks,
        status: rec.status,
      }));
    });

    records.sort((a, b) => {
      const aDateTime = moment.utc(a.date + ' ' + a.time, 'YYYY-MM-DD HH:mm:ss');
      const bDateTime = moment.utc(b.date + ' ' + b.time, 'YYYY-MM-DD HH:mm:ss');
      return aDateTime.diff(bDateTime);
    });

    const headers = [
      'personnel_id',
      'first_name',
      'last_name',
      'card_number',
      'cost_centre',
      'date',
      'time',
      'event_point',
      'device_name',
      'verify_type',
      'in_out_status',
      'event_description',
      'remarks',
      'status',
    ];

    const csvRows = records.map((row) =>
      headers.map((field) => JSON.stringify(row[field] || '').replace(/"/g, '""')).join(',')
    );

    const csvContent = [headers.join(','), ...csvRows].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${decodedFileName}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex min-h-screen bg-teal-50 mt-12">
      <Toaster position="top-center" reverseOrder={false} />
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          isMobile ? 'ml-0' : sidebarCollapsed ? 'ml-16' : 'ml-64'
        }`}
      >
        <Navbar
          onSidebarToggle={toggleSidebar}
          showHamburger={isMobile || !sidebarCollapsed}
          onLogout={() => {
            localStorage.removeItem('token');
            navigate('/login');
          }}
        />
        <div className="p-10 sm:p-6 md:p-8 overflow-auto">
          {error && (
            <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6 text-sm">{error}</div>
          )}
          {loading && (
            <div className="flex justify-center">
              <svg
                className="animate-spin h-8 w-8 text-teal-600"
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
                  d="M4 12a8 8 0 018-8v8h8a8 8 0 01-8 8 8 8 0 01-8-8z"
                ></path>
              </svg>
            </div>
          )}

          {csvData && (
            <div className="bg-white shadow-lg rounded-lg p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-800">
                  Data for:{' '}
                  <span className="text-teal-600">{csvData.csv_file_name || 'Unknown'}</span>
                </h2>
                <div className="text-sm text-gray-600 mt-2 sm:mt-0">
                  Total Records:{' '}
                  <span className="font-medium">{csvData.total_records || 0}</span>
                </div>
              </div>

              {/* Filters */}
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-gray-800 mb-2">Filters</h2>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-[200px]">
                    <label className="block text-sm font-medium text-gray-700">Personnel ID</label>
                    <input
                      type="text"
                      value={searchPersonnelId}
                      onChange={(e) => setSearchPersonnelId(e.target.value)}
                      className="mt-1 block w-full border border-teal-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div className="w-[200px]">
                    <label className="block text-sm font-medium text-gray-700">Name</label>
                    <input
                      type="text"
                      value={searchName}
                      onChange={(e) => setSearchName(e.target.value)}
                      className="mt-1 block w-full border border-teal-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <button
                    onClick={() => {
                      setEmployeePage(1); // Reset page on filter apply
                    }}
                    className="px-4 py-2 text-sm font-medium rounded-lg text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500"
                  >
                    Apply
                  </button>
                  <button
                    onClick={handleExport}
                    className="px-4 py-2 text-sm font-medium rounded-lg text-teal-600 border border-teal-600 hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500"
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-teal-100">
                  <thead className="bg-teal-50">
                    <tr>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Personnel ID
                      </th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Card Number
                      </th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Records
                      </th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Cost Centre
                      </th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-teal-100">
                    {paginatedEmployees.map((employee) => (
                      <tr key={employee.personnel_id || Math.random()} className="hover:bg-teal-50">
                        <td className="px-2 py-2 whitespace-nowrap text-xs font-medium text-gray-900">
                          {employee.personnel_id || 'N/A'}
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                          {(employee.first_name || '') + ' ' + (employee.last_name || '')}
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-600">
                          {employee.card_number || 'N/A'}
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-600">
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-teal-100 text-teal-800">
                            {getRecordCount(employee)}
                          </span>
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-600">
                          {employee.cost_centre || 'N/A'}
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-600">
                          <span
                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              employee.status === 'success'
                                ? 'bg-teal-100 text-teal-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {employee.status || 'Unknown'}
                          </span>
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-xs flex space-x-2">
                          <button
                            onClick={() => handleOpenViewModal(employee)}
                            disabled={loading}
                            className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded-lg shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                          >
                            <EyeIcon className="h-3 w-3 mr-1" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-600">Items per page:</label>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => handleItemsPerPageChange(e.target.value === 'All' ? 'All' : parseInt(e.target.value))}
                    className="border border-teal-300 rounded-lg px-2 py-1 text-sm"
                  >
                    <option>10</option>
                    <option>25</option>
                    <option>50</option>
                    <option>100</option>
                    <option>All</option>
                  </select>
                </div>
                <button
                  onClick={() => setEmployeePage((prev) => Math.max(prev - 1, 1))}
                  disabled={employeePage === 1 || loading}
                  className="w-full sm:w-auto inline-flex items-center px-4 py-2 border border-teal-300 text-sm font-medium rounded-lg text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page{' '}
                  <input
                    type="number"
                    min={1}
                    max={totalEmployeePages}
                    value={employeePage}
                    onChange={handlePageJump}
                    className="w-12 border border-teal-300 rounded-lg px-1 py-1 text-sm text-center"
                  />{' '}
                  of <span className="font-medium">{totalEmployeePages}</span>
                </span>
                <button
                  onClick={() => setEmployeePage((prev) => Math.min(prev + 1, totalEmployeePages))}
                  disabled={employeePage === totalEmployeePages || loading}
                  className="w-full sm:w-auto inline-flex items-center px-4 py-2 border border-teal-300 text-sm font-medium rounded-lg text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}

          {/* View Modal */}
          {showViewModal && selectedViewPersonnel && (
            <Dialog open={showViewModal} onClose={handleCloseViewModal} className="relative z-50">
              <DialogBackdrop
                className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
                aria-hidden="true"
              />
              <div className="fixed inset-0 z-10 overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
                  <DialogPanel className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 sm:max-w-7xl sm:w-full">
                    <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                      <DialogTitle as="h3" className="text-lg font-semibold text-gray-900">
                        View Records for {(selectedViewPersonnel.first_name || '') + ' ' + (selectedViewPersonnel.last_name || '')}
                      </DialogTitle>
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700">Date Range</label>
                        <RangePicker
                          className="w-full"
                          format="YYYY-MM-DD"
                          disabledDate={(current) => current && current > moment().endOf('day')}
                          value={viewDateRange}
                          onChange={(dates) => {
                            console.log('Selected Date Range:', dates ? dates.map((d) => d.format('YYYY-MM-DD')) : null);
                            setViewDateRange(dates ? dates : null);
                            setViewPage(1);
                          }}
                        />
                      </div>

                      <div className="mt-4 max-h-[70vh] overflow-y-auto">
                        <table className="min-w-full divide-y divide-teal-100">
                          <thead className="bg-teal-50 sticky top-0">
                            <tr>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Date
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Time
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Event Point
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Device Name
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Verify Type
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                In/Out Status
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Event Description
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Remarks
                              </th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-teal-100">
                            {paginatedViewRecords.length > 0 ? (
                              paginatedViewRecords.map((record, index) => (
                                <tr key={index}>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {moment.utc(record.date_time, 'YYYY-MM-DD HH:mm:ss').isValid()
                                      ? moment.utc(record.date_time, 'YYYY-MM-DD HH:mm:ss').format('YYYY-MM-DD')
                                      : 'N/A'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {moment.utc(record.date_time, 'YYYY-MM-DD HH:mm:ss').isValid()
                                      ? moment.utc(record.date_time, 'YYYY-MM-DD HH:mm:ss').format('HH:mm:ss')
                                      : 'N/A'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.event_point || 'UNKNOWN'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.device_name || 'N/A'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.verify_type || 'N/A'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.in_out_status || 'IN'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.event_description || 'N/A'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.remarks || 'N/A'}
                                  </td>
                                  <td className="px-2 py-2 whitespace-nowrap text-xs text-gray-900">
                                    {record.status || 'success'}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan="9" className="px-2 py-4 text-center text-xs text-gray-500">
                                  No records found for the selected date range
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                        <div className="flex items-center gap-2">
                          <label className="text-sm text-gray-600">Items per page:</label>
                          <select
                            value={viewItemsPerPage}
                            onChange={(e) => handleViewItemsPerPageChange(e.target.value === 'All' ? 'All' : parseInt(e.target.value))}
                            className="border border-teal-300 rounded-lg px-2 py-1 text-sm"
                          >
                            <option>10</option>
                            <option>25</option>
                            <option>50</option>
                            <option>100</option>
                            <option>All</option>
                          </select>
                        </div>
                        <button
                          onClick={() => setViewPage((prev) => Math.max(prev - 1, 1))}
                          disabled={viewPage === 1 || filteredViewRecords.length === 0}
                          className="w-full sm:w-auto inline-flex items-center px-4 py-2 border border-teal-300 text-sm font-medium rounded-lg text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                        >
                          Previous
                        </button>
                        <span className="text-sm text-gray-600">
                          Page{' '}
                          <input
                            type="number"
                            min={1}
                            max={totalViewPages}
                            value={viewPage}
                            onChange={handleViewPageJump}
                            className="w-12 border border-teal-300 rounded-lg px-1 py-1 text-sm text-center"
                          />{' '}
                          of <span className="font-medium">{totalViewPages}</span>
                        </span>
                        <button
                          onClick={() => setViewPage((prev) => Math.min(prev + 1, totalViewPages))}
                          disabled={viewPage === totalViewPages || filteredViewRecords.length === 0}
                          className="w-full sm:w-auto inline-flex items-center px-4 py-2 border border-teal-300 text-sm font-medium rounded-lg text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                    <div className="bg-teal-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                      <button
                        type="button"
                        onClick={handleCloseViewModal}
                        className="mt-3 inline-flex w-full justify-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm ring-1 ring-teal-300 hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 sm:ml-3 sm:mt-0 sm:w-auto"
                      >
                        Close
                      </button>
                    </div>
                  </DialogPanel>
                </div>
              </div>
            </Dialog>
          )}
        </div>
      </div>
    </div>
  );
};

export default CsvReport;