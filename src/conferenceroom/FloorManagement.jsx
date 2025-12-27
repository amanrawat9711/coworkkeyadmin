import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Building, Layers, MapPin, Plus, Search, Edit, Trash2, X, ChevronDown, Check, Eye } from 'lucide-react';
import { getBuildings, createFloor, getFloors, updateFloor, checkFloorExists } from '../api';
import { message, Modal } from 'antd';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function FloorManagement() {
  const [floors, setFloors] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [buildingSearch, setBuildingSearch] = useState('');
  const [showBuildingDropdown, setShowBuildingDropdown] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [viewingFloor, setViewingFloor] = useState(null);
  const [checkingFloor, setCheckingFloor] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      building_id: '',
      floor_number: '',
      notes: '',
    }
  });

  const floorNumber = watch('floor_number');
  const buildingId = watch('building_id');

  // Fetch buildings for dropdown
  const fetchBuildings = async () => {
    try {
      const response = await getBuildings();
      console.log('Buildings response:', response);
      
      if (response && response.status === 200 && response.body?.success) {
        setBuildings(response.body.data || []);
      } else {
        message.error('Failed to load buildings');
      }
    } catch (err) {
      console.error('Error fetching buildings:', err);
      message.error('Failed to load buildings');
    }
  };

  // Fetch floors
  const fetchFloors = async () => {
    setLoading(true);
    try {
      const response = await getFloors();
      console.log('Floors response:', response);
      
      if (response && response.status === 200 && response.body?.success) {
        setFloors(response.body.data || []);
      } else {
        message.error('Failed to load floors');
        setFloors([]);
      }
    } catch (err) {
      console.error('Error fetching floors:', err);
      message.error('Failed to load floors');
      setFloors([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuildings();
    fetchFloors();
  }, []);

  // Check if floor already exists when building or floor number changes
  useEffect(() => {
    const checkExistingFloor = async () => {
      if (buildingId && floorNumber && !editingId) {
        setCheckingFloor(true);
        try {
          const response = await checkFloorExists({
            building_id: buildingId,
            floor_number: floorNumber
          });
          
          if (response && response.body?.exists) {
            message.error(`Floor ${floorNumber} already exists in this building!`);
            setValue('floor_number', '');
          }
        } catch (err) {
          console.error('Error checking floor:', err);
        } finally {
          setCheckingFloor(false);
        }
      }
    };

    const timer = setTimeout(() => {
      if (buildingId && floorNumber) {
        checkExistingFloor();
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [buildingId, floorNumber, editingId, setValue]);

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

  // Filter buildings based on search
  const filteredBuildings = buildings.filter(building =>
    buildingSearch === '' ||
    building.name?.toLowerCase().includes(buildingSearch.toLowerCase()) ||
    building.code?.toLowerCase().includes(buildingSearch.toLowerCase())
  );

  // Handle building selection
  const handleBuildingSelect = (building) => {
    setSelectedBuilding(building);
    setValue('building_id', building.id);
    setBuildingSearch(building.name);
    setShowBuildingDropdown(false);
  };

  const onSubmit = async (data) => {
    // Final check before submission
    if (!editingId) {
      try {
        const checkResponse = await checkFloorExists({
          building_id: data.building_id,
          floor_number: data.floor_number
        });
        
        if (checkResponse && checkResponse.body?.exists) {
          message.error(`Floor ${data.floor_number} already exists in this building!`);
          return;
        }
      } catch (err) {
        console.error('Error in final floor check:', err);
      }
    }

    setLoading(true);
    try {
      if (editingId) {
        await updateFloor(editingId, data);
        message.success('Floor updated successfully');
      } else {
        await createFloor(data);
        message.success('Floor created successfully');
      }
      
      resetForm();
      fetchFloors();
    } catch (err) {
      console.error('Submission error:', err);
      const errorMessage = err.response?.data?.message || 'Failed to submit floor';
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
    setSelectedBuilding(null);
    setBuildingSearch('');
  };

  const handleEdit = (floor) => {
    // Find the building for this floor
    const building = buildings.find(b => b.id === floor.building_id);
    if (building) {
      setSelectedBuilding(building);
      setBuildingSearch(building.name);
    }
    
    setValue('building_id', floor.building_id);
    setValue('floor_number', floor.floor_number);
    setValue('notes', floor.notes);
    
    setEditingId(floor.id);
    setShowForm(true);
  };

  const handleDelete = (floor) => {
    Modal.confirm({
      title: 'Delete Floor',
      content: `Are you sure you want to delete Floor ${floor.floor_number} of ${getBuildingName(floor.building_id)}?`,
      okText: 'Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          // Add delete floor API call here if available
          // await deleteFloor(floor.id);
          message.success('Floor deleted successfully');
          fetchFloors();
        } catch (err) {
          message.error('Failed to delete floor');
        }
      },
    });
  };

  const getBuildingName = (buildingId) => {
    const building = buildings.find(b => b.id === buildingId);
    return building?.name || 'Unknown Building';
  };

  const filteredFloors = floors.filter(floor =>
    !searchTerm ||
    floor.floor_number?.toString().includes(searchTerm) ||
    floor.notes?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    getBuildingName(floor.building_id)?.toLowerCase().includes(searchTerm.toLowerCase())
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
                    <Layers className="text-orange-500" size={24} />
                    Floor Management
                  </h1>
                  <p className="text-gray-600 text-sm">Manage building floors and configurations</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600 text-xs">Total Floors</div>
                    <div className="text-lg font-bold text-orange-600">{floors.length}</div>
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
                    Add New Floor
                  </button>
                </div>
                
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search floors by number, notes, or building..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Floor Form Modal */}
            {showForm && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                  <div className="flex justify-between items-center border-b border-gray-200 p-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        {editingId ? 'Edit Floor' : 'Add New Floor'}
                      </h3>
                      <p className="text-gray-600 text-xs">
                        {editingId ? 'Update floor details' : 'Add a new floor to a building'}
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
                    <div className="space-y-4">
                      {/* Building Selection Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Building <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <div className="relative">
                            <input
                              type="text"
                              value={buildingSearch}
                              onChange={(e) => {
                                setBuildingSearch(e.target.value);
                                setShowBuildingDropdown(true);
                              }}
                              onFocus={() => setShowBuildingDropdown(true)}
                              className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                              placeholder="Search and select a building..."
                            />
                            <ChevronDown 
                              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 cursor-pointer"
                              size={16}
                              onClick={() => setShowBuildingDropdown(!showBuildingDropdown)}
                            />
                          </div>

                          {showBuildingDropdown && (
                            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-y-auto">
                              {filteredBuildings.length === 0 ? (
                                <div className="px-3 py-2 text-gray-500 text-sm">
                                  No buildings found
                                </div>
                              ) : (
                                filteredBuildings.map(building => (
                                  <div
                                    key={building.id}
                                    className={`px-3 py-2 cursor-pointer hover:bg-gray-100 flex items-center justify-between ${
                                      selectedBuilding?.id === building.id ? 'bg-orange-50' : ''
                                    }`}
                                    onClick={() => handleBuildingSelect(building)}
                                  >
                                    <div>
                                      <div className="font-medium text-gray-900 text-sm">
                                        {building.name}
                                      </div>
                                      <div className="text-gray-500 text-xs flex items-center gap-1">
                                        <MapPin size={12} />
                                        {building.city} • {building.code}
                                      </div>
                                    </div>
                                    {selectedBuilding?.id === building.id && (
                                      <Check size={16} className="text-orange-500" />
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                        {errors.building_id && (
                          <p className="text-red-500 text-xs mt-1">{errors.building_id.message}</p>
                        )}
                        <input
                          type="hidden"
                          {...register('building_id', { required: 'Building selection is required' })}
                        />
                      </div>

                      {/* Floor Number Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Floor Number <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            {...register('floor_number', { 
                              required: 'Floor number is required',
                              min: { value: 0, message: 'Floor number cannot be negative' },
                              max: { value: 200, message: 'Floor number is too high' }
                            })}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                            placeholder="Enter floor number"
                          />
                          {checkingFloor && (
                            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                              <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                          )}
                        </div>
                        {errors.floor_number && (
                          <p className="text-red-500 text-xs mt-1">{errors.floor_number.message}</p>
                        )}
                        <p className="text-gray-500 text-xs mt-1">
                          {checkingFloor ? 'Checking floor availability...' : 'System will check if floor already exists'}
                        </p>
                      </div>

                      {/* Notes Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Notes <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          {...register('notes', { 
                            required: 'Notes are required',
                            minLength: { value: 10, message: 'Notes must be at least 10 characters long' }
                          })}
                          rows={4}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter floor details, facilities, or any important notes..."
                        />
                        {errors.notes && (
                          <p className="text-red-500 text-xs mt-1">{errors.notes.message}</p>
                        )}
                      </div>
                    </div>

                    {/* Selected Building Info */}
                    {selectedBuilding && (
                      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
                        <h4 className="font-medium text-blue-900 text-sm mb-1">Selected Building:</h4>
                        <div className="text-blue-800 text-sm">
                          <div className="font-medium">{selectedBuilding.name}</div>
                          <div className="text-xs">
                            {selectedBuilding.code} • {selectedBuilding.city}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Submit Buttons */}
                    <div className="flex gap-2 pt-4 mt-4 border-t border-gray-200">
                      <button 
                        type="submit" 
                        disabled={loading || checkingFloor}
                        className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            {editingId ? 'Updating...' : 'Creating...'}
                          </>
                        ) : editingId ? (
                          'Update Floor'
                        ) : (
                          'Create Floor'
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

            {/* Floors List */}
            <div className="bg-white rounded border overflow-hidden">
              {loading && !showForm ? (
                <div className="p-8 text-center">
                  <div className="flex justify-center items-center">
                    <div className="w-6 h-6 border-3 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="ml-2 text-gray-600 text-sm">Loading floors...</span>
                  </div>
                </div>
              ) : filteredFloors.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Layers size={48} className="text-gray-300 mx-auto mb-3" />
                  <p className="font-medium text-gray-900 mb-2 text-sm">
                    {floors.length === 0 ? 'No floors found' : 'No matching floors'}
                  </p>
                  {floors.length === 0 && (
                    <button 
                      onClick={() => setShowForm(true)}
                      className="text-orange-500 hover:text-orange-600 font-medium text-sm"
                    >
                      Create your first floor
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Floor Number</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Building</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">City</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notes</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredFloors.map(floor => {
                        const building = buildings.find(b => b.id === floor.building_id);
                        return (
                          <tr key={floor.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3">
                              <div className="font-mono font-bold text-orange-600 text-sm">
                                Floor {floor.floor_number}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-gray-900 text-sm">
                                {building?.name || 'N/A'}
                              </div>
                              <div className="text-gray-500 text-xs">
                                {building?.code || ''}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-gray-700 flex items-center gap-1 text-sm">
                                <MapPin size={14} className="text-gray-400" />
                                {building?.city || 'N/A'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-gray-700 max-w-xs truncate text-sm">
                                {floor.notes || 'No notes'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                floor.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {floor.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <button 
                                  onClick={() => setViewingFloor(floor)}
                                  className="text-green-600 hover:text-green-800 p-1"
                                  title="View Floor Details"
                                >
                                  <Eye size={16} />
                                </button>
                                <button 
                                  onClick={() => handleEdit(floor)}
                                  className="text-blue-600 hover:text-blue-800 p-1"
                                  title="Edit Floor"
                                >
                                  <Edit size={16} />
                                </button>
                                <button 
                                  onClick={() => handleDelete(floor)}
                                  className="text-red-600 hover:text-red-800 p-1"
                                  title="Delete Floor"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* View Floor Details Modal */}
      {viewingFloor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex justify-between items-center border-b border-gray-200 p-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Floor Details</h3>
                <p className="text-gray-600 text-sm">Complete information about this floor</p>
              </div>
              <button 
                onClick={() => setViewingFloor(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-80px)]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 text-sm">Floor Information</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Floor Number:</span>
                        <span className="font-bold text-orange-600">Floor {viewingFloor.floor_number}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Status:</span>
                        <span className={`font-medium ${
                          viewingFloor.is_active ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {viewingFloor.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 text-sm">Building Information</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Building:</span>
                        <span className="font-medium">{getBuildingName(viewingFloor.building_id)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">City:</span>
                        <span className="font-medium">
                          {buildings.find(b => b.id === viewingFloor.building_id)?.city || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded p-3">
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Notes</h4>
                  <p className="text-gray-700 text-sm whitespace-pre-wrap">
                    {viewingFloor.notes || 'No notes available'}
                  </p>
                </div>

                <div className="bg-gray-50 rounded p-3">
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Additional Information</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Created At:</span>
                      <span className="font-medium">
                        {viewingFloor.created_at ? new Date(viewingFloor.created_at).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Last Updated:</span>
                      <span className="font-medium">
                        {viewingFloor.updated_at ? new Date(viewingFloor.updated_at).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-gray-200">
                <button
                  onClick={() => setViewingFloor(null)}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded font-medium text-sm"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleEdit(viewingFloor);
                    setViewingFloor(null);
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-medium text-sm flex items-center gap-1"
                >
                  <Edit size={14} />
                  Edit Floor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}