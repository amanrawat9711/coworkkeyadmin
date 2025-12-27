// New component: CsvReport.js
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchCsvData, updateCsvData } from '../api';
import { PencilIcon } from '@heroicons/react/24/outline';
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
  const [showModal, setShowModal] = useState(false);
  const [selectedPersonnel, setSelectedPersonnel] = useState(null);
  const [updatedRecords, setUpdatedRecords] = useState([]);
  const [employeePage, setEmployeePage] = useState(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [searchPersonnelId, setSearchPersonnelId] = useState('');
  const [searchName, setSearchName] = useState('');
  const [dateRange, setDateRange] = useState(null);
  const itemsPerPage = 10;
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

  // Handle modal open
  const handleOpenModal = (employee) => {
    if (!employee) return;
    console.log('Employee Data:', JSON.stringify(employee, null, 2));
    setSelectedPersonnel(employee);
    setUpdatedRecords(
      Array.isArray(employee.records)
        ? employee.records.map((record) => ({
            ...record,
            personnel_id: employee.personnel_id || '',
          }))
        : []
    );
    setShowModal(true);
  };

  // Handle modal close
  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedPersonnel(null);
    setUpdatedRecords([]);
  };

  // Handle record changes
  const handleRecordChange = (index, field, value) => {
    setUpdatedRecords((prev) => {
      const newRecords = [...prev];
      newRecords[index] = { ...newRecords[index], [field]: value };
      return newRecords;
    });
  };

  // Update records
  const handleUpdateRecords = async () => {
    if (!csvData?.csv_file_name || !Array.isArray(updatedRecords)) {
      toast.error('No valid data to update');
      return;
    }
    setLoading(true);
    try {
      for (const [index, record] of updatedRecords.entries()) {
        if (!record.personnel_id) {
          throw new Error(`Missing personnel ID for record ${index + 1}`);
        }
        if (!record.date_time || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(record.date_time)) {
          throw new Error(`Invalid date/time format for record ${index + 1}`);
        }
      }
      const response = await updateCsvData(csvData.csv_file_name, updatedRecords);
      const updatedCount = response?.body?.updated_count || 0;
      if (!updatedCount) {
        throw new Error('No records updated');
      }
      setError(null);
      toast.success(
        `Successfully updated ${updatedCount} record(s) for ${selectedPersonnel?.first_name || ''} ${
          selectedPersonnel?.last_name || ''
        }`
      );
      handleCloseModal();
      await fetchData();
    } catch (err) {
      let errorMessage = err.message || 'Unknown error';
      if (err.message?.includes('API Error 422')) {
        try {
          const errorData = JSON.parse(err.message.split(': ')[1] || '{}');
          const errorMessages = Object.values(errorData.errors || {})
            .flat()
            .join('; ');
          errorMessage = errorMessages || 'Validation failed';
        } catch (parseErr) {
          errorMessage = 'Validation failed: Unable to parse error details';
        }
      }
      const fullErrorMsg = `Failed to update records: ${errorMessage}`;
      setError(fullErrorMsg);
      toast.error(fullErrorMsg);
    } finally {
      setLoading(false);
    }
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
    let matchesDate = true;
    if (dateRange && dateRange[0] && dateRange[1]) {
      const start = dateRange[0].startOf('day');
      const end = dateRange[1].endOf('day');
      matchesDate = emp.records.some((rec) => {
        const dt = moment(rec.date_time);
        return dt.isBetween(start, end, null, '[]');
      });
    }
    return matchesId && matchesName && matchesDate;
  }) || [];

  // Get record count for employee (filtered by date if applicable)
  const getRecordCount = (emp) => {
    if (dateRange && dateRange[0] && dateRange[1]) {
      const start = dateRange[0].startOf('day');
      const end = dateRange[1].endOf('day');
      return emp.records.filter((rec) => {
        const dt = moment(rec.date_time);
        return dt.isBetween(start, end, null, '[]');
      }).length;
    }
    return emp.records?.length || 0;
  };

  // Pagination
  const totalEmployeePages = Math.ceil(filteredEmployees.length / itemsPerPage);
  const paginatedEmployees = filteredEmployees.slice(
    (employeePage - 1) * itemsPerPage,
    employeePage * itemsPerPage
  );

  // Export to CSV
  const handleExport = () => {
    if (!filteredEmployees.length) {
      toast.info('No data to export');
      return;
    }
    let records = filteredEmployees.flatMap((emp) => {
      let empRecords = emp.records;
      if (dateRange && dateRange[0] && dateRange[1]) {
        const start = dateRange[0].startOf('day');
        const end = dateRange[1].endOf('day');
        empRecords = empRecords.filter((rec) => {
          const dt = moment(rec.date_time);
          return dt.isBetween(start, end, null, '[]');
        });
      }
      return empRecords.map((rec) => ({
        personnel_id: emp.personnel_id,
        first_name: emp.first_name,
        last_name: emp.last_name,
        card_number: emp.card_number,
        cost_centre: emp.cost_centre || '',
        date_time: rec.date_time,
        event_point: rec.event_point,
        device_name: rec.device_name,
        verify_type: rec.verify_type,
        in_out_status: rec.in_out_status,
        event_description: rec.event_description,
        remarks: rec.remarks,
        status: rec.status,
      }));
    });

    records.sort((a, b) => moment(a.date_time).diff(moment(b.date_time)));

    const headers = [
      'personnel_id',
      'first_name',
      'last_name',
      'card_number',
      'cost_centre',
      'date_time',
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
    <div className="flex min-h-screen bg-teal-50">
      <Toaster position="top-center" reverseOrder={false} />
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${isMobile ? 'ml-0' : sidebarCollapsed ? 'ml-16' : 'ml-64'}`}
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Personnel ID</label>
                    <input
                      type="text"
                      value={searchPersonnelId}
                      onChange={(e) => setSearchPersonnelId(e.target.value)}
                      className="mt-1 block w-full border border-teal-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Name</label>
                    <input
                      type="text"
                      value={searchName}
                      onChange={(e) => setSearchName(e.target.value)}
                      className="mt-1 block w-full border border-teal-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Date Range</label>
                    <RangePicker
                      value={dateRange}
                      onChange={(dates) => setDateRange(dates)}
                      format="YYYY-MM-DD"
                      allowClear={true}
                      className="mt-1 w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Export Button */}
              <div className="mb-4">
                <button
                  onClick={handleExport}
                  disabled={loading || !filteredEmployees.length}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg shadow-sm text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 disabled:opacity-50"
                >
                  Export to CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-teal-100">
                  <thead className="bg-teal-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Personnel ID
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Card Number
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Records
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Cost Centre
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-teal-100">
                    {paginatedEmployees.map((employee) => (
                      <tr key={employee.personnel_id || Math.random()} className="hover:bg-teal-50">
                        <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {employee.personnel_id || 'N/A'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {(employee.first_name || '') + ' ' + (employee.last_name || '')}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                          {employee.card_number || 'N/A'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-teal-100 text-teal-800">
                            {getRecordCount(employee)}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                          {employee.cost_centre || 'N/A'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-600">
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
                        <td className="px-4 py-4 whitespace-nowrap text-sm">
                          <button
                            onClick={() => handleOpenModal(employee)}
                            disabled={loading}
                            className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-lg shadow-sm text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 disabled:opacity-50"
                          >
                            <PencilIcon className="h-4 w-4 mr-1" />
                            Update
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                <button
                  onClick={() => setEmployeePage((prev) => Math.max(prev - 1, 1))}
                  disabled={employeePage === 1 || loading}
                  className="w-full sm:w-auto inline-flex items-center px-4 py-2 border border-teal-300 text-sm font-medium rounded-lg text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page <span className="font-medium">{employeePage}</span> of{' '}
                  <span className="font-medium">{totalEmployeePages}</span>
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

          {/* Update Modal */}
          {showModal && selectedPersonnel && (
            <Dialog open={showModal} onClose={handleCloseModal} className="relative z-50">
              <DialogBackdrop
                className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
                aria-hidden="true"
              />
              <div className="fixed inset-0 z-10 overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
                  <DialogPanel className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 sm:max-w-7xl sm:w-full">
                    <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                      <DialogTitle as="h3" className="text-lg font-semibold text-gray-900">
                        Update Records for {(selectedPersonnel.first_name || '') + ' ' + (selectedPersonnel.last_name || '')}
                      </DialogTitle>
                      <div className="mt-4 max-h-[70vh] overflow-y-auto">
                        <table className="min-w-full divide-y divide-teal-100">
                          <thead className="bg-teal-50 sticky top-0">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Date/Time
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Event Point
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Device Name
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Verify Type
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                In/Out Status
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Event Description
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Remarks
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-teal-100">
                            {updatedRecords.map((record, index) => (
                              <tr key={index}>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <input
                                    type="datetime-local"
                                    value={record.date_time?.slice(0, 16) || ''}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'date_time', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Date and Time"
                                  />
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <select
                                    value={record.event_point || 'UNKNOWN'}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'event_point', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Event Point"
                                  >
                                    <option value="IN">IN</option>
                                    <option value="OUT">OUT</option>
                                    <option value="UNKNOWN">UNKNOWN</option>
                                  </select>
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <input
                                    type="text"
                                    value={record.device_name || ''}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'device_name', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Device Name"
                                  />
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <input
                                    type="text"
                                    value={record.verify_type || ''}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'verify_type', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Verify Type"
                                  />
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <select
                                    value={record.in_out_status || 'IN'}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'in_out_status', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="In/Out Status"
                                  >
                                    <option value="IN">IN</option>
                                    <option value="OUT">OUT</option>
                                  </select>
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <input
                                    type="text"
                                    value={record.event_description || ''}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'event_description', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Event Description"
                                  />
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <input
                                    type="text"
                                    value={record.remarks || ''}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'remarks', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Remarks"
                                  />
                                </td>
                                <td className="px-4 py-4 whitespace-nowrap">
                                  <select
                                    value={record.status || 'success'}
                                    onChange={(e) =>
                                      handleRecordChange(index, 'status', e.target.value)
                                    }
                                    className="border border-teal-300 rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
                                    aria-label="Status"
                                  >
                                    <option value="success">Success</option>
                                    <option value="fail">Fail</option>
                                  </select>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="bg-teal-50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                      <button
                        type="button"
                        onClick={handleUpdateRecords}
                        disabled={loading}
                        className="inline-flex w-full justify-center rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 sm:ml-3 sm:w-auto disabled:opacity-50"
                      >
                        {loading ? 'Updating...' : 'Update Records'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCloseModal}
                        disabled={loading}
                        className="mt-3 inline-flex w-full justify-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm ring-1 ring-teal-300 hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 sm:ml-3 sm:mt-0 sm:w-auto disabled:opacity-50"
                      >
                        Cancel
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