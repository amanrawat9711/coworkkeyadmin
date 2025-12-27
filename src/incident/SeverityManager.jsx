import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import {
  fetchSeverities,
  createSeverity,
  updateSeverity,
  deleteSeverity,
  disableSeverity
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const SeverityManager = () => {
  const [severities, setSeverities] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [newSeverity, setNewSeverity] = useState({ type: '', allocated_time: '' });
  const [editingSeverity, setEditingSeverity] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const severitiesPerPage = 10;

  // Calculate time elapsed since creation
  const getTimeElapsed = (createdAt) => {
    if (!createdAt) return 'N/A';
    try {
      const createdDate = new Date(createdAt);
      const now = new Date();
      const diffMs = now - createdDate;
      const diffMinutes = Math.floor(diffMs / (1000 * 60));
      return `${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''}`;
    } catch (err) {
      console.warn(`Invalid created_at for severity: ${createdAt}`, err);
      return 'N/A';
    }
  };

  // Format allocated_time for display
  const formatAllocatedTime = (time) => {
    if (!time && time !== 0) return 'N/A';
    return `${time} minute${time !== 1 ? 's' : ''}`;
  };

  // Fetch severities on load
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const response = await fetchSeverities();
        console.log('Severities response:', JSON.stringify(response, null, 2));
        const severitiesData = response?.body?.data || [];
        const validSeverities = severitiesData.filter(severity => {
          if (!severity.id || isNaN(severity.id)) {
            console.warn(`Invalid ID for severity: ${JSON.stringify(severity)}`);
            return false;
          }
          return true;
        });
        setSeverities(validSeverities);
        setError(null);
      } catch (err) {
        console.error('Error fetching severities:', err);
        setError('Failed to load severities.');
        setSeverities([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // Handle create severity
  const handleCreateSeverity = async () => {
    if (!newSeverity.type.trim()) {
      setError('Severity type is required.');
      return;
    }
    if (!newSeverity.allocated_time.trim()) {
      setError('Allocated time is required.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await createSeverity({
        ...newSeverity,
        allocated_time: parseInt(newSeverity.allocated_time)
      });
      console.log('Create severity result:', JSON.stringify(result, null, 2));
      if (result.success) {
        const newSeverityData = result.body?.data;
        setSeverities([...severities, newSeverityData]);
        setNewSeverity({ type: '', allocated_time: '' });
        Swal.fire({
          title: 'Success',
          text: `Severity created successfully! Time: ${getTimeElapsed(newSeverityData.created_at)}`,
          icon: 'success',
          timer: 1500,
          showConfirmButton: false
        });
        setError(null);
      } else {
        throw new Error(result.message || 'Failed to create severity');
      }
    } catch (err) {
      console.error('Error creating severity:', err);
      setError(`Failed to create severity: ${err.message}`);
      Swal.fire({
        title: 'Error',
        text: `Failed to create severity: ${err.message}`,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle update severity
  const handleUpdateSeverity = async (id) => {
    if (!editingSeverity.type.trim()) {
      setError('Severity type is required.');
      return;
    }
    if (!editingSeverity.allocated_time.trim()) {
      setError('Allocated time is required.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await updateSeverity(id, {
        ...editingSeverity,
        allocated_time: parseInt(editingSeverity.allocated_time)
      });
      console.log('Update severity result:', JSON.stringify(result, null, 2));
      if (result.success) {
        setSeverities(severities.map(severity =>
          severity.id === id ? { ...severity, ...result.body?.data } : severity
        ));
        setEditingSeverity(null);
        Swal.fire({
          title: 'Success',
          text: 'Severity updated successfully!',
          icon: 'success',
          timer: 1000,
          showConfirmButton: false
        });
        setError(null);
      } else {
        throw new Error(result.message || 'Failed to update severity');
      }
    } catch (err) {
      console.error('Error updating severity:', err);
      setError(`Failed to update severity: ${err.message}`);
      Swal.fire({
        title: 'Error',
        text: `Failed to update severity: ${err.message}`,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle delete severity
  const handleDeleteSeverity = async (id) => {
    const confirm = await Swal.fire({
      title: 'Are you sure?',
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
      customClass: {
        popup: 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-200 shadow-2xl',
        confirmButton: 'bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg',
        cancelButton: 'bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg'
      }
    });
    if (!confirm.isConfirmed) return;

    setIsLoading(true);
    try {
      const result = await deleteSeverity(id);
      console.log('Delete severity result:', JSON.stringify(result, null, 2));
      if (result.success) {
        setSeverities(severities.filter(severity => severity.id !== id));
        Swal.fire({
          title: 'Success',
          text: 'Severity deleted successfully!',
          icon: 'success',
          timer: 1000,
          showConfirmButton: false
        });
        setError(null);
      } else {
        throw new Error(result.message || 'Failed to delete severity');
      }
    } catch (err) {
      console.error('Error deleting severity:', err);
      setError(`Failed to delete severity: ${err.message}`);
      Swal.fire({
        title: 'Error',
        text: `Failed to delete severity: ${err.message}`,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle disable severity
  const handleDisableSeverity = async (id) => {
    const confirm = await Swal.fire({
      title: 'Are you sure?',
      text: 'This will disable the severity.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Disable',
      cancelButtonText: 'Cancel',
      customClass: {
        popup: 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-200 shadow-2xl',
        confirmButton: 'bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg',
        cancelButton: 'bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg'
      }
    });
    if (!confirm.isConfirmed) return;

    setIsLoading(true);
    try {
      const result = await disableSeverity(id);
      console.log('Disable severity result:', JSON.stringify(result, null, 2));
      if (result.success) {
        setSeverities(severities.map(severity =>
          severity.id === id ? { ...severity, is_active: false } : severity
        ));
        Swal.fire({
          title: 'Success',
          text: 'Severity disabled successfully!',
          icon: 'success',
          timer: 1000,
          showConfirmButton: false
        });
        setError(null);
      } else {
        throw new Error(result.message || 'Failed to disable severity');
      }
    } catch (err) {
      console.error('Error disabling severity:', err);
      setError(`Failed to disable severity: ${err.message}`);
      Swal.fire({
        title: 'Error',
        text: `Failed to disable severity: ${err.message}`,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Filter severities based on search term
  const filteredSeverities = severities.filter((severity) =>
    severity.type?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Pagination logic
  const indexOfLastSeverity = currentPage * severitiesPerPage;
  const indexOfFirstSeverity = indexOfLastSeverity - severitiesPerPage;
  const currentSeverities = filteredSeverities.slice(indexOfFirstSeverity, indexOfLastSeverity);
  const totalPages = Math.ceil(filteredSeverities.length / severitiesPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // Color coding for status
  const getStatusColor = (isActive) => {
    return isActive
      ? 'bg-green-100 dark:bg-green-800/30 text-green-900 dark:text-green-100'
      : 'bg-gray-100 dark:bg-gray-700/50 text-gray-900 dark:text-gray-100';
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-100 to-gray-300 dark:from-gray-900 dark:to-gray-700 mt-10">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-16 md:ml-20' : 'ml-16 md:ml-64'} pt-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto`}>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-4 sm:p-6">
          <div className="mb-4 flex items-center">
            <svg className="w-6 h-6 mr-2 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v3m0 0v3m0-3h-3m3 0h3m-9 6a9 9 0 1118 0 9 9 0 01-18 0z"></path>
            </svg>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">Severity Manager</h2>
          </div>

          {/* Search and Stats */}
          <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="relative w-full sm:w-64 md:w-72">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="text"
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm dark:text-gray-200 shadow-sm"
                placeholder="Search severities..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="bg-white dark:bg-gray-800 px-4 py-2 rounded-lg shadow-sm">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                Total Severities: <span className="text-orange-600">{severities.length}</span>
              </p>
            </div>
          </div>

          {/* Create Severity Form */}
          <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg shadow-sm">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3">
              {editingSeverity ? 'Edit Severity' : 'Create New Severity'}
            </h3>
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
              <input
                type="text"
                className="w-full sm:flex-1 min-w-[150px] px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm shadow-sm"
                placeholder="Severity Type"
                value={editingSeverity ? editingSeverity.type : newSeverity.type}
                onChange={(e) =>
                  editingSeverity
                    ? setEditingSeverity({ ...editingSeverity, type: e.target.value })
                    : setNewSeverity({ ...newSeverity, type: e.target.value })
                }
              />
              <input
                type="number"
                className="w-full sm:flex-1 min-w-[150px] px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm shadow-sm"
                placeholder="Allocated Time (number of minutes)"
                value={editingSeverity ? editingSeverity.allocated_time : newSeverity.allocated_time}
                onChange={(e) =>
                  editingSeverity
                    ? setEditingSeverity({ ...editingSeverity, allocated_time: e.target.value })
                    : setNewSeverity({ ...newSeverity, allocated_time: e.target.value })
                }
              />
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    if (editingSeverity) {
                      handleUpdateSeverity(editingSeverity.id);
                    } else {
                      handleCreateSeverity();
                    }
                  }}
                  className="px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-lg shadow-sm hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50"
                  disabled={isLoading}
                >
                  {editingSeverity ? 'Update' : 'Create'}
                </button>
                {editingSeverity && (
                  <button
                    onClick={() => setEditingSeverity(null)}
                    className="px-4 py-2 bg-gray-300 text-gray-800 text-sm font-medium rounded-lg shadow-sm hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 bg-red-100 dark:bg-red-900/30 border-l-4 border-red-400 p-4 rounded-lg shadow-sm flex items-center">
              <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <p className="ml-3 text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          )}

          {/* Loading State */}
          {isLoading && !severities.length && (
            <div className="flex justify-center items-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>
            </div>
          )}

          {/* Fallback UI */}
          {!isLoading && severities.length === 0 && !error && (
            <div className="text-center py-4 text-gray-600 dark:text-gray-400 text-sm bg-white dark:bg-gray-800 rounded-lg shadow-sm">
              No severities found. Please create a new severity.
            </div>
          )}

          {/* Severities Table */}
          {!isLoading && currentSeverities.length > 0 && (
            <>
              <div className="w-full bg-white dark:bg-gray-800 rounded-xl shadow-xl overflow-x-auto">
                <table className="w-full divide-y divide-gray-200 dark:divide-gray-700 table-auto min-w-[600px]">
                  <thead className="bg-gray-100 dark:bg-gray-700">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">ID</th>
                      <th className="px-3 py-2 text-left text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Type</th>
                      <th className="px-3 py-2 text-left text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Allocated Time</th>
                      <th className="px-3 py-2 text-left text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Time Since Creation</th>
                      <th className="px-3 py-2 text-left text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Status</th>
                      <th className="px-3 py-2 text-left text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {currentSeverities.map((severity) => (
                      <tr
                        key={severity.id}
                        className={`${getStatusColor(severity.is_active)}`}
                      >
                        <td className="px-3 py-2 text-xs sm:text-sm">{severity.id}</td>
                        <td className="px-3 py-2 text-xs sm:text-sm truncate max-w-[150px] sm:max-w-xs">{severity.type}</td>
                        <td className="px-3 py-2 text-xs sm:text-sm">{formatAllocatedTime(severity.allocated_time)}</td>
                        <td className="px-3 py-2 text-xs sm:text-sm">{getTimeElapsed(severity.created_at)}</td>
                        <td className="px-3 py-2 text-xs sm:text-sm">{severity.is_active ? 'Active' : 'Disabled'}</td>
                        <td className="px-3 py-2 text-xs sm:text-sm">
                          <div className="flex flex-col sm:flex-row gap-2">
                            <button
                              onClick={() => setEditingSeverity(severity)}
                              className="px-3 py-1 bg-blue-600 text-white rounded-lg shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 text-xs sm:text-sm"
                              disabled={isLoading}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteSeverity(severity.id)}
                              className="px-3 py-1 bg-red-600 text-white rounded-lg shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 text-xs sm:text-sm"
                              disabled={isLoading}
                            >
                              Delete
                            </button>
                            {severity.is_active && (
                              <button
                                onClick={() => handleDisableSeverity(severity.id)}
                                className="px-3 py-1 bg-yellow-600 text-white rounded-lg shadow-sm hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 disabled:opacity-50 text-xs sm:text-sm"
                                disabled={isLoading}
                              >
                                Disable
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Pagination Controls */}
              <div className="mt-4 flex justify-center items-center gap-2 flex-wrap">
                <button
                  onClick={() => paginate(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-orange-600 text-white rounded-lg shadow-sm hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-700 dark:text-gray-200">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => paginate(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 bg-orange-600 text-white rounded-lg shadow-sm hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  Next
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SeverityManager;