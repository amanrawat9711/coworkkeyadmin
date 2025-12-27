import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCsvUploadDetails, fetchCsvData, updateCsvData } from '../api';
import { PencilIcon, DocumentTextIcon } from '@heroicons/react/24/outline';
import toast, { Toaster } from 'react-hot-toast';
import { Dialog } from '@headlessui/react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const CsvManagement = () => {
  const [csvUploads, setCsvUploads] = useState([]);
  const [selectedCsvData, setSelectedCsvData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedPersonnel, setSelectedPersonnel] = useState(null);
  const [updatedRecords, setUpdatedRecords] = useState([]);
  const [csvPage, setCsvPage] = useState(1);
  const [employeePage, setEmployeePage] = useState(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const itemsPerPage = 10;
  const navigate = useNavigate();

  // Toggle sidebar
  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  // Fetch CSV upload details on mount
  useEffect(() => {
    const fetchUploads = async () => {
      setLoading(true);
      try {
        const response = await getCsvUploadDetails({
          start_date: '2025-01-01',
          end_date: '2025-04-26',
        });
        setCsvUploads(response.body.csv_files);
        setError(null);
        toast.success('CSV uploads fetched successfully');
      } catch (err) {
        setError(err.message);
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchUploads();
  }, []);

  // Handle fetching data for a specific CSV file
  const handleFetchCsvData = async (csvFileName) => {
    setLoading(true);
    setEmployeePage(1);
    try {
      const response = await fetchCsvData(csvFileName);
      setSelectedCsvData(response.body);
      setError(null);
      toast.success(`Data fetched for ${csvFileName}`);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Open modal with personnel records
  const handleOpenModal = (employee) => {
    console.log('Employee:', employee);
    console.log('Records:', employee.records);
    setSelectedPersonnel(employee);
    setUpdatedRecords(Array.isArray(employee.records) ? employee.records.map(record => ({ ...record })) : []);
    setShowModal(true);
  };

  // Handle modal close
  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedPersonnel(null);
    setUpdatedRecords([]);
  };

  // Handle record field changes in modal
  const handleRecordChange = (index, field, value) => {
    const newRecords = [...updatedRecords];
    newRecords[index] = { ...newRecords[index], [field]: value };
    setUpdatedRecords(newRecords);
  };

  // Handle updating records
  const handleUpdateRecords = async () => {
    setLoading(true);
    try {
      const response = await updateCsvData(selectedCsvData.csv_file_name, updatedRecords);
      setError(null);
      toast.success(`Updated ${response.body.updated_count} records`);
      await handleFetchCsvData(selectedCsvData.csv_file_name);
      handleCloseModal();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Pagination for CSV uploads
  const totalCsvPages = Math.ceil(csvUploads.length / itemsPerPage);
  const paginatedCsvUploads = csvUploads.slice(
    (csvPage - 1) * itemsPerPage,
    csvPage * itemsPerPage
  );

  // Pagination for employees
  const totalEmployeePages = selectedCsvData
    ? Math.ceil(selectedCsvData.employees.length / itemsPerPage)
    : 1;
  const paginatedEmployees = selectedCsvData
    ? selectedCsvData.employees.slice(
        (employeePage - 1) * itemsPerPage,
        employeePage * itemsPerPage
      )
    : [];

  return (
    <div className="flex h-screen bg-gray-100">
      <Toaster position="top-right" />
      <Sidebar collapsed={sidebarCollapsed} toggleCollapse={toggleSidebar} />

      {/* Main Content */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'}`}>
        <Navbar
          onLogout={() => {
            localStorage.removeItem('token');
            navigate('/login');
          }}
          onToggleSidebar={toggleSidebar}
        />

        {/* Content */}
        <div className="p-6 overflow-auto">
          {error && (
            <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>
          )}
          {loading && (
            <div className="flex justify-center">
              <svg
                className="animate-spin h-8 w-8 text-blue-500"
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

          {/* CSV Upload Details */}
          <div className="bg-white shadow rounded-lg p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4 text-gray-800">Uploaded CSV Files</h2>
            {paginatedCsvUploads.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          File Name
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Uploaded At
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Record Count
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Unique Personnel
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {paginatedCsvUploads.map((csv) => (
                        <tr key={csv.csv_file_name} className="hover:bg-gray-50">
                          <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            <div className="flex items-center">
                              <DocumentTextIcon className="h-5 w-5 text-blue-500 mr-2" />
                              {csv.csv_file_name}
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(csv.uploaded_at).toLocaleString()}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                              {csv.record_count}
                            </span>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                              {csv.unique_personnel}
                            </span>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-sm">
                            <button
                              onClick={() => handleFetchCsvData(csv.csv_file_name)}
                              disabled={loading}
                              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                            >
                              View Data
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* CSV Pagination */}
                <div className="mt-4 flex justify-between items-center">
                  <button
                    onClick={() => setCsvPage((prev) => Math.max(prev - 1, 1))}
                    disabled={csvPage === 1 || loading}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-700">
                    Page <span className="font-medium">{csvPage}</span> of <span className="font-medium">{totalCsvPages}</span>
                  </span>
                  <button
                    onClick={() => setCsvPage((prev) => Math.min(prev + 1, totalCsvPages))}
                    disabled={csvPage === totalCsvPages || loading}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No CSV files found</h3>
                <p className="mt-1 text-sm text-gray-500">Upload some CSV files to get started.</p>
              </div>
            )}
          </div>

          {/* Selected CSV Data */}
          {selectedCsvData && (
            <div className="bg-white shadow rounded-lg p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-800">
                  Data for: <span className="text-blue-600">{selectedCsvData.csv_file_name}</span>
                </h2>
                <div className="text-sm text-gray-500">
                  Total Records: <span className="font-medium">{selectedCsvData.total_records}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Personnel ID
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Card Number
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Records
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Cost Centre
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paginatedEmployees.map((employee) => (
                      <tr key={employee.personnel_id} className="hover:bg-gray-50">
                        <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {employee.personnel_id}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {`${employee.first_name} ${employee.last_name}`}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {employee.card_number}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-purple-100 text-purple-800">
                            {employee.total_records}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {employee.cost_centre}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          <span
                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              employee.status === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {employee.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm">
                          <button
                            onClick={() => handleOpenModal(employee)}
                            disabled={loading}
                            className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-yellow-600 hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 disabled:opacity-50"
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

              {/* Employee Pagination */}
              <div className="mt-4 flex justify-between items-center">
                <button
                  onClick={() => setEmployeePage((prev) => Math.max(prev - 1, 1))}
                  disabled={employeePage === 1 || loading}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-700">
                  Page <span className="font-medium">{employeePage}</span> of <span className="font-medium">{totalEmployeePages}</span>
                </span>
                <button
                  onClick={() => setEmployeePage((prev) => Math.min(prev + 1, totalEmployeePages))}
                  disabled={employeePage === totalEmployeePages || loading}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Update Modal */}
        {showModal && selectedPersonnel && (
          <Dialog
            open={showModal}
            onClose={handleCloseModal}
            className="fixed inset-0 z-50 overflow-y-auto"
          >
            <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
              <Dialog.Overlay className="fixed inset-0 bg-gray-500 opacity-75" />
              <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">
                &#8203;
              </span>
              <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-6xl sm:w-full">
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <Dialog.Title as="h3" className="text-lg leading-6 font-medium text-gray-900">
                    Update Records for {selectedPersonnel.first_name} {selectedPersonnel.last_name}
                  </Dialog.Title>
                  <div className="mt-4 max-h-[70vh] overflow-y-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date/Time</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Event Point</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Device Name</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Verify Type</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">In/Out Status</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Event Description</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Remarks</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {updatedRecords.map((record, index) => (
                          <tr key={index}>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <input
                                type="datetime-local"
                                value={record.date_time.slice(0, 16)}
                                onChange={(e) => handleRecordChange(index, 'date_time', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <select
                                value={record.event_point}
                                onChange={(e) => handleRecordChange(index, 'event_point', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              >
                                <option value="IN">IN</option>
                                <option value="OUT">OUT</option>
                                <option value="UNKNOWN">UNKNOWN</option>
                              </select>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <input
                                type="text"
                                value={record.device_name}
                                onChange={(e) => handleRecordChange(index, 'device_name', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <input
                                type="text"
                                value={record.verify_type}
                                onChange={(e) => handleRecordChange(index, 'verify_type', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <select
                                value={record.in_out_status}
                                onChange={(e) => handleRecordChange(index, 'in_out_status', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              >
                                <option value="IN">IN</option>
                                <option value="OUT">OUT</option>
                              </select>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <input
                                type="text"
                                value={record.event_description}
                                onChange={(e) => handleRecordChange(index, 'event_description', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <input
                                type="text"
                                value={record.remarks}
                                onChange={(e) => handleRecordChange(index, 'remarks', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                              />
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <select
                                value={record.status}
                                onChange={(e) => handleRecordChange(index, 'status', e.target.value)}
                                className="border rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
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
                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="button"
                    onClick={handleUpdateRecords}
                    disabled={loading}
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                  >
                    {loading ? 'Updating...' : 'Update Records'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClose_modal}
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    </div>
  );
};

export default CsvManagement;