import React, { useState } from 'react';
import { motion } from 'framer-motion';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import FormControl from '@mui/material/FormControl';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { createAMC } from '../api';
import { useNavigate } from 'react-router-dom';

const CreateAmc = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [type, setType] = useState('serial');
  const [id, setId] = useState('');
  const [duration, setDuration] = useState('');
  const [amcType, setAmcType] = useState('standard');
  const [serviceFrequency, setServiceFrequency] = useState('1');
  const [contractValue, setContractValue] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('one-time');
  const [serviceProvider, setServiceProvider] = useState('Default Provider');
  const [contactPerson, setContactPerson] = useState('Unknown');
  const [contactNumber, setContactNumber] = useState('');
  const [freeExtension, setFreeExtension] = useState(false);
  const [notes, setNotes] = useState('');
  const [qrImage, setQrImage] = useState(null);
  const [startDate, setStartDate] = useState(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [errors, setErrors] = useState({});
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
  const [openSuccessDialog, setOpenSuccessDialog] = useState(false);
  const [openErrorDialog, setOpenErrorDialog] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [redirectOnClose, setRedirectOnClose] = useState(false);
  const currentDateTime = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const navigate = useNavigate();

  const calculateEndDate = (start, duration) => {
    if (!start || !duration) {
      setEndDate('');
      return;
    }
    const startDateObj = new Date(start);
    const endDateObj = new Date(startDateObj);
    endDateObj.setFullYear(startDateObj.getFullYear() + Number(duration));
    setEndDate(endDateObj.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!type) newErrors.type = 'Type is required';
    if (!id) {
      newErrors.id = 'ID is required';
    } else if (type === 'lot' && isNaN(id)) {
      newErrors.id = 'ID must be a number for lot type';
    } else if (type === 'serial' && typeof id !== 'string') {
      newErrors.id = 'ID must be a string for serial type';
    }
    if (!duration || isNaN(duration) || Number(duration) < 1) {
      newErrors.duration = 'Duration is required and must be at least 1 year';
    }
    if (serviceFrequency && (isNaN(serviceFrequency) || Number(serviceFrequency) < 1)) {
      newErrors.serviceFrequency = 'Service frequency must be at least 1';
    }
    if (contractValue && (isNaN(contractValue) || Number(contractValue) < 0)) {
      newErrors.contractValue = 'Contract value must be a non-negative number';
    }
    if (contactNumber && contactNumber.length > 20) {
      newErrors.contactNumber = 'Contact number cannot exceed 20 characters';
    }
    if (serviceProvider && serviceProvider.length > 255) {
      newErrors.serviceProvider = 'Service provider name cannot exceed 255 characters';
    }
    if (contactPerson && contactPerson.length > 255) {
      newErrors.contactPerson = 'Contact person name cannot exceed 255 characters';
    }
    if (qrImage && !['image/png', 'image/jpeg', 'image/jpg'].includes(qrImage.type)) {
      newErrors.qrImage = 'QR image must be a PNG or JPEG file';
    }
    if (qrImage && qrImage.size > 2048 * 1024) {
      newErrors.qrImage = 'QR image size must not exceed 2MB';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleOpenConfirmDialog = () => {
    if (!validateForm()) {
      setErrorMessage('Please fill all required fields correctly.');
      setOpenErrorDialog(true);
      return;
    }
    setOpenConfirmDialog(true);
  };

  const handleCloseConfirmDialog = () => {
    setOpenConfirmDialog(false);
  };

  const handleCloseSuccessDialog = () => {
    setOpenSuccessDialog(false);
    setSuccess(null);
  };

  const handleCloseErrorDialog = () => {
    setOpenErrorDialog(false);
    setErrorMessage('');
    if (redirectOnClose) {
      navigate('/amc', { state: { expiredAmc: redirectOnClose } });
      setRedirectOnClose(false);
    }
  };

  const handleSaveAMC = async () => {
    setOpenConfirmDialog(false);
    setLoading(true);
    setSuccess(null);
    try {
      const amcData = {
        type,
        id,
        duration: Number(duration),
        amc_type: amcType,
        service_frequency: serviceFrequency ? Number(serviceFrequency) : 1,
        contract_value: contractValue ? Number(contractValue) : 0,
        payment_terms: paymentTerms,
        service_provider: serviceProvider,
        contact_person: contactPerson,
        contact_number: contactNumber || null,
        free_extension: freeExtension || (Number(duration) === 1 && Number(contractValue) === 0),
        notes: notes || `AMC created by admin on ${startDate}`,
        start_date: startDate,
        end_date: endDate,
        qr_image: qrImage || null,
      };
      const response = await createAMC(amcData);
      if (!response.success) {
        if (response.status === 409) {
          let errorData = {};

          // Try parsing message or error fields
          try {
            if (response.message && typeof response.message === 'string') {
              errorData = JSON.parse(response.message);
            } else if (response.error && typeof response.error === 'string' && response.error.startsWith('{')) {
              errorData = JSON.parse(response.error);
            } else if (response.errorData) {
              errorData = response.errorData;
            } else {
              errorData = response;
            }
          } catch {
            errorData = response.errorData || {};
          }

          if (errorData.redirect && errorData.expired_amc) {
            const amc = errorData.expired_amc;
            const formattedStart = new Date(amc.start_date).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });
            const formattedEnd = new Date(amc.end_date).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });

            const msg = `
              The AMC for ${type === 'serial' ? 'serial number' : 'lot'} ${id} has expired.
              Details:
              - Lot Number: ${amc.lot_number || 'N/A'}
              - Start Date: ${formattedStart}
              - End Date: ${formattedEnd}
              Please visit the AMC Report page to renew this AMC.
            `;

            setErrorMessage(msg.trim());
            setRedirectOnClose(amc);
            setOpenErrorDialog(true);
            return;
          } else {
            setErrorMessage(
              `An active AMC already exists for this ${type === 'serial' ? 'serial number' : 'lot'}. Please check the AMC Report page for details.`
            );
            setOpenErrorDialog(true);
            return;
          }
        }

        throw new Error(response.message || response.error || 'Failed to save AMC');
      }
      setSuccess('AMC created successfully!');
      setOpenSuccessDialog(true);
      setTimeout(() => {
        setOpenSuccessDialog(false);
        setSuccess(null);
      }, 5000);
      resetForm();
    } catch (err) {
      setErrorMessage(err.message || 'An unexpected error occurred while creating the AMC.');
      setOpenErrorDialog(true);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setType('serial');
    setId('');
    setDuration('');
    setAmcType('standard');
    setServiceFrequency('1');
    setContractValue('');
    setPaymentTerms('one-time');
    setServiceProvider('Default Provider');
    setContactPerson('Unknown');
    setContactNumber('');
    setFreeExtension(false);
    setNotes('');
    setQrImage(null);
    setStartDate(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
    setEndDate('');
    setErrors({});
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
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center">
                    <svg className="w-4 h-4 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h10M7 11h10m-7 4h4"></path>
                    </svg>
                    AMC Management
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Current Date & Time: {currentDateTime}</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
                  <FormControl fullWidth error={!!errors.type}>
                    <Select
                      value={type}
                      onChange={(e) => {
                        setType(e.target.value);
                        setId('');
                        setErrors((prev) => ({ ...prev, type: '', id: '' }));
                      }}
                      className={`w-full text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.type ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    >
                      <MenuItem value="lot" className="text-xs">Lot</MenuItem>
                      <MenuItem value="serial" className="text-xs">Serial</MenuItem>
                    </Select>
                    {errors.type && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.type}</p>}
                  </FormControl>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">ID</label>
                  <input
                    type={type === 'lot' ? 'number' : 'text'}
                    value={id}
                    onChange={(e) => {
                      setId(e.target.value);
                      setErrors((prev) => ({ ...prev, id: '' }));
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.id ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder={`Enter ${type === 'lot' ? 'Lot ID (number)' : 'Serial Number'}`}
                  />
                  {errors.id && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.id}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Duration (Years)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || Number(value) >= 1) {
                        setDuration(value);
                        calculateEndDate(startDate, value);
                        setErrors((prev) => ({ ...prev, duration: '' }));
                      }
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.duration ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter duration"
                    min="1"
                  />
                  {errors.duration && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.duration}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">AMC Type</label>
                  <FormControl fullWidth>
                    <Select
                      value={amcType}
                      onChange={(e) => setAmcType(e.target.value)}
                      className="w-full text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600"
                    >
                      <MenuItem value="standard" className="text-xs">Standard</MenuItem>
                      <MenuItem value="premium" className="text-xs">Premium</MenuItem>
                      <MenuItem value="comprehensive" className="text-xs">Comprehensive</MenuItem>
                    </Select>
                  </FormControl>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Service Frequency (per year)</label>
                  <input
                    type="number"
                    value={serviceFrequency}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || Number(value) >= 1) {
                        setServiceFrequency(value);
                        setErrors((prev) => ({ ...prev, serviceFrequency: '' }));
                      }
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.serviceFrequency ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter service frequency"
                    min="1"
                  />
                  {errors.serviceFrequency && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.serviceFrequency}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Contract Value (₹)</label>
                  <input
                    type="number"
                    value={contractValue}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || Number(value) >= 0) {
                        setContractValue(value);
                        setErrors((prev) => ({ ...prev, contractValue: '' }));
                      }
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.contractValue ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter contract value"
                    min="0"
                    step="0.01"
                  />
                  {errors.contractValue && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.contractValue}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Payment Terms</label>
                  <FormControl fullWidth>
                    <Select
                      value={paymentTerms}
                      onChange={(e) => setPaymentTerms(e.target.value)}
                      className="w-full text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600"
                    >
                      <MenuItem value="one-time" className="text-xs">One-Time</MenuItem>
                      <MenuItem value="monthly" className="text-xs">Monthly</MenuItem>
                      <MenuItem value="quarterly" className="text-xs">Quarterly</MenuItem>
                      <MenuItem value="annually" className="text-xs">Annually</MenuItem>
                    </Select>
                  </FormControl>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Service Provider</label>
                  <input
                    type="text"
                    value={serviceProvider}
                    onChange={(e) => {
                      setServiceProvider(e.target.value);
                      setErrors((prev) => ({ ...prev, serviceProvider: '' }));
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.serviceProvider ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter service provider"
                    maxLength="255"
                  />
                  {errors.serviceProvider && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.serviceProvider}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => {
                      setContactPerson(e.target.value);
                      setErrors((prev) => ({ ...prev, contactPerson: '' }));
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.contactPerson ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter contact person"
                    maxLength="255"
                  />
                  {errors.contactPerson && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.contactPerson}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Contact Number</label>
                  <input
                    type="text"
                    value={contactNumber}
                    onChange={(e) => {
                      setContactNumber(e.target.value);
                      setErrors((prev) => ({ ...prev, contactNumber: '' }));
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.contactNumber ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                    placeholder="Enter contact number"
                    maxLength="20"
                  />
                  {errors.contactNumber && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.contactNumber}</p>}
                </div>
                <div className="flex items-center">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Free Extension</label>
                  <Checkbox
                    checked={freeExtension || (Number(duration) === 1 && Number(contractValue) === 0)}
                    onChange={(e) => setFreeExtension(e.target.checked)}
                    disabled={Number(duration) === 1 && Number(contractValue) === 0}
                    size="small"
                    color="primary"
                    className="text-indigo-600 focus:ring-indigo-500 ml-2"
                  />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Enable Free Extension</span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">QR Code Image</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={(e) => {
                      setQrImage(e.target.files[0] || null);
                      setErrors((prev) => ({ ...prev, qrImage: '' }));
                    }}
                    className={`w-full p-2 text-xs border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 ${errors.qrImage ? 'border-red-500' : 'border-gray-300'} dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600`}
                  />
                  {errors.qrImage && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.qrImage}</p>}
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full p-2 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-20 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600"
                    placeholder="Enter notes"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      calculateEndDate(e.target.value, duration);
                    }}
                    className="w-full p-2 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 h-9 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    readOnly
                    className="w-full p-2 text-xs border border-gray-300 rounded-md bg-gray-100 dark:bg-gray-600 cursor-not-allowed h-9 dark:text-gray-200 dark:border-gray-600"
                  />
                </div>
              </div>

              <div className="mb-4 bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg shadow-sm">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-200 mb-2">Cost Summary</h3>
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  Contract Value: ₹{Number(contractValue || 0).toFixed(2)}
                </p>
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  Free Extension: {freeExtension || (Number(duration) === 1 && Number(contractValue) === 0) ? 'Yes' : 'No'}
                </p>
              </div>

              <div className="flex justify-between items-center">
                <div className="space-x-2">
                  <Button
                    variant="outlined"
                    color="secondary"
                    size="small"
                    onClick={resetForm}
                    disabled={loading}
                    className="px-3 py-1 text-xs"
                  >
                    Reset Form
                  </Button>
                </div>
                <Button
                  variant="contained"
                  color="primary"
                  size="small"
                  onClick={handleOpenConfirmDialog}
                  disabled={loading}
                  className="px-3 py-1 text-xs"
                >
                  {loading ? 'Saving...' : 'Save AMC'}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Confirm Dialog */}
      <Dialog
        open={openConfirmDialog}
        onClose={handleCloseConfirmDialog}
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="confirm-dialog-title">Confirm AMC Creation</DialogTitle>
        <DialogContent>
          <div id="confirm-dialog-description">
            <p className="text-sm">Are you sure you want to create this AMC? Please review the details below:</p>
            <ul className="list-disc pl-5 mt-2 text-sm">
              <li><strong>Type:</strong> {type === 'lot' ? 'Lot' : 'Serial'}</li>
              <li><strong>ID:</strong> {id}</li>
              <li><strong>Duration:</strong> {duration} years</li>
              <li><strong>AMC Type:</strong> {amcType}</li>
              <li><strong>Service Frequency:</strong> {serviceFrequency || 1} times per year</li>
              <li><strong>Contract Value:</strong> ₹{Number(contractValue || 0).toFixed(2)}</li>
              <li><strong>Payment Terms:</strong> {paymentTerms}</li>
              <li><strong>Service Provider:</strong> {serviceProvider}</li>
              <li><strong>Contact Person:</strong> {contactPerson}</li>
              <li><strong>Contact Number:</strong> {contactNumber || 'N/A'}</li>
              <li><strong>Free Extension:</strong> {freeExtension || (Number(duration) === 1 && Number(contractValue) === 0) ? 'Yes' : 'No'}</li>
              <li><strong>Start Date:</strong> {startDate}</li>
              <li><strong>End Date:</strong> {endDate}</li>
              <li><strong>Notes:</strong> {notes || `AMC created by admin on ${startDate}`}</li>
              <li><strong>QR Image:</strong> {qrImage ? qrImage.name : 'None'}</li>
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

      {/* Success Dialog */}
      <Dialog
        open={openSuccessDialog}
        onClose={handleCloseSuccessDialog}
        aria-labelledby="success-dialog-title"
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="success-dialog-title" className="bg-green-50 dark:bg-green-900/20">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">AMC Created Successfully</h3>
        </DialogTitle>
        <DialogContent className="p-6">
          <div className="flex items-center text-green-700 dark:text-green-300">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6 mr-2"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-sm">{success}</p>
          </div>
        </DialogContent>
        <DialogActions className="p-4 bg-gray-50 dark:bg-gray-800">
          <Button
            variant="contained"
            color="primary"
            size="small"
            onClick={handleCloseSuccessDialog}
            className="px-3 py-1 text-xs"
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Error Dialog */}
      <Dialog
        open={openErrorDialog}
        onClose={handleCloseErrorDialog}
        aria-labelledby="error-dialog-title"
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="error-dialog-title" className="bg-red-50 dark:bg-red-900/20">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Error</h3>
        </DialogTitle>
        <DialogContent className="p-6">
          <div className="flex items-center text-red-700 dark:text-red-300">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6 mr-2"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-sm whitespace-pre-line">{errorMessage}</p>
          </div>
        </DialogContent>
        <DialogActions className="p-4 bg-gray-50 dark:bg-gray-800">
          {redirectOnClose && (
            <Button
              variant="outlined"
              color="primary"
              size="small"
              onClick={() => {
                navigate('/amc', { state: { expiredAmc: redirectOnClose } });
                setOpenErrorDialog(false);
                setRedirectOnClose(false);
              }}
              className="px-3 py-1 text-xs mr-2"
            >
              Go to AMC Report
            </Button>
          )}
          <Button
            variant="contained"
            color="primary"
            size="small"
            onClick={handleCloseErrorDialog}
            className="px-3 py-1 text-xs"
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <style jsx>{`
        input,
        textarea,
        .MuiInputBase-root,
        .MuiSelect-root {
          font-size: 0.75rem;
          padding: 0.5rem;
          height: 2.25rem;
        }
        textarea {
          height: 5rem;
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

export default CreateAmc;