import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { getExpiredAMC, extendAMC } from '../api';
import { saveAs } from 'file-saver';
import Papa from 'papaparse';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import FormControl from '@mui/material/FormControl';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const ExpiredAMCs = () => {
  const [amcs, setAmcs] = useState([]);
  const [filteredAmcs, setFilteredAmcs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({ api: null, form: {} });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [filters, setFilters] = useState({
    serialNumber: '',
    amcType: '',
    serviceProvider: '',
  });
  const [showRenewForm, setShowRenewForm] = useState(false);
  const [formData, setFormData] = useState({
    serialId: '',
    extend_years: '1',
    amc_type: 'standard',
    service_frequency: '1',
    contract_value: '1000.00',
    payment_terms: 'one-time',
    service_provider: 'Default Provider',
    contact_person: 'Unknown',
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);

  useEffect(() => {
    fetchExpiredAMCs();
  }, []);

  const fetchExpiredAMCs = async () => {
    setIsLoading(true);
    setErrors({ api: null, form: {} });
    try {
      const response = await getExpiredAMC();
      if (!response.success) {
        throw new Error(response.error || 'Failed to load expired AMCs');
      }
      const amcData = Array.isArray(response.body?.expired) ? response.body.expired : [];
      setAmcs(amcData.filter(amc => amc.type === 'serial'));
      setFilteredAmcs(amcData.filter(amc => amc.type === 'serial'));
    } catch (error) {
      console.error('Error fetching expired AMCs:', error);
      setErrors({ api: `Failed to load expired AMCs: ${error.message}`, form: {} });
      Swal.fire({
        title: 'Error',
        text: 'Failed to load expired AMCs.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    applyFilters({ ...filters, [name]: value });
  };

  const applyFilters = (currentFilters) => {
    let filtered = [...amcs];
    if (currentFilters.serialNumber) {
      filtered = filtered.filter(amc =>
        amc.serial?.serial_number?.toLowerCase().includes(currentFilters.serialNumber.toLowerCase())
      );
    }
    if (currentFilters.amcType) {
      filtered = filtered.filter(amc =>
        amc.amc_type?.toLowerCase().includes(currentFilters.amcType.toLowerCase())
      );
    }
    if (currentFilters.serviceProvider) {
      filtered = filtered.filter(amc =>
        amc.service_provider?.toLowerCase().includes(currentFilters.serviceProvider.toLowerCase())
      );
    }
    setFilteredAmcs(filtered);
  };

  const exportToCSV = () => {
    const csvData = filteredAmcs.map(amc => ({
      SerialNumber: amc.serial?.serial_number || 'N/A',
      AMCType: amc.amc_type || 'N/A',
      ServiceProvider: amc.service_provider || 'N/A',
      EndDate: amc.end_date || 'N/A',
      ContractValue: `₹${Number(amc.contract_value || 0).toFixed(2)}`,
      PaymentTerms: amc.payment_terms || 'N/A',
      ContactPerson: amc.contact_person || 'N/A',
    }));
    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, `expired_amcs_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.extend_years || isNaN(formData.extend_years) || Number(formData.extend_years) < 1) {
      newErrors.extend_years = 'Duration is required and must be at least 1 year';
    }
    if (!formData.amc_type || formData.amc_type.trim() === '') {
      newErrors.amc_type = 'AMC type is required';
    }
    if (!formData.service_frequency || isNaN(formData.service_frequency) || Number(formData.service_frequency) < 1) {
      newErrors.service_frequency = 'Service frequency is required and must be at least 1';
    }
    if (!formData.contract_value || isNaN(formData.contract_value) || Number(formData.contract_value) < 0) {
      newErrors.contract_value = 'Contract value is required and must be a non-negative number';
    }
    if (!formData.payment_terms || formData.payment_terms.trim() === '') {
      newErrors.payment_terms = 'Payment terms are required';
    }
    if (!formData.service_provider || formData.service_provider.trim() === '') {
      newErrors.service_provider = 'Service provider is required';
    }
    if (!formData.contact_person || formData.contact_person.trim() === '') {
      newErrors.contact_person = 'Contact person is required';
    }
    if (formData.service_provider && formData.service_provider.trim().length > 255) {
      newErrors.service_provider = 'Service provider name cannot exceed 255 characters';
    }
    if (formData.contact_person && formData.contact_person.trim().length > 255) {
      newErrors.contact_person = 'Contact person name cannot exceed 255 characters';
    }
    setErrors(prev => ({ ...prev, form: newErrors }));
    // Clear formError if there are no validation errors
    if (Object.keys(newErrors).length === 0) {
      setFormError(null);
    } else {
      setFormError('Please fill all required fields correctly');
    }
    return Object.keys(newErrors).length === 0;
  };

  const handleOpenRenewForm = (amc) => {
    setFormData({
      serialId: amc.serial?.id || amc.id_ref || '',
      extend_years: amc.duration?.toString() || '1',
      amc_type: amc.amc_type || 'standard',
      service_frequency: amc.service_frequency?.toString() || '1',
      contract_value: amc.contract_value?.toString() || '1000.00',
      payment_terms: amc.payment_terms || 'one-time',
      service_provider: amc.service_provider || 'Default Provider',
      contact_person: amc.contact_person || 'Unknown',
    });
    setShowRenewForm(true);
  };

  const handleCloseRenewForm = () => {
    setShowRenewForm(false);
    setFormError(null);
    setFormSuccess(null);
    setErrors(prev => ({ ...prev, form: {} }));
    fetchExpiredAMCs();
  };

  const handleFormChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value })); // Store raw value
    setErrors(prev => ({
      ...prev,
      form: { ...prev.form, [field]: '' } // Clear the specific field error immediately
    }));
  };

  const handleOpenConfirmDialog = () => {
    if (!validateForm()) {
      return; // Validation error is handled in validateForm
    }
    setOpenConfirmDialog(true);
  };

  const handleCloseConfirmDialog = () => {
    setOpenConfirmDialog(false);
  };

  const handleSaveAMC = async () => {
    setOpenConfirmDialog(false);
    setFormLoading(true);
    setFormError(null);
    setFormSuccess(null);

    try {
      const amcData = {
        extend_years: formData.extend_years ? Number(formData.extend_years) : 1,
        amc_type: formData.amc_type?.trim() || 'standard',
        service_frequency: formData.service_frequency ? Number(formData.service_frequency) : 1,
        contract_value: formData.contract_value ? Number(formData.contract_value).toFixed(2) : '0.00',
        payment_terms: formData.payment_terms?.trim() || 'one-time',
        service_provider: formData.service_provider?.trim() || 'Default Provider',
        contact_person: formData.contact_person?.trim() || 'Unknown',
      };

      const response = await extendAMC('serial', formData.serialId, amcData);

      if (!response.success) {
        if (response.errors) {
          setErrors(prev => ({ ...prev, form: response.errors }));
          throw new Error('Please correct the form errors');
        }
        throw new Error(response.message || 'Failed to renew AMC');
      }

      setFormSuccess(`AMC renewed successfully!`);
      setTimeout(() => handleCloseRenewForm(), 2000);
    } catch (err) {
      setFormError(err.message);
      setTimeout(() => setFormError(null), 5000);
      console.error('Renew AMC Error:', err.message);
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <div className={`transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'pl-16' : 'pl-56'} pt-14`}>
        <div className="max-w-7xl mx-auto px-4 py-4">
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
                Expired AMCs (Serial Numbers)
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
                  <button onClick={fetchExpiredAMCs} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs">
                    Retry
                  </button>
                </motion.div>
              )}

              <div className="mb-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Serial Number</label>
                    <input
                      type="text"
                      name="serialNumber"
                      value={filters.serialNumber}
                      onChange={handleFilterChange}
                      placeholder="Filter by serial number"
                      className="w-full p-1.5 text-xs border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">AMC Type</label>
                    <input
                      type="text"
                      name="amcType"
                      value={filters.amcType}
                      onChange={handleFilterChange}
                      placeholder="Filter by AMC type"
                      className="w-full p-1.5 text-xs border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Service Provider</label>
                    <input
                      type="text"
                      name="serviceProvider"
                      value={filters.serviceProvider}
                      onChange={handleFilterChange}
                      placeholder="Filter by service provider"
                      className="w-full p-1.5 text-xs border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={exportToCSV}
                    disabled={isLoading || filteredAmcs.length === 0}
                    className="px-3 py-1 bg-green-600 text-white text-xs font-medium rounded hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-green-400"
                  >
                    Export to CSV
                  </motion.button>
                </div>
              </div>

              {isLoading ? (
                <div className="flex justify-center">
                  <svg className="animate-spin h-5 w-5 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                </div>
              ) : filteredAmcs.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">No expired AMCs found for serial numbers.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Serial Number</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">AMC Type</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Service Provider</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">End Date</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Contract Value</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {Array.isArray(filteredAmcs) &&
                        filteredAmcs.map((amc) => (
                          <tr key={amc.id}>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">{amc.serial?.serial_number || 'N/A'}</td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">{amc.amc_type || 'N/A'}</td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">{amc.service_provider || 'N/A'}</td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">{amc.end_date || 'N/A'}</td>
                            <td className="px-3 py-2 text-xs text-gray-900 dark:text-gray-200">₹{Number(amc.contract_value || 0).toFixed(2)}</td>
                            <td className="px-3 py-2 text-xs">
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => handleOpenRenewForm(amc)}
                                className="px-2 py-1 bg-indigo-600 text-white text-xs font-medium rounded hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              >
                                Renew AMC
                              </motion.button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>

          <Dialog open={showRenewForm} onClose={handleCloseRenewForm} maxWidth="md" fullWidth>
            <DialogTitle>Renew AMC</DialogTitle>
            <DialogContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mb-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Duration (Years)</label>
                  <input
                    type="number"
                    value={formData.extend_years}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || Number(value) >= 1) {
                        handleFormChange('extend_years', value);
                      }
                    }}
                    className={`w-full p-1.5 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 ${errors.form.extend_years ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter duration"
                    min="1"
                  />
                  {errors.form.extend_years && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.extend_years}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">AMC Type</label>
                  <FormControl fullWidth error={!!errors.form.amc_type}>
                    <Select
                      value={formData.amc_type}
                      onChange={(e) => handleFormChange('amc_type', e.target.value)}
                      className={`w-full text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    >
                      <MenuItem value="standard" className="text-xs">Standard</MenuItem>
                      <MenuItem value="premium" className="text-xs">Premium</MenuItem>
                      <MenuItem value="comprehensive" className="text-xs">Comprehensive</MenuItem>
                    </Select>
                    {errors.form.amc_type && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.amc_type}</p>}
                  </FormControl>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Service Frequency (per year)</label>
                  <input
                    type="number"
                    value={formData.service_frequency}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || Number(value) >= 1) {
                        handleFormChange('service_frequency', value);
                      }
                    }}
                    className={`w-full p-1.5 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 ${errors.form.service_frequency ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter service frequency"
                    min="1"
                  />
                  {errors.form.service_frequency && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.service_frequency}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Contract Value (₹)</label>
                  <input
                    type="number"
                    value={formData.contract_value}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || Number(value) >= 0) {
                        handleFormChange('contract_value', value);
                      }
                    }}
                    className={`w-full p-1.5 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 ${errors.form.contract_value ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter contract value"
                    min="0"
                    step="0.01"
                  />
                  {errors.form.contract_value && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.contract_value}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Payment Terms</label>
                  <FormControl fullWidth error={!!errors.form.payment_terms}>
                    <Select
                      value={formData.payment_terms}
                      onChange={(e) => handleFormChange('payment_terms', e.target.value)}
                      className={`w-full text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    >
                      <MenuItem value="one-time" className="text-xs">One-Time</MenuItem>
                      <MenuItem value="monthly" className="text-xs">Monthly</MenuItem>
                      <MenuItem value="quarterly" className="text-xs">Quarterly</MenuItem>
                      <MenuItem value="annually" className="text-xs">Annually</MenuItem>
                    </Select>
                    {errors.form.payment_terms && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.payment_terms}</p>}
                  </FormControl>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Service Provider</label>
                  <input
                    type="text"
                    value={formData.service_provider}
                    onChange={(e) => handleFormChange('service_provider', e.target.value)}
                    className={`w-full p-1.5 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 ${errors.form.service_provider ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter service provider"
                    maxLength="255"
                  />
                  {errors.form.service_provider && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.service_provider}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={formData.contact_person}
                    onChange={(e) => handleFormChange('contact_person', e.target.value)}
                    className={`w-full p-1.5 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-8 ${errors.form.contact_person ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter contact person"
                    maxLength="255"
                  />
                  {errors.form.contact_person && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.form.contact_person}</p>}
                </div>
              </div>

              {formError && (
                <div className="mt-4 p-2 bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-300 rounded-md flex items-center text-xs">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 mr-2"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {formError}
                </div>
              )}

              {Object.keys(errors.form).length > 0 && (
                <div >
                  {/* <p>Please correct the following errors:</p> */}
                  {/* <ul className="list-disc pl-5">
                    {Object.entries(errors.form).map(([key, value]) => (
                      <li key={key}>{value}</li>
                    ))}
                  </ul> */}
                </div>
              )}

              {formSuccess && (
                <div className="mt-4 p-2 bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded-md flex items-center text-xs">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 mr-2"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {formSuccess}
                </div>
              )}
            </DialogContent>
            <DialogActions>
              <Button
                variant="outlined"
                color="secondary"
                size="small"
                onClick={handleCloseRenewForm}
                disabled={formLoading}
                className="px-3 py-1 text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                color="primary"
                size="small"
                onClick={handleOpenConfirmDialog}
                disabled={formLoading}
                className="px-3 py-1 text-xs"
              >
                {formLoading ? 'Saving...' : 'Save AMC'}
              </Button>
            </DialogActions>
          </Dialog>

          <Dialog
            open={openConfirmDialog}
            onClose={handleCloseConfirmDialog}
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-description"
          >
            <DialogTitle id="confirm-dialog-title">Confirm AMC Renewal</DialogTitle>
            <DialogContent>
              <div id="confirm-dialog-description">
                <p className="text-sm">Are you sure you want to renew this AMC? Please review the details below:</p>
                <ul className="list-disc pl-5 mt-2 text-sm">
                  <li><strong>Duration:</strong> {formData.extend_years} years</li>
                  <li><strong>AMC Type:</strong> {formData.amc_type}</li>
                  <li><strong>Service Frequency:</strong> {formData.service_frequency} times per year</li>
                  <li><strong>Contract Value:</strong> ₹{Number(formData.contract_value || 0).toFixed(2)}</li>
                  <li><strong>Payment Terms:</strong> {formData.payment_terms}</li>
                  <li><strong>Service Provider:</strong> {formData.service_provider}</li>
                  <li><strong>Contact Person:</strong> {formData.contact_person}</li>
                </ul>
              </div>
            </DialogContent>
            <DialogActions>
              <Button onClick={handleCloseConfirmDialog} color="secondary" size="small">
                Cancel
              </Button>
              <Button onClick={handleSaveAMC} color="primary" size="small" autoFocus>
                Confirm
              </Button>
            </DialogActions>
          </Dialog>
        </div>
      </div>

      <style jsx>{`
        input,
        .MuiInputBase-root,
        .MuiSelect-root {
          font-size: 0.75rem;
          padding: 0.375rem;
          height: 2rem;
        }
        .MuiInputLabel-root {
          font-size: 0.75rem;
          transform: translate(0, -1.25rem) scale(1);
        }
        .text-xs {
          font-size: 0.75rem;
        }
        .text-sm {
          font-size: 0.875rem;
        }
        .text-base {
          font-size: 1rem;
        }
        .mt-2 {
          margin-top: 0.5rem;
        }
        .mt-4 {
          margin-top: 1rem;
        }
        .mb-4 {
          margin-bottom: 1rem;
        }
      `}</style>
    </div>
  );
};

export default ExpiredAMCs;