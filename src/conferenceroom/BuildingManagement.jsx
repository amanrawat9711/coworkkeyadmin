import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Building, MapPin, Plus, Search, Edit, Trash2, X } from 'lucide-react';
import { getBuildings, createBuilding } from '../api';
import { message, Modal } from 'antd';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function BuildingManagement() {
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [postalCodeLoading, setPostalCodeLoading] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      code: '',
      address: '',
      city: '',
      country: 'India',
      postal_code: '',
    }
  });

  const postalCode = watch('postal_code');

  // Fetch buildings
const fetchBuildings = async () => {
  setLoading(true);
  try {
    const response = await getBuildings();
    console.log('Buildings API Response:', response);

    const buildingsData = response?.body?.data;

    if (response?.success && Array.isArray(buildingsData)) {
      setBuildings(buildingsData);
    } else {
      setBuildings([]);
      message.warning('No buildings data found');
    }
  } catch (err) {
    console.error('Error fetching buildings:', err);
    message.error('Failed to load buildings');
    setBuildings([]);
  } finally {
    setLoading(false);
  }
};


  useEffect(() => {
    fetchBuildings();
  }, []);

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(prev => !prev);
    } else {
      setSidebarCollapsed(prev => !prev);
    }
  }, [isMobile]);

  // Auto-fetch city when postal code changes
  useEffect(() => {
    const fetchCityFromPostalCode = async () => {
      if (postalCode && postalCode.length === 6 && /^\d{6}$/.test(postalCode)) {
        setPostalCodeLoading(true);
        try {
          const response = await fetch(`https://api.postalpincode.in/pincode/${postalCode}`);
          const data = await response.json();
          
          if (data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
            const postOffice = data[0].PostOffice[0];
            setValue('city', postOffice.District);
            setValue('country', 'India');
            setValue('address', postOffice.Name);
            
            message.success(`Auto-filled city: ${postOffice.District}`);
          } else {
            message.warning('Postal code not found in India');
          }
        } catch (err) {
          console.error('Error fetching postal code data:', err);
          message.error('Failed to fetch location data');
        } finally {
          setPostalCodeLoading(false);
        }
      }
    };

    const timer = setTimeout(() => {
      if (postalCode && postalCode.length === 6) {
        fetchCityFromPostalCode();
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [postalCode, setValue]);

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      if (editingId) {
        // Update building logic here
        message.success('Building updated successfully');
      } else {
        await createBuilding(data);
        message.success('Building created successfully');
      }
      
      resetForm();
      fetchBuildings();
    } catch (err) {
      console.error('Submission error:', err);
      const errorMessage = err.response?.data?.message || 'Failed to submit building';
      if (err.response?.data?.errors) {
        const fieldErrors = Object.values(err.response.data.errors).flat();
        message.error(`${errorMessage}: ${fieldErrors.join(', ')}`);
      } else {
        message.error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    reset();
    setShowForm(false);
    setEditingId(null);
  };

  const handleEdit = (building) => {
    setValue('name', building.name);
    setValue('code', building.code);
    setValue('address', building.address);
    setValue('city', building.city);
    setValue('country', building.country || 'India');
    setValue('postal_code', building.postal_code || '');
    
    setEditingId(building.id);
    setShowForm(true);
  };

  const handleDelete = (building) => {
    Modal.confirm({
      title: 'Delete Building',
      content: `Are you sure you want to delete "${building.name}"?`,
      okText: 'Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          // Add delete building API call here
          message.success('Building deleted successfully');
          fetchBuildings();
        } catch (err) {
          message.error('Failed to delete building');
        }
      },
    });
  };

  const filteredBuildings = buildings.filter(building =>
    !searchTerm ||
    building.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    building.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    building.city?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />

      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300" style={{
        marginLeft: isMobile ? 0 : (sidebarCollapsed ? '4rem' : '16rem')
      }}>
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={true} />

        <main className="flex-1 overflow-auto bg-gray-50 p-4 mt-14">
          <div className="max-w-7xl mx-auto">
            {/* Header Section */}
            <div className="mb-6">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <Building className="text-orange-500" size={24} />
                    Building Management
                  </h1>
                  <p className="text-gray-600 text-sm">Manage your conference building locations</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600 text-xs">Total Buildings</div>
                    <div className="text-lg font-bold text-orange-600">{buildings.length}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="bg-white rounded-lg border p-4 mb-6">
              <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setShowForm(true)}
                    className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded flex items-center gap-2 font-medium text-sm"
                  >
                    <Plus size={16} />
                    Add New Building
                  </button>
                </div>
                
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search buildings by name, code, or city..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Building Form Modal */}
            {showForm && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                  <div className="flex justify-between items-center border-b border-gray-200 p-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        {editingId ? 'Edit Building' : 'Add New Building'}
                      </h3>
                      <p className="text-gray-600 text-xs">
                        {editingId ? 'Update building details' : 'Add a new conference building location'}
                      </p>
                    </div>
                    <button 
                      onClick={resetForm}
                      className="text-gray-400 hover:text-gray-600 p-1"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <form onSubmit={handleSubmit(onSubmit)} className="p-4 overflow-y-auto max-h-[calc(90vh-80px)]">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Name Field */}
                      <div className="lg:col-span-2">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Building Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('name', { required: 'Building name is required' })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter building name"
                        />
                        {errors.name && (
                          <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>
                        )}
                      </div>

                      {/* Code Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Building Code <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('code', { required: 'Building code is required' })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter building code"
                        />
                        {errors.code && (
                          <p className="text-red-500 text-xs mt-1">{errors.code.message}</p>
                        )}
                      </div>

                      {/* Postal Code Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Postal Code <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            {...register('postal_code', { 
                              required: 'Postal code is required',
                              pattern: {
                                value: /^\d{6}$/,
                                message: 'Postal code must be 6 digits'
                              }
                            })}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                            placeholder="Enter 6-digit postal code"
                            maxLength={6}
                          />
                          {postalCodeLoading && (
                            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                              <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                          )}
                        </div>
                        {errors.postal_code && (
                          <p className="text-red-500 text-xs mt-1">{errors.postal_code.message}</p>
                        )}
                        <p className="text-gray-500 text-xs mt-1">
                          Enter Indian postal code to auto-fetch city
                        </p>
                      </div>

                      {/* City Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          City <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('city', { required: 'City is required' })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="City will be auto-filled"
                        />
                        {errors.city && (
                          <p className="text-red-500 text-xs mt-1">{errors.city.message}</p>
                        )}
                      </div>

                      {/* Country Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Country <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('country', { required: 'Country is required' })}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          value="India"
                          readOnly
                        />
                        {errors.country && (
                          <p className="text-red-500 text-xs mt-1">{errors.country.message}</p>
                        )}
                      </div>

                      {/* Address Field */}
                      <div className="lg:col-span-2">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Address <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          {...register('address', { required: 'Address is required' })}
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter complete address"
                        />
                        {errors.address && (
                          <p className="text-red-500 text-xs mt-1">{errors.address.message}</p>
                        )}
                      </div>
                    </div>

                    {/* Submit Buttons */}
                    <div className="flex gap-2 pt-4 mt-4 border-t border-gray-200">
                      <button 
                        type="submit" 
                        disabled={loading}
                        className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            {editingId ? 'Updating...' : 'Creating...'}
                          </>
                        ) : editingId ? (
                          'Update Building'
                        ) : (
                          'Create Building'
                        )}
                      </button>
                      <button 
                        type="button" 
                        onClick={resetForm}
                        className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded font-medium text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Buildings List */}
            <div className="bg-white rounded border overflow-hidden">
              {loading && !showForm ? (
                <div className="p-8 text-center">
                  <div className="flex justify-center items-center">
                    <div className="w-6 h-6 border-3 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="ml-2 text-gray-600 text-sm">Loading buildings...</span>
                  </div>
                </div>
              ) : filteredBuildings.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Building size={48} className="text-gray-300 mx-auto mb-3" />
                  <p className="font-medium text-gray-900 mb-2 text-sm">
                    {buildings.length === 0 ? 'No buildings found' : 'No matching buildings'}
                  </p>
                  {buildings.length === 0 && (
                    <button 
                      onClick={() => setShowForm(true)}
                      className="text-orange-500 hover:text-orange-600 font-medium text-sm"
                    >
                      Create your first building
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Building Name</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Address</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">City</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Postal Code</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredBuildings.map(building => (
                        <tr key={building.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-mono font-bold text-orange-600 text-sm">{building.code}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900 text-sm">{building.name}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-gray-700 max-w-xs truncate text-sm">{building.address}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-gray-700 flex items-center gap-1 text-sm">
                              <MapPin size={14} className="text-gray-400" />
                              {building.city}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono text-gray-600 text-sm">{building.postal_Code|| 'N/A'}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              building.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {building.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => handleEdit(building)}
                                className="text-blue-600 hover:text-blue-800 p-1"
                                title="Edit Building"
                              >
                                <Edit size={16} />
                              </button>
                              <button 
                                onClick={() => handleDelete(building)}
                                className="text-red-600 hover:text-red-800 p-1"
                                title="Delete Building"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}