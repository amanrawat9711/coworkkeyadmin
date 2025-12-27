import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import {
  getSubCategories,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
  getCategories,
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const SubCategoryManager = () => {
  const [subCategories, setSubCategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', category_id: '' });
  const [editingId, setEditingId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({ categories: null, subCategories: null });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setIsLoading(true);
    setErrors({ categories: null, subCategories: null });
    try {
      const [subCategoryResponse, categoryResponse] = await Promise.all([
        safeFetch(getSubCategories, 'getSubCategories'),
        safeFetch(getCategories, 'getCategories'),
      ]);

      const subCategoriesData = subCategoryResponse.success
        ? Array.isArray(subCategoryResponse.body)
          ? subCategoryResponse.body
          : subCategoryResponse.body.data || []
        : [];
      const categoriesData = categoryResponse.success
        ? Array.isArray(categoryResponse.body)
          ? categoryResponse.body
          : categoryResponse.body.data || []
        : [];

      const sortedSubCategories = subCategoriesData.sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      const sortedCategories = categoriesData.sort((a, b) => a.name.localeCompare(b.name));

      setSubCategories(sortedSubCategories);
      setCategories(sortedCategories);

      if (!subCategoryResponse.success) {
        setErrors((prev) => ({
          ...prev,
          subCategories: subCategoryResponse.error || 'Failed to load subcategories',
        }));
      }
      if (!categoryResponse.success) {
        setErrors((prev) => ({
          ...prev,
          categories: categoryResponse.error || 'Failed to load categories',
        }));
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setErrors({
        categories: 'Failed to load categories: ' + error.message,
        subCategories: 'Failed to load subcategories: ' + error.message,
      });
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
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      Swal.fire({
        title: 'Error',
        text: 'Subcategory name is required.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return false;
    }
    if (!form.category_id) {
      Swal.fire({
        title: 'Error',
        text: 'Please select a parent category.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return false;
    }
    if (
      subCategories.some(
        (subCat) =>
          subCat.name.toLowerCase() === form.name.toLowerCase().trim() &&
          subCat.category_id === parseInt(form.category_id) &&
          subCat.id !== editingId
      )
    ) {
      Swal.fire({
        title: 'Error',
        text: 'Subcategory name must be unique within the selected category.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    setErrors({ categories: errors.categories, subCategories: null });
    try {
      const formData = {
        name: form.name.trim(),
        description: form.description.trim(),
        category_id: parseInt(form.category_id),
      };
      const response = editingId
        ? await updateSubCategory(editingId, formData)
        : await createSubCategory(formData);

      if (!response.success) {
        throw new Error(
          response.error || `Failed to ${editingId ? 'update' : 'create'} subcategory`
        );
      }

      Swal.fire({
        title: 'Success',
        text: `Subcategory ${editingId ? 'updated' : 'created'} successfully!`,
        icon: 'success',
        timer: 1000,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      setForm({ name: '', description: '', category_id: '' });
      setEditingId(null);
      await fetchAllData();
    } catch (error) {
      console.error('Error submitting form:', error);
      setErrors({
        categories: errors.categories,
        subCategories: `Failed to ${editingId ? 'update' : 'create'} subcategory: ${error.message}`,
      });
      Swal.fire({
        title: 'Error',
        text: `Failed to ${editingId ? 'update' : 'create'} subcategory.`,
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

  const handleEdit = (subCategory) => {
    setForm({
      name: subCategory.name,
      description: subCategory.description || '',
      category_id: subCategory.category_id ? String(subCategory.category_id) : '',
    });
    setEditingId(subCategory.id);
  };

  const handleCancelEdit = () => {
    setForm({ name: '', description: '', category_id: '' });
    setEditingId(null);
  };

  const handleDelete = async (subCategoryId, subCategoryName) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `Delete subcategory "${subCategoryName}"? This cannot be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Delete',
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
      setErrors({ categories: errors.categories, subCategories: null });
      try {
        const response = await deleteSubCategory(subCategoryId);
        if (!response.success) {
          throw new Error(response.error || 'Failed to delete subcategory');
        }
        Swal.fire({
          title: 'Deleted',
          text: 'Subcategory deleted successfully!',
          icon: 'success',
          timer: 1000,
          showConfirmButton: false,
          customClass: {
            popup: 'swal2-custom-popup',
            title: 'swal2-custom-title',
            content: 'swal2-custom-content',
          },
        });
        await fetchAllData();
      } catch (error) {
        console.error('Error deleting subcategory:', error);
        setErrors({
          categories: errors.categories,
          subCategories: `Failed to delete subcategory: ${error.message}`,
        });
        Swal.fire({
          title: 'Error',
          text: 'Failed to delete subcategory.',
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
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'pl-12' : 'pl-48'} pt-12 px-4`}>
        <div className="max-w-3xl mx-auto px-4 sm:px-4 py-4">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 p-4 mb-4"
          >
            <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
              <svg className="w-4 h-4 mr-1 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M3 6h18M3 14h18M3 18h18"></path>
              </svg>
              {editingId ? 'Edit Subcategory' : 'Create Subcategory'}
            </h2>
            {(errors.categories || errors.subCategories) && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-200 p-2 rounded-md mb-3 text-xs"
              >
                <div>
                  {errors.categories && <p className="mb-0.5">{errors.categories}</p>}
                  {errors.subCategories && <p>{errors.subCategories}</p>}
                </div>
                <button
                  onClick={fetchAllData}
                  className="mt-1 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium text-xs"
                >
                  Retry
                </button>
              </motion.div>
            )}
            <form onSubmit={handleSubmit}>
              <div className="space-y-3">
                <div>
                  <label htmlFor="name" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Subcategory Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    id="name"
                    placeholder="Enter subcategory name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    disabled={isLoading || categories.length === 0}
                    className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label htmlFor="category_id" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Parent Category
                  </label>
                  <select
                    name="category_id"
                    id="category_id"
                    value={form.category_id}
                    onChange={handleChange}
                    required
                    disabled={isLoading || categories.length === 0}
                    className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
                  >
                    <option value="">Select a category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  {categories.length === 0 && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">
                      No categories available. Please create a category first.
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="description" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Description
                  </label>
                  <textarea
                    name="description"
                    id="description"
                    placeholder="Enter description (optional)"
                    value={form.description}
                    onChange={handleChange}
                    rows="2"
                    disabled={isLoading || categories.length === 0}
                    className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="flex gap-1 justify-end">
                  <motion.button
                    type="submit"
                    disabled={isLoading || categories.length === 0}
                    whileHover={{ scale: (isLoading || categories.length === 0) ? 1 : 1.03 }}
                    whileTap={{ scale: (isLoading || categories.length === 0) ? 1 : 0.98 }}
                    className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-indigo-500 disabled:bg-indigo-400 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Processing...' : editingId ? 'Update' : 'Create'}
                  </motion.button>
                  {editingId && (
                    <motion.button
                      type="button"
                      onClick={handleCancelEdit}
                      disabled={isLoading}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.98 }}
                      className="inline-flex items-center px-2 py-1 border border-gray-300 dark:border-gray-600 text-xs font-medium rounded-md shadow-sm text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-indigo-500"
                    >
                      Cancel
                    </motion.button>
                  )}
                </div>
              </div>
            </form>
          </motion.div>

          <motion.div
            className="bg-white dark:bg-gray-800 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 p-4"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.3 }}
          >
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                All Subcategories
              </h3>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {subCategories.length} items
              </span>
            </div>
            
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, index) => (
                  <div
                    key={index}
                    className="bg-gray-200 dark:bg-gray-700 h-8 rounded animate-pulse"
                  />
                ))}
              </div>
            ) : subCategories.length === 0 ? (
              <div className="text-center py-4 text-xs text-gray-500 dark:text-gray-400">
                No subcategories found. Create one to get started.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Name
                      </th>
                      <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Parent Category
                      </th>
                      <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Description
                      </th>
                      <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {subCategories.map((subCat, index) => (
                      <motion.tr
                        key={subCat.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                      >
                        <td className="px-3 py-2 whitespace-nowrap text-xs font-medium text-gray-900 dark:text-gray-200">
                          {subCat.name}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                          {categories.find((cat) => cat.id === subCat.category_id)?.name || 'Unknown'}
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                          {subCat.description || '-'}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-right text-xs font-medium">
                          <div className="flex justify-end space-x-1">
                            <motion.button
                              onClick={() => handleEdit(subCat)}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 text-xs px-2 py-1 rounded border border-indigo-600 dark:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                            >
                              Edit
                            </motion.button>
                            <motion.button
                              onClick={() => handleDelete(subCat.id, subCat.name)}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 text-xs px-2 py-1 rounded border border-red-600 dark:border-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                            >
                              Delete
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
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

export default SubCategoryManager;