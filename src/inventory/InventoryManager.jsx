import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import {
    createInventory,
    getInventories,
    updateInventory,
    deleteInventory,
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const InventoryManager = () => {
    const [inventories, setInventories] = useState([]);
    const [form, setForm] = useState({
        name: '',
        description: '',
    });
    const [editingId, setEditingId] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState({ api: null, validation: null });
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    useEffect(() => {
        fetchInventories();
    }, []);

    const fetchInventories = async () => {
        setIsLoading(true);
        setErrors({ api: null, validation: null });
        try {
            const response = await getInventories();
            if (!response.success) {
                throw new Error(response.error || 'Failed to load inventories');
            }
            const inventoriesData = Array.isArray(response.body) ? response.body : response.body.data || [];
            const normalizedInventories = inventoriesData.map(inv => ({
                ...inv,
                id: String(inv.id),
            }));
            setInventories(normalizedInventories.sort((a, b) => a.name.localeCompare(b.name)));
        } catch (error) {
            console.error('Error fetching inventories:', error);
            setErrors({ api: `Failed to load inventories: ${error.message}`, validation: null });
            Swal.fire({
                title: 'Error',
                text: 'Failed to load inventories.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleInventorySelect = (inventory) => {
        setForm({
            name: inventory.name || '',
            description: inventory.description || '',
        });
        setEditingId(inventory.id);
    };

    const validateForm = () => {
        if (!form.name.trim()) {
            Swal.fire({
                title: 'Error',
                text: 'Inventory name is required.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        if (inventories.some((inv) => inv.name.toLowerCase() === form.name.toLowerCase().trim() && inv.id !== editingId)) {
            Swal.fire({
                title: 'Error',
                text: 'Inventory name must be unique.',
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
            return false;
        }
        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        setIsLoading(true);
        setErrors({ api: null, validation: null });
        try {
            const formData = {
                name: form.name.trim(),
                description: form.description.trim(),
            };
            const response = editingId ? await updateInventory(editingId, formData) : await createInventory(formData);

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
                throw new Error(response.error || `Failed to ${editingId ? 'update' : 'create'} inventory`);
            }

            Swal.fire({
                title: 'Success',
                text: `Inventory ${editingId ? 'updated' : 'created'} successfully!`,
                icon: 'success',
                timer: 1000,
                showConfirmButton: false,
            });
            setForm({ name: '', description: '' });
            setEditingId(null);
            await fetchInventories();
        } catch (error) {
            console.error('Error submitting form:', error);
            setErrors({ api: `Failed to ${editingId ? 'update' : 'create'} inventory: ${error.message}`, validation: null });
            Swal.fire({
                title: 'Error',
                text: `Failed to ${editingId ? 'update' : 'create'} inventory.`,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancelEdit = () => {
        setForm({ name: '', description: '' });
        setEditingId(null);
    };

    const handleDelete = async (id, name) => {
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: `Delete inventory "${name}"? This cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Delete',
            cancelButtonText: 'Cancel',
        });

        if (result.isConfirmed) {
            setIsLoading(true);
            setErrors({ api: null, validation: null });
            try {
                const response = await deleteInventory(id);
                if (!response.success) {
                    throw new Error(response.error || 'Failed to delete inventory');
                }
                Swal.fire({
                    title: 'Deleted',
                    text: 'Inventory deleted successfully!',
                    icon: 'success',
                    timer: 1000,
                    showConfirmButton: false,
                });
                setForm({ name: '', description: '' });
                setEditingId(null);
                await fetchInventories();
            } catch (error) {
                console.error('Error deleting inventory:', error);
                setErrors({ api: `Failed to delete inventory: ${error.message}`, validation: null });
                Swal.fire({
                    title: 'Error',
                    text: 'Failed to delete inventory.',
                    icon: 'error',
                    timer: 1500,
                    showConfirmButton: false,
                });
            } finally {
                setIsLoading(false);
            }
        }
    };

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
                                <svg className="w-4 h-4 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7m16 0l-8 4-8-4"></path>
                                </svg>
                                {editingId ? 'Edit Inventory' : 'Create Inventory'}
                            </h2>
                        </div>

                        <div className="p-4">
                            {errors.api && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                    className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-2 rounded text-xs border border-red-200 dark:border-red-800 flex justify-between items-center"
                                >
                                    <p>{errors.api}</p>
                                    <button onClick={fetchInventories} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs">
                                        Retry
                                    </button>
                                </motion.div>
                            )}

                            <div className="space-y-4">
                                <div className="bg-gray-50 dark:bg-gray-700/30 p-3 rounded border border-gray-200 dark:border-gray-700">
                                    <h3 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2 uppercase">Inventory Details</h3>
                                    <div className="space-y-3">
                                        <div>
                                            <label htmlFor="name" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Inventory Name*</label>
                                            <input
                                                type="text"
                                                name="name"
                                                id="name"
                                                placeholder="e.g., Main Warehouse"
                                                value={form.name}
                                                onChange={handleChange}
                                                required
                                                disabled={isLoading}
                                                className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs disabled:bg-gray-200 dark:disabled:bg-gray-600 h-7 px-2"
                                            />
                                            {errors.validation?.name && (
                                                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.validation.name.join(', ')}</p>
                                            )}
                                        </div>
                                        <div>
                                            <label htmlFor="description" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                                            <textarea
                                                name="description"
                                                id="description"
                                                placeholder="Inventory description"
                                                value={form.description}
                                                onChange={handleChange}
                                                rows="3"
                                                disabled={isLoading}
                                                className="w-full rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-indigo-500 text-xs disabled:bg-gray-200 dark:disabled:bg-gray-600 p-2"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end space-x-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                                    {editingId && (
                                        <>
                                            <motion.button
                                                type="button"
                                                onClick={handleCancelEdit}
                                                disabled={isLoading}
                                                whileHover={{ scale: 1.05 }}
                                                whileTap={{ scale: 0.95 }}
                                                className="px-3 py-1 border border-gray-300 dark:border-gray-600 text-xs font-medium rounded text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            >
                                                Cancel
                                            </motion.button>
                                            <motion.button
                                                type="button"
                                                onClick={() => handleDelete(editingId, form.name)}
                                                disabled={isLoading}
                                                whileHover={{ scale: 1.05 }}
                                                whileTap={{ scale: 0.95 }}
                                                className="px-3 py-1 bg-red-600 text-white text-xs font-medium rounded hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-red-400"
                                            >
                                                Delete
                                            </motion.button>
                                        </>
                                    )}
                                    <motion.button
                                        type="submit"
                                        disabled={isLoading}
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={handleSubmit}
                                        className="px-3 py-1 bg-indigo-600 text-white text-xs font-medium rounded hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-indigo-400"
                                    >
                                        {isLoading ? (
                                            <>
                                                <svg className="animate-spin -ml-1 mr-1 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                                Processing
                                            </>
                                        ) : editingId ? 'Update' : 'Create'}
                                    </motion.button>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                        className="mt-4 bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700"
                    >
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg className="w-4 h-4 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                Recent Inventories
                            </h2>
                        </div>
                        <div className="p-4">
                            {inventories.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400">No inventories available.</p>
                            ) : (
                                <div className="space-y-2">
                                    {inventories.map((inventory) => (
                                        <motion.div
                                            key={inventory.id}
                                            whileHover={{ scale: 1.02 }}
                                            className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-700"
                                        >
                                            <div>
                                                <p className="text-xs font-medium text-gray-900 dark:text-white">{inventory.name}</p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400">{inventory.description || 'No description'}</p>
                                            </div>
                                            <div className="flex space-x-2">
                                                <button
                                                    onClick={() => handleInventorySelect(inventory)}
                                                    disabled={isLoading}
                                                    className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 text-xs"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(inventory.id, inventory.name)}
                                                    disabled={isLoading}
                                                    className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-xs"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

export default InventoryManager;