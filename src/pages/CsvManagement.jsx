import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCsvUploadDetails } from '../api';
import { DocumentTextIcon } from '@heroicons/react/24/outline';
import toast, { Toaster } from 'react-hot-toast';
import { DatePicker } from 'antd';
import moment from 'moment';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const { RangePicker } = DatePicker;

const CsvManagement = () => {
  const [csvUploads, setCsvUploads] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [csvPage, setCsvPage] = useState(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dateRange, setDateRange] = useState([
    moment().subtract(90, 'days'),
    moment(),
  ]);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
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
      setIsMobile(window.innerWidth < 1024); // lg breakpoint in Tailwind
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch CSV upload details
  const fetchUploads = async (startDate, endDate) => {
    setLoading(true);
    try {
      const response = await getCsvUploadDetails({
        start_date: startDate.format('YYYY-MM-DD'),
        end_date: endDate.format('YYYY-MM-DD'),
      });
      
      if (!response || !response.body) {
        throw new Error('Invalid API response structure');
      }
      
      const csvFiles = response.body.csv_files || [];
      setCsvUploads(csvFiles);
      
      if (csvFiles.length === 0) {
        toast.info('No CSV files found for the selected date range.');
      }
    } catch (err) {
      if (err.message.includes('404') || err.response?.status === 404) {
        setCsvUploads([]);
        toast.info('No CSV files found for the selected date range.');
      } else {
        const errorMsg = `Failed to load CSV uploads: ${err.message || 'Unknown error'}`;
        setError(errorMsg);
        toast.error(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch CSV uploads on mount and when date range changes
  useEffect(() => {
    fetchUploads(dateRange[0], dateRange[1]);
  }, [dateRange]);

  // Handle date range change
  const handleDateRangeChange = (dates) => {
    if (dates && dates.length === 2) {
      const [startDate, endDate] = dates;
      if (startDate.isAfter(endDate)) {
        toast.error('Start date cannot be after end date.');
        return;
      }
      if (endDate.isAfter(moment())) {
        toast.error('End date cannot be in the future.');
        return;
      }
      setDateRange([startDate, endDate]);
      setCsvPage(1);
    } else {
      const defaultRange = [moment().subtract(90, 'days'), moment()];
      setDateRange(defaultRange);
      setCsvPage(1);
      toast.info('Invalid date range selected. Reverted to default range.');
    }
  };

  const handleSidebarToggle = useCallback(() => {
    if (window.innerWidth < 768) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobileSidebarOpen, sidebarCollapsed]);

  // Pagination for CSV uploads
  const totalCsvPages = Math.ceil(csvUploads.length / itemsPerPage);
  const paginatedCsvUploads = csvUploads.slice(
    (csvPage - 1) * itemsPerPage,
    csvPage * itemsPerPage
  );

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
        <div className="p-4 sm:p-6 md:p-8 overflow-auto">
          {error && (
            <div className="bg-red-100 text-red-700 p-2 sm:p-3 rounded-lg mb-4 text-xs sm:text-sm">{error}</div>
          )}
          {loading && (
            <div className="flex justify-center">
              <svg
                className="animate-spin h-6 w-6 sm:h-8 sm:w-8 text-teal-600"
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

          {/* Date Range Picker */}
          <div className="mb-4 pt-10">
            <h2 className="text-base sm:text-lg font-semibold text-gray-800 mb-2">Select Date Range</h2>
            <RangePicker
              format="YYYY-MM-DD"
              disabledDate={(current) => current && current > moment().endOf("day")}
              onChange={handleDateRangeChange}
              className="w-full sm:w-auto"
            />
          </div>

          {/* CSV Upload Details */}
          <div className="bg-white shadow-lg rounded-lg p-2 sm:p-4 mb-4">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-2">Uploaded CSV Files</h2>
            {paginatedCsvUploads.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-teal-100">
                    <thead className="bg-teal-50">
                      <tr>
                        <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                          File Name
                        </th>
                        <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                          Uploaded At
                        </th>
                        <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                          Record Count
                        </th>
                        <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                          Unique Personnel
                        </th>
                        <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-teal-100">
                      {paginatedCsvUploads.map((csv) => (
                        <tr key={csv.csv_file_name || Math.random()} className="hover:bg-teal-50">
                          <td className="px-2 sm:px-4 py-2 whitespace-nowrap text-sm sm:text-base font-medium text-gray-900">
                            <div className="flex items-center">
                              <DocumentTextIcon className="h-4 w-4 sm:h-5 sm:w-5 text-teal-600 mr-1 sm:mr-2" />
                              {csv.csv_file_name || 'Unknown'}
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 py-2 whitespace-nowrap text-sm sm:text-base text-gray-600">
                            {csv.uploaded_at
                              ? new Date(csv.uploaded_at).toLocaleString()
                              : 'N/A'}
                          </td>
                          <td className="px-2 sm:px-4 py-2 whitespace-nowrap text-sm sm:text-base text-gray-600">
                            <span className="px-1 sm:px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-teal-100 text-teal-800">
                              {csv.record_count || 0}
                            </span>
                          </td>
                          <td className="px-2 sm:px-4 py-2 whitespace-nowrap text-sm sm:text-base text-gray-600">
                            <span className="px-1 sm:px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-teal-100 text-teal-800">
                              {csv.unique_personnel || 0}
                            </span>
                          </td>
                          <td className="px-2 sm:px-4 py-2 whitespace-nowrap text-sm">
                            <button
                              onClick={() => navigate(`/csv-report/${encodeURIComponent(csv.csv_file_name)}`)}
                              disabled={loading || !csv.csv_file_name}
                              className="inline-flex items-center px-2 sm:px-3 py-1 sm:py-1.5 border border-transparent text-xs sm:text-sm font-medium rounded-md shadow-sm text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 disabled:opacity-50"
                            >
                              View Data
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-2 sm:mt-4 flex flex-col sm:flex-row justify-between items-center gap-2 sm:gap-4">
                  <button
                    onClick={() => setCsvPage((prev) => Math.max(prev - 1, 1))}
                    disabled={csvPage === 1 || loading}
                    className="w-full sm:w-auto inline-flex items-center px-2 sm:px-4 py-1 sm:py-2 border border-teal-300 text-xs sm:text-sm font-medium rounded-md text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <span className="text-xs sm:text-sm text-gray-600">
                    Page <span className="font-medium">{csvPage}</span> of{' '}
                    <span className="font-medium">{totalCsvPages || 1}</span>
                  </span>
                  <button
                    onClick={() => setCsvPage((prev) => Math.min(prev + 1, totalCsvPages))}
                    disabled={csvPage === totalCsvPages || loading}
                    className="w-full sm:w-auto inline-flex items-center px-2 sm:px-4 py-1 sm:py-2 border border-teal-300 text-xs sm:text-sm font-medium rounded-md text-teal-700 bg-white hover:bg-teal-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center py-4 sm:py-6">
                <DocumentTextIcon className="mx-auto h-8 w-8 sm:h-12 sm:w-12 text-teal-400" />
                <h3 className="mt-1 sm:mt-2 text-xs sm:text-sm font-medium text-gray-900">No CSV files found</h3>
                <p className="mt-1 text-xs sm:text-sm text-gray-600">
                  Try adjusting the date range or upload some CSV files.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CsvManagement;