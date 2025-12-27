import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { searchByName, getSerialNumbersByItemCode, getSerialHistory } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { CSVLink } from 'react-csv';

const SerialNumberTracker = () => {
    const [assetName, setAssetName] = useState('');
    const [assets, setAssets] = useState([]);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [serialNumbers, setSerialNumbers] = useState([]);
    const [selectedSerials, setSelectedSerials] = useState([]);
    const [historyData, setHistoryData] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState({ api: null });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
    const [showAssetSuggestions, setShowAssetSuggestions] = useState(false);
    const debounceTimeout = useRef(null);
    const assetInputRef = useRef(null);

    const handleSidebarToggle = () => {
        if (isMobile) {
            setIsMobileSidebarOpen(!isMobileSidebarOpen);
        } else {
            setSidebarCollapsed(!sidebarCollapsed);
        }
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (assetInputRef.current && !assetInputRef.current.contains(event.target)) {
                setShowAssetSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleAssetNameChange = (e) => {
        const name = e.target.value;
        setAssetName(name);
        setSelectedAsset(null);
        setSerialNumbers([]);
        setSelectedSerials([]);
        setHistoryData([]);
        setErrors({ api: null });
        setShowAssetSuggestions(true);

        if (name.trim()) {
            clearTimeout(debounceTimeout.current);
            debounceTimeout.current = setTimeout(() => {
                fetchAssets(name);
            }, 300);
        } else {
            setAssets([]);
            setShowAssetSuggestions(false);
        }
    };

    const fetchAssets = async (name) => {
        setIsLoading(true);
        try {
            const response = await searchByName(name);
            console.log('🔍 Asset search response:', response);

            if (response.success && response.body?.assets) {
                const assetList = response.body.assets || [];
                setAssets(assetList);
                setShowAssetSuggestions(assetList.length > 0);
                setErrors({ api: assetList.length === 0 ? 'No assets found for this name.' : null });
            } else {
                setAssets([]);
                setShowAssetSuggestions(false);
                setErrors({ api: response.error || 'Failed to fetch assets.' });
                Swal.fire({
                    title: 'Error',
                    text: 'Failed to fetch assets.',
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
            }
        } catch (error) {
            setAssets([]);
            setShowAssetSuggestions(false);
            setErrors({ api: `Failed to fetch assets: ${error.message}` });
            Swal.fire({
                title: 'Error',
                text: 'Failed to fetch assets.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleAssetSelect = async (asset) => {
        setSelectedAsset(asset);
        setAssetName(asset.name);
        setShowAssetSuggestions(false);
        setSerialNumbers([]);
        setSelectedSerials([]);
        setHistoryData([]);
        setErrors({ api: null });

        setIsLoading(true);
        try {
            const response = await getSerialNumbersByItemCode(asset.item_code);
            console.log('🔍 Serial numbers response:', response);
            if (response.success) {
                const serials = Array.isArray(response.body)
                    ? response.body
                    : response.body.serial_numbers || response.body.data || [];
                setSerialNumbers(serials);
                if (serials.length === 0) {
                    setErrors({ api: `No serial numbers found for item code ${asset.item_code}.` });
                }
            } else {
                setErrors({ api: response.error || 'Failed to fetch serial numbers.' });
                Swal.fire({
                    title: 'Error',
                    text: 'Failed to fetch serial numbers.',
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
            }
        } catch (error) {
            setErrors({ api: `Failed to fetch serial numbers: ${error.message}` });
            Swal.fire({
                title: 'Error',
                text: 'Failed to fetch serial numbers.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSerialSelect = (e) => {
        const selectedOptions = Array.from(e.target.selectedOptions).map(option => option.value);
        setSelectedSerials(selectedOptions);
        setHistoryData([]);
        setErrors({ api: null });
    };

    const handleSearchHistory = async () => {
        if (selectedSerials.length === 0) {
            Swal.fire({
                title: 'Error',
                text: 'Please select at least one serial number.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }

        setIsLoading(true);
        try {
            console.log('🔍 Sending serial history payload:', { serial_numbers: selectedSerials });
            const response = await getSerialHistory(selectedSerials);
            console.log('🔍 Serial history response:', response);

            if (response.success) {
                const history = Array.isArray(response.body.data)
                    ? response.body.data.flat()
                    : response.body.data || [];
                setHistoryData(history);
                console.log('🔍 Processed history data:', history);
                if (history.length === 0) {
                    setErrors({ api: 'No history found for the selected serial numbers.' });
                }
            } else {
                const errorMessage = response.error || 'Failed to fetch history.';
                setErrors({ api: errorMessage });
                Swal.fire({
                    title: 'Error',
                    text: errorMessage,
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
            }
        } catch (error) {
            const errorMessage = error.message.includes('422')
                ? `Invalid request: ${error.message} - Ensure serial numbers are sent as an array.`
                : `Failed to fetch history: ${error.message}`;
            setErrors({ api: errorMessage });
            Swal.fire({
                title: 'Error',
                text: errorMessage,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleClear = () => {
        setAssetName('');
        setAssets([]);
        setSelectedAsset(null);
        setSerialNumbers([]);
        setSelectedSerials([]);
        setHistoryData([]);
        setErrors({ api: null });
        setShowAssetSuggestions(false);
    };

    const handleViewDetail = (record) => {
        Swal.fire({
            title: 'History Detail',
            html: `
                <div class="text-left text-l">
                    <p><strong>Serial Number:</strong> ${record.serial_number || 'N/A'}</p>
                    <p><strong>Item Code:</strong> ${record.item_code || 'N/A'}</p>
                    <p><strong>Date:</strong> ${record.created_at || 'N/A'}</p>
                    <p><strong>Action:</strong> ${record.status || 'N/A'}</p>
                    <p><strong>From Inventory:</strong> ${record.from_inventory_name || 'N/A'}</p>
                    <p><strong>To Inventory:</strong> ${record.to_inventory_name || 'N/A'}</p>
                    <p><strong>Employee Name:</strong> ${record.employee_name || 'N/A'}</p>
                    <p><strong>Created By:</strong> ${record.created_by_name || 'N/A'}</p>
                    <p><strong>Move Order ID:</strong> ${record.move_order_id || 'N/A'}</p>
                    <p><strong>Updated At:</strong> ${record.updated_at || 'N/A'}</p>
                </div>
            `,
            icon: 'info',
            confirmButtonText: 'Close',
            customClass: {
                container: 'text-xs',
            },
        });
    };

    // Prepare CSV data for export
    const csvData = historyData.map(record => ({
        'Serial Number': record.serial_number || 'N/A',
        'Item Code': record.item_code || 'N/A',
        'Date': record.created_at || 'N/A',
        'Action': record.status || 'N/A',
        'From Inventory': record.from_inventory_name || 'N/A',
        'To Inventory': record.to_inventory_name || 'N/A',
        'Employee Name': record.employee_name || 'N/A',
        'Created By': record.created_by_name || 'N/A',
        'Move Order ID': record.move_order_id || 'N/A',
        'Updated At': record.updated_at || 'N/A',
    }));

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 pt-3">
            <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={true} />
            <Sidebar
                collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
                onToggle={handleSidebarToggle}
                isMobileSidebarOpen={isMobileSidebarOpen}
                onMobileSidebarToggle={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            />
            <main
                className={`transition-all duration-300 ease-in-out pt-16 px-3 py-4 ${
                    isMobile ? 'ml-0' : sidebarCollapsed ? 'ml-20' : 'ml-64'
                }`}
            >
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-gray-200 dark:border-gray-700 max-w-3xl mx-auto"
                >
                    <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-3 flex items-center">
                        <svg
                            className="w-5 h-5 mr-2 text-indigo-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                            ></path>
                        </svg>
                        Serial Number Tracker
                    </h2>
                    {errors.api && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-200 p-2 rounded-md mb-3 text-xs shadow-sm"
                        >
                            {errors.api}
                        </motion.div>
                    )}
                    <div className="space-y-3">
                        <div className="relative" ref={assetInputRef}>
                            <label
                                htmlFor="asset_name"
                                className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                            >
                                Asset Name
                            </label>
                            <input
                                type="text"
                                id="asset_name"
                                placeholder="Enter asset name, e.g., pb"
                                value={assetName}
                                onChange={handleAssetNameChange}
                                disabled={isLoading}
                                className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                            />
                            {showAssetSuggestions && assets.length > 0 && (
                                <div className="absolute z-10 w-full max-h-36 overflow-y-auto bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md mt-1 shadow-md text-xs">
                                    {assets.map((asset) => (
                                        <div
                                            key={asset.item_code}
                                            className="px-3 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer border-b border-gray-200 dark:border-gray-600 last:border-b-0"
                                            onClick={() => handleAssetSelect(asset)}
                                        >
                                            {asset.name} ({asset.item_code})
                                        </div>
                                    ))}
                                </div>
                            )}
                            {assets.length === 0 && assetName && !isLoading && !selectedAsset && (
                                <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                    No assets found for this name.
                                </p>
                            )}
                        </div>
                        {selectedAsset && (
                            <div>
                                <label
                                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                                >
                                    Selected Item Code
                                </label>
                                <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                    {selectedAsset.item_code}
                                </div>
                            </div>
                        )}
                        {serialNumbers.length > 0 && (
                            <div>
                                <label
                                    htmlFor="serial_number"
                                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                                >
                                    Serial Numbers
                                </label>
                                <select
                                    id="serial_number"
                                    multiple={true}
                                    value={selectedSerials}
                                    onChange={handleSerialSelect}
                                    disabled={isLoading}
                                    className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                    size={Math.min(serialNumbers.length, 4)}
                                >
                                    {serialNumbers.map((serial, index) => (
                                        <option key={index} value={serial.serial_number || serial}>
                                            {serial.serial_number || serial}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        {serialNumbers.length === 0 && selectedAsset && !isLoading && (
                            <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                No serial numbers found for this item code.
                            </p>
                        )}
                        <div className="flex justify-end gap-2">
                            <motion.button
                                type="button"
                                onClick={handleClear}
                                disabled={isLoading}
                                whileHover={{ scale: isLoading ? 1 : 1.05 }}
                                whileTap={{ scale: isLoading ? 1 : 0.95 }}
                                className="inline-flex items-center px-3 py-1 text-xs font-medium rounded-md shadow-sm text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 border border-gray-300 dark:border-gray-600"
                            >
                                Clear
                            </motion.button>
                            <motion.button
                                onClick={handleSearchHistory}
                                disabled={isLoading || selectedSerials.length === 0}
                                whileHover={{ scale: isLoading || selectedSerials.length === 0 ? 1 : 1.05 }}
                                whileTap={{ scale: isLoading || selectedSerials.length === 0 ? 1 : 0.95 }}
                                className="inline-flex items-center px-3 py-1 text-xs font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                            >
                                {isLoading ? 'Searching...' : 'Search History'}
                            </motion.button>
                        </div>
                        {historyData.length > 0 && (
                            <div className="mt-3">
                                <div className="flex justify-between items-center mb-2">
                                    <h3 className="text-sm font-semibold text-gray-800 dark:text-white">
                                        Movement History
                                    </h3>
                                    <CSVLink
                                        data={csvData}
                                        filename="history_data.csv"
                                        className="inline-flex items-center px-3 py-1 text-xs font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-1 focus:ring-green-500"
                                        target="_blank"
                                    >
                                        Export CSV
                                    </CSVLink>
                                </div>
                                <div className="overflow-hidden border border-gray-200 dark:border-gray-600 rounded-md shadow-sm">
                                    <div className="max-h-80 overflow-y-auto">
                                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 table-fixed">
                                            <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
                                                <tr>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Serial Number
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Item Code
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Date
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Action
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        From Inventory
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        To Inventory
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Employee Name
                                                    </th>
                                                    <th className="px-2 py-1.5 text-left text-[11px] font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Details
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gap-700">
                                                {historyData.map((record, index) => (
                                                    <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.serial_number || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.item_code || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.created_at || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.status || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.from_inventory_name || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.to_inventory_name || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            {record.employee_name || 'N/A'}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-xs text-gray-700 dark:text-gray-200">
                                                            <motion.button
                                                                onClick={() => handleViewDetail(record)}
                                                                whileHover={{ scale: 1.05 }}
                                                                whileTap={{ scale: 0.95 }}
                                                                className="inline-flex items-center px-2 py-0.5 bg-blue-600 text-white text-[11px] font-medium rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                                            >
                                                                View Detail
                                                            </motion.button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </motion.div>
            </main>
        </div>
    );
};

export default SerialNumberTracker;