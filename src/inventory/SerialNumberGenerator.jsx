import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { getAssets, getInventories, generateSerialNumbersByItemCode } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const SerialNumberGenerator = () => {
    const [assets, setAssets] = useState([]);
    const [inventories, setInventories] = useState([]);
    const [filteredAssets, setFilteredAssets] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [form, setForm] = useState({
        quantity: '',
        price: '',
        inventory_id: '1', // Hardcoded to Store (id: 1)
        amc_enabled: false,
        amc_start_date: '',
        amc_end_date: '',
        contact_person: '',
    });
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState({ api: null, validation: null });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const searchRef = useRef(null);

    useEffect(() => {
        fetchData();
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    // Auto-set inventory_id = 1 when inventories load (fallback safety)
    useEffect(() => {
        setForm(prev => ({ ...prev, inventory_id: '1' }));
    }, []);

    const fetchData = async () => {
        setIsLoading(true);
        setErrors({ api: null, validation: null });
        try {
            const [assetsResponse, inventoriesResponse] = await Promise.all([
                getAssets(),
                getInventories(),
            ]);

            const assetsData = assetsResponse.success
                ? Array.isArray(assetsResponse.body)
                    ? assetsResponse.body
                    : assetsResponse.body.data || []
                : [];

            const inventoriesData = inventoriesResponse.success
                ? Array.isArray(inventoriesResponse.body)
                    ? inventoriesResponse.body
                    : inventoriesResponse.body.data || []
                : [];

            const normalizedAssets = assetsData.map(asset => ({
                ...asset,
                item_code: asset.item_code || 'N/A',
                category_id: String(asset.category_id),
                sub_category_id: String(asset.sub_category_id),
            }));

            const normalizedInventories = inventoriesData.map(inv => ({
                ...inv,
                id: String(inv.id),
            }));

            setAssets(normalizedAssets.sort((a, b) => a.item_code.localeCompare(b.item_code)));
            setInventories(normalizedInventories.sort((a, b) => a.name.localeCompare(b.name)));

            if (!assetsResponse.success || !inventoriesResponse.success) {
                const msg = !assetsResponse.success
                    ? assetsResponse.error || 'Failed to load assets'
                    : inventoriesResponse.error || 'Failed to load inventories';
                setErrors({ api: msg, validation: null });
                Swal.fire({ title: 'Error', text: 'Failed to load data.', icon: 'error', timer: 1500, showConfirmButton: false });
            }
        } catch (error) {
            console.error('Error fetching data:', error);
            setErrors({ api: `Failed to load data: ${error.message}`, validation: null });
            Swal.fire({ title: 'Error', text: 'Failed to load data.', icon: 'error', timer: 1500, showConfirmButton: false });
        } finally {
            setIsLoading(false);
        }
    };

    const handleClickOutside = (e) => {
        if (searchRef.current && !searchRef.current.contains(e.target)) {
            setShowSuggestions(false);
        }
    };

    const handleSearchChange = (e) => {
        const value = e.target.value;
        setSearchTerm(value);
        setShowSuggestions(true);

        if (value.trim() === '') {
            setFilteredAssets([]);
            setSelectedAsset(null);
            setForm(prev => ({
                ...prev,
                quantity: '',
                price: '',
                amc_enabled: false,
                amc_start_date: '',
                amc_end_date: '',
                contact_person: ''
            }));
            return;
        }

        const filtered = assets.filter(asset =>
            asset.item_code.toLowerCase().includes(value.toLowerCase()) ||
            asset.name.toLowerCase().includes(value.toLowerCase())
        );
        setFilteredAssets(filtered.slice(0, 5));
    };

    const handleAssetSelect = (asset) => {
        setSelectedAsset(asset);
        setSearchTerm(asset.item_code);
        setShowSuggestions(false);
        setForm(prev => ({
            ...prev,
            quantity: '',
            price: '',
            amc_enabled: false,
            amc_start_date: '',
            amc_end_date: '',
            contact_person: ''
        }));
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
    };

    const validateForm = () => {
        if (!selectedAsset) {
            Swal.fire({ title: 'Error', text: 'Please select an asset.', icon: 'error', timer: 1500, showConfirmButton: false });
            return false;
        }
        if (!form.quantity || form.quantity <= 0) {
            Swal.fire({ title: 'Error', text: 'Quantity must be a positive number.', icon: 'error', timer: 1500, showConfirmButton: false });
            return false;
        }
        // inventory_id is always 1 → no need to validate
        if (form.amc_enabled) {
            if (!form.amc_start_date) {
                Swal.fire({ title: 'Error', text: 'Please provide an AMC start date.', icon: 'error', timer: 1500, showConfirmButton: false });
                return false;
            }
            if (!form.amc_end_date) {
                Swal.fire({ title: 'Error', text: 'Please provide an AMC end date.', icon: 'error', timer: 1500, showConfirmButton: false });
                return false;
            }
            if (!form.contact_person.trim()) {
                Swal.fire({ title: 'Error', text: 'Please provide a contact person for AMC.', icon: 'error', timer: 1500, showConfirmButton: false });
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
                quantity: parseInt(form.quantity),
                price: form.price ? parseFloat(form.price) : null,
                inventory_id: 1, // Always send 1
                create_amc: form.amc_enabled,
            };

            if (form.amc_enabled) {
                payload.start_date = form.amc_start_date;
                payload.end_date = form.amc_end_date;
                payload.contact_person = form.contact_person;
            }

            const response = await generateSerialNumbersByItemCode(selectedAsset.item_code, payload);

            if (!response.success) {
                if (response.body?.errors) {
                    setErrors({ api: null, validation: response.body.errors });
                    Swal.fire({
                        title: 'Validation Error',
                        html: Object.values(response.body.errors).flat().join('<br>'),
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                    });
                    return;
                }
                throw new Error(response.error || 'Failed to generate serial numbers');
            }

            Swal.fire({
                title: 'Success',
                text: 'Serial numbers generated successfully!',
                icon: 'success',
                timer: 1000,
                showConfirmButton: false,
            });

            // Reset form
            setSearchTerm('');
            setSelectedAsset(null);
            setFilteredAssets([]);
            setForm({
                quantity: '',
                price: '',
                inventory_id: '1',
                amc_enabled: false,
                amc_start_date: '',
                amc_end_date: '',
                contact_person: '',
            });

            await fetchData();
        } catch (error) {
            console.error('Error:', error);
            setErrors({ api: `Failed: ${error.message}`, validation: null });
            Swal.fire({ title: 'Error', text: 'Failed to generate serial numbers.', icon: 'error', timer: 1500, showConfirmButton: false });
        } finally {
            setIsLoading(false);
        }
    };

    const storeName = inventories.find(inv => String(inv.id) === "1")?.name || "Store";

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <div className={`transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'pl-16' : 'pl-56'} pt-14`}>
                <div className="max-w-3xl mx-auto px-4 py-4">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700"
                    >
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg className="w-4 h-4 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h10M7 11h10m-7 4h4"></path>
                                </svg>
                                Generate Serial Numbers
                            </h2>
                        </div>

                        <div className="p-4">
                            {errors.api && (
                                <motion.div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-2 rounded text-xs border border-red-200 dark:border-red-800 flex justify-between items-center mb-4">
                                    <p>{errors.api}</p>
                                    <button onClick={fetchData} className="text-blue-600 hover:text-blue-800 text-xs">Retry</button>
                                </motion.div>
                            )}

                            <div className="space-y-4">
                                {/* Search Asset */}
                                <div className="relative" ref={searchRef}>
                                    <label htmlFor="item_code" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Search Asset by Item Code or Name*
                                    </label>
                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={handleSearchChange}
                                        placeholder="Enter item code or name"
                                        disabled={isLoading}
                                        className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                    />
                                    {showSuggestions && filteredAssets.length > 0 && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded shadow-lg max-h-40 overflow-y-auto"
                                        >
                                            {filteredAssets.map((asset) => (
                                                <div
                                                    key={asset.id}
                                                    onClick={() => handleAssetSelect(asset)}
                                                    className="px-3 py-2 text-xs hover:bg-indigo-50 dark:hover:bg-gray-600 cursor-pointer"
                                                >
                                                    {asset.item_code} - {asset.name}
                                                </div>
                                            ))}
                                        </motion.div>
                                    )}
                                </div>

                                {/* Asset Details */}
                                {selectedAsset && (
                                    <div className="bg-gray-50 dark:bg-gray-700/30 p-3 rounded border">
                                        <h3 className="text-xs font-semibold uppercase mb-2">Asset Details</h3>
                                        <div className="space-y-1 text-xs">
                                            <p><span className="font-medium">Name:</span> {selectedAsset.name}</p>
                                            <p><span className="font-medium">Item Code:</span> {selectedAsset.item_code}</p>
                                            <p><span className="font-medium">Model:</span> {selectedAsset.model_no || 'N/A'}</p>
                                            <p><span className="font-medium">Product:</span> {selectedAsset.product_name || 'N/A'}</p>
                                        </div>
                                    </div>
                                )}

                                {/* LOCKED INVENTORY - Store Only */}
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Inventory
                                    </label>
                                    <div className="w-full rounded border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 px-3 py-2 h-7 flex items-center justify-between text-xs">
                                        <span className="font-medium text-gray-900 dark:text-gray-100">
                                            {storeName}
                                        </span>
                                        <span className="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[10px] px-2 py-0.5 rounded">
                                            Default Store (Locked)
                                        </span>
                                    </div>
                                    <input type="hidden" name="inventory_id" value="1" />
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        Serial numbers are always generated in the default store.
                                    </p>
                                </div>

                                {/* Quantity */}
                                <div>
                                    <label htmlFor="quantity" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Quantity*
                                    </label>
                                    <input
                                        type="number"
                                        name="quantity"
                                        value={form.quantity}
                                        onChange={handleInputChange}
                                        placeholder="e.g., 10"
                                        min="1"
                                        disabled={isLoading || !selectedAsset}
                                        className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                    />
                                </div>

                                {/* Price */}
                                <div>
                                    <label htmlFor="price" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Price (Optional)
                                    </label>
                                    <input
                                        type="number"
                                        name="price"
                                        value={form.price}
                                        onChange={handleInputChange}
                                        placeholder="e.g., 25000"
                                        step="0.01"
                                        disabled={isLoading || !selectedAsset}
                                        className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                    />
                                </div>

                                {/* AMC Toggle */}
                                <div>
                                    <label className="flex items-center text-xs font-medium text-gray-700 dark:text-gray-300">
                                        <input
                                            type="checkbox"
                                            name="amc_enabled"
                                            checked={form.amc_enabled}
                                            onChange={handleInputChange}
                                            disabled={isLoading || !selectedAsset}
                                            className="mr-2 h-4 w-4 text-indigo-600 rounded border-gray-300"
                                        />
                                        Enable AMC (Annual Maintenance Contract)
                                    </label>
                                </div>

                                {/* AMC Fields */}
                                {form.amc_enabled && (
                                    <>
                                        <div>
                                            <label htmlFor="contact_person" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                Contact Person*
                                            </label>
                                            <input
                                                type="text"
                                                name="contact_person"
                                                value={form.contact_person}
                                                onChange={handleInputChange}
                                                placeholder="e.g., John Doe"
                                                disabled={isLoading || !selectedAsset}
                                                className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="amc_start_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                AMC Start Date*
                                            </label>
                                            <input
                                                type="date"
                                                name="amc_start_date"
                                                value={form.amc_start_date}
                                                onChange={handleInputChange}
                                                disabled={isLoading || !selectedAsset}
                                                className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="amc_end_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                AMC End Date*
                                            </label>
                                            <input
                                                type="date"
                                                name="amc_end_date"
                                                value={form.amc_end_date}
                                                onChange={handleInputChange}
                                                disabled={isLoading || !selectedAsset}
                                                className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs h-7 px-2"
                                            />
                                        </div>
                                    </>
                                )}

                                <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
                                    <motion.button
                                        onClick={handleSubmit}
                                        disabled={isLoading || !selectedAsset}
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded hover:bg-indigo-700 disabled:bg-indigo-400 transition"
                                    >
                                        {isLoading ? "Generating..." : "Generate Serial Numbers"}
                                    </motion.button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

export default SerialNumberGenerator;