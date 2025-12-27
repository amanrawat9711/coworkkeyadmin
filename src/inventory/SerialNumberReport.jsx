import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { fetchSerialNumberReport } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { QRCodeSVG } from 'qrcode.react';
import jsPDF from 'jspdf';

const SerialNumberReport = () => {
    const [serialNumbers, setSerialNumbers] = useState([]);
    const [filteredSerialNumbers, setFilteredSerialNumbers] = useState([]);
    const [itemNameFilter, setItemNameFilter] = useState('');
    const [selectedSerials, setSelectedSerials] = useState([]);
    const [selectedSerialForPreview, setSelectedSerialForPreview] = useState(null);
    const [downloadedQRs, setDownloadedQRs] = useState(() => {
        const saved = localStorage.getItem('downloadedQRs');
        return saved ? JSON.parse(saved) : {};
    });
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(10);
    const [isLoading, setIsLoading] = useState(false);
    const [goToPage, setGoToPage] = useState('');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const qrRefs = useRef({});
    const qrPreviewRef = useRef(null);

    useEffect(() => {
        fetchSerialNumbers();
    }, []);

    useEffect(() => {
        localStorage.setItem('downloadedQRs', JSON.stringify(downloadedQRs));
    }, [downloadedQRs]);

    const fetchSerialNumbers = async () => {
        setIsLoading(true);
        try {
            const response = await fetchSerialNumberReport();
            const serialNumbersData = response.success
                ? Array.isArray(response.body)
                    ? response.body
                    : response.body.data || []
                : [];
            const normalizedSerialNumbers = serialNumbersData.map(serial => ({
                ...serial,
                id: String(serial.uid || serial.id),
                asset_id: String(serial.asset_id || ''),
                inventory_id: String(serial.inventory_id || ''),
                generated_date: serial.created_at || '',
                destination_inventory: serial.destination_inventory || null,
                assigned_user: serial.assigned_user || null,
            }));
            setSerialNumbers(
                normalizedSerialNumbers.sort((a, b) =>
                    a.serial_number.localeCompare(b.serial_number)
                )
            );
            setFilteredSerialNumbers(normalizedSerialNumbers);
        } catch (error) {
            console.error('Error fetching serial numbers:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleItemNameFilterChange = (e) => {
        const value = e.target.value;
        setItemNameFilter(value);
        setCurrentPage(1);
        applyFilters(value);
    };

    const applyFilters = (itemName) => {
        let filtered = serialNumbers;
        if (itemName) {
            filtered = filtered.filter(s =>
                (s.asset?.name || '').toLowerCase().includes(itemName.toLowerCase())
            );
        }
        setFilteredSerialNumbers(filtered);
    };

    const handleSelectSerial = (serial) => {
        setSelectedSerials(prev =>
            prev.some(s => s.id === serial.id)
                ? prev.filter(s => s.id !== serial.id)
                : [...prev, serial]
        );
    };

    const handlePreviewSerial = (serial) => {
        setSelectedSerialForPreview(serial);
    };

    const downloadQRCode = async () => {
        if (selectedSerials.length === 0) {
            alert('Please select at least one serial number.');
            return;
        }

        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        let yOffset = 10;
        const pageHeight = pdf.internal.pageSize.height;
        const qrSize = 50; // mm
        const margin = 10;

        for (const serial of selectedSerials) {
            if (downloadedQRs[serial.id]) continue;

            const qrSvg = qrRefs.current[serial.id]?.querySelector('svg');
            if (!qrSvg) continue;

            // Serialize SVG
            const svgData = new XMLSerializer().serializeToString(qrSvg);
            const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);

            // Convert SVG → PNG with <canvas>
            const img = new Image();
            img.src = url;

            await new Promise(resolve => {
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    URL.revokeObjectURL(url);

                    // Proper PNG dataURL
                    const pngDataUrl = canvas.toDataURL('image/png');

                    const imgWidth = qrSize;
                    const imgHeight = (canvas.height * imgWidth) / canvas.width;

                    if (yOffset + imgHeight + margin > pageHeight) {
                        pdf.addPage();
                        yOffset = 10;
                    }

                    pdf.addImage(pngDataUrl, 'PNG', 15, yOffset, imgWidth, imgHeight);

                    yOffset += imgHeight + 2;
                    const details = [
                        `Serial Number: ${serial.serial_number}`,
                        `Item Name: ${serial.asset?.name || 'N/A'}`,
                        `Item Code: ${serial.asset?.item_code || 'N/A'}`,
                        `Generated Date: ${serial.generated_date || 'N/A'}`,
                        `Inventory: ${serial.destination_inventory?.name || 'N/A'}`,
                        `Status: ${serial.status || 'N/A'}`,
                    ];
                    details.forEach(line => {
                        pdf.text(line, 15, yOffset);
                        yOffset += 5;
                    });

                    yOffset += margin;
                    resolve();
                };
            });

            setDownloadedQRs(prev => ({ ...prev, [serial.id]: true }));
        }

        if (yOffset === 10) {
            alert('All selected QR codes have already been downloaded.');
            return;
        }

        pdf.save('qr_codes_with_details.pdf');
    };

    const exportToCSV = () => {
        const headers = ['Serial Number', 'Item Name', 'Item Code', 'Generated Date', 'Inventory Name', 'Status', 'Assigned To'];
        const rows = filteredSerialNumbers.map(serial => [
            serial.serial_number,
            serial.asset?.name || 'N/A',
            serial.asset?.item_code || 'N/A',
            serial.generated_date || 'N/A',
            serial.destination_inventory?.name || 'N/A',
            serial.status || 'N/A',
            serial.assigned_user
                ? `${serial.assigned_user.first_name || ''} ${serial.assigned_user.last_name || ''}`.trim() || 'N/A'
                : 'N/A',
        ]);
        const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'serial_numbers_report.csv';
        link.click();
    };

    const totalPages = Math.ceil(filteredSerialNumbers.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentSerialNumbers = filteredSerialNumbers.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    const handleGoToPage = () => {
        const page = parseInt(goToPage);
        if (page && page >= 1 && page <= totalPages) {
            setCurrentPage(page);
            setGoToPage('');
        }
    };

    const getVisiblePages = () => {
        const maxPagesToShow = 10;
        const halfPages = Math.floor(maxPagesToShow / 2);
        let startPage = Math.max(1, currentPage - halfPages);
        let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

        if (endPage - startPage + 1 < maxPagesToShow) {
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }

        return Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);
    };

    const visiblePages = getVisiblePages();

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
            <style jsx global>{`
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
                .fixed-header {
                    position: sticky;
                    top: 0;
                    z-index: 10;
                    background-color: #f9fafb;
                    color: #374151;
                }
                .dark .fixed-header {
                    background-color: #374151;
                    color: #e5e7eb;
                }
            `}</style>
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className={`transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'pl-16' : 'pl-56'} pt-14`}
            >
                <div className="max-w-6xl mx-auto px-4 py-4">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700">
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg className="w-4 h-4 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                Serial Number Report
                            </h2>
                        </div>
                        <div className="p-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                                <div>
                                    <label htmlFor="item_name_filter" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Item Name
                                    </label>
                                    <input
                                        type="text"
                                        id="item_name_filter"
                                        value={itemNameFilter}
                                        onChange={handleItemNameFilterChange}
                                        placeholder="Search by item name"
                                        disabled={isLoading}
                                        className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs disabled:bg-gray-200 dark:disabled:bg-gray-600 h-7 px-2"
                                    />
                                </div>
                                <div className="flex items-end">
                                    <button
                                        onClick={downloadQRCode}
                                        disabled={selectedSerials.length === 0 || isLoading}
                                        className="w-full px-3 py-1 bg-indigo-600 text-white text-xs font-medium rounded hover:bg-indigo-700 disabled:bg-indigo-400"
                                    >
                                        Download QR Codes as PDF
                                    </button>
                                </div>
                            </div>
                            {selectedSerialForPreview && (
                                <div className="mb-4">
                                    <div className="flex items-center space-x-4">
                                        <div ref={qrPreviewRef} className="p-4 bg-white border border-gray-200" style={{ backgroundColor: '#ffffff' }}>
                                            <QRCodeSVG value={selectedSerialForPreview.serial_number} size={128} />
                                            <p className="text-xs text-center mt-2 text-gray-700">{selectedSerialForPreview.serial_number}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-700 dark:text-gray-200">
                                                Item Name: {selectedSerialForPreview.asset?.name || 'N/A'}
                                            </p>
                                            <p className="text-xs text-gray-700 dark:text-gray-200">
                                                Item Code: {selectedSerialForPreview.asset?.item_code || 'N/A'}
                                            </p>
                                            <p className="text-xs text-gray-700 dark:text-gray-200">
                                                Generated Date: {selectedSerialForPreview.generated_date || 'N/A'}
                                            </p>
                                            <p className="text-xs text-gray-700 dark:text-gray-200">
                                                Inventory: {selectedSerialForPreview.destination_inventory?.name || 'N/A'}
                                            </p>
                                            <p className="text-xs text-gray-700 dark:text-gray-200">
                                                Status: {selectedSerialForPreview.status || 'N/A'}
                                            </p>
                                            <p className="text-xs text-gray-700 dark:text-gray-200">
                                                QR Status: {downloadedQRs[selectedSerialForPreview.id] ? 'Downloaded' : 'Not Downloaded'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div className="flex justify-end mb-4">
                                <button
                                    onClick={exportToCSV}
                                    disabled={isLoading || filteredSerialNumbers.length === 0}
                                    className="px-3 py-1 bg-green-600 text-white text-xs font-medium rounded hover:bg-green-700 disabled:bg-green-400"
                                >
                                    Export to CSV
                                </button>
                            </div>
                            {filteredSerialNumbers.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400">No serial numbers found.</p>
                            ) : (
                                <>
                                    <div className="table-container">
                                        <table className="min-w-full text-xs text-left text-gray-700 dark:text-gray-200">
                                            <thead className="fixed-header">
                                                <tr>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">
                                                        <input
                                                            type="checkbox"
                                                            onChange={(e) => {
                                                                if (e.target.checked) {
                                                                    setSelectedSerials(currentSerialNumbers);
                                                                } else {
                                                                    setSelectedSerials([]);
                                                                }
                                                            }}
                                                            checked={selectedSerials.length === currentSerialNumbers.length && currentSerialNumbers.length > 0}
                                                            className="h-4 w-4"
                                                        />
                                                    </th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">Serial Number</th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">Item Name</th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">Item Code</th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">Generated Date</th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">Inventory Name</th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">Status</th>
                                                    <th className="px-4 py-2 sm:px-6 sm:py-3">QR Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {currentSerialNumbers.map((serial) => (
                                                    <tr
                                                        key={serial.id}
                                                        className={`border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 ${selectedSerials.some(s => s.id === serial.id) ? 'bg-indigo-50 dark:bg-indigo-900' : ''}`}
                                                        onClick={() => handlePreviewSerial(serial)}
                                                    >
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedSerials.some(s => s.id === serial.id)}
                                                                onChange={(e) => {
                                                                    e.stopPropagation();
                                                                    handleSelectSerial(serial);
                                                                }}
                                                                className="h-4 w-4"
                                                            />
                                                        </td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">{serial.serial_number}</td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">{serial.asset?.name || 'N/A'}</td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">{serial.asset?.item_code || 'N/A'}</td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">{serial.generated_date || 'N/A'}</td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">{serial.destination_inventory?.name || 'N/A'}</td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">{serial.status || 'N/A'}</td>
                                                        <td className="px-4 py-2 sm:px-6 sm:py-3">
                                                            {downloadedQRs[serial.id] ? 'Downloaded' : 'Not Downloaded'}
                                                            <div className="hidden" ref={el => (qrRefs.current[serial.id] = el)}>
                                                                <QRCodeSVG value={serial.serial_number} size={128} />
                                                                <p className="text-xs text-center mt-2">{serial.serial_number}</p>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mt-4 gap-4">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredSerialNumbers.length)} of {filteredSerialNumbers.length} serial numbers
                                        </p>
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2">
                                            <div className="flex items-center space-x-2">
                                                <input
                                                    type="number"
                                                    value={goToPage}
                                                    onChange={(e) => setGoToPage(e.target.value)}
                                                    placeholder="Page"
                                                    className="w-16 rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                                />
                                                <button
                                                    onClick={handleGoToPage}
                                                    className="px-2 py-1 bg-indigo-600 text-white text-xs font-medium rounded hover:bg-indigo-700"
                                                >
                                                    Go
                                                </button>
                                            </div>
                                            <div className="flex space-x-1 mt-2 sm:mt-0">
                                                <button
                                                    onClick={() => handlePageChange(currentPage - 1)}
                                                    disabled={currentPage === 1}
                                                    className="px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-7
                                                    00 dark:text-gray-200 text-xs rounded disabled:opacity-50"
                                                >
                                                    Previous
                                                </button>
                                                {visiblePages.map((page) => (
                                                    <button
                                                        key={page}
                                                        onClick={() => handlePageChange(page)}
                                                        className={`px-2 py-1 text-xs rounded ${currentPage === page
                                                                ? 'bg-indigo-600 text-white'
                                                                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200'
                                                            }`}
                                                    >
                                                        {page}
                                                    </button>
                                                ))}
                                                <button
                                                    onClick={() => handlePageChange(currentPage + 1)}
                                                    disabled={currentPage === totalPages}
                                                    className="px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs rounded disabled:opacity-50"
                                                >
                                                    Next
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default SerialNumberReport;