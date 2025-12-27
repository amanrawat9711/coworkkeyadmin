import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { getAssignedAssetsReport, unassignAsset, getInventories } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const AssetAssignmentManager = () => {
    const [assignedAssets, setAssignedAssets] = useState([]);
    const [filteredAssignedAssets, setFilteredAssignedAssets] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState({ api: null, inventory: null });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [inventories, setInventories] = useState([]);

    useEffect(() => {
        fetchAssignedAssets();
        fetchInventories();
    }, []);

    const fetchAssignedAssets = async () => {
        setIsLoading(true);
        setErrors({ api: null, inventory: null });
        try {
            const response = await getAssignedAssetsReport();
            if (!response.success) {
                throw new Error(response.error || 'Failed to load assigned assets');
            }
            const assetsData = Array.isArray(response.body?.data) ? response.body.data : [];
            setAssignedAssets(assetsData);
            setFilteredAssignedAssets(assetsData);
        } catch (error) {
            setErrors(prev => ({ ...prev, api: `Failed to load assigned assets: ${error.message}` }));
            Swal.fire({
                title: 'Error',
                text: 'Failed to load assigned assets.',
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

    const fetchInventories = async () => {
        try {
            const response = await getInventories();
            if (!response.success) {
                throw new Error(response.error || 'Failed to load inventories');
            }
            const inventoriesData = Array.isArray(response.body) ? response.body : [];
            if (inventoriesData.length === 0) {
                setErrors(prev => ({ ...prev, inventory: 'No inventories available' }));
            } else {
                setInventories(inventoriesData);
            }
        } catch (error) {
            setErrors(prev => ({ ...prev, inventory: `Failed to load inventories: ${error.message}` }));
            Swal.fire({
                title: 'Error',
                text: 'Failed to load inventories.',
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

    const handleAssignedSearchChange = (e) => {
        const value = e.target.value;
        setSearchTerm(value);
        setCurrentPage(1);
        if (value.trim() === '') {
            setFilteredAssignedAssets(assignedAssets);
            return;
        }
        const filtered = assignedAssets.filter(asset =>
            asset.item_code.toLowerCase().includes(value.toLowerCase()) ||
            asset.name.toLowerCase().includes(value.toLowerCase())
        );
        setFilteredAssignedAssets(filtered);
    };

    const handleUnassign = async (assetId, personnelId, maxQuantity) => {
        if (inventories.length === 0) {
            Swal.fire({
                title: 'Error',
                text: 'No inventories available to unassign. Please try again later.',
                icon: 'error',
                confirmButtonText: 'OK',
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                    confirmButton: 'swal2-custom-confirm',
                },
            });
            return;
        }

        try {
            const { value } = await Swal.fire({
                title: 'Unassign Asset',
                html: `
                    <div class="text-left text-xs">
                        <label for="quantity" class="swal2-label">Quantity to Unassign (Max ${maxQuantity})</label>
                        <input type="number" id="quantity" class="swal2-input" min="1" max="${maxQuantity}" step="1" value="${maxQuantity}">
                        <label for="inventory" class="swal2-label mt-2">Select Inventory</label>
                        <select id="inventory" class="swal2-select">
                            <option value="" disabled selected>Select an inventory</option>
                            ${inventories.map(inv => `<option value="${inv.id}">${inv.name}</option>`).join('')}
                        </select>
                    </div>
                `,
                focusConfirm: false,
                showCancelButton: true,
                confirmButtonText: 'Unassign',
                cancelButtonText: 'Cancel',
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    htmlContainer: 'swal2-custom-content',
                    confirmButton: 'swal2-custom-confirm',
                    cancelButton: 'swal2-custom-cancel',
                },
                preConfirm: () => {
                    const quantity = document.getElementById('quantity').value;
                    const inventoryId = document.getElementById('inventory').value;
                    if (!quantity || !inventoryId) {
                        Swal.showValidationMessage('Please enter a quantity and select an inventory');
                        return false;
                    }
                    if (parseInt(quantity, 10) <= 0 || parseInt(quantity, 10) > maxQuantity) {
                        Swal.showValidationMessage(`Quantity must be between 1 and ${maxQuantity}`);
                        return false;
                    }
                    return { quantity: parseInt(quantity, 10), inventoryId };
                },
            });

            if (!value) return;

            // Optimistic update
            setAssignedAssets(prevAssets =>
                prevAssets.map(asset =>
                    asset.id === assetId
                        ? {
                              ...asset,
                              total_assigned_quantity: (asset.total_assigned_quantity ?? 0) - value.quantity,
                              assigned_users: (asset.assigned_users || [])
                                  .map(user =>
                                      user.personnel_id === personnelId
                                          ? {
                                                ...user,
                                                assigned_quantity: user.assigned_quantity - value.quantity,
                                            }
                                          : user
                                  )
                                  .filter(user => user.assigned_quantity > 0),
                          }
                        : asset
                ).filter(asset => asset.total_assigned_quantity > 0) // Remove assets with no assignments
            );
            setFilteredAssignedAssets(prev => [...prev]); // Force re-render

            const payload = {
                personnel_id: personnelId,
                quantity: value.quantity,
                destination_inventory_id: value.inventoryId,
            };

            await unassignAsset(assetId, payload);

            await Swal.fire({
                title: 'Success',
                text: 'Asset unassigned successfully',
                icon: 'success',
                confirmButtonText: 'OK',
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                    confirmButton: 'swal2-custom-confirm',
                },
            });

            // Background refresh to sync with backend
            await fetchAssignedAssets();
        } catch (error) {
            // Revert optimistic update on error
            await fetchAssignedAssets();
            let errorMessage = 'Failed to unassign asset';
            if (error.response?.data?.errors) {
                errorMessage = Object.values(error.response.data.errors)
                    .flat()
                    .join(' ');
            } else if (error.message) {
                errorMessage = error.message;
            }

            Swal.fire({
                title: 'Error',
                html: `<p class="text-xs">${errorMessage}</p>`,
                icon: 'error',
                confirmButtonText: 'OK',
                customClass: {
                    popup: 'swal2-custom-popup',
                    title: 'swal2-custom-title',
                    content: 'swal2-custom-content',
                    confirmButton: 'swal2-custom-confirm',
                },
            });
        }
    };

    const handleViewAssign = (asset) => {
        const assignedUsers = asset.assigned_users || [];
        if (assignedUsers.length === 0) {
            Swal.fire({
                title: 'No Assignments',
                text: 'No users are assigned to this asset.',
                icon: 'info',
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

        const htmlContent = `
            <div class="text-left text-xs">
                <h3 class="text-sm font-semibold mb-2">Assigned Users</h3>
                <ul class="space-y-1">
                    ${assignedUsers.map(user => `
                        <li class="flex justify-between items-center">
                            <span>${user.name || 'Unknown'} (ID: ${user.personnel_id}) — Qty: ${user.assigned_quantity}</span>
                            <button class="unassign-btn px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600" data-personnel-id="${user.personnel_id}" data-quantity="${user.assigned_quantity}">
                                Unassign
                            </button>
                        </li>
                    `).join('')}
                </ul>
            </div>
        `;

        Swal.fire({
            title: `Assignments for ${asset.name}`,
            html: htmlContent,
            showConfirmButton: false,
            showCancelButton: true,
            cancelButtonText: 'Close',
            customClass: {
                popup: 'swal2-custom-popup',
                title: 'swal2-custom-title',
                cancelButton: 'swal2-custom-cancel',
            },
            didOpen: () => {
                const unassignButtons = document.querySelectorAll('.unassign-btn');
                unassignButtons.forEach(button => {
                    button.addEventListener('click', () => {
                        const personnelId = button.getAttribute('data-personnel-id');
                        const quantity = button.getAttribute('data-quantity');
                        Swal.close();
                        handleUnassign(asset.id, personnelId, parseInt(quantity, 10));
                    });
                });
            },
        });
    };

    const handleExport = () => {
        const data = filteredAssignedAssets.flatMap(asset =>
            (asset.assigned_users || []).map(user => ({
                'S.No': filteredAssignedAssets.indexOf(asset) + 1,
                'Item Code': asset.item_code,
                'Asset Name': asset.name,
                'Total Assigned Quantity': asset.total_assigned_quantity ?? 0,
                'Total Quantity': asset.total_quantity ?? 0,
                'Model No': asset.model_no || 'N/A',
                'Product Name': asset.product_name || 'N/A',
                'Description': asset.description || 'No description',
                'Created By': asset.created_by || 'N/A',
                'Created At': asset.created_at ? new Date(asset.created_at).toLocaleString() : 'N/A',
                'Assigned To Name': user.name || 'Unknown',
                'Assigned To ID': user.personnel_id,
                'Assigned Quantity': user.assigned_quantity,
            }))
        );

        if (data.length === 0) {
            Swal.fire({
                title: 'No Data',
                text: 'No data available to export.',
                icon: 'info',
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

        const headers = Object.keys(data[0]);
        const csvRows = [headers.join(',')];
        for (const row of data) {
            const values = headers.map(key => `"${(row[key] ?? '').toString().replace(/"/g, '""')}"`);
            csvRows.push(values.join(','));
        }

        const csvString = csvRows.join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'assigned_assets.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleItemsPerPageChange = (e) => {
        setItemsPerPage(parseInt(e.target.value, 10));
        setCurrentPage(1);
    };

    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentAssignedAssets = filteredAssignedAssets.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(filteredAssignedAssets.length / itemsPerPage);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex">
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <div className={`flex-1 transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'pl-16' : 'pl-64'} pt-16 px-4`}>
                <div className="max-w-7xl mx-auto py-4">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700"
                    >
                        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg className="w-4 h-4 mr-1.5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                Assigned Assets Report
                            </h2>
                        </div>
                        <div className="p-4">
                            {errors.api && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-2 rounded-md text-xs border border-red-200 dark:border-red-800 flex justify-between items-center mb-3"
                                >
                                    <p>{errors.api}</p>
                                    <button onClick={fetchAssignedAssets} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs font-medium">
                                        Retry
                                    </button>
                                </motion.div>
                            )}
                            {errors.inventory && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300 p-2 rounded-md text-xs border border-yellow-200 dark:border-yellow-800 flex justify-between items-center mb-3"
                                >
                                    <p>{errors.inventory}</p>
                                    <button onClick={fetchInventories} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs font-medium">
                                        Retry
                                    </button>
                                </motion.div>
                            )}

                            <div className="mb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                                <div className="w-full sm:w-64">
                                    <label htmlFor="assigned_search" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Filter Assets
                                    </label>
                                    <input
                                        type="text"
                                        id="assigned_search"
                                        value={searchTerm}
                                        onChange={handleAssignedSearchChange}
                                        placeholder="Search by item code or name"
                                        disabled={isLoading}
                                        className="w-full rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm h-8 px-2 transition-colors duration-200 disabled:bg-gray-200 dark:disabled:bg-gray-600"
                                    />
                                </div>
                                <div className="flex items-end gap-3">
                                    <div>
                                        <label htmlFor="items_per_page" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Per Page
                                        </label>
                                        <select
                                            id="items_per_page"
                                            value={itemsPerPage}
                                            onChange={handleItemsPerPageChange}
                                            disabled={isLoading}
                                            className="rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm h-8 px-2 transition-colors duration-200 disabled:bg-gray-200 dark:disabled:bg-gray-600"
                                        >
                                            <option value="10">10</option>
                                            <option value="25">25</option>
                                            <option value="50">50</option>
                                            <option value="100">100</option>
                                        </select>
                                    </div>
                                    <button
                                        onClick={handleExport}
                                        disabled={isLoading || filteredAssignedAssets.length === 0}
                                        className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 text-sm transition-colors duration-200"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>

                            {filteredAssignedAssets.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 text-center py-3">No assigned assets found.</p>
                            ) : (
                                <>
                                    <div className="overflow-auto max-h-[500px] rounded-md border border-gray-200 dark:border-gray-700">
                                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                            <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
                                                <tr>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        S.No
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Item Code
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Asset Name
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Total Assigned
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Total Qty
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Model No
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Product
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Description
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Created By
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Created At
                                                    </th>
                                                    <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                                        Assigned To
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                                {currentAssignedAssets.map((asset, index) => (
                                                    <motion.tr
                                                        key={asset.id}
                                                        initial={{ opacity: 0 }}
                                                        animate={{ opacity: 1 }}
                                                        transition={{ duration: 0.3 }}
                                                    >
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {(currentPage - 1) * itemsPerPage + index + 1}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {asset.item_code}
                                                        </td>
                                                        <td className="px-3 py-2 text-xs text-gray-900 dark:text-white">
                                                            {asset.name}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {asset.total_assigned_quantity ?? 0}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {asset.total_quantity ?? 0}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {asset.model_no || 'N/A'}
                                                        </td>
                                                        <td className="px-3 py-2 text-xs text-gray-900 dark:text-white">
                                                            {asset.product_name || 'N/A'}
                                                        </td>
                                                        <td className="px-3 py-2 text-xs text-gray-900 dark:text-white">
                                                            {asset.description || 'No description'}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {asset.created_by || 'N/A'}
                                                        </td>
                                                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-white">
                                                            {asset.created_at ? new Date(asset.created_at).toLocaleString() : 'N/A'}
                                                        </td>
                                                        <td className="px-3 py-2 text-xs text-gray-900 dark:text-white">
                                                            <button
                                                                onClick={() => handleViewAssign(asset)}
                                                                className="px-2 py-1 text-xs bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors duration-200"
                                                            >
                                                                View Assign
                                                            </button>
                                                        </td>
                                                    </motion.tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className="flex flex-col sm:flex-row justify-between items-center mt-4 gap-3">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredAssignedAssets.length)} of {filteredAssignedAssets.length} assets
                                        </p>
                                        <div className="flex space-x-1">
                                            <button
                                                onClick={() => handlePageChange(currentPage - 1)}
                                                disabled={currentPage === 1 || isLoading}
                                                className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors duration-200"
                                            >
                                                Prev
                                            </button>
                                            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                                                <button
                                                    key={page}
                                                    onClick={() => handlePageChange(page)}
                                                    disabled={isLoading}
                                                    className={`px-2 py-1 text-xs font-medium rounded-md ${
                                                        currentPage === page
                                                            ? 'bg-indigo-600 text-white'
                                                            : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
                                                    } transition-colors duration-200`}
                                                >
                                                    {page}
                                                </button>
                                            ))}
                                            <button
                                                onClick={() => handlePageChange(currentPage + 1)}
                                                disabled={currentPage === totalPages || isLoading}
                                                className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors duration-200"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </motion.div>
                </div>
            </div>
            <style jsx global>{`
                .swal2-custom-popup {
                    border-radius: 8px;
                    padding: 16px;
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
                    background: #ffffff;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                }
                .dark .swal2-custom-popup {
                    background: #1f2937;
                    color: #e5e7eb;
                }
                .swal2-custom-title {
                    font-size: 1rem;
                    font-weight: 600;
                    color: #1f2937;
                    margin-bottom: 8px;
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

export default AssetAssignmentManager;