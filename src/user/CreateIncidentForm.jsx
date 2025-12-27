import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { getIncidentTypes, createIncident, fetchSeverities } from '../api';
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';

export default function CreateIncidentForm() {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [userId, setUserId] = useState(null);
    const [token, setToken] = useState(null);
    const [incidentTypes, setIncidentTypes] = useState([]);
    const [severities, setSeverities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        incident_type_id: '',
        severity: 'medium',
    });

    // Get userId and token from localStorage on mount
    useEffect(() => {
        const userData = localStorage.getItem('user');
        if (userData) {
            try {
                const parsedUser = JSON.parse(userData);
                const id = parsedUser.personnel_id;
                const userToken = parsedUser.token || localStorage.getItem('token');
                setUserId(id);
                setToken(userToken);
            } catch {
                setError('Failed to parse user data');
                setLoading(false);
            }
        } else {
            setError('No user data found');
            setLoading(false);
        }
    }, []);

    // Fetch incident types and severities
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [incidentTypesResponse, severitiesResponse] = await Promise.all([
                    getIncidentTypes(),
                    fetchSeverities(),
                ]);

                // Process incident types
                let rawIncidentData = incidentTypesResponse?.body?.data;
                let incidentDataArray = Array.isArray(rawIncidentData)
                    ? rawIncidentData
                    : typeof rawIncidentData === 'object' && rawIncidentData !== null
                    ? Object.values(rawIncidentData).filter(item => typeof item === 'object' && 'incident_type_id' in item)
                    : [];
                const processedIncidentTypes = incidentDataArray.map(type => ({
                    incident_type_id: type.incident_type_id,
                    name: type.name || 'Unnamed Type',
                }));
                setIncidentTypes(processedIncidentTypes);

                // Process severities
                let rawSeverityData = severitiesResponse?.body?.data;
                let severityDataArray = Array.isArray(rawSeverityData)
                    ? rawSeverityData
                    : typeof rawSeverityData === 'object' && rawSeverityData !== null
                    ? Object.values(rawSeverityData).filter(item => typeof item === 'object' && 'type' in item)
                    : [];
                const processedSeverities = severityDataArray
                    .filter(severity => severity && typeof severity.type === 'string' && severity.type.trim() !== '')
                    .map(severity => ({
                        id: severity.id,
                        type: severity.type,
                    }));
                setSeverities(processedSeverities);

                // Set default severity to first valid type or fallback to 'medium'
                setFormData(prev => ({
                    ...prev,
                    severity: processedSeverities[0]?.type || 'medium',
                }));

                setError(null);
            } catch (err) {
                setError('Failed to fetch incident types or severities');
                setIncidentTypes([]);
                setSeverities([]);
                setFormData(prev => ({ ...prev, severity: 'medium' }));
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleCreateIncident = async (e) => {
        e.preventDefault();
        if (!userId) {
            Swal.fire({
                text: 'User not authenticated',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }

        if (!formData.title.trim()) {
            Swal.fire({
                text: 'Title is required',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }

        if (!formData.incident_type_id || !incidentTypes.some(type => String(type.incident_type_id) === String(formData.incident_type_id))) {
            Swal.fire({
                text: 'Please select a valid incident type',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }

        if (!formData.severity || !severities.some(s => s.type === formData.severity)) {
            Swal.fire({
                text: 'Please select a valid severity',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }

        try {
            const incidentData = {
                userId,
                title: formData.title,
                description: formData.description,
                incident_type_id: parseInt(formData.incident_type_id),
                severity: formData.severity,
                createdAt: new Date().toISOString(),
                status: 'open',
            };

            await createIncident(incidentData);
            Swal.fire({
                text: 'Incident created successfully!',
                icon: 'success',
                timer: 1000,
                showConfirmButton: false,
            });
            setFormData({
                title: '',
                description: '',
                incident_type_id: '',
                severity: severities[0]?.type || 'medium',
                status: 'open',
            });
        } catch (err) {
            Swal.fire({
                text: `Failed to create incident: ${err.message}`,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        }
    };

    return (
        <div className="min-h-screen bg-teal-50">
            <style>
                {`
                    .action-button {
                        transition: background-color 0.2s ease, transform 0.2s ease;
                    }
                    .action-button:hover {
                        transform: scale(1.05);
                    }
                `}
            </style>
            <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 px-4`}>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto"
                >
                    <div className="mb-6">
                        <h1 className="text-xl font-bold text-gray-900 flex items-center">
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
                                    d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
                                ></path>
                            </svg>
                            Create Incident
                        </h1>
                    </div>

                    {loading && (
                        <div className="flex justify-center items-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-teal-500"></div>
                        </div>
                    )}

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

                    {!loading && !error && (
                        <form onSubmit={handleCreateIncident}>
                            <div className="mb-4">
                                <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                                    Title
                                </label>
                                <input
                                    type="text"
                                    id="title"
                                    name="title"
                                    value={formData.title}
                                    onChange={handleFormChange}
                                    className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                    placeholder="Enter incident title"
                                    required
                                />
                            </div>

                            <div className="mb-4">
                                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                                    Description
                                </label>
                                <textarea
                                    id="description"
                                    name="description"
                                    value={formData.description}
                                    onChange={handleFormChange}
                                    rows="4"
                                    className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                    placeholder="Enter incident description"
                                    required
                                />
                            </div>

                            <div className="mb-4">
                                <label htmlFor="incident_type_id" className="block text-sm font-medium text-gray-700 mb-2">
                                    Incident Type
                                </label>
                                <select
                                    id="incident_type_id"
                                    name="incident_type_id"
                                    value={formData.incident_type_id}
                                    onChange={handleFormChange}
                                    className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                    required
                                >
                                    <option value="">Select Incident Type</option>
                                    {incidentTypes.map(type => (
                                        <option key={type.incident_type_id} value={type.incident_type_id}>
                                            {type.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="mb-6">
                                <label htmlFor="severity" className="block text-sm font-medium text-gray-700 mb-2">
                                    Severity
                                </label>
                                <select
                                    id="severity"
                                    name="severity"
                                    value={formData.severity}
                                    onChange={handleFormChange}
                                    className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-teal-500 focus:border-teal-500 text-sm"
                                    required
                                >
                                    <option value="">Select Severity</option>
                                    {severities.length > 0 ? (
                                        severities.map(severity => (
                                            <option key={severity.id || severity.type} value={severity.type}>
                                                {severity.type.charAt(0).toUpperCase() + severity.type.slice(1)}
                                            </option>
                                        ))
                                    ) : (
                                        <option value="medium">Medium</option>
                                    )}
                                </select>
                            </div>

                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setFormData({
                                        title: '',
                                        description: '',
                                        incident_type_id: '',
                                        severity: severities[0]?.type || 'medium',
                                        status: 'open',
                                    })}
                                    className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors text-sm action-button"
                                >
                                    Clear
                                </button>
                                <button
                                    type="submit"
                                    className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors text-sm action-button"
                                >
                                    Submit
                                </button>
                            </div>
                        </form>
                    )}
                </motion.div>
            </main>
        </div>
    );
}