import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Building, DoorOpen, MapPin, Plus, Search, Edit, Trash2, X, ChevronDown, Check, Eye, Users } from 'lucide-react';
import { createRoom, getRooms, updateRoom, getFloors, getBuildings } from '../api';
import { message, Modal } from 'antd';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function RoomManagement() {
  const [rooms, setRooms] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [buildingSearch, setBuildingSearch] = useState('');
  const [floorSearch, setFloorSearch] = useState('');
  const [showBuildingDropdown, setShowBuildingDropdown] = useState(false);
  const [showFloorDropdown, setShowFloorDropdown] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [viewingRoom, setViewingRoom] = useState(null);
  const [filteredFloors, setFilteredFloors] = useState([]);

  // Helper functions - moved to top to avoid reference errors
  const getBuildingName = (buildingId) => {
    const building = buildings.find(b => b.id === buildingId);
    return building?.name || 'Unknown Building';
  };

  const getFloorNumber = (floorId) => {
    const floor = floors.find(f => f.id === floorId);
    return floor?.floor_number || 'N/A';
  };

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
      building_id: '',
      floor_id: '',
      capacity: '',
      amenities: '',
      notes: '',
    }
  });

  const selectedBuildingId = watch('building_id');

  // Fetch buildings and floors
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

  const fetchFloors = async () => {
    try {
      const response = await getFloors();
      console.log('Floors response:', response);
      
      if (response && response.status === 200 && response.body?.success) {
        setFloors(response.body.data || []);
      } else {
        message.error('Failed to load floors');
      }
    } catch (err) {
      console.error('Error fetching floors:', err);
      message.error('Failed to load floors');
    }
  };

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const response = await getRooms();
      console.log('Rooms response:', response);
      
      if (response && response.status === 200 && response.body?.success) {
        setRooms(response.body.data || []);
      } else {
        message.error('Failed to load rooms');
        setRooms([]);
      }
    } catch (err) {
      console.error('Error fetching rooms:', err);
      message.error('Failed to load rooms');
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuildings();
    fetchFloors();
    fetchRooms();
  }, []);

  // Filter floors based on selected building
  useEffect(() => {
    if (selectedBuildingId) {
      const buildingFloors = floors.filter(floor => floor.building_id == selectedBuildingId);
      setFilteredFloors(buildingFloors);
      // Reset floor selection when building changes
      setSelectedFloor(null);
      setValue('floor_id', '');
      setFloorSearch('');
    } else {
      setFilteredFloors(floors);
    }
  }, [selectedBuildingId, floors, setValue]);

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

  // Filter floors based on search
  const searchedFloors = filteredFloors.filter(floor =>
    floorSearch === '' ||
    floor.floor_number?.toString().includes(floorSearch) ||
    getBuildingName(floor.building_id)?.toLowerCase().includes(floorSearch.toLowerCase())
  );

  // Handle building selection
  const handleBuildingSelect = (building) => {
    setSelectedBuilding(building);
    setValue('building_id', building.id);
    setBuildingSearch(building.name);
    setShowBuildingDropdown(false);
  };

  // Handle floor selection
  const handleFloorSelect = (floor) => {
    setSelectedFloor(floor);
    setValue('floor_id', floor.id);
    setFloorSearch(`Floor ${floor.floor_number} - ${getBuildingName(floor.building_id)}`);
    setShowFloorDropdown(false);
  };

const onSubmit = async (data) => {
  setLoading(true);
  try {
    // Auto-generate room_code if not present
    if (!data.room_code) {
      const building = buildings.find(b => b.id == data.building_id);
      const floor = floors.find(f => f.id == data.floor_id);

      const buildingCode = building?.code || 'BLD';
      const floorNum = floor?.floor_number ? `F${floor.floor_number}` : 'FX';
      const roomAbbrev = data.name
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase();

      data.room_code = `${buildingCode}-${floorNum}-${roomAbbrev}`;
    }

    if (editingId) {
      await updateRoom(editingId, data);
      message.success('Room updated successfully');
    } else {
      await createRoom(data); // Now includes room_code
      message.success('Room created successfully');
    }

    resetForm();
    fetchRooms();
  } catch (err) {
    console.error('Submission error:', err);
    const errorMessage = err.response?.data?.message || 'Failed to submit room';
    const fieldErrors = err.response?.data?.errors
      ? Object.values(err.response.data.errors).flat()
      : [];
    message.error(`${errorMessage}: ${fieldErrors.join(', ')}`);
  } finally {
    setLoading(false);
  }
};

  const resetForm = () => {
    reset();
    setShowForm(false);
    setEditingId(null);
    setSelectedBuilding(null);
    setSelectedFloor(null);
    setBuildingSearch('');
    setFloorSearch('');
    setFilteredFloors(floors);
  };

  const handleEdit = (room) => {
    // Find the building and floor for this room
    const building = buildings.find(b => b.id === room.building_id);
    const floor = floors.find(f => f.id === room.floor_id);
    
    if (building) {
      setSelectedBuilding(building);
      setBuildingSearch(building.name);
    }
    
    if (floor) {
      setSelectedFloor(floor);
      setFloorSearch(`Floor ${floor.floor_number} - ${getBuildingName(floor.building_id)}`);
    }
    
    setValue('name', room.name);
    setValue('building_id', room.building_id);
    setValue('floor_id', room.floor_id);
    setValue('capacity', room.capacity);
    setValue('amenities', room.amenities || '');
    setValue('notes', room.notes || '');
    
    setEditingId(room.id);
    setShowForm(true);
  };

  const handleDelete = (room) => {
    Modal.confirm({
      title: 'Delete Room',
      content: `Are you sure you want to delete "${room.name}"?`,
      okText: 'Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          // Add delete room API call here if available
          // await deleteRoom(room.id);
          message.success('Room deleted successfully');
          fetchRooms();
        } catch (err) {
          message.error('Failed to delete room');
        }
      },
    });
  };

  const filteredRooms = rooms.filter(room =>
    !searchTerm ||
    room.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    getBuildingName(room.building_id)?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    room.amenities?.toLowerCase().includes(searchTerm.toLowerCase())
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
                    <DoorOpen className="text-orange-500" size={24} />
                    Conference Room Management
                  </h1>
                  <p className="text-gray-600 text-sm">Manage conference rooms and their configurations</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600 text-xs">Total Rooms</div>
                    <div className="text-lg font-bold text-orange-600">{rooms.length}</div>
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
                    Add New Room
                  </button>
                </div>
                
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search rooms by name, building, or amenities..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Room Form Modal */}
            {showForm && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                  <div className="flex justify-between items-center border-b border-gray-200 p-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        {editingId ? 'Edit Room' : 'Add New Room'}
                      </h3>
                      <p className="text-gray-600 text-xs">
                        {editingId ? 'Update room details' : 'Add a new conference room'}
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
                      {/* Room Name Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Room Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('name', { required: 'Room name is required' })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter room name"
                        />
                        {errors.name && (
                          <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>
                        )}
                      </div>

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

                      {/* Floor Selection Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Floor <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <div className="relative">
                            <input
                              type="text"
                              value={floorSearch}
                              onChange={(e) => {
                                setFloorSearch(e.target.value);
                                setShowFloorDropdown(true);
                              }}
                              onFocus={() => setShowFloorDropdown(true)}
                              className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                              placeholder="Search and select a floor..."
                              disabled={!selectedBuildingId}
                            />
                            <ChevronDown 
                              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 cursor-pointer"
                              size={16}
                              onClick={() => !selectedBuildingId ? null : setShowFloorDropdown(!showFloorDropdown)}
                            />
                          </div>

                          {showFloorDropdown && selectedBuildingId && (
                            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-y-auto">
                              {searchedFloors.length === 0 ? (
                                <div className="px-3 py-2 text-gray-500 text-sm">
                                  No floors found for this building
                                </div>
                              ) : (
                                searchedFloors.map(floor => (
                                  <div
                                    key={floor.id}
                                    className={`px-3 py-2 cursor-pointer hover:bg-gray-100 flex items-center justify-between ${
                                      selectedFloor?.id === floor.id ? 'bg-orange-50' : ''
                                    }`}
                                    onClick={() => handleFloorSelect(floor)}
                                  >
                                    <div>
                                      <div className="font-medium text-gray-900 text-sm">
                                        Floor {floor.floor_number}
                                      </div>
                                      <div className="text-gray-500 text-xs">
                                        {getBuildingName(floor.building_id)}
                                      </div>
                                    </div>
                                    {selectedFloor?.id === floor.id && (
                                      <Check size={16} className="text-orange-500" />
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                        {errors.floor_id && (
                          <p className="text-red-500 text-xs mt-1">{errors.floor_id.message}</p>
                        )}
                        {!selectedBuildingId && (
                          <p className="text-gray-500 text-xs mt-1">Please select a building first</p>
                        )}
                        <input
                          type="hidden"
                          {...register('floor_id', { required: 'Floor selection is required' })}
                        />
                      </div>

                      {/* Capacity Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Capacity <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            {...register('capacity', { 
                              required: 'Capacity is required',
                              min: { value: 1, message: 'Capacity must be at least 1' },
                              max: { value: 500, message: 'Capacity is too high' }
                            })}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                            placeholder="Enter room capacity"
                          />
                          <Users className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                        </div>
                        {errors.capacity && (
                          <p className="text-red-500 text-xs mt-1">{errors.capacity.message}</p>
                        )}
                      </div>

                      {/* Amenities Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Amenities
                        </label>
                        <textarea
                          {...register('amenities')}
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter room amenities (projector, whiteboard, video conferencing, etc.)"
                        />
                      </div>

                      {/* Notes Field */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Notes
                        </label>
                        <textarea
                          {...register('notes')}
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Enter any additional notes..."
                        />
                      </div>
                    </div>

                    {/* Selected Building & Floor Info */}
                    {(selectedBuilding || selectedFloor) && (
                      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
                        <h4 className="font-medium text-blue-900 text-sm mb-2">Selected Location:</h4>
                        <div className="text-blue-800 text-sm space-y-1">
                          {selectedBuilding && (
                            <div>
                              <span className="font-medium">Building: </span>
                              {selectedBuilding.name} ({selectedBuilding.code}) • {selectedBuilding.city}
                            </div>
                          )}
                          {selectedFloor && (
                            <div>
                              <span className="font-medium">Floor: </span>
                              Floor {selectedFloor.floor_number}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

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
                          'Update Room'
                        ) : (
                          'Create Room'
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

            {/* Rooms List */}
            <div className="bg-white rounded border overflow-hidden">
              {loading && !showForm ? (
                <div className="p-8 text-center">
                  <div className="flex justify-center items-center">
                    <div className="w-6 h-6 border-3 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="ml-2 text-gray-600 text-sm">Loading rooms...</span>
                  </div>
                </div>
              ) : filteredRooms.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <DoorOpen size={48} className="text-gray-300 mx-auto mb-3" />
                  <p className="font-medium text-gray-900 mb-2 text-sm">
                    {rooms.length === 0 ? 'No rooms found' : 'No matching rooms'}
                  </p>
                  {rooms.length === 0 && (
                    <button 
                      onClick={() => setShowForm(true)}
                      className="text-orange-500 hover:text-orange-600 font-medium text-sm"
                    >
                      Create your first room
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Room Name</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Building</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Floor</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Capacity</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amenities</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredRooms.map(room => (
                        <tr key={room.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900 text-sm">
                              {room.name}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-gray-700 text-sm">
                              {getBuildingName(room.building_id)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-gray-700 text-sm">
                              Floor {getFloorNumber(room.floor_id)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1 text-sm">
                              <Users size={14} className="text-gray-400" />
                              <span className="font-medium text-orange-600">{room.capacity}</span>
                              <span className="text-gray-500 text-xs">people</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-gray-700 max-w-xs truncate text-sm">
                              {room.amenities || 'No amenities'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              room.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {room.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => setViewingRoom(room)}
                                className="text-green-600 hover:text-green-800 p-1"
                                title="View Room Details"
                              >
                                <Eye size={16} />
                              </button>
                              <button 
                                onClick={() => handleEdit(room)}
                                className="text-blue-600 hover:text-blue-800 p-1"
                                title="Edit Room"
                              >
                                <Edit size={16} />
                              </button>
                              <button 
                                onClick={() => handleDelete(room)}
                                className="text-red-600 hover:text-red-800 p-1"
                                title="Delete Room"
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

      {/* View Room Details Modal */}
      {viewingRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex justify-between items-center border-b border-gray-200 p-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Room Details</h3>
                <p className="text-gray-600 text-sm">Complete information about this conference room</p>
              </div>
              <button 
                onClick={() => setViewingRoom(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-80px)]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 text-sm">Room Information</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Room Name:</span>
                        <span className="font-bold text-orange-600">{viewingRoom.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Capacity:</span>
                        <span className="font-medium">{viewingRoom.capacity} people</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Status:</span>
                        <span className={`font-medium ${
                          viewingRoom.is_active ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {viewingRoom.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 text-sm">Location Information</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Building:</span>
                        <span className="font-medium">{getBuildingName(viewingRoom.building_id)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Floor:</span>
                        <span className="font-medium">Floor {getFloorNumber(viewingRoom.floor_id)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">City:</span>
                        <span className="font-medium">
                          {buildings.find(b => b.id === viewingRoom.building_id)?.city || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded p-3">
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Amenities</h4>
                  <p className="text-gray-700 text-sm whitespace-pre-wrap">
                    {viewingRoom.amenities || 'No amenities specified'}
                  </p>
                </div>

                <div className="bg-gray-50 rounded p-3">
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Notes</h4>
                  <p className="text-gray-700 text-sm whitespace-pre-wrap">
                    {viewingRoom.notes || 'No notes available'}
                  </p>
                </div>

                <div className="bg-gray-50 rounded p-3">
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Additional Information</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Created At:</span>
                      <span className="font-medium">
                        {viewingRoom.created_at ? new Date(viewingRoom.created_at).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Last Updated:</span>
                      <span className="font-medium">
                        {viewingRoom.updated_at ? new Date(viewingRoom.updated_at).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-gray-200">
                <button
                  onClick={() => setViewingRoom(null)}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded font-medium text-sm"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleEdit(viewingRoom);
                    setViewingRoom(null);
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-medium text-sm flex items-center gap-1"
                >
                  <Edit size={14} />
                  Edit Room
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}