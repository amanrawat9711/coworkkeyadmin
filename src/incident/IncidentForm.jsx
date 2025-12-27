import React, { useState } from 'react';
import { motion } from 'framer-motion';

const IncidentForm = ({ incidentTypes, severities, formData, setFormData, editingId, handleSubmit, handleCancel, isLoading, listUsers }) => {
  const [userSearch, setUserSearch] = useState('');
  const [userSuggestions, setUserSuggestions] = useState([]);
  const [isUserSearchLoading, setIsUserSearchLoading] = useState(false);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === 'user_id') {
      setUserSearch('');
      setUserSuggestions([]);
    }
  };

  // Handle user search input
  const handleUserSearchChange = async (e) => {
    const value = e.target.value;
    setUserSearch(value);
    if (value.trim().length > 0) {
      setIsUserSearchLoading(true);
      try {
        const response = await listUsers(value);
        setUserSuggestions(response?.body?.data || []);
      } catch (err) {
        console.error('Error fetching users:', err);
        setUserSuggestions([]);
      } finally {
        setIsUserSearchLoading(false);
      }
    } else {
      setUserSuggestions([]);
    }
  };

  // Handle user selection from suggestions
  const handleUserSelect = (user) => {
    setFormData((prev) => ({ ...prev, user_id: String(user.id) }));
    setUserSearch(user.name);
    setUserSuggestions([]);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="title" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Title*
          </label>
          <input
            type="text"
            name="title"
            id="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="Incident title"
            required
            disabled={isLoading}
            className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label htmlFor="incident_type_id" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Incident Type*
          </label>
          <select
            name="incident_type_id"
            id="incident_type_id"
            value={formData.incident_type_id}
            onChange={handleChange}
            disabled={isLoading}
            className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
          >
            <option value="">Select type</option>
            {incidentTypes.map((type) => (
              <option key={type.incident_type_id} value={String(type.incident_type_id)}>
                {type.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="description" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Description
        </label>
        <textarea
          name="description"
          id="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="Incident description"
          disabled={isLoading}
          className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
          rows="3"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="severity" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Severity
          </label>
          <select
            name="severity"
            id="severity"
            value={formData.severity}
            onChange={handleChange}
            disabled={isLoading}
            className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
          >
            <option value="">Select severity</option>
            {severities.length > 0 ? (
              severities
                .filter(severity => severity && typeof severity.type === 'string' && severity.type.trim() !== '')
                .map((severity) => (
                  <option key={severity.id || severity.type} value={severity.type}>
                    {severity.type.charAt(0).toUpperCase() + severity.type.slice(1)}
                  </option>
                ))
            ) : (
              <option value="low">Low</option>
            )}
          </select>
        </div>
        {editingId && (
          <div>
            <label htmlFor="status" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status
            </label>
            <select
              name="status"
              id="status"
              value={formData.status}
              onChange={handleChange}
              disabled={isLoading}
              className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        )}
      </div>
      {editingId && (
        <div>
          <label htmlFor="remark" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Remark
          </label>
          <input
            type="text"
            name="remark"
            id="remark"
            value={formData.remark}
            onChange={handleChange}
            placeholder="Remark (optional)"
            disabled={isLoading}
            className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
          />
        </div>
      )}
      <div className="relative">
        <label htmlFor="user_search" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Reported By (Optional)
        </label>
        <input
          type="text"
          id="user_search"
          value={userSearch}
          onChange={handleUserSearchChange}
          placeholder="Search user..."
          disabled={isLoading}
          className="w-full px-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed"
        />
        {isUserSearchLoading && (
          <div className="absolute right-1 top-7 flex items-center">
            <svg className="animate-spin h-4 w-4 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
        )}
        {userSuggestions.length > 0 && (
          <ul className="absolute z-10 w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md mt-0.5 max-h-48 overflow-auto shadow-md">
            {userSuggestions.map((user) => (
              <li
                key={user.id}
                onClick={() => handleUserSelect(user)}
                className="px-3 py-1 text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                {user.name}
              </li>
            ))}
          </ul>
        )}
        <input
          type="hidden"
          name="user_id"
          value={formData.user_id}
        />
      </div>
      <div className="flex justify-end space-x-2 pt-3 border-t border-gray-200 dark:border-gray-700">
        {editingId && (
          <motion.button
            type="button"
            onClick={handleCancel}
            disabled={isLoading}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 text-xs font-medium rounded-md text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-600"
          >
            Cancel
          </motion.button>
        )}
        <motion.button
          type="submit"
          disabled={isLoading}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-indigo-400"
        >
          {isLoading ? (
            <>
              <svg
                className="animate-spin -ml-1 mr-1 h-4 w-4 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              Processing
            </>
          ) : editingId ? 'Update' : 'Create'}
        </motion.button>
      </div>
    </form>
  );
};

export default IncidentForm;