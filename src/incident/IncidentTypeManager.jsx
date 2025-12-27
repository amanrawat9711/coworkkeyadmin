import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';
import { getIncidentTypes, addIncidentType, updateIncidentType } from '../api';
import { getAllGroups } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const IncidentTypeManager = () => {
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [groups, setGroups] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({ name: '', group_id: '' });
  const [editingId, setEditingId] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [incidentResponse, groupsResponse] = await Promise.all([getIncidentTypes(), getAllGroups()]);
        console.log("Incident", incidentResponse);
        setIncidentTypes(incidentResponse?.body?.data || []);
        setGroups(groupsResponse?.body?.data || []);
        setError(null);
      } catch (err) {
        setError('Failed to load data.');
        setIncidentTypes([]);
        setGroups([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      Swal.fire({
        title: 'Error',
        text: 'Incident type name is required.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return false;
    }
    if (!formData.group_id) {
      Swal.fire({
        title: 'Error',
        text: 'Please select a group.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const payload = { name: formData.name.trim(), group_id: parseInt(formData.group_id) };
      if (editingId) {
        const result = await updateIncidentType(editingId, payload);
        if (result.success) {
          setIncidentTypes((prev) =>
            prev.map((type) => (type.incident_type_id === editingId ? { ...type, ...payload } : type))
          );
          Swal.fire({
            title: 'Success',
            text: 'Incident type updated successfully!',
            icon: 'success',
            timer: 1000,
            showConfirmButton: false,
            customClass: {
              popup: 'swal2-custom-popup',
              title: 'swal2-custom-title',
              content: 'swal2-custom-content',
            },
          });
        } else {
          throw new Error('Update failed.');
        }
      } else {
        const result = await addIncidentType(payload);
        if (result.success) {
          setIncidentTypes((prev) => [...prev, { incident_type_id: result.body?.data?.id, ...payload }]);
          Swal.fire({
            title: 'Success',
            text: 'Incident type added successfully!',
            icon: 'success',
            timer: 1000,
            showConfirmButton: false,
            customClass: {
              popup: 'swal2-custom-popup',
              title: 'swal2-custom-title',
              content: 'swal2-custom-content',
            },
          });
        } else {
          throw new Error('Add failed.');
        }
      }
      setFormData({ name: '', group_id: '' });
      setEditingId(null);
      setError(null);
    } catch (err) {
      setError(`Failed to ${editingId ? 'update' : 'add'} incident type.`);
      Swal.fire({
        title: 'Error',
        text: `Failed to ${editingId ? 'update' : 'add'} incident type.`,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (type) => {
    setFormData({
      name: type.name || '',
      group_id: type.group_id ? String(type.group_id) : '',
    });
    setEditingId(type.incident_type_id);
  };

  const filteredIncidentTypes = incidentTypes.filter((type) =>
    type.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-gray-900 mt-10">
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <div className="flex-1 flex flex-col">
        <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <main className={`flex-1 overflow-y-auto p-4 ${sidebarCollapsed ? 'ml-12' : 'ml-48'} mt-12`}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="max-w-3xl mx-auto bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 p-4"
          >
            <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
              <svg className="w-4 h-4 mr-1 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Incident Types
            </h2>
            <motion.div className="mb-4 bg-white dark:bg-gray-800 rounded-md p-3 shadow-sm">
              <h3 className="text-xs font-medium text-gray-900 dark:text-gray-200 mb-2">
                {editingId ? 'Edit Type' : 'Add Type'}
              </h3>
              <form onSubmit={handleSubmit}>
                <div className="flex flex-row items-end gap-2">
                  <div className="flex-1">
                    <label htmlFor="name" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                      Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      id="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="mt-0.5 block w-full border border-gray-300 dark:border-gray-600 rounded-md py-1.5 px-3 text-xs focus:ring-orange-500 focus:border-orange-500 dark:bg-gray-700 dark:text-gray-200"
                      placeholder="Name"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="group_id" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                      Group
                    </label>
                    <select
                      name="group_id"
                      id="group_id"
                      value={formData.group_id}
                      onChange={handleInputChange}
                      className="mt-0.5 block w-full border border-gray-300 dark:border-gray-600 rounded-md py-1.5 px-3 text-xs focus:ring-orange-500 focus:border-orange-500 dark:bg-gray-700 dark:text-gray-200"
                      disabled={isLoading || groups.length === 0}
                    >
                      <option value="">Select</option>
                      {groups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end gap-1">
                    {editingId && (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => {
                          setFormData({ name: '', group_id: '' });
                          setEditingId(null);
                        }}
                        className="px-2 py-1 border border-gray-300 dark:border-gray-600 text-xs font-medium rounded-md text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:ring-orange-500"
                        disabled={isLoading}
                      >
                        Cancel
                      </motion.button>
                    )}
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      type="submit"
                      disabled={isLoading}
                      className="px-2 py-1 border border-transparent text-xs font-medium rounded-md text-white bg-orange-600 hover:bg-orange-700 focus:ring-orange-500 disabled:bg-orange-400"
                    >
                      {isLoading ? 'Processing...' : editingId ? 'Update' : 'Add'}
                    </motion.button>
                  </div>
                </div>
              </form>
            </motion.div>
            <div className="mb-3 flex flex-col sm:flex-row justify-between gap-2">
              <div className="relative w-full sm:w-64">
                <svg className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
                <input
                  type="text"
                  className="w-full pl-8 pr-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-xs bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-200 focus:ring-orange-500 focus:border-orange-500"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="bg-white dark:bg-gray-700 px-2 py-1 rounded-md shadow-sm">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  Total: <span className="text-orange-600 dark:text-orange-400">{incidentTypes.length}</span>
                </p>
              </div>
            </div>
            {error && (
              <div className="mb-3 bg-red-50 dark:bg-red-900/50 border-l-4 border-red-400 dark:border-red-600 p-2">
                <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
              </div>
            )}
            {isLoading && !incidentTypes.length && (
              <div className="flex justify-center py-6">
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-orange-500 dark:border-orange-400"></div>
              </div>
            )}
            {!isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-white dark:bg-gray-800 shadow-sm rounded-md"
              >
                {filteredIncidentTypes.length === 0 ? (
                  <div className="px-3 py-6 text-center">
                    <h3 className="text-xs font-medium text-gray-900 dark:text-gray-200">No types found</h3>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                      {searchTerm ? 'Try different term' : 'No types created'}
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                    <AnimatePresence>
                      {filteredIncidentTypes.map((type) => (
                        <motion.li
                          key={type.incident_type_id}
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.2 }}
                          className="px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700"
                        >
                          <div className="flex items-center justify-between">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-orange-600 dark:text-orange-400 truncate">{type.name}</p>
                              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Group: {type.group?.name || 'Unknown'}</p>
                              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">ID: {type.incident_type_id}</p>
                            </div>
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => handleEdit(type)}
                              className="px-2 py-1 text-xs font-medium rounded-md text-white bg-orange-600 hover:bg-orange-700 focus:ring-orange-500 disabled:bg-orange-400"
                              disabled={isLoading}
                            >
                              Edit
                            </motion.button>
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
              </motion.div>
            )}
          </motion.div>
        </main>
      </div>
      <style jsx global>{`
        .swal2-custom-popup {
          border-radius: 6px;
          padding: 12px;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
          background: #ffffff;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .dark .swal2-custom-popup {
          background: #1f2937;
          color: #e5e7eb;
        }
        .swal2-custom-title {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 6px;
        }
        .dark .swal2-custom-title {
          color: #ffffff;
        }
        .swal2-custom-content {
          font-size: 0.75rem;
          color: #4b5563;
        }
        .dark .swal2-custom-content {
          color: #d1d5db;
        }
      `}</style>
    </div>
  );
};

export default IncidentTypeManager;