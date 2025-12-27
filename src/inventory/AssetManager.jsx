import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import {
    getAssets,
    createAsset,
    updateAsset,
    deleteAsset,
    getCategories,
    getSubCategories,
    getInventories,
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const AssetManager = () => {
    const [assets, setAssets] = useState([]);
    const [categories, setCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [inventories, setInventories] = useState([]);
    const [form, setForm] = useState({
        item_code: '',
        name: '',
        model_no: '',
        product_name: '',
        category_id: '',
        sub_category_id: '',
        description: '',
    });
    const [editingId, setEditingId] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState({ api: null, validation: null });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        fetchAllData();
    }, []);

    // Ensure inventory_id is always 1
    useEffect(() => {
        setForm(prev => ({ ...prev }));
    }, []);

    const fetchAllData = async () => {
        setIsLoading(true);
        setErrors({ api: null, validation: null });
        try {
            const [assetResponse, categoryResponse, subCategoryResponse, inventoryResponse] = await Promise.all([
                safeFetch(getAssets, 'getAssets'),
                safeFetch(getCategories, 'getCategories'),
                safeFetch(getSubCategories, 'getSubCategories'),
                safeFetch(getInventories, 'getInventories'),
            ]);

            const assetsData = assetResponse.success
                ? Array.isArray(assetResponse.body)
                    ? assetResponse.body
                    : assetResponse.body.data || []
                : [];

            const categoriesData = categoryResponse.success
                ? Array.isArray(categoryResponse.body)
                    ? categoryResponse.body
                    : categoryResponse.body.data || []
                : [];

            const subCategoriesData = subCategoryResponse.success
                ? Array.isArray(subCategoryResponse.body)
                    ? subCategoryResponse.body
                    : subCategoryResponse.body.data || []
                : [];

            const inventoriesData = inventoryResponse.success
                ? Array.isArray(inventoryResponse.body)
                    ? inventoryResponse.body
                    : inventoryResponse.body.data || []
                : [];

            const normalizedAssets = assetsData.map(asset => ({
                ...asset,
                item_code: asset.item_code || 'N/A',
                category_id: String(asset.category_id),
                sub_category_id: String(asset.sub_category_id),
              
            }));

            const normalizedCategories = categoriesData.map(cat => ({ ...cat, id: String(cat.id) }));
            const normalizedSubCategories = subCategoriesData.map(subCat => ({
                ...subCat,
                id: String(subCat.id),
                category_id: String(subCat.category_id),
            }));
            const normalizedInventories = inventoriesData.map(inv => ({ ...inv, id: String(inv.id) }));

            setAssets(normalizedAssets.sort((a, b) => a.name.localeCompare(b.name)));
            setCategories(normalizedCategories.sort((a, b) => a.name.localeCompare(b.name)));
            setSubCategories(normalizedSubCategories.sort((a, b) => a.name.localeCompare(b.name)));
            setInventories(normalizedInventories.sort((a, b) => a.name.localeCompare(b.name)));
        } catch (error) {
            console.error('Error fetching data:', error);
            setErrors({ api: 'Failed to load data: ' + error.message, validation: null });
        } finally {
            setIsLoading(false);
        }
    };

    const safeFetch = async (apiCall, apiName) => {
        try {
            const response = await apiCall();
            return response;
        } catch (err) {
            console.error(`API error in ${apiName}:`, err);
            return { success: false, body: [], error: err.message };
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => {
            if (name === 'category_id') {
                return { ...prev, category_id: value, sub_category_id: '' };
            }
            return { ...prev, [name]: value };
        });
    };

    const handleAssetSelect = (e) => {
        const assetId = e.target.value;
        if (assetId) {
            const asset = assets.find((a) => a.id === parseInt(assetId));
            if (asset) {
                setForm({
                    item_code: asset.item_code || 'N/A',
                    name: asset.name || '',
                    model_no: asset.model_no || '',
                    product_name: asset.product_name || '',
                    category_id: String(asset.category_id) || '',
                    sub_category_id: String(asset.sub_category_id) || '',
                    description: asset.description || '',
                });
                setEditingId(asset.id);
            }
        } else {
            resetForm();
        }
    };

    const resetForm = () => {
        setForm({
            item_code: '',
            name: '',
            model_no: '',
            product_name: '',
            category_id: '',
            sub_category_id: '',
            description: '',
        });
        setEditingId(null);
    };

    const validateForm = () => {
        if (!form.name.trim()) return showError('Asset name is required.');
        if (!form.model_no.trim()) return showError('Model number is required.');
        if (!form.product_name.trim()) return showError('Product name is required.');
        if (!form.category_id) return showError('Please select a category.');
        if (!form.sub_category_id) return showError('Please select a subcategory.');

        const nameExists = assets.some(
            (asset) => asset.name.toLowerCase() === form.name.toLowerCase().trim() && asset.id !== editingId
        );
        if (nameExists) return showError('Asset name must be unique.');

        return true;
    };

    const showError = (text) => {
        Swal.fire({ title: 'Error', text, icon: 'error', timer: 1500, showConfirmButton: false });
        return false;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        setIsLoading(true);
        setErrors({ api: null, validation: null });

        try {
            const formData = {
                name: form.name.trim(),
                model_no: form.model_no.trim(),
                product_name: form.product_name.trim(),
                category_id: parseInt(form.category_id),
                sub_category_id: parseInt(form.sub_category_id),
                description: form.description.trim() || null,
            };

            const response = editingId
                ? await updateAsset(editingId, formData)
                : await createAsset(formData);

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
                throw new Error(response.error || 'Operation failed');
            }

            if (!editingId && response.body?.item_code) {
                setForm(prev => ({ ...prev, item_code: response.body.item_code }));
            }

            Swal.fire({
                title: 'Success',
                text: `Asset ${editingId ? 'updated' : 'created'} successfully!`,
                icon: 'success',
                timer: 1000,
                showConfirmButton: false,
            });

            resetForm();
            await fetchAllData();
        } catch (error) {
            console.error('Error:', error);
            setErrors({ api: `Failed: ${error.message}`, validation: null });
            Swal.fire({ title: 'Error', text: 'Operation failed.', icon: 'error', timer: 1500, showConfirmButton: false });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancelEdit = () => resetForm();

    const handleDelete = async () => {
        if (!editingId) return;

        const asset = assets.find(a => a.id === editingId);
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: `Delete "${asset?.name || 'this asset'}"? This cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Delete',
        });

        if (result.isConfirmed) {
            setIsLoading(true);
            try {
                const response = await deleteAsset(editingId);
                if (!response.success) throw new Error(response.error || 'Delete failed');

                Swal.fire({ title: 'Deleted!', text: 'Asset removed.', icon: 'success', timer: 1000, showConfirmButton: false });
                resetForm();
                await fetchAllData();
            } catch (error) {
                Swal.fire({ title: 'Error', text: 'Failed to delete asset.', icon: 'error', timer: 1500, showConfirmButton: false });
            } finally {
                setIsLoading(false);
            }
        }
    };

    const filteredSubCategories = form.category_id
        ? subCategories.filter(subCat => String(subCat.category_id) === String(form.category_id))
        : [];

    const storeName = inventories.find(inv => String(inv.id) === "1")?.name || "Store";

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <div className={`transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'pl-16' : 'pl-56'} pt-14`}>
                <div className="max-w-4xl mx-auto px-4 py-4">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700"
                    >
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg className="w-4 h-4 mr-2 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"></path>
                                </svg>
                                {editingId ? 'Edit Asset' : 'Create New Asset'}
                            </h2>
                        </div>

                        <div className="p-4">
                            {errors.api && (
                                <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-3 rounded text-xs border border-red-200 dark:border-red-800 mb-4 flex justify-between">
                                    <span>{errors.api}</span>
                                    <button onClick={fetchAllData} className="text-blue-600 hover:underline text-xs">Retry</button>
                                </div>
                            )}

                            {/* Select Asset to Edit */}
                            <div className="mb-5">
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Select Asset to Edit
                                </label>
                                <select
                                    onChange={handleAssetSelect}
                                    value={editingId || ""}
                                    disabled={isLoading}
                                    className="w-full rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-xs h-8 px-2"
                                >
                                    <option value="">-- Create new or select existing --</option>
                                    {assets.map(asset => (
                                        <option key={asset.id} value={asset.id}>
                                            {asset.name} ({asset.item_code})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Left Column */}
                                    <div className="space-y-4">
                                        <div className="bg-gray-50 dark:bg-gray-700/30 p-4 rounded border">
                                            <h3 className="text-xs font-bold uppercase mb-3 text-gray-700 dark:text-gray-300">Basic Information</h3>
                                            <div className="space-y-3">
                                                <input name="name" placeholder="Asset Name*" value={form.name} onChange={handleChange} required className="w-full h-8 px-2 text-xs border rounded" />
                                                <input name="model_no" placeholder="Model Number*" value={form.model_no} onChange={handleChange} required className="w-full h-8 px-2 text-xs border rounded" />
                                                <input name="product_name" placeholder="Product Name*" value={form.product_name} onChange={handleChange} required className="w-full h-8 px-2 text-xs border rounded" />
                                            </div>
                                        </div>

                                        <div className="bg-gray-50 dark:bg-gray-700/30 p-4 rounded border">
                                            <h3 className="text-xs font-bold uppercase mb-3 text-gray-700 dark:text-gray-300">Asset Code</h3>
                                            <input
                                                value={form.item_code || "Auto-generated after save"}
                                                readOnly
                                                className="w-full h-8 px-2 text-xs bg-gray-100 dark:bg-gray-600 text-gray-500 cursor-not-allowed border rounded"
                                            />
                                        </div>
                                    </div>

                                    {/* Right Column */}
                                    <div className="space-y-4">
                                        <div className="bg-gray-50 dark:bg-gray-700/30 p-4 rounded border">
                                            <h3 className="text-xs font-bold uppercase mb-3 text-gray-700 dark:text-gray-300">Classification</h3>
                                            <div className="space-y-3">
                                                <select name="category_id" value={form.category_id} onChange={handleChange} required className="w-full h-8 px-2 text-xs border rounded">
                                                    <option value="">-- Select Category --</option>
                                                    {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                                                </select>

                                                <select name="sub_category_id" value={form.sub_category_id} onChange={handleChange} required disabled={!form.category_id} className="w-full h-8 px-2 text-xs border rounded">
                                                    <option value="">-- Select Subcategory --</option>
                                                    {filteredSubCategories.map(sub => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                                                </select>

                                                {/* LOCKED INVENTORY FIELD */}
                                                {/* <div>
                                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Inventory</label>
                                                    <div className="w-full h-8 px-3 flex items-center justify-between bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded text-xs font-medium">
                                                        <span>{storeName}</span>
                                                        <span className="bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300 text-[10px] px-2 py-0.5 rounded">
                                                            Default Store (Locked)
                                                        </span>
                                                    </div>
                                                <input type="hidden" name="" value="1" />
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                        Assets are always created in the default store.
                                                    </p>
                                                </div> */}
                                            </div>
                                        </div>

                                        <div className="bg-gray-50 dark:bg-gray-700/30 p-4 rounded border">
                                            <h3 className="text-xs font-bold uppercase mb-3 text-gray-700 dark:text-gray-300">Description</h3>
                                            <textarea
                                                name="description"
                                                value={form.description}
                                                onChange={handleChange}
                                                rows="3"
                                                placeholder="Optional description..."
                                                className="w-full p-2 text-xs border rounded resize-none"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                                    {editingId && (
                                        <>
                                            <motion.button type="button" onClick={handleCancelEdit} disabled={isLoading}
                                                className="px-4 py-2 text-xs border rounded hover:bg-gray-50 dark:hover:bg-gray-700">
                                                Cancel
                                            </motion.button>
                                            <motion.button type="button" onClick={handleDelete} disabled={isLoading}
                                                className="px-4 py-2 text-xs bg-red-600 text-white rounded hover:bg-red-700">
                                                Delete
                                            </motion.button>
                                        </>
                                    )}
                                    <motion.button
                                        type="submit"
                                        disabled={isLoading}
                                        className="px-5 py-2 text-xs bg-orange-500 text-white rounded hover:bg-orange-600 disabled:bg-orange-400 flex items-center gap-2"
                                    >
                                        {isLoading ? "Saving..." : editingId ? "Update Asset" : "Create Asset"}
                                    </motion.button>
                                </div>
                            </form>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

export default AssetManager;