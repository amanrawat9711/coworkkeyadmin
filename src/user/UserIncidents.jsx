import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';
import { getIncidentsByUserId, updateIncidentStatus } from '../api';
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';

const UserIncidents = () => {
    const [userId, setUserId] = useState(null);
    const [incidents, setIncidents] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('All');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [selectedIncidentId, setSelectedIncidentId] = useState(null);
    const [newStatus, setNewStatus] = useState('');
    const [remark, setRemark] = useState('');

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            try {
                const parsedUser = JSON.parse(storedUser);
                const userId = parsedUser?.id;
                if (userId && !isNaN(parseInt(userId))) {
                    setUserId(parseInt(userId));
                } else {
                    console.warn('Invalid or missing id in localStorage');
                }
            } catch (e) {
                console.error('Error parsing user from localStorage', e);
            }
        } else {
            console.warn('No user data in localStorage');
        }
    }, []);

    // Fetch incidents assigned to the user on load
    useEffect(() => {
        const fetchIncidents = async () => {
            if (!userId) {
                setError('User ID is required');
                return;
            }
            setIsLoading(true);
            try {
                const response = await getIncidentsByUserId(userId);
                console.log('User incidents response:', JSON.stringify(response, null, 2));
                const incidentsData = response?.body?.data?.incidents || [];
                const validIncidents = incidentsData
                    .map((incident) => ({
                        ...incident,
                        incident_id: parseInt(incident.incident_id) || null,
                        incident_type_id: incident.incident_type?.id || incident.incident_type_id,
                        user_id: incident.user_id ? String(incident.user_id) : null,
                    }))
                    .filter((incident) => {
                        if (!incident.incident_id || isNaN(incident.incident_id)) {
                            console.warn(`Invalid ID for incident: ${JSON.stringify(incident)}`);
                            return false;
                        }
                        return true;
                    });
                setIncidents(validIncidents);
                setError(null);
            } catch (err) {
                console.error('Error fetching user incidents:', err);
                setError(`Failed to load incidents: ${err.message}`);
                setIncidents([]);
            } finally {
                setIsLoading(false);
            }
        };
        fetchIncidents();
    }, [userId]);

    // Open modal for status update
    const openStatusUpdateModal = (incidentId, currentStatus) => {
        setSelectedIncidentId(incidentId);
        setNewStatus(currentStatus || 'open');
        setRemark('');
    };

    // Close modal
    const closeStatusUpdateModal = () => {
        setSelectedIncidentId(null);
        setNewStatus('');
        setRemark('');
    };

    // Handle status update
    const handleStatusUpdate = async (e) => {
        e.preventDefault();
        if (!newStatus || !remark.trim()) {
            setError('Please select a valid status and provide a remark');
            Swal.fire({
                title: 'Error',
                text: 'Please select a valid status and provide a remark',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }
        setIsLoading(true);
        try {
            const result = await updateIncidentStatus(selectedIncidentId, { status: newStatus, remark });
            console.log('Update status result:', JSON.stringify(result, null, 2));
            if (result.success) {
                setIncidents((prev) =>
                    prev.map((incident) =>
                        incident.incident_id === selectedIncidentId
                            ? {
                                ...incident,
                                status: newStatus,
                                updated_at: result.body?.data?.updated_at || incident.updated_at,
                            }
                            : incident
                    )
                );
                Swal.fire({
                    title: 'Success',
                    text: 'Incident status updated successfully!',
                    icon: 'success',
                    timer: 1000,
                    showConfirmButton: false,
                });
                setError(null);
                closeStatusUpdateModal();
            } else {
                throw new Error(result.message || 'Failed to update incident status');
            }
        } catch (err) {
            console.error('Error updating incident status:', err);
            setError(`Failed to update incident status: ${err.message}`);
            Swal.fire({
                title: 'Error',
                text: `Failed to update incident status: ${err.message}`,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    // Filter incidents based on search term and status
    const filteredIncidents = incidents.filter((incident) =>
        (incident.title?.toLowerCase().includes(searchTerm.toLowerCase()) || '') &&
        (filterStatus === 'All' || incident.status === filterStatus)
    );

    // Export to CSV
    const exportToCSV = () => {
        const headers = [
            "Incident ID",
            "Title",
            "Type",
            "Group",
            "Severity",
            "Status",
            "Created By",
            "Updated At"
        ];

        const rows = filteredIncidents.map((incident) => [
            incident.incident_id || 'N/A',
            `"${incident.title?.replace(/"/g, '""') || 'N/A'}"`,
            incident.incident_type?.name || 'Unknown',
            incident.incident_type?.group?.name || 'Unknown',
            incident.severity || 'N/A',
            incident.status || 'Open',
            incident.created_by?.name ? `"${incident.created_by.name} (${incident.created_by.email})"` : 'Unknown',
            `"${incident.updated_at ? new Date(incident.updated_at).toLocaleString() : 'N/A'}"`
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `user_incidents_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen bg-teal-50">
            <style>
                {`
                    .fixed-header {
                        position: sticky;
                        top: 0;
                        z-index: 10;
                        background-color: #e6fffa;
                    }
                    .table-container {
                        max-height: 600px;
                        overflow-y: auto;
                        overflow-x: auto;
                        white-space: nowrap;
                    }
                    .action-button, .filter-button {
                        transition: background-color 0.2s ease, transform 0.2s ease;
                    }
                    .action-button:hover, .filter-button:hover {
                        transform: scale(1.05);
                    }
                    .filter-button.active {
                        background-color: #0d9488;
                        color: white;
                    }
                    .table-container table {
                        min-width: 1000px; /* Ensure table is wide enough to show all columns */
                    }
                    .table-container th, .table-container td {
                        min-width: 150px; /* Minimum width for columns to prevent crowding */
                    }
                `}
            </style>
            <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <div className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 px-4`}>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="bg-white rounded-lg shadow p-6"
                >
                    <div className="mb-6">
                        <h2 className="text-xl font-bold text-gray-900 flex items-center">
                            <svg
                                className="w-6 h-6 mr-2 text-teal-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2V9a2 2 0 00-2-2h-2a2 2 0 00-2 2v10"
                                ></path>
                            </svg>
                            My Assigned Incidents
                        </h2>
                    </div>

                    {/* Search, Filter, and Export */}
                    <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
                            <div className="relative w-full sm:w-64">
                                <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                    <svg className="h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                                        <path
                                            fillRule="evenodd"
                                            d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                                            clipRule="evenodd"
                                        />
                                    </svg>
                                </div>
                                <input
                                    type="text"
                                    className="block w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md bg-white placeholder-gray-500 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                    placeholder="Search incidents by title..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    disabled={isLoading}
                                />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {['All', 'open', 'progress', 'completed', 'on_hold', 'pending'].map((status) => (
                                    <button
                                        key={status}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium filter-button ${
                                            filterStatus === status ? 'active bg-teal-600 text-white' : 'bg-teal-100 text-teal-700 hover:bg-teal-200'
                                        }`}
                                        onClick={() => setFilterStatus(status)}
                                        disabled={isLoading}
                                    >
                                        {status === 'All' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <p className="text-sm font-medium text-gray-700">
                                Total Incidents: <span className="text-teal-600">{filteredIncidents.length}</span>
                            </p>
                            <button
                                className="px-4 py-2 rounded-lg text-sm font-medium bg-teal-600 text-white hover:bg-teal-700 action-button"
                                onClick={exportToCSV}
                                disabled={isLoading || filteredIncidents.length === 0}
                            >
                                Export to CSV
                            </button>
                        </div>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            className="mb-6 bg-red-50 border-l-4 border-red-400 p-4 rounded-lg flex items-center"
                        >
                            <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                                <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 0 101.414 1.414L10 11.414l1.293 1.293a1 0 001.414-1.414L11.414 10l1.293-1.293a1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            <p className="ml-3 text-sm text-red-700">{error}</p>
                        </motion.div>
                    )}

                    {/* Loading State */}
                    {isLoading && !incidents.length && (
                        <div className="flex justify-center items-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-teal-500"></div>
                        </div>
                    )}

                    {/* Fallback UI */}
                    {!isLoading && filteredIncidents.length === 0 && !error && (
                        <div className="text-center py-8 text-gray-600 text-sm">
                            No incidents assigned to you.
                        </div>
                    )}

                    {/* Incidents Table */}
                    {!isLoading && filteredIncidents.length > 0 && (
                        <div className="bg-white rounded-lg shadow-lg overflow-hidden table-container">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="fixed-header bg-teal-100">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Incident ID</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Title</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Type</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Group</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Severity</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Status</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Created By</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Updated At</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    <AnimatePresence>
                                        {filteredIncidents.map((incident) => (
                                            <motion.tr
                                                key={incident.incident_id}
                                                initial={{ opacity: 0, y: -10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -10 }}
                                                transition={{ duration: 0.2 }}
                                                className="hover:bg-teal-50 transition-colors duration-150"
                                            >
                                                <td className="px-6 py-4 text-sm text-gray-900">{incident.incident_id}</td>
                                                <td className="px-6 py-4 text-sm text-gray-900">{incident.title || 'N/A'}</td>
                                                <td className="px-6 py-4 text-sm text-gray-900">{incident.incident_type?.name || 'Unknown'}</td>
                                                <td className="px-6 py-4 text-sm text-gray-900">{incident.incident_type?.group?.name || 'Unknown'}</td>
                                                <td className="px-6 py-4 text-sm text-gray-900">
                                                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                                                        incident.severity === 'High' ? 'bg-red-100 text-red-800' :
                                                        incident.severity === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                                                        incident.severity === 'Low' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                                                    }`}>
                                                        {incident.severity || 'N/A'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-900">
                                                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                                                        incident.status === 'open' ? 'bg-blue-100 text-blue-800' :
                                                        incident.status === 'progress' ? 'bg-yellow-100 text-yellow-800' :
                                                        incident.status === 'completed' ? 'bg-green-100 text-green-800' :
                                                        incident.status === 'on_hold' ? 'bg-gray-100 text-gray-800' :
                                                        incident.status === 'pending' ? 'bg-orange-100 text-orange-800' : 'bg-gray-100 text-gray-800'
                                                    }`}>
                                                        {incident.status ? incident.status.charAt(0).toUpperCase() + incident.status.slice(1).replace('_', ' ') : 'Open'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-900">
                                                    {incident.created_by?.name ? `${incident.created_by.name} (${incident.created_by.email})` : 'Unknown'}
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-900">
                                                    {incident.updated_at ? new Date(incident.updated_at).toLocaleString() : 'N/A'}
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-900">
                                                    <button
                                                        onClick={() => openStatusUpdateModal(incident.incident_id, incident.status)}
                                                        className="inline-flex items-center px-3 py-1 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 action-button disabled:opacity-50"
                                                        disabled={isLoading}
                                                    >
                                                        Update Status
                                                    </button>
                                                </td>
                                            </motion.tr>
                                        ))}
                                    </AnimatePresence>
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Status Update Modal */}
                    {selectedIncidentId && (
                        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex justify-center items-center">
                            <div className="bg-white p-6 rounded-lg shadow-lg max-w-md w-full">
                                <h2 className="text-xl font-bold mb-4">Update Incident Status (ID: {selectedIncidentId})</h2>
                                <form onSubmit={handleStatusUpdate}>
                                    <div className="mb-4">
                                        <label htmlFor="status" className="block text-sm font-medium text-gray-700">
                                            Status
                                        </label>
                                        <select
                                            id="status"
                                            value={newStatus}
                                            onChange={(e) => setNewStatus(e.target.value)}
                                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                            required
                                        >
                                            <option value="open">Open</option>
                                            <option value="progress">In Progress</option>
                                            <option value="completed">Completed</option>
                                            <option value="on_hold">On hold</option>
                                            <option value="pending">Pending</option>
                                        </select>
                                    </div>
                                    <div className="mb-4">
                                        <label htmlFor="remark" className="block text-sm font-medium text-gray-700">
                                            Remark
                                        </label>
                                        <textarea
                                            id="remark"
                                            value={remark}
                                            onChange={(e) => setRemark(e.target.value)}
                                            rows="4"
                                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                            placeholder="Enter a remark for the status update"
                                            required
                                        />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={closeStatusUpdateModal}
                                            className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors text-sm"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors text-sm"
                                            disabled={isLoading}
                                        >
                                            Submit
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </div>
    );
};

export default UserIncidents;