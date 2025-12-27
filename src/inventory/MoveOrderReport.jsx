import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { getMoveOrders } from '../api';
import { format, parseISO } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiMapPin, FiSearch } from 'react-icons/fi';
import { motion } from 'framer-motion';

const MoveOrderReport = () => {
    const [records, setRecords] = useState([]);
    const [filteredRecords, setFilteredRecords] = useState([]);
    const [filters, setFilters] = useState({
        itemCode: '',
        status: '',
        startDate: '',
        endDate: '',
        sourceInventory: '',
        destinationInventory: '',
        creatorName: ''
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [recordsPerPage, setRecordsPerPage] = useState(100);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [showFilters, setShowFilters] = useState(true);
    const [expandedRows, setExpandedRows] = useState(new Set());

    const statuses = [...new Set(records.map(item => item.status))].filter(Boolean);
    const sourceInventories = [...new Set(records.map(item => item.source_inventory?.name || item.employee_name))].filter(Boolean);
    const destinationInventories = [...new Set(records.map(item => item.destination_inventory?.name || item.employee_name))].filter(Boolean);

    useEffect(() => {
        const fetchRecords = async () => {
            try {
                setLoading(true);
                const response = await getMoveOrders();
                console.log('API Response:', response);
                const recordsArray = Array.isArray(response.body) ? response.body : [];
                console.log('Records Array:', recordsArray);
                const sortedRecords = recordsArray.sort((a, b) => b.id - a.id);
                setRecords(sortedRecords);
                setFilteredRecords(sortedRecords);
            } catch (err) {
                console.error('Fetch Error:', err);
                setError('Failed to fetch move orders');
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

            if (filters.itemCode) {
                filtered = filtered.filter(record =>
                    record.item_code?.toLowerCase().includes(filters.itemCode.toLowerCase())
                );
            }

            if (filters.status) {
                filtered = filtered.filter(record => record.status === filters.status);
            }

            if (filters.startDate) {
                filtered = filtered.filter(record => {
                    try {
                        return parseISO(record.date_required) >= parseISO(filters.startDate);
                    } catch {
                        console.warn('Invalid date in record:', record);
                        return false;
                    }
                });
            }

            if (filters.endDate) {
                filtered = filtered.filter(record => {
                    try {
                        return parseISO(record.date_required) <= parseISO(filters.endDate);
                    } catch {
                        console.warn('Invalid date in record:', record);
                        return false;
                    }
                });
            }

            if (filters.sourceInventory) {
                filtered = filtered.filter(record =>
                    (record.source_inventory?.name || record.employee_name) === filters.sourceInventory
                );
            }

            if (filters.destinationInventory) {
                filtered = filtered.filter(record =>
                    (record.destination_inventory?.name || record.employee_name) === filters.destinationInventory
                );
            }

            if (filters.creatorName) {
                filtered = filtered.filter(record =>
                    record.creator?.name?.toLowerCase().includes(filters.creatorName.toLowerCase())
                );
            }

            filtered.sort((a, b) => b.id - a.id);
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
            itemCode: '',
            status: '',
            startDate: '',
            endDate: '',
            sourceInventory: '',
            destinationInventory: '',
            creatorName: ''
        });
    };

    const handleSearch = () => {
        console.log('Search applied with filters:', filters);
    };

    const handleSubmitMoveOrder = async () => {
        try {
            console.log('Submitting move order...');
            await Swal.fire({
                title: 'Success',
                text: 'Move order submitted successfully!',
                icon: 'success',
                timer: 800,
                showConfirmButton: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                    confirmButton: 'swal2-custom-confirm'
                }
            });
            console.log('Reloading page after successful move order submission');
            window.location.reload();
        } catch (err) {
            console.error('Error submitting move order:', err);
            Swal.fire({
                title: 'Error',
                text: 'Failed to submit move order',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                    confirmButton: 'swal2-custom-confirm'
                }
            });
        }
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

    const indexOfLastRecord = currentPage * recordsPerPage;
    const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
    const currentRecords = filteredRecords.slice(indexOfFirstRecord, indexOfLastRecord);
    const totalPages = Math.ceil(filteredRecords.length / recordsPerPage);

    const paginate = (pageNumber) => setCurrentPage(pageNumber);

    const csvHeaders = [
        { label: 'S.No', key: 'sno', transform: (_, index) => indexOfFirstRecord + index + 1 },
        { label: 'ID', key: 'id' },
        { label: 'Item Code', key: 'item_code' },
        { label: 'Quantity', key: 'quantity' },
        { label: 'Date Required', key: 'date_required' },
        { label: 'Status', key: 'status' },
        { label: 'Source', key: 'source_inventory.name', transform: (value, record) => value || record.employee_name || 'N/A' },
        { label: 'Destination', key: 'destination_inventory.name', transform: (value, record) => value || record.employee_name || 'N/A' },
        { label: 'Asset Name', key: 'asset.name' },
        { label: 'Asset Model', key: 'asset.model_no' },
        { label: 'Creator Name', key: 'creator.name' },
        { label: 'Created At', key: 'created_at', transform: (value) => value ? format(parseISO(value), 'MMM dd, yyyy HH:mm') : 'N/A' },
        { label: 'Updated At', key: 'updated_at', transform: (value) => value ? format(parseISO(value), 'MMM dd, yyyy HH:mm') : 'N/A' }
    ];

    const formatDate = (date) => {
        try {
            return format(parseISO(date), 'MMM dd, yyyy');
        } catch (err) {
            console.warn('Invalid date:', date, err);
            return 'N/A';
        }
    };

    const formatDateTime = (date) => {
        try {
            return format(parseISO(date), 'MMM dd, yyyy HH:mm');
        } catch (err) {
            console.warn('Invalid date time:', date, err);
            return 'N/A';
        }
    };

    const handleExportClick = () => {
        document.getElementById('export-all-csv').click();
    };

    const getSourceDisplay = (record) => {
        return record.source_inventory?.name || record.employee_name || 'N/A';
    };

    const getDestinationDisplay = (record) => {
        return record.destination_inventory?.name || record.employee_name || 'N/A';
    };

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex">
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <div className={`flex-1 transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'pl-12' : 'pl-48'} pt-12 px-4`}>
                <div className="max-w-6xl mx-auto py-4 mt-3">
                    <motion.div
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700"
                    >
                        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg className="w-4 h-4 mr-1 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                Move Order Report
                            </h2>
                        </div>
                        <div className="p-4">
                            {error && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-2 rounded-lg text-xs border border-red-200 dark:border-red-800 flex justify-between items-center mb-3"
                                >
                                    <p>{error}</p>
                                    <button
                                        onClick={() => {
                                            setError(null);
                                            const fetchRecords = async () => {
                                                try {
                                                    setLoading(true);
                                                    const response = await getMoveOrders();
                                                    const recordsArray = Array.isArray(response.body) ? response.body : [];
                                                    const sortedRecords = recordsArray.sort((a, b) => b.id - a.id);
                                                    setRecords(sortedRecords);
                                                    setFilteredRecords(sortedRecords);
                                                } catch (err) {
                                                    setError('Failed to fetch move orders');
                                                    setFilteredRecords([]);
                                                } finally {
                                                    setLoading(false);
                                                }
                                            };
                                            fetchRecords();
                                        }}
                                        className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs font-medium"
                                    >
                                        Retry
                                    </button>
                                </motion.div>
                            )}

                            <div className="mb-4">
                                <button
                                    onClick={() => setShowFilters(!showFilters)}
                                    className="flex items-center bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 px-2 py-1 rounded-md border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors text-xs mb-3"
                                >
                                    <FiFilter className="mr-1 w-3 h-3" /> {showFilters ? 'Hide Filters' : 'Show Filters'}
                                    {showFilters ? <FiChevronUp className="ml-1 w-3 h-3" /> : <FiChevronDown className="ml-1 w-3 h-3" />}
                                </button>

                                {showFilters && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        transition={{ duration: 0.3 }}
                                        className="p-3 bg-gray-50 dark:bg-gray-700/30 rounded-md border border-gray-200 dark:border-gray-700"
                                    >
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                            <div className="relative">
                                                <FiHash className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
                                                <input
                                                    type="text"
                                                    name="itemCode"
                                                    placeholder="Filter by Item Code"
                                                    value={filters.itemCode}
                                                    onChange={handleFilterChange}
                                                    className="pl-8 w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                />
                                                {filters.itemCode && (
                                                    <button
                                                        onClick={() => resetFilter('itemCode')}
                                                        className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    >
                                                        <span className="text-xs">✕</span>
                                                    </button>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <FiUser className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
                                                <input
                                                    type="text"
                                                    name="creatorName"
                                                    placeholder="Filter by Creator Name"
                                                    value={filters.creatorName}
                                                    onChange={handleFilterChange}
                                                    className="pl-8 w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                />
                                                {filters.creatorName && (
                                                    <button
                                                        onClick={() => resetFilter('creatorName')}
                                                        className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    >
                                                        <span className="text-xs">✕</span>
                                                    </button>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <FiMapPin className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
                                                <select
                                                    name="sourceInventory"
                                                    value={filters.sourceInventory}
                                                    onChange={handleFilterChange}
                                                    className="pl-8 w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                >
                                                    <option value="">All Source Inventories</option>
                                                    {sourceInventories.map(source => (
                                                        <option key={source} value={source}>{source}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="relative">
                                                <FiMapPin className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
                                                <select
                                                    name="destinationInventory"
                                                    value={filters.destinationInventory}
                                                    onChange={handleFilterChange}
                                                    className="pl-8 w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                >
                                                    <option value="">All Destination Inventories</option>
                                                    {destinationInventories.map(dest => (
                                                        <option key={dest} value={dest}>{dest}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="relative">
                                                <select
                                                    name="status"
                                                    value={filters.status}
                                                    onChange={handleFilterChange}
                                                    className="w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                >
                                                    <option value="">All Statuses</option>
                                                    {statuses.map(status => (
                                                        <option key={status} value={status}>{status}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="relative">
                                                <FiCalendar className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
                                                <input
                                                    type="date"
                                                    name="startDate"
                                                    value={filters.startDate}
                                                    onChange={handleFilterChange}
                                                    className="pl-8 w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                />
                                                {filters.startDate && (
                                                    <button
                                                        onClick={() => resetFilter('startDate')}
                                                        className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    >
                                                        <span className="text-xs">✕</span>
                                                    </button>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <FiCalendar className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-3 h-3" />
                                                <input
                                                    type="date"
                                                    name="endDate"
                                                    value={filters.endDate}
                                                    onChange={handleFilterChange}
                                                    className="pl-8 w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-8 px-2 transition-colors duration-200"
                                                />
                                                {filters.endDate && (
                                                    <button
                                                        onClick={() => resetFilter('endDate')}
                                                        className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    >
                                                        <span className="text-xs">✕</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <div className="mt-3 flex justify-end space-x-1">
                                            <button
                                                onClick={handleSearch}
                                                className="flex items-center bg-indigo-600 text-white px-3 py-1 rounded-md hover:bg-indigo-700 transition-colors text-xs"
                                            >
                                                <FiSearch className="mr-1 w-3 h-3" /> Search
                                            </button>
                                            <button
                                                onClick={clearFilters}
                                                className="px-3 py-1 text-xs text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-md transition-colors"
                                            >
                                                Clear All Filters
                                            </button>
                                        </div>
                                    </motion.div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.3 }}
                                    className="p-3 bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700"
                                >
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Total Records</p>
                                    <p className="text-base font-semibold text-gray-900 dark:text-white">{filteredRecords.length}</p>
                                </motion.div>
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.3, delay: 0.1 }}
                                    className="p-3 bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700"
                                >
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Pending Orders</p>
                                    <p className="text-base font-semibold text-red-600 dark:text-red-400">{filteredRecords.filter(r => r.status === 'pending').length}</p>
                                </motion.div>
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.3, delay: 0.2 }}
                                    className="p-3 bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700"
                                >
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Current Page</p>
                                    <p className="text-base font-semibold text-gray-900 dark:text-white">{currentPage} of {totalPages}</p>
                                </motion.div>
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.3, delay: 0.3 }}
                                    className="p-3 bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700"
                                >
                                    <p className="text-xs text-gray-500 dark:text-gray-400">Records Per Page</p>
                                    <p className="text-base font-semibold text-gray-900 dark:text-white">{recordsPerPage}</p>
                                </motion.div>
                            </div>

                            {loading ? (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.5 }}
                                    className="p-4 text-center text-gray-600 dark:text-gray-400 text-xs"
                                >
                                    Loading move orders...
                                </motion.div>
                            ) : filteredRecords.length === 0 ? (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.5 }}
                                    className="p-4 text-center text-gray-600 dark:text-gray-400 text-xs"
                                >
                                    <p>No records found.</p>
                                    {Object.values(filters).some(value => value) && (
                                        <button
                                            onClick={clearFilters}
                                            className="mt-1 text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 text-xs"
                                        >
                                            Clear filters to see all records
                                        </button>
                                    )}
                                </motion.div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <div className="max-h-[400px] overflow-y-auto">
                                            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                                <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
                                                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        <th className="px-4 py-2">S.No</th>
                                                        <th className="px-4 py-2">Item</th>
                                                        <th className="px-4 py-2">Quantity & Date</th>
                                                        <th className="px-4 py-2">Source & Destination</th>
                                                        <th className="px-4 py-2">Status</th>
                                                        <th className="px-4 py-2">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                                    {currentRecords.map((record, index) => (
                                                        <React.Fragment key={record.id}>
                                                            <motion.tr
                                                                initial={{ opacity: 0, y: 10 }}
                                                                animate={{ opacity: 1, y: 0 }}
                                                                transition={{ duration: 0.3 }}
                                                                className={`hover:bg-gray-50 dark:hover:bg-gray-700/50 ${record.status === 'pending' ? 'bg-yellow-50 dark:bg-yellow-900/20' : ''}`}
                                                            >
                                                                <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-gray-200">
                                                                    {indexOfFirstRecord + index + 1}
                                                                </td>
                                                                <td className="px-4 py-2 whitespace-nowrap">
                                                                    <div className="text-xs font-medium text-gray-900 dark:text-gray-200">{record.asset?.name || 'N/A'}</div>
                                                                    <div className="text-xs text-gray-500 dark:text-gray-400">Code: {record.item_code}</div>
                                                                </td>
                                                                <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                                                                    <div>Qty: {record.quantity}</div>
                                                                    <div>Required: {formatDate(record.date_required)}</div>
                                                                </td>
                                                                <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                                                                    <div>Source: {getSourceDisplay(record)}</div>
                                                                    <div>
                                                                        Dest: {getDestinationDisplay(record)}
                                                                        {!record.destination_inventory?.name && record.employee_name && (
                                                                            <FiUser className="inline ml-1 w-3 h-3 text-indigo-500 dark:text-indigo-400" title="Assigned to User" />
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-gray-200">
                                                                    {record.status}
                                                                </td>
                                                                <td className="px-4 py-2 whitespace-nowrap text-xs font-medium">
                                                                    <button
                                                                        onClick={() => toggleRowExpansion(record.id)}
                                                                        className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300"
                                                                    >
                                                                        {expandedRows.has(record.id) ? 'Hide Details' : 'View Details'}
                                                                    </button>
                                                                </td>
                                                            </motion.tr>
                                                            {expandedRows.has(record.id) && (
                                                                <motion.tr
                                                                    initial={{ opacity: 0, height: 0 }}
                                                                    animate={{ opacity: 1, height: 'auto' }}
                                                                    transition={{ duration: 0.3 }}
                                                                >
                                                                    <td colSpan="6" className="px-4 py-3 bg-gray-50 dark:bg-gray-700/30">
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Asset Model:</span> {record.asset?.model_no || 'N/A'}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Product Name:</span> {record.asset?.product_name || 'N/A'}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Creator:</span> {record.creator?.name || 'N/A'}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Personnel ID:</span> {record.creator?.personnel_id || 'N/A'}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Created At:</span> {formatDateTime(record.created_at)}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Updated At:</span> {formatDateTime(record.updated_at)}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Source Desc:</span> {record.source_inventory?.description || record.employee_name || 'N/A'}
                                                                            </div>
                                                                            <div>
                                                                                <span className="font-medium text-gray-700 dark:text-gray-300">Dest Desc:</span> {record.destination_inventory?.description || record.employee_name || 'N/A'}
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </motion.tr>
                                                            )}
                                                        </React.Fragment>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row justify-between items-center mt-4 gap-3 px-4 py-3 border-t border-gray-200 dark:border-gray-700">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Showing {indexOfFirstRecord + 1} to {Math.min(indexOfLastRecord, filteredRecords.length)} of {filteredRecords.length} records
                                        </p>
                                        <div className="flex space-x-1">
                                            <button
                                                onClick={() => paginate(currentPage - 1)}
                                                disabled={currentPage === 1 || loading}
                                                className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors duration-200"
                                            >
                                                <FiChevronLeft className="inline w-3 h-3 mr-1" /> Previous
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
                                                                <span className="px-2 py-1 text-xs text-gray-500 dark:text-gray-400">...</span>
                                                            )}
                                                            <button
                                                                onClick={() => paginate(pageNumber)}
                                                                disabled={loading}
                                                                className={`px-2 py-1 text-xs font-medium rounded-md ${
                                                                    currentPage === pageNumber
                                                                        ? 'bg-indigo-600 text-white'
                                                                        : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
                                                                } transition-colors duration-200`}
                                                            >
                                                                {pageNumber}
                                                            </button>
                                                        </React.Fragment>
                                                    );
                                                })}
                                            <button
                                                onClick={() => paginate(currentPage + 1)}
                                                disabled={currentPage === totalPages || loading}
                                                className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors duration-200"
                                            >
                                                Next <FiChevronRight className="inline w-3 h-3 ml-1" />
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700">
                                <button
                                    onClick={handleExportClick}
                                    disabled={filteredRecords.length === 0}
                                    className={`flex items-center px-3 py-1 rounded-md text-xs transition-colors ${
                                        filteredRecords.length === 0
                                            ? 'bg-gray-400 text-white cursor-not-allowed'
                                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                    }`}
                                >
                                    <FiDownload className="mr-1 w-3 h-3" /> Export CSV
                                </button>
                                <CSVLink
                                    id="export-all-csv"
                                    data={filteredRecords}
                                    headers={csvHeaders}
                                    filename="move_order_report.csv"
                                    className="hidden"
                                />
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
            <style jsx global>{`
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
                .swal2-label {
                    display: block;
                    font-size: 0.75rem;
                    font-weight: 500;
                    color: #374151;
                    margin-bottom: 6px;
                }
                .dark .swal2-label {
                    color: #d1d5db;
                }
                .swal2-input, .swal2-select {
                    border: 1px solid #d1d5db;
                    border-radius: 4px;
                    padding: 6px;
                    font-size: 0.75rem;
                    width: 100%;
                    box-sizing: border-box;
                    background: #ffffff;
                    color: #1f2937;
                }
                .dark .swal2-input, .dark .swal2-select {
                    border-color: #4b5563;
                    background: #374151;
                    color: #e5e7eb;
                }
                .swal2-input:focus, .swal2-select:focus {
                    outline: none;
                    border-color: #6366f1;
                    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
                }
                .swal2-custom-confirm {
                    background-color: #6366f1;
                    color: #ffffff;
                    border-radius: 4px;
                    padding: 6px 12px;
                    font-size: 0.75rem;
                    font-weight: 500;
                    transition: background-color 0.2s;
                }
                .swal2-custom-confirm:hover {
                    background-color: #4f46e5;
                }
                .swal2-custom-cancel {
                    background-color: #e5e7eb;
                    color: #1f2937;
                    border-radius: 4px;
                    padding: 6px 12px;
                    font-size: 0.75rem;
                    font-weight: 500;
                    transition: background-color 0.2s;
                }
                .dark .swal2-custom-cancel {
                    background-color: #4b5563;
                    color: #e5e7eb;
                }
                .swal2-custom-cancel:hover {
                    background-color: #d1d5db;
                }
                .dark .swal2-custom-cancel:hover {
                    background-color: #6b7280;
                }
            `}</style>
        </div>
    );
};

export default MoveOrderReport;