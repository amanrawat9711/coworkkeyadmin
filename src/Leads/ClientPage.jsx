import React, { useState, useEffect, useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Download, Plus, Search, X, Eye, Edit, ChevronUp, ChevronDown, Filter } from 'lucide-react';
import { addCustomer, getCustomers, updateCustomer } from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

// Customer types - matching backend validation
const CUSTOMER_TYPES = [
  'Individual',
  'Company',
  'Proprietor',
  'Partnership',
  'LLP',
  'Trust',
  'HUF',
  'Society',
  'Government',
];

// Records per page options
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState(null);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [totalPages, setTotalPages] = useState(1);
  
  // Filter state
  const [customerTypeFilter, setCustomerTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  
  // Sorting state
  const [sortConfig, setSortConfig] = useState({
    key: 'id',
    direction: 'asc'
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    defaultValues: {
      country: 'India',
      is_active: true,
    }
  });

  // Watch customer type for conditional fields
  const customerType = watch("customer_type");

  // Check if mobile on mount and resize
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await getCustomers();
      console.log('API Response:', res);
      
      const customersData = res.body?.data || res.data || [];
      console.log('Customers Data:', customersData);
      
      setCustomers(customersData);
      setTotalPages(Math.ceil(customersData.length / pageSize));
    } catch (err) {
      console.error('Failed to load customers:', err);
      alert('Failed to load customers');
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Handle sorting
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Apply filters and sorting
  const getFilteredAndSortedCustomers = () => {
    let filtered = customers.filter((c) => {
      // Search filter
      const matchesSearch = 
        c.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.contact_person_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.contact_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.customer_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.gst_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.cin_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.aadhaar_number?.includes(searchTerm);
      
      // Customer type filter
      const matchesType = customerTypeFilter === 'all' || c.customer_type === customerTypeFilter;
      
      // Status filter
      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'active' && c.is_active) ||
        (statusFilter === 'inactive' && !c.is_active);
      
      return matchesSearch && matchesType && matchesStatus;
    });

    // Apply sorting
    filtered.sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];
      
      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });

    return filtered;
  };

  // Get paginated customers
  const getPaginatedCustomers = () => {
    const filtered = getFilteredAndSortedCustomers();
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filtered.slice(startIndex, endIndex);
  };

  // Update total pages when filters or page size changes
  useEffect(() => {
    const filtered = getFilteredAndSortedCustomers();
    const newTotalPages = Math.ceil(filtered.length / pageSize);
    setTotalPages(newTotalPages || 1);
    
    // Reset to page 1 if current page is greater than total pages
    if (currentPage > newTotalPages) {
      setCurrentPage(1);
    }
  }, [customers, searchTerm, customerTypeFilter, statusFilter, pageSize]);

  // Function to fetch pincode details
  const fetchPincodeDetails = async (pincode) => {
    if (!pincode || pincode.length !== 6) return;
    
    setPincodeLoading(true);
    try {
      // Using postalpincode.in API
      const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
      const data = await response.json();
      
      if (data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
        const postOffice = data[0].PostOffice[0];
        
        // Set city and state
        setValue('city', postOffice.District, { shouldValidate: true });
        setValue('state', postOffice.State, { shouldValidate: true });
        setValue('country', 'India', { shouldValidate: true });
        
        clearErrors('city');
        clearErrors('state');
        clearErrors('country');
      } else {
        setError('pincode', {
          type: 'manual',
          message: 'Invalid pincode or no data found'
        });
      }
    } catch (error) {
      console.error('Error fetching pincode details:', error);
      setError('pincode', {
        type: 'manual',
        message: 'Failed to fetch location details'
      });
    } finally {
      setPincodeLoading(false);
    }
  };

  // Handle pincode change with debounce
  useEffect(() => {
    const pincode = watch('pincode');
    if (pincode && pincode.length === 6 && /^\d{6}$/.test(pincode)) {
      const timer = setTimeout(() => {
        fetchPincodeDetails(pincode);
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [watch('pincode')]);

  const validateAadhaar = (value) => {
    if (!value) return true;
    
    const cleanedValue = value.replace(/\s/g, '');
    if (!/^\d{12}$/.test(cleanedValue)) {
      return 'Must be 12 digits';
    }
    
    const verhoeffD = [
      [0,1,2,3,4,5,6,7,8,9],
      [1,2,3,4,0,6,7,8,9,5],
      [2,3,4,0,1,7,8,9,5,6],
      [3,4,0,1,2,8,9,5,6,7],
      [4,0,1,2,3,9,5,6,7,8],
      [5,9,8,7,6,0,4,3,2,1],
      [6,5,9,8,7,1,0,4,3,2],
      [7,6,5,9,8,2,1,0,4,3],
      [8,7,6,5,9,3,2,1,0,4],
      [9,8,7,6,5,4,3,2,1,0]
    ];
    
    const verhoeffP = [
      [0,1,2,3,4,5,6,7,8,9],
      [1,5,7,6,2,8,3,0,9,4],
      [5,8,0,3,7,9,6,1,4,2],
      [8,9,1,6,0,4,3,5,2,7],
      [9,4,5,3,1,2,6,8,7,0],
      [4,2,8,6,5,7,3,9,0,1],
      [2,7,9,3,8,0,6,4,1,5],
      [7,0,4,6,9,1,3,2,5,8]
    ];
    
    const verhoeffInv = [0,4,3,2,1,5,6,7,8,9];
    
    let c = 0;
    const digits = cleanedValue.split('').reverse().map(Number);
    
    for (let i = 0; i < digits.length; i++) {
      c = verhoeffD[c][verhoeffP[i % 8][digits[i]]];
    }
    
    if (c !== 0) {
      return 'Invalid Aadhaar number';
    }
    
    return true;
  };

  const validateGST = (value) => {
    if (!value) return true;
    
    const cleanedValue = value.replace(/\s/g, '').toUpperCase();
    
    if (!/^\d{15}$/.test(cleanedValue)) {
      return 'Must be 15 digits';
    }
    
    const stateCode = parseInt(cleanedValue.substring(0, 2));
    const validStateCodes = [
      1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,
      21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,97,98,99
    ];
    
    if (!validStateCodes.includes(stateCode)) {
      return 'Invalid state code in GST';
    }
    
    return true;
  };

  const validatePAN = (value) => {
    if (!value) return true;
    
    const cleanedValue = value.replace(/\s/g, '').toUpperCase();
    
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanedValue)) {
      return 'Invalid PAN format (e.g., ABCDE1234F)';
    }
    
    return true;
  };

  // Update the validateCIN function - make it more flexible
const validateCIN = (value) => {
  if (!value) return true;
  
  const cleanedValue = value.replace(/\s/g, '').toUpperCase();
  
  // CIN format accepts: U72900MH2014PTC123456 (21 characters)
  // Allow any combination of letters and numbers, 21 characters total
  if (cleanedValue.length !== 21) {
    return 'Must be exactly 21 characters';
  }
  
  // Basic validation - ensure it contains only alphanumeric characters
  if (!/^[A-Z0-9]{21}$/.test(cleanedValue)) {
    return 'Must contain only letters and numbers';
  }
  
  return true;
};

// Update the CIN field in the form:
{customerType === 'Company' ? (
  <div>
    <label className="block font-medium mb-1 text-xs">CIN Number</label>
    <input 
      {...register('cin_number', {
        validate: validateCIN,
      })} 
      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
      placeholder="U72900MH2014PTC123456"
      onKeyPress={(e) => {
        // Allow backspace, delete, tab
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Tab') {
          return;
        }
        
        // Allow alphanumeric characters (case insensitive during typing)
        if (!/^[A-Za-z0-9]$/.test(e.key)) {
          e.preventDefault();
        }
      }}
      onBlur={(e) => {
        // Convert to uppercase when user leaves the field
        const value = e.target.value.toUpperCase().replace(/\s/g, '');
        setValue('cin_number', value, { shouldValidate: true });
      }}
      maxLength={21}
    />
    {errors.cin_number && <p className="text-red-500 text-xs mt-0.5">{errors.cin_number.message}</p>}
  </div>
) : customerType && customerType !== 'Individual' ? (
  <div>
    <label className="block font-medium mb-1 text-xs">PAN Number</label>
    <input 
      {...register('pan_number', {
        validate: validatePAN,
      })} 
      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
      onChange={(e) => {
        // Allow normal typing
        const value = e.target.value.toUpperCase();
        e.target.value = value;
      }}
      maxLength={10}
    />
    {errors.pan_number && <p className="text-red-500 text-xs mt-0.5">{errors.pan_number.message}</p>}
  </div>
) : (
  <div>
    <label className="block font-medium mb-1 text-xs">PAN Number</label>
    <input 
      {...register('pan_number', {
        validate: validatePAN,
      })} 
      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
      onChange={(e) => {
        // Allow normal typing
        const value = e.target.value.toUpperCase();
        e.target.value = value;
      }}
      maxLength={10}
    />
    {errors.pan_number && <p className="text-red-500 text-xs mt-0.5">{errors.pan_number.message}</p>}
  </div>
)}

  const onSubmit = async (data) => {
    try {
      const formattedData = {
        ...data,
        dob: data.dob ? new Date(data.dob).toISOString().split('T')[0] : null,
        aadhaar_number: data.aadhaar_number ? data.aadhaar_number.replace(/\s/g, '') : null,
        gst_number: data.gst_number ? data.gst_number.replace(/\s/g, '').toUpperCase() : null,
        pan_number: data.pan_number ? data.pan_number.replace(/\s/g, '').toUpperCase() : null,
        cin_number: data.cin_number ? data.cin_number.replace(/\s/g, '').toUpperCase() : null,
        customer_email: data.customer_email || null,
      };

      console.log('Submitting data:', formattedData);

      if (editingId) {
        await updateCustomer(editingId, formattedData);
        alert('Customer updated successfully');
      } else {
        await addCustomer(formattedData);
        alert('Customer added successfully');
      }
      reset();
      setShowForm(false);
      setEditingId(null);
      fetchCustomers();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.response?.data?.error || 
                          'Error saving customer';
      alert(errorMessage);
      console.error('Form submission error:', err.response?.data);
    }
  };

  const handleEdit = (customer) => {
    reset();
    
    const formattedCustomer = {
      ...customer,
      dob: customer.dob ? customer.dob.split('T')[0] : '',
      aadhaar_number: customer.aadhaar_number 
        ? customer.aadhaar_number.replace(/(\d{4})(?=\d)/g, '$1 ') 
        : '',
      cin_number: customer.cin_number || '',
      customer_email: customer.customer_email || '',
    };
    
    Object.keys(formattedCustomer).forEach((key) => {
      if (key !== 'id' && key !== 'created_at' && key !== 'updated_at') {
        setValue(key, formattedCustomer[key] || '');
      }
    });
    
    setEditingId(customer.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleView = (customer) => {
    setViewingCustomer(customer);
  };

  const cancelForm = () => {
    reset();
    setShowForm(false);
    setEditingId(null);
  };

  const exportToCSV = () => {
    const filteredCustomers = getFilteredAndSortedCustomers();
    const header = 'ID,Company/Name,Type,Contact Person,Contact Email,Customer Email,Phone,Aadhaar,GST,PAN,CIN,DOB,City,State,Pincode,Active,Created\n';
    const rows = filteredCustomers
      .map((c) => [
        c.id,
        `"${c.customer_name}"`,
        c.customer_type,
        c.contact_person_name,
        c.contact_email,
        c.customer_email || '',
        c.contact_phone || c.contact_number || '',
        c.aadhaar_number || '',
        c.gst_number || '',
        c.pan_number || '',
        c.cin_number || '',
        c.dob || '',
        c.city || '',
        c.state || '',
        c.pincode || '',
        c.is_active ? 'Yes' : 'No',
        c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : 'N/A',
      ].join(','))
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `customers_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // Format Aadhaar number for display (XXXX XXXX XXXX)
  const formatAadhaar = (aadhaar) => {
    if (!aadhaar) return 'N/A';
    return aadhaar.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  // Format CIN for display
  const formatCIN = (cin) => {
    if (!cin) return 'N/A';
    // Format as per standard: U72900MH2014PTC123456
    return cin.toUpperCase();
  };

  // Get total filtered count
  const filteredCustomers = getFilteredAndSortedCustomers();
  const paginatedCustomers = getPaginatedCustomers();
  const totalFiltered = filteredCustomers.length;

  // Generate page numbers
  const getPageNumbers = () => {
    const pages = [];
    const maxPagesToShow = 5;
    
    if (totalPages <= maxPagesToShow) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      let start = Math.max(1, currentPage - 2);
      let end = Math.min(totalPages, start + maxPagesToShow - 1);
      
      if (end - start + 1 < maxPagesToShow) {
        start = Math.max(1, end - maxPagesToShow + 1);
      }
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
    }
    
    return pages;
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />
      
      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{
          marginLeft: isMobile ? '0' : (sidebarCollapsed ? '4rem' : '16rem')
        }}
      >
        <Navbar
          onSidebarToggle={handleSidebarToggle}
          showHamburger={isMobile || !sidebarCollapsed}
        />
        
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 bg-gray-50 mt-14">
          <div className="max-w-7xl mx-auto text-xs">
            <div className="flex justify-between items-center mb-4">
              <h1 className="text-xl font-bold text-gray-800">Customers</h1>
              <div className="text-sm font-medium text-gray-600">
                Total: <span className="font-bold text-orange-600">{customers.length}</span>
                {searchTerm || customerTypeFilter !== 'all' || statusFilter !== 'all' ? (
                  <span className="ml-2">
                    (Filtered: <span className="font-bold text-orange-600">{totalFiltered}</span>)
                  </span>
                ) : null}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap gap-2 mb-4 items-center justify-between">
              <div className="flex gap-2">
                <button
                  onClick={() => setShowForm(!showForm)}
                  className="bg-orange-600 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-orange-700 transition-colors"
                >
                  <Plus size={14} />
                  {showForm ? 'Cancel' : 'New Customer'}
                </button>
                <button
                  onClick={exportToCSV}
                  className="bg-orange-600 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-orange-700 transition-colors"
                >
                  <Download size={14} />
                  Export CSV
                </button>
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="bg-gray-600 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-gray-700 transition-colors"
                >
                  <Filter size={14} />
                  Filters
                </button>
              </div>

              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-1.5 text-gray-400" size={14} />
                  <input
                    type="text"
                    placeholder="Search customers..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 pr-3 py-1.5 border rounded text-xs w-48 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>
              </div>
            </div>

            {/* Filters Panel */}
            {showFilters && (
              <div className="bg-white border rounded-lg shadow-xs p-4 mb-4 text-xs">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-semibold text-gray-800">Filters</h3>
                  <button 
                    onClick={() => {
                      setCustomerTypeFilter('all');
                      setStatusFilter('all');
                    }}
                    className="text-xs text-orange-600 hover:text-orange-800"
                  >
                    Clear All
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1 text-xs">Customer Type</label>
                    <select 
                      value={customerTypeFilter}
                      onChange={(e) => setCustomerTypeFilter(e.target.value)}
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="all">All Types</option>
                      {CUSTOMER_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1 text-xs">Status</label>
                    <select 
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Compact Form */}
            {showForm && (
              <div className="bg-white border rounded-lg shadow-xs p-4 mb-4 text-xs">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-base font-semibold text-gray-800">
                    {editingId ? 'Edit Customer' : 'Add New Customer'}
                  </h2>
                  <button 
                    onClick={cancelForm} 
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Row 1: Basic Information */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      {customerType === 'Individual' ? 'Full Name' : 'Company Name'} <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('customer_name', { 
                        required: 'Required',
                        maxLength: {
                          value: 255,
                          message: 'Maximum 255 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder={customerType === 'Individual' ? 'John Doe' : 'Company Pvt Ltd'}
                    />
                    {errors.customer_name && <p className="text-red-500 text-xs mt-0.5">{errors.customer_name.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Customer Type <span className="text-red-500">*</span>
                    </label>
                    <select 
                      {...register('customer_type', { required: 'Required' })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="">Select Type</option>
                      {CUSTOMER_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                    {errors.customer_type && <p className="text-red-500 text-xs mt-0.5">{errors.customer_type.message}</p>}
                  </div>

                  {/* Conditional Fields based on Customer Type */}
                  {customerType === 'Individual' ? (
                    <div>
                      <label className="block font-medium mb-1 text-xs">Aadhaar Number</label>
                      <input 
                        {...register('aadhaar_number', {
                          validate: validateAadhaar,
                        })} 
                        className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                        placeholder="1234 5678 9012"
                        onChange={(e) => {
                          // Format as user types: XXXX XXXX XXXX
                          const value = e.target.value.replace(/\D/g, '');
                          const formatted = value.replace(/(\d{4})(?=\d)/g, '$1 ').substring(0, 14);
                          e.target.value = formatted;
                        }}
                        maxLength={14}
                      />
                      {errors.aadhaar_number && <p className="text-red-500 text-xs mt-0.5">{errors.aadhaar_number.message}</p>}
                    </div>
                  ) : customerType && customerType !== 'Individual' ? (
                    <div>
                      <label className="block font-medium mb-1 text-xs">GST Number</label>
                      <input 
                        // {...register('gst_number', {
                        //   validate: validateGST,
                        // })} 
                        className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500 uppercase" 
                        placeholder="22AAAAA0000A1Z5"
                        onChange={(e) => {
                          // Convert to uppercase and remove spaces
                          const value = e.target.value.toUpperCase().replace(/\s/g, '');
                          e.target.value = value;
                        }}
                        
                      />
                      {errors.gst_number && <p className="text-red-500 text-xs mt-0.5">{errors.gst_number.message}</p>}
                    </div>
                  ) : (
                    <div></div>
                  )}

                  {/* Row 2: Contact Person */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Contact Person <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('contact_person_name', { 
                        required: 'Required',
                        maxLength: {
                          value: 255,
                          message: 'Maximum 255 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                    />
                    {errors.contact_person_name && <p className="text-red-500 text-xs mt-0.5">{errors.contact_person_name.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Contact Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      {...register('contact_email', {
                        required: 'Required',
                        pattern: { 
                          value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, 
                          message: 'Invalid email address' 
                        },
                        maxLength: {
                          value: 255,
                          message: 'Maximum 255 characters'
                        }
                      })}
                      type="email"
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    />
                    {errors.contact_email && <p className="text-red-500 text-xs mt-0.5">{errors.contact_email.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Customer Email
                    </label>
                    <input
                      {...register('customer_email', {
                        pattern: { 
                          value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, 
                          message: 'Invalid email address' 
                        },
                        maxLength: {
                          value: 255,
                          message: 'Maximum 255 characters'
                        }
                      })}
                      type="email"
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      placeholder="company@example.com"
                    />
                    {errors.customer_email && <p className="text-red-500 text-xs mt-0.5">{errors.customer_email.message}</p>}
                  </div>

                  {/* Row 3: Phone Numbers */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Contact Person Phone <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('contact_phone', { 
                        required: 'Required',
                        pattern: {
                          value: /^[0-9]{10}$/,
                          message: 'Must be 10 digits'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      maxLength={10}
                    />
                    {errors.contact_phone && <p className="text-red-500 text-xs mt-0.5">{errors.contact_phone.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Business Phone <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('contact_number', { 
                        required: 'Required',
                        maxLength: {
                          value: 20,
                          message: 'Maximum 20 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                    />
                    {errors.contact_number && <p className="text-red-500 text-xs mt-0.5">{errors.contact_number.message}</p>}
                  </div>

                  {/* CIN Number - Only for Company type */}
                  {customerType === 'Company' ? (
                    <div>
                      <label className="block font-medium mb-1 text-xs">CIN Number</label>
                      <input 
                        {...register('cin_number', {
                          validate: validateCIN,
                        })} 
                        className="w-full px-2 py-1 border rounded text-xs uppercase focus:ring-1 focus:ring-orange-500" 
                        placeholder="U72900MH2014PTC123456"
                        onChange={(e) => {
                          // Convert to uppercase and remove spaces
                          const value = e.target.value.toUpperCase().replace(/\s/g, '');
                          e.target.value = value;
                        }}
                        maxLength={21}
                      />
                      {errors.cin_number && <p className="text-red-500 text-xs mt-0.5">{errors.cin_number.message}</p>}
                    </div>
                  ) : customerType && customerType !== 'Individual' ? (
                    <div>
                      <label className="block font-medium mb-1 text-xs">PAN Number</label>
                      <input 
                        {...register('pan_number', {
                          validate: validatePAN,
                        })} 
                        className="w-full px-2 py-1 border rounded text-xs uppercase focus:ring-1 focus:ring-orange-500" 
                        onChange={(e) => {
                          // Convert to uppercase and remove spaces
                          const value = e.target.value.toUpperCase().replace(/\s/g, '');
                          e.target.value = value;
                        }}
                        maxLength={10}
                      />
                      {errors.pan_number && <p className="text-red-500 text-xs mt-0.5">{errors.pan_number.message}</p>}
                    </div>
                  ) : (
                    <div>
                      <label className="block font-medium mb-1 text-xs">PAN Number</label>
                      <input 
                        {...register('pan_number', {
                          validate: validatePAN,
                        })} 
                        className="w-full px-2 py-1 border rounded text-xs uppercase focus:ring-1 focus:ring-orange-500" 
                        onChange={(e) => {
                          // Convert to uppercase and remove spaces
                          const value = e.target.value.toUpperCase().replace(/\s/g, '');
                          e.target.value = value;
                        }}
                        maxLength={10}
                      />
                      {errors.pan_number && <p className="text-red-500 text-xs mt-0.5">{errors.pan_number.message}</p>}
                    </div>
                  )}

                  {/* Row 4: Date of Birth and Company Details */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Date of Birth <span className="text-red-500">*</span>
                    </label>
                    <input
                      {...register('dob', { required: 'Required' })}
                      type="date"
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    />
                    {errors.dob && <p className="text-red-500 text-xs mt-0.5">{errors.dob.message}</p>}
                  </div>

                  {/* Website - For Company type (replaces PAN field position) */}
                  {customerType === 'Company' && (
                    <div>
                      <label className="block font-medium mb-1 text-xs">Website</label>
                      <input 
                        {...register('website', {
                          pattern: {
                            value: /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/,
                            message: 'Invalid URL format'
                          }
                        })} 
                        type="url" 
                        className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                        placeholder="https://example.com" 
                      />
                      {errors.website && <p className="text-red-500 text-xs mt-0.5">{errors.website.message}</p>}
                    </div>
                  )}

                  {/* Company Details - Only for non-individuals */}
                  {customerType && customerType !== 'Individual' && (
                    <div className={customerType === 'Company' ? "" : "md:col-span-2"}>
                      <label className="block font-medium mb-1 text-xs">Company Details</label>
                      <textarea 
                        {...register('company_details')} 
                        rows="1" 
                        className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                        maxLength={1000}
                      ></textarea>
                    </div>
                  )}

                  {/* Address Fields */}
                  <div className="md:col-span-3">
                    <label className="block font-medium mb-1 text-xs">
                      Address <span className="text-red-500">*</span>
                    </label>
                    <textarea 
                      {...register('address', { 
                        required: 'Required',
                        maxLength: {
                          value: 500,
                          message: 'Maximum 500 characters'
                        }
                      })} 
                      rows="2" 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    ></textarea>
                    {errors.address && <p className="text-red-500 text-xs mt-0.5">{errors.address.message}</p>}
                  </div>

                  {/* Location Fields with Pincode Auto-fill */}
                  <div className="relative">
                    <label className="block font-medium mb-1 text-xs">
                      Pincode <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('pincode', { 
                        required: 'Required',
                        pattern: {
                          value: /^\d{6}$/,
                          message: 'Must be 6 digits'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      maxLength={6}
                      placeholder="Enter 6-digit pincode"
                    />
                    {pincodeLoading && (
                      <div className="absolute right-2 top-7">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-orange-600"></div>
                      </div>
                    )}
                    {errors.pincode && <p className="text-red-500 text-xs mt-0.5">{errors.pincode.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      City <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('city', { 
                        required: 'Required',
                        maxLength: {
                          value: 100,
                          message: 'Maximum 100 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      readOnly={pincodeLoading}
                    />
                    {errors.city && <p className="text-red-500 text-xs mt-0.5">{errors.city.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      State <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('state', { 
                        required: 'Required',
                        maxLength: {
                          value: 100,
                          message: 'Maximum 100 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      readOnly={pincodeLoading}
                    />
                    {errors.state && <p className="text-red-500 text-xs mt-0.5">{errors.state.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Country <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('country', { 
                        required: 'Required',
                        maxLength: {
                          value: 100,
                          message: 'Maximum 100 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-medium mb-1 text-xs">Notes</label>
                    <textarea 
                      {...register('notes')} 
                      rows="1" 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    ></textarea>
                  </div>

                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      {...register('is_active')} 
                      defaultChecked 
                      className="w-3 h-3 text-orange-600 focus:ring-orange-500" 
                    />
                    <label className="font-medium text-xs">Active Customer</label>
                  </div>

                  {/* Submit Buttons */}
                  <div className="md:col-span-3 flex gap-2 mt-2">
                    <button
                      type="submit"
                      className="bg-orange-600 text-white px-4 py-1.5 rounded font-medium hover:bg-orange-700 text-xs transition-colors"
                    >
                      {editingId ? 'Update Customer' : 'Save Customer'}
                    </button>
                    <button
                      type="button"
                      onClick={cancelForm}
                      className="bg-gray-500 text-white px-4 py-1.5 rounded font-medium hover:bg-gray-600 text-xs transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Table Controls */}
            <div className="flex flex-wrap gap-2 mb-2 items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-600">Show</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-orange-500"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
                <span className="text-xs text-gray-600">entries</span>
              </div>
              
              <div className="text-xs text-gray-600">
                Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalFiltered)} of {totalFiltered} entries
              </div>
            </div>

            {/* Table with Fixed Header - Responsive */}
            <div className="bg-white rounded-lg shadow-xs border overflow-hidden">
              <div className="overflow-x-auto" style={{ maxHeight: 'calc(100vh - 300px)' }}>
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('id')}
                        >
                          ID
                          {sortConfig.key === 'id' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('customer_name')}
                        >
                          Name/Company
                          {sortConfig.key === 'customer_name' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('customer_type')}
                        >
                          Type
                          {sortConfig.key === 'customer_type' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('contact_person_name')}
                        >
                          Contact
                          {sortConfig.key === 'contact_person_name' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('contact_email')}
                        >
                          Contact Person Email
                          {sortConfig.key === 'contact_email' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        Customer Email
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        Phone
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        Aadhaar
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        GST/PAN/CIN
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('dob')}
                        >
                          DOB
                          {sortConfig.key === 'dob' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('city')}
                        >
                          City
                          {sortConfig.key === 'city' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        Status
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        <button 
                          className="flex items-center gap-1 hover:text-orange-600"
                          onClick={() => handleSort('created_at')}
                        >
                          Created
                          {sortConfig.key === 'created_at' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700 bg-gray-50">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr><td colSpan="14" className="text-center py-6">Loading customers...</td></tr>
                    ) : paginatedCustomers.length === 0 ? (
                      <tr><td colSpan="14" className="text-center py-6 text-gray-500">
                        {customers.length === 0 ? 'No customers found' : 'No customers match your search'}
                      </td></tr>
                    ) : (
                      paginatedCustomers.map((c) => (
                        <tr key={c.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium">{c.id}</td>
                          <td className="px-3 py-2 font-medium">{c.customer_name}</td>
                          <td className="px-3 py-2">
                            <span className="px-1.5 py-0.5 text-xs bg-orange-100 text-orange-800 rounded">{c.customer_type}</span>
                          </td>
                          <td className="px-3 py-2">{c.contact_person_name}</td>
                          <td className="px-3 py-2 text-orange-600">{c.contact_email}</td>
                          <td className="px-3 py-2 text-blue-600">{c.customer_email || 'N/A'}</td>
                          <td className="px-3 py-2">{c.contact_phone || c.contact_number || 'N/A'}</td>
                          <td className="px-3 py-2">
                            {c.aadhaar_number ? formatAadhaar(c.aadhaar_number) : 'N/A'}
                          </td>
                          <td className="px-3 py-2">
                            {c.customer_type === 'Individual' 
                              ? (c.pan_number || 'N/A')
                              : c.customer_type === 'Company'
                                ? (c.cin_number || c.gst_number || c.pan_number || 'N/A')
                                : (c.gst_number || c.pan_number || 'N/A')
                            }
                          </td>
                          <td className="px-3 py-2">
                            {c.dob ? new Date(c.dob).toLocaleDateString('en-GB') : 'N/A'}
                          </td>
                          <td className="px-3 py-2">{c.city || 'N/A'}</td>
                          <td className="px-3 py-2">
                            <span className={`px-1.5 py-0.5 text-xs rounded ${
                              c.is_active 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {c.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-500">
                            {c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : 'N/A'}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <button 
                                onClick={() => handleView(c)} 
                                className="text-orange-600 hover:text-orange-800 transition-colors p-1 rounded hover:bg-orange-50"
                                title="View Details"
                              >
                                <Eye size={14} />
                              </button>
                              <button 
                                onClick={() => handleEdit(c)} 
                                className="text-blue-600 hover:text-blue-800 transition-colors p-1 rounded hover:bg-blue-50"
                                title="Edit Customer"
                              >
                                <Edit size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between mt-4">
                <div className="text-xs text-gray-600">
                  Page {currentPage} of {totalPages}
                </div>
                
                <div className="flex gap-1">
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className={`px-3 py-1 text-xs border rounded ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    First
                  </button>
                  
                  <button
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`px-3 py-1 text-xs border rounded ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    Previous
                  </button>
                  
                  {getPageNumbers().map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1 text-xs border rounded ${currentPage === page ? 'bg-orange-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                      {page}
                    </button>
                  ))}
                  
                  <button
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`px-3 py-1 text-xs border rounded ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    Next
                  </button>
                  
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className={`px-3 py-1 text-xs border rounded ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    Last
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* View Customer Modal */}
      {viewingCustomer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b p-4">
              <h3 className="text-lg font-semibold text-gray-800">Customer Details</h3>
              <button 
                onClick={() => setViewingCustomer(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="space-y-3">
                  <div>
                    <label className="font-medium text-gray-600">
                      {viewingCustomer.customer_type === 'Individual' ? 'Full Name' : 'Company Name'}:
                    </label>
                    <p className="mt-1">{viewingCustomer.customer_name || 'N/A'}</p>
                  </div>
                  
                  <div>
                    <label className="font-medium text-gray-600">Customer Type:</label>
                    <p className="mt-1">{viewingCustomer.customer_type || 'N/A'}</p>
                  </div>
                  
                  <div>
                    <label className="font-medium text-gray-600">Contact Person:</label>
                    <p className="mt-1">{viewingCustomer.contact_person_name || 'N/A'}</p>
                  </div>
                  
                  <div>
                    <label className="font-medium text-gray-600">Contact Email:</label>
                    <p className="mt-1 text-orange-600">{viewingCustomer.contact_email || 'N/A'}</p>
                  </div>

                  <div>
                    <label className="font-medium text-gray-600">Customer Email:</label>
                    <p className="mt-1 text-blue-600">{viewingCustomer.customer_email || 'N/A'}</p>
                  </div>
                  
                  <div>
                    <label className="font-medium text-gray-600">Contact Phone:</label>
                    <p className="mt-1">{viewingCustomer.contact_phone || 'N/A'}</p>
                  </div>
                  
                  <div>
                    <label className="font-medium text-gray-600">Business Phone:</label>
                    <p className="mt-1">{viewingCustomer.contact_number || 'N/A'}</p>
                  </div>
                </div>
                
                <div className="space-y-3">
                  {viewingCustomer.customer_type === 'Individual' ? (
                    <div>
                      <label className="font-medium text-gray-600">Aadhaar Number:</label>
                      <p className="mt-1">{viewingCustomer.aadhaar_number ? formatAadhaar(viewingCustomer.aadhaar_number) : 'N/A'}</p>
                    </div>
                  ) : (
                    <div>
                      <label className="font-medium text-gray-600">GST Number:</label>
                      <p className="mt-1">{viewingCustomer.gst_number || 'N/A'}</p>
                    </div>
                  )}
                  
                  <div>
                    <label className="font-medium text-gray-600">PAN Number:</label>
                    <p className="mt-1 uppercase">{viewingCustomer.pan_number || 'N/A'}</p>
                  </div>
                  
                  {/* CIN Number Display for Company type */}
                  {viewingCustomer.customer_type === 'Company' && (
                    <div>
                      <label className="font-medium text-gray-600">CIN Number:</label>
                      <p className="mt-1 uppercase">{formatCIN(viewingCustomer.cin_number)}</p>
                    </div>
                  )}
                  
                  <div>
                    <label className="font-medium text-gray-600">Date of Birth:</label>
                    <p className="mt-1">
                      {viewingCustomer.dob 
                        ? new Date(viewingCustomer.dob).toLocaleDateString('en-GB') 
                        : 'N/A'}
                    </p>
                  </div>
                  
                  {viewingCustomer.customer_type !== 'Individual' && viewingCustomer.website && (
                    <div>
                      <label className="font-medium text-gray-600">Website:</label>
                      <p className="mt-1 text-blue-600">{viewingCustomer.website}</p>
                    </div>
                  )}
                  
                  <div>
                    <label className="font-medium text-gray-600">Status:</label>
                    <p className="mt-1">
                      <span className={`px-2 py-1 text-xs rounded ${
                        viewingCustomer.is_active 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {viewingCustomer.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </p>
                  </div>
                  
                  <div>
                    <label className="font-medium text-gray-600">Created Date:</label>
                    <p className="mt-1">
                      {viewingCustomer.created_at 
                        ? new Date(viewingCustomer.created_at).toLocaleDateString('en-GB') 
                        : 'N/A'}
                    </p>
                  </div>
                </div>
                
                {viewingCustomer.customer_type !== 'Individual' && viewingCustomer.company_details && (
                  <div className="md:col-span-2">
                    <label className="font-medium text-gray-600">Company Details:</label>
                    <p className="mt-1">{viewingCustomer.company_details}</p>
                  </div>
                )}
                
                <div className="md:col-span-2">
                  <label className="font-medium text-gray-600">Address:</label>
                  <p className="mt-1">{viewingCustomer.address || 'N/A'}</p>
                </div>
                
                <div>
                  <label className="font-medium text-gray-600">City:</label>
                  <p className="mt-1">{viewingCustomer.city || 'N/A'}</p>
                </div>
                
                <div>
                  <label className="font-medium text-gray-600">State:</label>
                  <p className="mt-1">{viewingCustomer.state || 'N/A'}</p>
                </div>
                
                <div>
                  <label className="font-medium text-gray-600">Pincode:</label>
                  <p className="mt-1">{viewingCustomer.pincode || 'N/A'}</p>
                </div>
                
                <div>
                  <label className="font-medium text-gray-600">Country:</label>
                  <p className="mt-1">{viewingCustomer.country || 'N/A'}</p>
                </div>
                
                {viewingCustomer.notes && (
                  <div className="md:col-span-2">
                    <label className="font-medium text-gray-600">Notes:</label>
                    <p className="mt-1">{viewingCustomer.notes}</p>
                  </div>
                )}
              </div>
              
              <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
                <button
                  onClick={() => setViewingCustomer(null)}
                  className="bg-gray-500 text-white px-4 py-2 rounded text-sm hover:bg-gray-600 transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleEdit(viewingCustomer);
                    setViewingCustomer(null);
                  }}
                  className="bg-orange-600 text-white px-4 py-2 rounded text-sm hover:bg-orange-700 transition-colors"
                >
                  Edit Customer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}