import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import {
  getAssets,
  getAsset,
  getAssetByItemCode,
  unassignAsset,
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const AssetReport = () => {
  const [assets, setAssets] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [expandedAssetId, setExpandedAssetId] = useState(null);

  // Fetch all assets on component mount
  useEffect(() => {
    fetchAllAssets();
  }, []);

  // Update suggestions based on search term (strictly by item_code)
  useEffect(() => {
    if (searchTerm.length > 1) {
      const filtered = assets.filter((asset) =>
        asset?.item_code?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setSuggestions(filtered);
      setShowSuggestions(true);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [searchTerm, assets]);

  // Fetch all assets and log the response
  const fetchAllAssets = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getAssets();
      console.log('getAssets API response:', response);
      if (response.success && response.status === 200) {
        const assetList = Array.isArray(response.body) ? response.body : [];
        setAssets(
          assetList
            .filter((asset) => asset && typeof asset.item_code === 'string')
            .map(asset => ({
              ...asset,
              available_quantity: (asset.quantity || 0) - (asset.total_assigned_quantity || 0),
            }))
            .sort((a, b) => (a.item_code || '').localeCompare(b.item_code || ''))
        );
      } else {
        throw new Error(response.error || 'Failed to load assets');
      }
    } catch (error) {
      console.error('Error fetching assets:', error);
      setError('Failed to load assets: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle search input change
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1); // Reset to first page on search
  };

  // Handle suggestion click to fetch asset details and expand row
  const handleSuggestionClick = async (asset) => {
    setSearchTerm(asset.item_code);
    setShowSuggestions(false);
    setIsLoading(true);
    setError(null);
    try {
      const response = await getAsset(asset.id);
      console.log('getAsset API response:', response);
      if (response.success) {
        setAssets(prevAssets =>
          prevAssets.map(a =>
            a.id === asset.id
              ? {
                  ...response.body,
                  available_quantity: (response.body.quantity || 0) - (response.body.total_assigned_quantity || 0),
                }
              : a
          )
        );
        setExpandedAssetId(asset.id);
      } else {
        throw new Error(response.error || 'Failed to load asset details');
      }
    } catch (error) {
      console.error('Error fetching asset details:', error);
      setError('Failed to load asset details: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle search form submission (strictly by item_code)
  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!searchTerm) return;

    setIsLoading(true);
    setError(null);
    try {
      const response = await getAssetByItemCode(searchTerm);
      console.log('getAssetByItemCode API response:', response);
      if (response.success) {
        const updatedAsset = {
          ...response.body,
          available_quantity: (response.body.quantity || 0) - (response.body.total_assigned_quantity || 0),
        };
        setAssets(prevAssets =>
          prevAssets.some(a => a.id === updatedAsset.id)
            ? prevAssets.map(a => (a.id === updatedAsset.id ? updatedAsset : a))
            : [...prevAssets, updatedAsset].sort((a, b) => (a.item_code || '').localeCompare(b.item_code || ''))
        );
        setExpandedAssetId(updatedAsset.id);
      } else {
        throw new Error(response.error || 'Asset not found');
      }
    } catch (error) {
      console.error('Error searching asset:', error);
      setError('Failed to find asset: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle unassigning an asset from user(s)
  const handleUnassign = async (assetId) => {
    const asset = assets.find(a => a.id === assetId);
    if (!asset || asset.status !== 'assigned' || !asset.users?.length) {
      Swal.fire({
        title: 'Error',
        text: 'No users assigned to this asset',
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

    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `Unassign asset ${asset.item_code} from ${asset.users.map((user) => user.name).join(', ')}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Unassign',
      cancelButtonText: 'Cancel',
      customClass: {
        popup: 'swal2-custom-popup',
        title: 'swal2-custom-title',
        content: 'swal2-custom-content',
        confirmButton: 'swal2-custom-confirm',
        cancelButton: 'swal2-custom-cancel',
      },
    });

    if (result.isConfirmed) {
      setIsLoading(true);
      setError(null);

      // Optimistic update
      setAssets(prevAssets =>
        prevAssets.map(a =>
          a.id === assetId
            ? {
                ...a,
                status: 'available',
                users: [],
                total_assigned_quantity: 0,
                available_quantity: a.quantity || 0,
              }
            : a
        )
      );

      try {
        const response = await unassignAsset(assetId, {
          unassignedAt: new Date().toISOString(),
        });
        console.log('unassignAsset API response:', response);
        if (response.success && response.status === 200) {
          await Swal.fire({
            title: 'Success',
            text: 'Asset unassigned successfully!',
            icon: 'success',
            confirmButtonText: 'OK',
            customClass: {
              popup: 'swal2-custom-popup',
              title: 'swal2-custom-title',
              content: 'swal2-custom-content',
              confirmButton: 'swal2-custom-confirm',
            },
          });
          // Background refresh
          await fetchAllAssets();
          // Fetch updated asset details
          const updatedAsset = await getAsset(assetId);
          console.log('getAsset (post-unassign) API response:', updatedAsset);
          if (updatedAsset.success) {
            setAssets(prevAssets =>
              prevAssets.map(a =>
                a.id === assetId
                  ? {
                      ...updatedAsset.body,
                      available_quantity: (updatedAsset.body.quantity || 0) - (updatedAsset.body.total_assigned_quantity || 0),
                    }
                  : a
              )
            );
          } else {
            throw new Error(updatedAsset.error || 'Failed to fetch updated asset details');
          }
        } else {
          throw new Error(response.error || 'Failed to unassign asset');
        }
      } catch (error) {
        // Revert optimistic update
        await fetchAllAssets();
        console.error('Error unassigning asset:', error);
        setError('Failed to unassign asset: ' + error.message);
        Swal.fire({
          title: 'Error',
          text: 'Failed to unassign asset: ' + error.message,
          icon: 'error',
          confirmButtonText: 'OK',
          customClass: {
            popup: 'swal2-custom-popup',
            title: 'swal2-custom-title',
            content: 'swal2-custom-content',
            confirmButton: 'swal2-custom-confirm',
          },
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Handle Export CSV
  const handleExport = () => {
    const data = assets.map((asset, index) => ({
      'S.No': index + 1,
      'Item Code': asset.item_code,
      'Name': asset.name,
      'Product Name': asset.product_name || '-',
      'Model Number': asset.model_no || '-',
      'Category': asset.category?.name || '-',
      'Sub-Category': asset.sub_category?.name || '-',
      'Status': asset.status,
      'Assigned To': asset.users?.length > 0 ? asset.users.map((user) => user.name).join(', ') : '-',
      'Available Quantity': asset.available_quantity || 0,
      'Total Quantity': asset.quantity || 0,
      'Created At': asset.created_at ? new Date(asset.created_at).toLocaleString() : '-',
    }));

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
    link.download = 'assets_report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  // Handle items per page change
  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(parseInt(e.target.value, 10));
    setCurrentPage(1);
  };

  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentAssets = assets.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(assets.length / itemsPerPage);

  const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);

  // Toggle expand/collapse for asset details
  const toggleExpand = (assetId) => {
    setExpandedAssetId(expandedAssetId === assetId ? null : assetId);
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div
        className={`transition-all duration-300 ${
          sidebarCollapsed ? 'pl-12' : 'pl-48'
        } pt-12 px-4`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-4 py-4">
          {/* Search Section */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 p-4 mb-4"
          >
            <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
              <svg
                className="w-4 h-4 mr-1 text-indigo-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              Search Assets
            </h2>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-200 p-2 rounded-md mb-3 text-xs"
              >
                {error}
                <button
                  onClick={fetchAllAssets}
                  className="ml-2 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium text-xs"
                >
                  Retry
                </button>
              </motion.div>
            )}
            <form onSubmit={handleSearchSubmit} className="relative">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={handleSearchChange}
                    placeholder="Search by asset code (e.g., LAP-002)"
                    disabled={isLoading}
                    className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-600"
                  />
                  {showSuggestions && suggestions.length > 0 && (
                    <ul className="absolute z-10 mt-0.5 w-full bg-white dark:bg-gray-700 shadow-md rounded-md border border-gray-200 dark:border-gray-600 max-h-48 overflow-auto">
                      {suggestions.map((asset) => (
                        <li
                          key={asset.id}
                          className="px-3 py-1.5 text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer"
                          onClick={() => handleSuggestionClick(asset)}
                        >
                          {asset.item_code} - {asset.name} ({asset.product_name})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex items-end gap-2">
                  <motion.button
                    type="submit"
                    disabled={isLoading}
                    whileHover={{ scale: isLoading ? 1 : 1.03 }}
                    whileTap={{ scale: isLoading ? 1 : 0.98 }}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-md text-xs hover:bg-indigo-700 disabled:bg-indigo-400 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Searching...' : 'Search'}
                  </motion.button>
                  <motion.button
                    onClick={handleExport}
                    disabled={isLoading || assets.length === 0}
                    whileHover={{ scale: isLoading || assets.length === 0 ? 1 : 1.03 }}
                    whileTap={{ scale: isLoading || assets.length === 0 ? 1 : 0.98 }}
                    className="px-3 py-1.5 bg-green-600 text-white rounded-md text-xs hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed"
                  >
                    Export CSV
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>

          {/* All Assets Section */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.3 }}
            className="bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 p-4"
          >
            <div className="flex flex-col sm:flex-row justify-between items-center mb-3 gap-2">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                All Assets
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {assets.length} items
                </span>
                <div>
                  <label htmlFor="items_per_page" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mr-1">
                    Per Page
                  </label>
                  <select
                    id="items_per_page"
                    value={itemsPerPage}
                    onChange={handleItemsPerPageChange}
                    disabled={isLoading}
                    className="rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs h-7 px-2 transition-colors duration-200 disabled:bg-gray-200 dark:disabled:bg-gray-600"
                  >
                    <option value="10">10</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </select>
                </div>
              </div>
            </div>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, index) => (
                  <div
                    key={index}
                    className="bg-gray-200 dark:bg-gray-700 h-10 rounded animate-pulse"
                  />
                ))}
              </div>
            ) : assets.length === 0 ? (
              <div className="text-center py-4 text-xs text-gray-500 dark:text-gray-400">
                No assets found.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto max-h-[450px]">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Item Code
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Name
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Product Name
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Model Number
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Category
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Sub-Category
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Assigned To
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Available Quantity
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Created At
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {currentAssets.map((asset, index) => (
                        <React.Fragment key={asset.id}>
                          <motion.tr
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.05 }}
                            className={`hover:bg-gray-50 dark:hover:bg-gray-700 ${
                              expandedAssetId === asset.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                            }`}
                          >
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.item_code}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.name}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.product_name || '-'}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.model_no || '-'}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.category?.name || '-'}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.sub_category?.name || '-'}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`px-1.5 py-0.5 text-xs rounded-full ${
                                  asset.status === 'assigned'
                                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                                }`}
                              >
                                {asset.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                              {asset.users?.length > 0 ? asset.users.map((user) => user.name).join(', ') : '-'}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">
                              {asset.available_quantity || 0}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                              {new Date(asset.created_at).toLocaleString()}
                            </td>
                            <td className="px-3 py-2 text-right text-xs">
                              <motion.button
                                onClick={() => toggleExpand(asset.id)}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                className="px-2 py-1 text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 rounded border border-indigo-600 dark:border-indigo-400 hover goof:bg-indigo-50 dark:hover:bg-indigo-900/20 text-xs"
                              >
                                {expandedAssetId === asset.id ? 'Hide' : 'Show'}
                              </motion.button>
                            </td>
                          </motion.tr>
                          {expandedAssetId === asset.id && (
                            <motion.tr
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.3 }}
                            >
                              <td colSpan="11" className="px-3 py-3 bg-gray-50 dark:bg-gray-700">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Item Code</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.item_code}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Name</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.name}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Product Name</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.product_name || '-'}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Model Number</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.model_no || '-'}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Description</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.description || '-'}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Quantity</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.quantity || '-'}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Available Quantity</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.available_quantity || 0}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Category</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.category?.name || '-'}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Sub-Category</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">{asset.sub_category?.name || '-'}</p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Created At</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">
                                      {new Date(asset.created_at).toLocaleString()}
                                    </p>
                                  </div>
                                  <div>
                                    <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400">Last Updated</h3>
                                    <p className="text-xs text-gray-900 dark:text-gray-200">
                                      {new Date(asset.last_updated).toLocaleString()}
                                    </p>
                                  </div>
                                  {asset.status === 'assigned' && asset.users?.length > 0 && (
                                    <div className="col-span-1 sm:col-span-2 border-t border-gray-200 dark:border-gray-700 pt-3">
                                      <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                                        Assignment Details
                                      </h3>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                          <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400">Assigned To</h4>
                                          <p className="text-xs text-gray-900 dark:text-gray-200">
                                            {asset.users.map((user) => user.name).join(', ') || 'Unknown'}
                                          </p>
                                        </div>
                                        <div>
                                          <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400">Assigned At</h4>
                                          <p className="text-xs text-gray-900 dark:text-gray-200">
                                            {asset.users[0]?.assigned_at
                                              ? new Date(asset.users[0].assigned_at).toLocaleString()
                                              : '-'}
                                          </p>
                                        </div>
                                        <div>
                                          <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400">Purpose</h4>
                                          <p className="text-xs text-gray-900 dark:text-gray-200">
                                            {asset.users[0]?.purpose || '-'}
                                          </p>
                                        </div>
                                        <div className="flex items-end">
                                          <motion.button
                                            onClick={() => handleUnassign(asset.id)}
                                            disabled={isLoading}
                                            whileHover={{ scale: isLoading ? 1 : 1.03 }}
                                            whileTap={{ scale: isLoading ? 1 : 0.98 }}
                                            className="px-3 py-1.5 bg-red-600 text-white rounded-md text-xs hover:bg-red-700 disabled:bg-red-400 disabled:cursor-not-allowed"
                                          >
                                            {isLoading ? 'Processing...' : 'Unassign Asset'}
                                          </motion.button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </motion.tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-center mt-3 gap-2">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, assets.length)} of {assets.length} assets
                  </p>
                  <div className="flex space-x-1">
                    <motion.button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1 || isLoading}
                      whileHover={{ scale: currentPage === 1 || isLoading ? 1 : 1.03 }}
                      whileTap={{ scale: currentPage === 1 || isLoading ? 1 : 0.98 }}
                      className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors duration-200"
                    >
                      Prev
                    </motion.button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <motion.button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        disabled={isLoading}
                        whileHover={{ scale: isLoading ? 1 : 1.03 }}
                        whileTap={{ scale: isLoading ? 1 : 0.98 }}
                        className={`px-2 py-1 text-xs font-medium rounded-md ${
                          currentPage === page
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
                        } transition-colors duration-200`}
                      >
                        {page}
                      </motion.button>
                    ))}
                    <motion.button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages || isLoading}
                      whileHover={{ scale: currentPage === totalPages || isLoading ? 1 : 1.03 }}
                      whileTap={{ scale: currentPage === totalPages || isLoading ? 1 : 0.98 }}
                      className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors duration-200"
                    >
                      Next
                    </motion.button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </div>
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
        .swal2-custom-confirm {
          background-color: #d33;
          color: #ffffff;
          border-radius: 4px;
          padding: 5px 10px;
          font-size: 0.75rem;
          font-weight: 500;
          transition: background-color 0.2s;
        }
        .swal2-custom-confirm:hover {
          background-color: #b91c1c;
        }
        .swal2-custom-cancel {
          background-color: #e5e7eb;
          color: #1f2937;
          border-radius: 4px;
          padding: 5px 10px;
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

export default AssetReport;