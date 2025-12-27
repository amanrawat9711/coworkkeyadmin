import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';
import { getVendors, createVendor } from '../api';
import UserNavbar from '../components/common/Navbar';
import UserSidebar from '../components/common/Sidebar';

const VendorManagement = () => {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [vendors, setVendors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        company_name: '',
        company_email: '',
        phone: '',
        address: '',
        gst_no: '',
    });
    const [showForm, setShowForm] = useState(false); // State to toggle form visibility

    // Fetch vendors on mount
    useEffect(() => {
        const fetchVendors = async () => {
            setLoading(true);
            try {
                const response = await getVendors();
                const vendorData = response?.body?.data || [];
                const processedVendors = Array.isArray(vendorData)
                    ? vendorData.map(vendor => ({
                          id: vendor.id,
                          name: vendor.name || 'Unknown',
                          email: vendor.email || 'N/A',
                          company_name: vendor.company_name || 'Unknown',
                          company_email: vendor.company_email || 'N/A',
                          phone: vendor.phone || 'N/A',
                          address: vendor.address || 'N/A',
                          gst_no: vendor.gst_no || 'N/A',
                          status: vendor.status || 'active',
                      }))
                    : [];
                setVendors(processedVendors);
                setError(null);
            } catch (err) {
                setError(`Failed to load vendors: ${err.message}`);
                setVendors([]);
            } finally {
                setLoading(false);
            }
        };
        fetchVendors();
    }, []);

    // Handle form input changes
    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    // Validate GST number (Indian GSTIN: 15 characters, e.g., 22AAAAA0000A1Z5)
    const validateGST = (gst) => {
        if (gst.trim() === '') return true; // GST is optional
        const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        return gstRegex.test(gst);
    };

    // Handle vendor creation
    const handleCreateVendor = async (e) => {
        e.preventDefault();
        if (!formData.name.trim() || !formData.email.trim() || !formData.company_name.trim() || !formData.company_email.trim()) {
            Swal.fire({
                text: 'Name, email, company name, and company email are required',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                },
            });
            return;
        }
        if (!validateGST(formData.gst_no)) {
            Swal.fire({
                html: 'Invalid GST number. It must be 15 characters in the format: <br>2 digits, 5 letters, 4 digits, 1 letter, 1 digit/letter, Z, 1 digit/letter <br>(e.g., 22AAAAA0000A1Z5)',
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                },
            });
            return;
        }

        try {
            const vendorData = {
                name: formData.name,
                email: formData.email,
                company_name: formData.company_name,
                company_email: formData.company_email,
                phone: formData.phone,
                address: formData.address,
                gst_no: formData.gst_no,
                status: 'active',
            };
            const response = await createVendor(vendorData);
            if (response.success) {
                setVendors(prev => [...prev, {
                    id: response.body?.data?.id || Date.now(),
                    ...vendorData,
                }]);
                setFormData({ name: '', email: '', company_name: '', company_email: '', phone: '', address: '', gst_no: '' });
                Swal.fire({
                    text: 'Vendor created successfully!',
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
                throw new Error(response.message || 'Failed to create vendor');
            }
        } catch (err) {
            let errorMessage = err.message || 'Failed to create vendor';
            if (err.message.includes('422')) {
                try {
                    const errorData = JSON.parse(err.message.split('422: ')[1]);
                    if (errorData.errors) {
                        const errorMessages = Object.values(errorData.errors).flat().join('<br>');
                        Swal.fire({
                            html: `Failed to create vendor:<br>${errorMessages}`,
                            icon: 'error',
                            timer: 2000,
                            showConfirmButton: false,
                            customClass: {
                                popup: 'swal2-custom-popup',
                                title: 'swal2-custom-title',
                                content: 'swal2-custom-content',
                            },
                        });
                        return;
                    }
                } catch (parseError) {
                    console.error('Error parsing 422 response:', parseError);
                }
            }
            Swal.fire({
                text: errorMessage,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                },
            });
        }
    };

    // Export vendors to CSV
    const exportToCSV = () => {
        const headers = ['ID', 'Name', 'Email', 'Company Name', 'Company Email', 'Phone', 'Address', 'GST Number', 'Status'];
        const rows = vendors.map(vendor => [
            vendor.id,
            `"${vendor.name.replace(/"/g, '""')}"`,
            `"${vendor.email.replace(/"/g, '""')}"`,
            `"${vendor.company_name.replace(/"/g, '""')}"`,
            `"${vendor.company_email.replace(/"/g, '""')}"`,
            `"${vendor.phone.replace(/"/g, '""')}"`,
            `"${vendor.address.replace(/"/g, '""')}"`,
            `"${vendor.gst_no.replace(/"/g, '""')}"`,
            vendor.status,
        ]);
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `vendors_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen bg-orange-50 dark:bg-gray-900">
            <style jsx global>{`
                .fixed-header {
                    position: sticky;
                    top: 0;
                    z-index: 10;
                    background-color: #38b2ac;
                    color: #ffffff;
                }
                .table-container {
                    max-height: 400px;
                    overflow-y: auto;
                    overflow-x: auto;
                    white-space: nowrap;
                }
                .table-container table {
                    min-width: 1000px;
                }
                .table-container th,
                .table-container td {
                    min-width: 120px;
                }
                .skeleton {
                    animation: pulse 1.5s infinite;
                    background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
                    background-size: 200% 100%;
                }
                @keyframes pulse {
                    0% {
                        background-position: 200% 0;
                    }
                    100% {
                        background-position: -200% 0;
                    }
                }
                .swal2-custom-popup {
                    border-radius: 8px;
                    padding: 15px;
                    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.1);
                    background: #ffffff;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                }
                .dark .swal2-custom-popup {
                    background: #1f2937;
                    color: #e5e7eb;
                }
                .swal2-custom-title {
                    font-size: 1.25rem;
                    font-weight: 600;
                    color: #1f2937;
                    margin-bottom: 6px;
                }
                .dark .swal2-custom-title {
                    color: #ffffff;
                }
                .swal2-custom-content {
                    font-size: 0.875rem;
                    color: #4b5563;
                }
                .dark .swal2-custom-content {
                    color: #d1d5db;
                }
                .toggle-button {
                    transition: background-color 0.2s ease, transform 0.2s ease;
                }
                .toggle-button:hover {
                    transform: scale(1.05);
                }
            `}</style>
            <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 px-4 max-w-6xl mx-auto`}>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6 mb-6"
                >
                    <div className="mb-4 flex justify-between items-center">
                        <h1 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                            <svg
                                className="w-4 h-4 mr-2 text-orange-600 dark:text-orange-400"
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
                            Create Vendor
                        </h1>
                        <motion.button
                            onClick={() => setShowForm(!showForm)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="bg-orange-600 dark:bg-orange-700 text-white px-3 py-1.5 rounded-md text-xs font-medium toggle-button"
                        >
                            {showForm ? 'Hide Form' : 'Show Form'}
                        </motion.button>
                    </div>

                    <AnimatePresence>
                        {showForm && (
                            <motion.form
                                onSubmit={handleCreateVendor}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.3 }}
                                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                            >
                                <div>
                                    <label htmlFor="name" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Contact Name *
                                    </label>
                                    <input
                                        type="text"
                                        id="name"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleFormChange}
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="Enter contact name"
                                        required
                                        aria-required="true"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="email" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Contact Email *
                                    </label>
                                    <input
                                        type="email"
                                        id="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleFormChange}
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="Enter contact email"
                                        required
                                        aria-required="true"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="company_name" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Company Name *
                                    </label>
                                    <input
                                        type="text"
                                        id="company_name"
                                        name="company_name"
                                        value={formData.company_name}
                                        onChange={handleFormChange}
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="Enter company name"
                                        required
                                        aria-required="true"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="company_email" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Company Email *
                                    </label>
                                    <input
                                        type="email"
                                        id="company_email"
                                        name="company_email"
                                        value={formData.company_email}
                                        onChange={handleFormChange}
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="Enter company email"
                                        required
                                        aria-required="true"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="phone" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Phone
                                    </label>
                                    <input
                                        type="text"
                                        id="phone"
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleFormChange}
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="Enter vendor phone"
                                    />
                                </div>

                                <div>
                                    <label htmlFor="gst_no" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        GST Number
                                    </label>
                                    <input
                                        type="text"
                                        id="gst_no"
                                        name="gst_no"
                                        value={formData.gst_no}
                                        onChange={handleFormChange}
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="e.g., 22AAAAA0000A1Z5"
                                    />
                                </div>

                                <div className="sm:col-span-2">
                                    <label htmlFor="address" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Address
                                    </label>
                                    <textarea
                                        id="address"
                                        name="address"
                                        value={formData.address}
                                        onChange={handleFormChange}
                                        rows="3"
                                        className="block w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs transition-colors duration-200"
                                        placeholder="Enter vendor address"
                                    />
                                </div>

                                <div className="sm:col-span-2 flex justify-end gap-2">
                                    <motion.button
                                        type="button"
                                        onClick={() => setFormData({ name: '', email: '', company_name: '', company_email: '', phone: '', address: '', gst_no: '' })}
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        className="bg-gray-500 dark:bg-gray-600 text-white px-3 py-1.5 rounded-md hover:bg-gray-600 dark:hover:bg-gray-700 text-xs font-medium toggle-button"
                                    >
                                        Clear
                                    </motion.button>
                                    <motion.button
                                        type="submit"
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        className="bg-orange-600 dark:bg-orange-700 text-white px-3 py-1.5 rounded-md hover:bg-orange-700 dark:hover:bg-orange-800 text-xs font-medium toggle-button"
                                    >
                                        Submit
                                    </motion.button>
                                </div>
                            </motion.form>
                        )}
                    </AnimatePresence>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6"
                >
                    <div className="mb-4 flex justify-between items-center">
                        <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                            <svg
                                className="w-4 h-4 mr-2 text-orange-600 dark:text-orange-400"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 0112 0 2 2 0 012 2v8a2 2 0 01-2 2h-2a2 2 0 01-2-2"
                                ></path>
                            </svg>
                            Vendor Report
                        </h2>
                        <motion.button
                            onClick={exportToCSV}
                            disabled={loading || vendors.length === 0}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="px-3 py-1.5 rounded-md text-xs font-medium bg-orange-600 dark:bg-orange-700 text-white hover:bg-orange-700 dark:hover:bg-orange-800 disabled:bg-orange-400 dark:disabled:bg-orange-600 toggle-button"
                        >
                            Export to CSV
                        </motion.button>
                    </div>

                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            className="mb-4 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 dark:border-red-600 p-3 rounded-lg flex items-center"
                        >
                            <svg className="h-4 w-4 text-red-400 dark:text-red-300" fill="currentColor" viewBox="0 0 20 20">
                                <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 0 101.414 1.414L10 11.414l1.293 1.293a1 0 001.414-1.414L11.414 10l1.293-1.293a1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            <p className="ml-2 text-xs text-red-700 dark:text-red-300">{error}</p>
                        </motion.div>
                    )}

                    {loading && (
                        <div className="table-container">
                            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                <thead className="fixed-header">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">ID</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Contact Name</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Contact Email</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Company Name</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Company Email</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Phone</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Address</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">GST Number</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {[...Array(5)].map((_, index) => (
                                        <tr key={index} className="animate-pulse">
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-12 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-32 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-48 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-32 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-48 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-28 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-64 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-36 skeleton"></div></td>
                                            <td className="px-4 py-2"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20 skeleton"></div></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {!loading && vendors.length === 0 && !error && (
                        <div className="text-center py-6 text-gray-600 dark:text-gray-400 text-xs">
                            No vendors available.
                        </div>
                    )}

                    {!loading && vendors.length > 0 && (
                        <div className="table-container">
                            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                <thead className="fixed-header">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">ID</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Contact Name</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Contact Email</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Company Name</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Company Email</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Phone</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Address</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">GST Number</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-white uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    <AnimatePresence>
                                        {vendors.map(vendor => (
                                            <motion.tr
                                                key={vendor.id}
                                                initial={{ opacity: 0, y: -10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -10 }}
                                                transition={{ duration: 0.2 }}
                                                className="hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors duration-150"
                                            >
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.id}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.name}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.email}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.company_name}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.company_email}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.phone}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.address}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">{vendor.gst_no}</td>
                                                <td className="px-4 py-2 text-xs text-gray-900 dark:text-gray-200">
                                                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                                                        vendor.status === 'active' ? 'bg-orange-100 dark:bg-green-900/20 text-orange-600 dark:text-orange-300' : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300'
                                                    }`}>
                                                        {vendor.status.charAt(0).toUpperCase() + vendor.status.slice(1)}
                                                    </span>
                                                </td>
                                            </motion.tr>
                                        ))}
                                    </AnimatePresence>
                                </tbody>
                            </table>
                        </div>
                    )}
                </motion.div>
            </main>
        </div>
    );
};

export default VendorManagement;