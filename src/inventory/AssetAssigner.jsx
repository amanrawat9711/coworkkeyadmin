import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import {
    getAssetByItemCode,
    assignAssetByItemCode,
    getCategories,
    getSubCategories,
    getUsersByType,
    getAssets,
    searchByName,
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const AssetAssigner = () => {
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [selectedInventory, setSelectedInventory] = useState(null);
    const [inventories, setInventories] = useState([]);
    const [categories, setCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [allAssets, setAllAssets] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const [form, setForm] = useState({
        asset_name: '',
        item_code: '',
        inventory_id: '',
        user_type: '', // 'employee' or 'customer'
        user_id: '',
        personnel_id: '',
        quantity: '',
        start_date: '',
        end_date: '',
    });
    const [isLoading, setIsLoading] = useState(false);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [errors, setErrors] = useState({ api: null, validation: null });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [showAssetSuggestions, setShowAssetSuggestions] = useState(false);
    const navigate = useNavigate();
    const debounceTimeout = useRef(null);
    const assetInputRef = useRef(null);

    useEffect(() => {
        fetchInitialData();
        const handleClickOutside = (event) => {
            if (assetInputRef.current && !assetInputRef.current.contains(event.target)) {
                setShowAssetSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            clearTimeout(debounceTimeout.current);
        };
    }, []);

    const fetchInitialData = async () => {
        setIsLoading(true);
        setErrors({ api: null, validation: null });
        try {
            const [categoryResponse, subCategoryResponse, assetsResponse] = await Promise.all([
                safeFetch(getCategories, 'getCategories'),
                safeFetch(getSubCategories, 'getSubCategories'),
                safeFetch(getAssets, 'getAssets'),
            ]);

            console.log('[getCategories API]', categoryResponse);
            console.log('[getSubCategories API]', subCategoryResponse);
            console.log('[getAssets API]', assetsResponse);

            // Process categories
            const categoriesData = categoryResponse.success
                ? Array.isArray(categoryResponse.body)
                    ? categoryResponse.body
                    : categoryResponse.body.data || []
                : [];
            const normalizedCategories = categoriesData.map(cat => ({
                ...cat,
                id: String(cat.id),
            }));

            // Process subcategories
            const subCategoriesData = subCategoryResponse.success
                ? Array.isArray(subCategoryResponse.body)
                    ? subCategoryResponse.body
                    : subCategoryResponse.body.data || []
                : [];
            const normalizedSubCategories = subCategoriesData.map(subCat => ({
                ...subCat,
                id: String(subCat.id),
                category_id: String(subCat.category_id),
            }));

            // Process assets
            const assetsData = assetsResponse.success
                ? Array.isArray(assetsResponse.body)
                    ? assetsResponse.body
                    : assetsResponse.body.data || []
                : [];
            const normalizedAssets = assetsData.map(asset => ({
                ...asset,
                item_code: asset.item_code || 'N/A',
                category_id: String(asset.category_id),
                sub_category_id: String(asset.sub_category_id),
            }));

            setCategories(normalizedCategories);
            setSubCategories(normalizedSubCategories);
            setAllAssets(normalizedAssets);

            let errorMessages = [];
            if (!categoryResponse.success) errorMessages.push(categoryResponse.error || 'Failed to load categories');
            if (!subCategoryResponse.success) errorMessages.push(subCategoryResponse.error || 'Failed to load subcategories');
            if (!assetsResponse.success) errorMessages.push(assetsResponse.error || 'Failed to load assets');
            
            if (subCategoriesData.length === 0) errorMessages.push('No subcategories returned from the API');
            
            if (errorMessages.length > 0) {
                setErrors((prev) => ({
                    ...prev,
                    api: errorMessages.join(', '),
                }));
            }
        } catch (error) {
            console.error('[fetchInitialData Error]', error, { stack: error.stack });
            setErrors({
                api: `Failed to load data: ${error.message}`,
                validation: null,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const fetchUsersByType = async (userType) => {
        if (!userType) return;
        
        setLoadingUsers(true);
        try {
            console.log(`[Fetching users for type: ${userType}]`);
            
            // Make API call with query parameter
            const response = await getUsersByType(userType);
            console.log(`[getUsersByType API for ${userType}]`, response);

            if (response.success) {
                // API response has data in response.body.data array
                const usersData = Array.isArray(response.body.data) 
                    ? response.body.data 
                    : response.body.data || [];
                
                console.log(`[Users data for ${userType}]`, usersData);
                console.log(`[API Response Body]`, response.body);
                console.log(`[User Type from API]`, response.body.user_type);
                console.log(`[Total users]`, response.body.total);

                // Process users data
                const processedUsers = usersData
                    .filter(user => user.id !== undefined && user.id !== null)
                    .map(user => ({
                        ...user,
                        id: String(user.id),
                        personnel_id: user.personnel_id ? String(user.personnel_id) : 'N/A',
                        name: user.name || 'Unknown',
                        type: userType
                    }))
                    .sort((a, b) => a.name.localeCompare(b.name));
                
                console.log(`[Processed ${userType}s]`, processedUsers);
                console.log(`[${userType}s Count]`, processedUsers.length);

                if (userType === 'employee') {
                    setEmployees(processedUsers);
                    if (processedUsers.length === 0) {
                        Swal.fire({
                            title: 'Info',
                            text: 'No employees found. Please add employees first.',
                            icon: 'info',
                            timer: 1500,
                            showConfirmButton: false,
                        });
                    }
                } else if (userType === 'customer') {
                    setCustomers(processedUsers);
                    if (processedUsers.length === 0) {
                        Swal.fire({
                            title: 'Info',
                            text: 'No customers found. Please add customers first.',
                            icon: 'info',
                            timer: 1500,
                            showConfirmButton: false,
                        });
                    }
                }
            } else {
                console.error(`[getUsersByType Error for ${userType}]`, response.error);
                Swal.fire({
                    title: 'Error',
                    text: `Failed to load ${userType}s: ${response.error || 'Unknown error'}`,
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
                
                // Clear the respective user list
                if (userType === 'employee') {
                    setEmployees([]);
                } else {
                    setCustomers([]);
                }
            }
        } catch (error) {
            console.error(`[fetchUsersByType Error for ${userType}]`, error);
            Swal.fire({
                title: 'Error',
                text: `Failed to load ${userType}s: ${error.message}`,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            
            // Clear the respective user list
            if (userType === 'employee') {
                setEmployees([]);
            } else {
                setCustomers([]);
            }
        } finally {
            setLoadingUsers(false);
        }
    };

    const safeFetch = async (apiCall, apiName) => {
        try {
            const response = await apiCall();
            return response;
        } catch (err) {
            console.error(`[API Error in ${apiName}]`, err, { status: err.response?.status, data: err.response?.data });
            return { success: false, body: [], error: err.message, status: err.response?.status, data: err.response?.data };
        }
    };

    const handleAssetNameChange = (e) => {
        const assetName = e.target.value;
        setForm((prev) => ({
            ...prev,
            asset_name: assetName,
            item_code: '',
            inventory_id: '',
            user_type: '',
            user_id: '',
            personnel_id: '',
            quantity: '',
            start_date: '',
            end_date: '',
        }));
        setSelectedAsset(null);
        setSelectedInventory(null);
        setInventories([]);
        setEmployees([]);
        setCustomers([]);
        setShowAssetSuggestions(true);

        if (assetName.trim()) {
            clearTimeout(debounceTimeout.current);
            debounceTimeout.current = setTimeout(() => {
                fetchAssetSuggestions(assetName);
            }, 300);
        } else {
            setSuggestions([]);
            setShowAssetSuggestions(false);
        }
    };

    const fetchAssetSuggestions = async (name) => {
        try {
            const response = await searchByName(name);
            console.log('[searchByName API]', response);
            if (response.success && response.body?.assets) {
                const filteredSuggestions = response.body.assets
                    .map(asset => ({
                        ...asset,
                        item_code: asset.item_code || 'N/A',
                        name: asset.name || 'Unknown',
                    }))
                    .slice(0, 10);
                setSuggestions(filteredSuggestions);
                setShowAssetSuggestions(filteredSuggestions.length > 0);
            } else {
                setSuggestions([]);
                setShowAssetSuggestions(false);
            }
        } catch (error) {
            setSuggestions([]);
            setShowAssetSuggestions(false);
            setErrors({
                api: `Failed to fetch asset suggestions: ${error.message}`,
                validation: null,
            });
            Swal.fire({
                title: 'Error',
                text: 'Failed to fetch asset suggestions.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        }
    };

    const handleSuggestionSelect = async (asset) => {
        setForm((prev) => ({
            ...prev,
            asset_name: asset.name,
            item_code: asset.item_code,
            inventory_id: '',
            user_type: '',
            user_id: '',
            personnel_id: '',
            quantity: '',
            start_date: '',
            end_date: '',
        }));
        setSuggestions([]);
        setShowAssetSuggestions(false);
        setSelectedInventory(null);
        setInventories([]);
        setEmployees([]);
        setCustomers([]);
        setIsLoading(true);
        try {
            const response = await getAssetByItemCode(asset.item_code);
            console.log('[getAssetByItemCode API]', response);
            if (response.success) {
                const assetData = Array.isArray(response.body) ? response.body[0] : response.body;
                const normalizedAsset = {
                    ...assetData,
                    item_code: assetData.item_code || 'N/A',
                    category_id: String(assetData.category_id),
                    sub_category_id: String(assetData.sub_category_id),
                    inventories: assetData.inventories || [],
                };
                const normalizedInventories = normalizedAsset.inventories.map(inv => ({
                    ...inv,
                    id: String(inv.id),
                    quantity: inv.pivot ? inv.pivot.quantity : 0,
                }));
                setSelectedAsset(normalizedAsset);
                setInventories(normalizedInventories);
                if (normalizedInventories.length > 0) {
                    setSelectedInventory(normalizedInventories[0]);
                    setForm((prev) => ({
                        ...prev,
                        inventory_id: String(normalizedInventories[0].id),
                    }));
                } else {
                    setErrors({
                        api: 'No inventories available for this asset',
                        validation: null,
                    });
                    Swal.fire({
                        title: 'Warning',
                        text: 'No inventories available for this asset.',
                        icon: 'warning',
                        timer: 1500,
                        showConfirmButton: false,
                    });
                }
            } else {
                setErrors({
                    api: response.error || 'Failed to fetch asset details',
                    validation: null,
                });
                Swal.fire({
                    title: 'Error',
                    text: 'Failed to fetch asset details.',
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
            }
        } catch (error) {
            setErrors({
                api: `Failed to fetch asset: ${error.message}`,
                validation: null,
            });
            Swal.fire({
                title: 'Error',
                text: 'Failed to fetch asset details.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleInventoryChange = (e) => {
        const selectedId = e.target.value;
        const inventory = inventories.find(inv => inv.id === selectedId);
        setSelectedInventory(inventory);
        setForm((prev) => ({
            ...prev,
            inventory_id: selectedId,
            quantity: '',
        }));
    };

    const handleUserTypeChange = async (e) => {
        const userType = e.target.value;
        
        // Clear previous selections
        setEmployees([]);
        setCustomers([]);
        setForm((prev) => ({
            ...prev,
            user_type: userType,
            user_id: '',
            personnel_id: '',
        }));

        // Fetch users for the selected type
        if (userType) {
            await fetchUsersByType(userType);
        }
    };

    const handleUserChange = (e) => {
        const selectedUserId = String(e.target.value);
        let selectedUser = null;
        
        if (form.user_type === 'employee') {
            selectedUser = employees.find(user => String(user.id) === selectedUserId);
        } else if (form.user_type === 'customer') {
            selectedUser = customers.find(user => String(user.id) === selectedUserId);
        }

        if (!selectedUser) {
            setForm((prev) => ({
                ...prev,
                user_id: '',
                personnel_id: '',
            }));
            Swal.fire({
                title: 'Warning',
                text: 'Selected user not found. Please select a valid user.',
                icon: 'warning',
                timer: 1500,
                showConfirmButton: false,
            });
            return;
        }

        setForm((prev) => ({
            ...prev,
            user_id: selectedUserId,
            personnel_id: selectedUser.personnel_id || 'N/A',
        }));
    };

    const handleQuantityChange = (e) => {
        const quantity = e.target.value;
        setForm((prev) => ({
            ...prev,
            quantity,
        }));
    };

    const handleDateChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const validateForm = () => {
        if (!form.item_code) {
            Swal.fire({
                title: 'Error',
                text: 'Please select an asset.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (!selectedAsset) {
            Swal.fire({
                title: 'Error',
                text: 'No asset found for the selected name.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (!form.inventory_id || !selectedInventory) {
            Swal.fire({
                title: 'Error',
                text: 'Please select a source inventory.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (!form.user_type) {
            Swal.fire({
                title: 'Error',
                text: 'Please select a user type (Employee or Customer).',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (!form.user_id) {
            Swal.fire({
                title: 'Error',
                text: 'Please select a user.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (selectedAsset.assigned_user_id != null) {
            Swal.fire({
                title: 'Error',
                text: 'This item is already assigned to a user.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (!form.quantity || isNaN(parseInt(form.quantity)) || parseInt(form.quantity) <= 0) {
            Swal.fire({
                title: 'Error',
                text: 'Please enter a valid positive quantity to assign.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (selectedInventory.quantity && parseInt(form.quantity) > parseInt(selectedInventory.quantity)) {
            Swal.fire({
                title: 'Error',
                text: `Quantity to assign (${form.quantity}) cannot exceed available quantity in selected inventory (${selectedInventory.quantity}).`,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        
        // Validate dates if provided
        if (form.start_date && form.end_date) {
            const startDate = new Date(form.start_date);
            const endDate = new Date(form.end_date);
            
            if (endDate < startDate) {
                Swal.fire({
                    title: 'Error',
                    text: 'End date cannot be before start date.',
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
                return false;
            }
        }
        
        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        setIsLoading(true);
        setErrors({ api: null, validation: null });
        try {
            const payload = {
                item_code: form.item_code,
                source_inventory_id: form.inventory_id,
                user_type: form.user_type,
                user_id: form.user_id,
                personnel_id: form.personnel_id,
                quantity: String(form.quantity),
                start_date: form.start_date || null,
                end_date: form.end_date || null,
            };
            
            // Remove start_date and end_date if they are empty strings
            if (!form.start_date) delete payload.start_date;
            if (!form.end_date) delete payload.end_date;
            
            console.log('[assignAssetByItemCode Payload]', payload);
            const response = await assignAssetByItemCode(form.item_code, payload);
            console.log('[assignAssetByItemCode API]', response);

            if (!response.success) {
                if (response.body?.errors) {
                    setErrors({
                        api: null,
                        validation: response.body.errors,
                    });
                    Swal.fire({
                        title: 'Validation Error',
                        html: Object.values(response.body.errors)
                            .flat()
                            .join('<br>'),
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                    });
                    return;
                }
                throw new Error(response.error || 'Failed to assign item');
            }

            Swal.fire({
                title: 'Success',
                text: 'Item assigned successfully!',
                icon: 'success',
                timer: 1000,
                showConfirmButton: false,
            });
            setForm({
                asset_name: '',
                item_code: '',
                inventory_id: '',
                user_type: '',
                user_id: '',
                personnel_id: '',
                quantity: '',
                start_date: '',
                end_date: '',
            });
            setSelectedAsset(null);
            setSelectedInventory(null);
            setInventories([]);
            setSuggestions([]);
            setEmployees([]);
            setCustomers([]);
            await fetchInitialData();
        } catch (error) {
            setErrors({
                api: `Failed to assign item: ${error.message}`,
                validation: null,
            });
            Swal.fire({
                title: 'Error',
                text: `Failed to assign item: ${error.message}`,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => {
        setForm({
            asset_name: '',
            item_code: '',
            inventory_id: '',
            user_type: '',
            user_id: '',
            personnel_id: '',
            quantity: '',
            start_date: '',
            end_date: '',
        });
        setSelectedAsset(null);
        setSelectedInventory(null);
        setInventories([]);
        setSuggestions([]);
        setEmployees([]);
        setCustomers([]);
        setShowAssetSuggestions(false);
    };

    const getMinEndDate = () => {
        return form.start_date || '';
    };

    // Get users based on selected type
    const getUsersForSelectedType = () => {
        if (form.user_type === 'employee') {
            return employees;
        } else if (form.user_type === 'customer') {
            return customers;
        }
        return [];
    };

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar
                collapsed={sidebarCollapsed}
                onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            />
            <div className={`transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-16`}>
                <div className="max-w-3xl mx-auto px-3 py-4">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-gray-200 dark:border-gray-700"
                    >
                        <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-3 flex items-center">
                            <svg className="w-5 h-5 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
                            </svg>
                            Assign Item to User
                        </h2>
                        {errors.api && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3 }}
                                className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-200 p-2 rounded-md mb-3 flex justify-between items-center text-xs shadow-sm"
                            >
                                <p>{errors.api}</p>
                                <button
                                    onClick={fetchInitialData}
                                    className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium text-xs"
                                >
                                    Retry
                                </button>
                            </motion.div>
                        )}
                        <div className="space-y-3">
                            <div className="relative" ref={assetInputRef}>
                                <label htmlFor="asset_name" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Asset Name
                                </label>
                                <input
                                    type="text"
                                    name="asset_name"
                                    id="asset_name"
                                    placeholder="Enter asset name, e.g., Blue Pen"
                                    value={form.asset_name}
                                    onChange={handleAssetNameChange}
                                    disabled={isLoading}
                                    className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                />
                                {showAssetSuggestions && suggestions.length > 0 && (
                                    <div className="absolute z-10 w-full max-h-36 overflow-y-auto bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md mt-1 shadow-md text-xs">
                                        {suggestions.map((asset) => (
                                            <div
                                                key={asset.item_code}
                                                className="px-3 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-600 cursor-pointer border-b border-gray-200 dark:border-gray-600 last:border-b-0"
                                                onClick={() => handleSuggestionSelect(asset)}
                                            >
                                                {asset.name} ({asset.item_code})
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {suggestions.length === 0 && form.asset_name && !selectedAsset && !isLoading && (
                                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                        No assets match the entered name.
                                    </p>
                                )}
                            </div>
                            {selectedAsset && (
                                <div className="border border-gray-200 dark:border-gray-700 rounded-md p-3 shadow-sm">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Item Code
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {selectedAsset.item_code || 'N/A'}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Item Name
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {selectedAsset.name || 'N/A'}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Product Name
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {selectedAsset.product_name || 'N/A'}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Model Number
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {selectedAsset.model_no || 'N/A'}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Category
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {categories.find((cat) => cat.id === selectedAsset.category_id)?.name || 'Unknown'}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Subcategory
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {subCategories.find((subCat) => subCat.id === selectedAsset.sub_category_id)?.name || 'Unknown'}
                                            </div>
                                        </div>
                                    </div>
                                    {selectedAsset.description && (
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Description
                                            </label>
                                            <div className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 shadow-sm">
                                                {selectedAsset.description}
                                            </div>
                                        </div>
                                    )}
                                    <div className="mt-3">
                                        <label htmlFor="inventory_id" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Source Inventory
                                        </label>
                                        <select
                                            name="inventory_id"
                                            id="inventory_id"
                                            value={form.inventory_id || ''}
                                            onChange={handleInventoryChange}
                                            disabled={isLoading || inventories.length === 0}
                                            className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                        >
                                            <option value="">Select source inventory</option>
                                            {inventories.map((inv) => (
                                                <option key={inv.id} value={inv.id}>
                                                    {inv.name} (Quantity: {inv.quantity})
                                                </option>
                                            ))}
                                        </select>
                                        {inventories.length === 0 && selectedAsset && (
                                            <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                                No inventories available for this asset.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}
                            
                            {/* User Type Selection - Radio Buttons */}
                            {selectedAsset && (
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Assign to:
                                    </label>
                                    <div className="flex space-x-4">
                                        <div className="flex items-center">
                                            <input
                                                type="radio"
                                                id="employee_radio"
                                                name="user_type"
                                                value="employee"
                                                checked={form.user_type === 'employee'}
                                                onChange={handleUserTypeChange}
                                                disabled={isLoading || loadingUsers}
                                                className="h-3 w-3 text-indigo-600 border-gray-300 dark:border-gray-600 focus:ring-indigo-500 dark:focus:ring-indigo-400"
                                            />
                                            <label htmlFor="employee_radio" className="ml-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                                                Employee
                                            </label>
                                        </div>
                                        <div className="flex items-center">
                                            <input
                                                type="radio"
                                                id="customer_radio"
                                                name="user_type"
                                                value="customer"
                                                checked={form.user_type === 'customer'}
                                                onChange={handleUserTypeChange}
                                                disabled={isLoading || loadingUsers}
                                                className="h-3 w-3 text-indigo-600 border-gray-300 dark:border-gray-600 focus:ring-indigo-500 dark:focus:ring-indigo-400"
                                            />
                                            <label htmlFor="customer_radio" className="ml-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                                                Customer
                                            </label>
                                        </div>
                                    </div>
                                    {!form.user_type && (
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            Please select whether to assign to an employee or customer
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* User Selection based on type */}
                            {form.user_type && (
                                <div>
                                    <label htmlFor="user_id" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        {form.user_type === 'employee' ? 'Select Employee' : 'Select Customer'}
                                        {loadingUsers && (
                                            <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                                                (Loading...)
                                            </span>
                                        )}
                                    </label>
                                    <select
                                        name="user_id"
                                        id="user_id"
                                        value={form.user_id || ''}
                                        onChange={handleUserChange}
                                        disabled={isLoading || loadingUsers || getUsersForSelectedType().length === 0}
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                    >
                                        <option value="">Select {form.user_type}</option>
                                        {getUsersForSelectedType().map((user) => (
                                            <option key={user.id} value={String(user.id)}>
                                                {user.name} 
                                                {form.user_type === 'employee' && user.personnel_id && user.personnel_id !== 'N/A' ? ` (${user.personnel_id})` : ''}
                                                {form.user_type === 'customer' && user.personnel_id && user.personnel_id !== 'N/A' ? ` (${user.personnel_id})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {getUsersForSelectedType().length === 0 && form.user_type === 'employee' && !loadingUsers && (
                                        <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                            No employees available. Please add employees first.
                                        </p>
                                    )}
                                    {getUsersForSelectedType().length === 0 && form.user_type === 'customer' && !loadingUsers && (
                                        <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                            No customers available. Please add customers first.
                                        </p>
                                    )}
                                </div>
                            )}

                            {selectedAsset && selectedInventory && (
                                <>
                                    <div>
                                        <label htmlFor="quantity" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Quantity to Assign
                                        </label>
                                        <input
                                            type="text"
                                            name="quantity"
                                            id="quantity"
                                            value={form.quantity}
                                            onChange={handleQuantityChange}
                                            disabled={isLoading || !selectedInventory}
                                            placeholder={`Enter quantity (max ${selectedInventory.quantity || 'N/A'})`}
                                            className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                        />
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label htmlFor="start_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Start Date (Optional)
                                            </label>
                                            <input
                                                type="date"
                                                name="start_date"
                                                id="start_date"
                                                value={form.start_date}
                                                onChange={handleDateChange}
                                                disabled={isLoading}
                                                className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="end_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                End Date (Optional)
                                            </label>
                                            <input
                                                type="date"
                                                name="end_date"
                                                id="end_date"
                                                value={form.end_date}
                                                onChange={handleDateChange}
                                                disabled={isLoading}
                                                min={getMinEndDate()}
                                                className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shadow-sm"
                                            />
                                        </div>
                                    </div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400 italic">
                                        Note: If no dates are provided, the assignment will be considered permanent.
                                    </div>
                                </>
                            )}
                            <div className="flex gap-2 justify-end pt-3">
                                <motion.button
                                    type="button"
                                    onClick={handleCancel}
                                    disabled={isLoading}
                                    whileHover={{ scale: isLoading ? 1 : 1.05 }}
                                    whileTap={{ scale: isLoading ? 1 : 0.95 }}
                                    className="inline-flex items-center px-3 py-1 text-xs font-medium rounded-md shadow-sm text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 border border-gray-300 dark:border-gray-600"
                                >
                                    Cancel
                                </motion.button>
                                <motion.button
                                    type="submit"
                                    disabled={isLoading}
                                    whileHover={{ scale: isLoading ? 1 : 1.05 }}
                                    whileTap={{ scale: isLoading ? 1 : 0.95 }}
                                    onClick={handleSubmit}
                                    className="inline-flex items-center px-3 py-1 text-xs font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                                >
                                    {isLoading ? 'Processing...' : 'Assign'}
                                </motion.button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

export default AssetAssigner;