// components/SpaceTypes.js
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Search, X, Edit, Trash2, CheckCircle, AlertCircle } from 'lucide-react';
import { 
  getSpaceTypes, 
  createSpaceType, 
  updateSpaceType, 
  deleteSpaceType,
  getBuildings,
  getFloorsByBuilding
} from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function SpaceTypes() {
  const [spaceTypes, setSpaceTypes] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [notification, setNotification] = useState({
    show: false,
    message: '',
    type: 'success'
  });
  const [formLoading, setFormLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      price_per_month: 0,
      amenities: []
    }
  });

  const selectedBuildingId = watch('building_id');

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (notification.show) {
      const timer = setTimeout(() => {
        setNotification({ show: false, message: '', type: 'success' });
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notification.show]);

  useEffect(() => {
    fetchBuildings();
    fetchSpaceTypes();
  }, []);

  useEffect(() => {
    if (selectedBuildingId) {
      fetchFloors(selectedBuildingId);
    } else {
      setFloors([]);
    }
  }, [selectedBuildingId]);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  const showNotification = (message, type = 'success') => {
    setNotification({ show: true, message, type });
  };

  const fetchBuildings = async () => {
    try {
      const res = await getBuildings();
      let data = [];
      if (Array.isArray(res?.body)) data = res.body;
      else if (Array.isArray(res?.body?.data)) data = res.body.data;
      else if (Array.isArray(res)) data = res;
      setBuildings(data);
    } catch (error) {
      console.error("Error fetching buildings:", error);
      showNotification('Failed to fetch buildings', 'error');
    }
  };

  const fetchFloors = async (buildingId) => {
    try {
      const res = await getFloorsByBuilding(buildingId);
      let data = [];
      if (Array.isArray(res?.body)) data = res.body;
      else if (Array.isArray(res?.body?.data)) data = res.body.data;
      else if (Array.isArray(res)) data = res;
      setFloors(data);
    } catch (error) {
      console.error("Error fetching floors:", error);
      showNotification('Failed to fetch floors', 'error');
      setFloors([]);
    }
  };

  const fetchSpaceTypes = async () => {
    setLoading(true);
    try {
      const res = await getSpaceTypes();
      let data = [];
      if (Array.isArray(res?.body)) data = res.body;
      else if (Array.isArray(res?.body?.data)) data = res.body.data;
      else if (Array.isArray(res)) data = res;
      setSpaceTypes(data);
    } catch (error) {
      console.error("Error fetching space types:", error);
      showNotification('Failed to fetch space types', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data) => {
    setFormLoading(true);
    try {
      const formData = {
        ...data,
        price_per_month: parseFloat(data.price_per_month) || 0,
        building_id: parseInt(data.building_id),
        floor_id: parseInt(data.floor_id),
        floor_number: data.floor_number ? parseInt(data.floor_number) : null,
        area_sqft: data.area_sqft ? parseFloat(data.area_sqft) : null,
        unit_code: data.unit_code || null,
        amenities: typeof data.amenities === 'string'
          ? data.amenities.split('\n').map(item => item.trim()).filter(Boolean)
          : data.amenities || []
      };

      Object.keys(formData).forEach(key => {
        if (formData[key] === null || formData[key] === undefined || formData[key] === '') {
          delete formData[key];
        }
      });

      if (editingId) {
        await updateSpaceType(editingId, formData);
        showNotification('Space type updated successfully!');
      } else {
        await createSpaceType(formData);
        showNotification('Space type created successfully!');
      }

      resetForm();
      setShowForm(false);
      setEditingId(null);
      fetchSpaceTypes();
    } catch (err) {
      const errorMessage = err.response?.data?.errors
        ? Object.values(err.response.data.errors)[0][0]
        : err.response?.data?.message || err.message || 'Error saving space type';
      showNotification(errorMessage, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const resetForm = () => {
    reset({
      name: '', 
      price_per_month: '', 
      building_id: '', 
      floor_id: '',
      floor_number: '', 
      floor_name: '', 
      unit_code: '',
      area_sqft: '', 
      description: '', 
      amenities: ''
    });
    setFloors([]);
  };

  const handleEdit = (spaceType) => {
    resetForm();

    setValue('name', spaceType.name || '');
    setValue('price_per_month', spaceType.price_per_month || '');
    setValue('building_id', spaceType.building_id || '');
    setValue('floor_id', spaceType.floor_id || '');
    setValue('floor_number', spaceType.floor_number || '');
    setValue('floor_name', spaceType.floor_name || '');
    setValue('unit_code', spaceType.unit_code || '');
    setValue('area_sqft', spaceType.area_sqft || '');
    setValue('description', spaceType.description || '');

    const amenitiesStr = Array.isArray(spaceType.amenities)
      ? spaceType.amenities.join('\n')
      : spaceType.amenities || '';
    setValue('amenities', amenitiesStr);

    if (spaceType.building_id) {
      fetchFloors(spaceType.building_id);
    }

    setEditingId(spaceType.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this space type?')) return;

    try {
      await deleteSpaceType(id);
      showNotification('Space type deleted successfully!');
      fetchSpaceTypes();
    } catch (err) {
      showNotification(err.response?.data?.message || 'Error deleting space type', 'error');
    }
  };

  const cancelForm = () => {
    resetForm();
    setShowForm(false);
    setEditingId(null);
  };

  const filteredSpaceTypes = spaceTypes.filter((st) =>
    st.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    st.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    st.unit_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (st.building?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (st.floor_name || st.floor?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (Array.isArray(st.amenities) && st.amenities.some(a => a.toLowerCase().includes(searchTerm.toLowerCase())))
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />

      {/* Notification */}
      {notification.show && (
        <div className={`fixed top-20 right-4 z-50 max-w-sm ${notification.type === 'success' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border rounded-lg shadow-lg p-4 flex items-start space-x-3 animate-slide-in`}>
          <div className={`flex-shrink-0 ${notification.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
            {notification.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
          </div>
          <div className="flex-1">
            <p className={`text-sm font-medium ${notification.type === 'success' ? 'text-green-800' : 'text-red-800'}`}>
              {notification.message}
            </p>
          </div>
          <button onClick={() => setNotification({ show: false })} className="text-gray-400 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{ marginLeft: isMobile ? '0' : (sidebarCollapsed ? '4rem' : '16rem') }}
      >
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={isMobile || !sidebarCollapsed} />

        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 bg-gray-50 mt-14">
          <div className="max-w-7xl mx-auto text-xs">
            <div className="flex justify-between items-center mb-4">
              <h1 className="text-xl font-bold text-gray-800">Space Types</h1>
              <div className="text-sm font-medium text-gray-600">
                Total: <span className="font-bold text-orange-500">{spaceTypes.length}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4 items-center justify-between">
              <button
                onClick={() => showForm ? cancelForm() : (setShowForm(true), resetForm())}
                className="bg-orange-500 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-orange-600 transition-colors"
              >
                <Plus size={14} />
                {showForm ? 'Cancel' : 'New Space Type'}
              </button>

              <div className="relative">
                <Search className="absolute left-2 top-1.5 text-gray-400" size={14} />
                <input
                  type="text"
                  placeholder="Search space types..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-1.5 border rounded text-xs w-48 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            {/* Form */}
            {showForm && (
              <div className="bg-white border rounded-lg shadow-xs p-4 mb-4 text-xs">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-base font-semibold text-gray-800">
                    {editingId ? 'Edit Space Type' : 'Add New Space Type'}
                  </h2>
                  <button onClick={cancelForm} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {/* Name - 1st column */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('name', { 
                        required: 'Name is required',
                        maxLength: {
                          value: 255,
                          message: 'Name cannot exceed 255 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., Office Space, Meeting Room"
                    />
                    {errors.name && <p className="text-red-500 text-xs mt-0.5">{errors.name.message}</p>}
                  </div>

                  {/* Price Per Month - 2nd column */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Price Per Month (₹) <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="number"
                      step="0.01"
                      min="0"
                      {...register('price_per_month', { 
                        required: 'Price is required',
                        min: { value: 0, message: 'Price must be positive' }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="0.00"
                    />
                    {errors.price_per_month && <p className="text-red-500 text-xs mt-0.5">{errors.price_per_month.message}</p>}
                  </div>

                  {/* Building Selection - 3rd column */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Building <span className="text-red-500">*</span>
                    </label>
                    <select 
                      {...register('building_id', { 
                        required: 'Building is required',
                        onChange: (e) => {
                          setValue('floor_id', '');
                          setValue('floor_number', '');
                          setValue('floor_name', '');
                          setValue('unit_code', '');
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="">Select a building</option>
                      {buildings.map((building) => (
                        <option key={building.id} value={building.id}>
                          {building.name}
                        </option>
                      ))}
                    </select>
                    {errors.building_id && <p className="text-red-500 text-xs mt-0.5">{errors.building_id.message}</p>}
                  </div>

                  {/* Floor Selection - 4th column */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Floor <span className="text-red-500">*</span>
                    </label>
                    <select 
                      {...register('floor_id', { 
                        required: 'Floor is required',
                        onChange: (e) => {
                          const selectedFloor = floors.find(f => f.id == e.target.value);
                          if (selectedFloor) {
                            setValue('floor_number', selectedFloor.floor_number || '');
                            setValue('floor_name', selectedFloor.name || '');
                          }
                        }
                      })} 
                      disabled={!selectedBuildingId}
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      <option value="">Select a floor</option>
                      {floors.map((floor) => (
                        <option key={floor.id} value={floor.id}>
                          {floor.name} {floor.floor_number ? `(Floor ${floor.floor_number})` : ''}
                        </option>
                      ))}
                    </select>
                    {errors.floor_id && <p className="text-red-500 text-xs mt-0.5">{errors.floor_id.message}</p>}
                    {!selectedBuildingId && (
                      <p className="text-gray-500 text-xs mt-0.5">Select a building first</p>
                    )}
                  </div>

                  {/* Unit Code - 1st column of second row */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Unit Code <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('unit_code', { 
                        required: 'Unit code is required',
                        maxLength: {
                          value: 50,
                          message: 'Unit code cannot exceed 50 characters'
                        }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., A-101, B-203"
                    />
                    {errors.unit_code && <p className="text-red-500 text-xs mt-0.5">{errors.unit_code.message}</p>}
                  </div>

                  {/* Floor Number - 2nd column of second row */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">Floor Number</label>
                    <input 
                      type="number"
                      min="1"
                      max="100"
                      {...register('floor_number', { 
                        min: { value: 1, message: 'Floor number must be at least 1' },
                        max: { value: 100, message: 'Floor number cannot exceed 100' }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., 1, 2, 3"
                    />
                    {errors.floor_number && <p className="text-red-500 text-xs mt-0.5">{errors.floor_number.message}</p>}
                  </div>

                  {/* Floor Name - 3rd column of second row */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">Floor Name</label>
                    <input 
                      {...register('floor_name')} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., Ground Floor, First Floor"
                      maxLength={255}
                    />
                  </div>

                  {/* Area SQFT - 4th column of second row */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">Area (SQFT)</label>
                    <input 
                      type="number"
                      step="0.01"
                      min="0"
                      {...register('area_sqft', { 
                        min: { value: 0, message: 'Area must be positive' }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., 500, 1000"
                    />
                    {errors.area_sqft && <p className="text-red-500 text-xs mt-0.5">{errors.area_sqft.message}</p>}
                  </div>

                  {/* Amenities - full width (4 columns) */}
                  <div className="md:col-span-4">
                    <label className="block font-medium mb-1 text-xs">
                      Amenities <span className="text-red-500">*</span>
                    </label>
                    <textarea 
                      {...register('amenities', { 
                        required: 'At least one amenity is required',
                        validate: value => {
                          if (typeof value === 'string') {
                            const amenitiesArray = value.split('\n').map(item => item.trim()).filter(item => item !== '');
                            return amenitiesArray.length > 0 || 'At least one amenity is required';
                          }
                          return true;
                        }
                      })} 
                      rows="3" 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      placeholder="Enter each amenity on a new line&#10;e.g.,&#10;WiFi&#10;AC&#10;Projector"
                    ></textarea>
                    <p className="text-gray-500 text-xs mt-1">Enter each amenity on a separate line</p>
                    {errors.amenities && <p className="text-red-500 text-xs mt-0.5">{errors.amenities.message}</p>}
                  </div>

                  {/* Description - full width (4 columns) */}
                  <div className="md:col-span-4">
                    <label className="block font-medium mb-1 text-xs">Description</label>
                    <textarea 
                      {...register('description')} 
                      rows="2" 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      placeholder="Describe the space type features..."
                    ></textarea>
                  </div>

                  {/* Submit Buttons - full width */}
                  <div className="md:col-span-4 flex gap-2 mt-2">
                    <button
                      type="submit"
                      disabled={formLoading}
                      className="bg-orange-500 text-white px-4 py-1.5 rounded font-medium hover:bg-orange-600 text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {formLoading ? (
                        <>
                          <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                          {editingId ? 'Updating...' : 'Saving...'}
                        </>
                      ) : (
                        editingId ? 'Update Space Type' : 'Save Space Type'
                      )}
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

            {/* Table - UPDATED WITH UNIT CODE COLUMN */}
            <div className="bg-white rounded-lg shadow-xs border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">ID</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Name</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Unit Code</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Price/Month</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Building</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Floor</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Area</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Amenities</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Created</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr><td colSpan="10" className="text-center py-6">Loading...</td></tr>
                    ) : filteredSpaceTypes.length === 0 ? (
                      <tr><td colSpan="10" className="text-center py-6 text-gray-500">
                        {spaceTypes.length === 0 ? 'No space types found' : 'No matching results'}
                      </td></tr>
                    ) : (
                      filteredSpaceTypes.map((st) => {
                        // Resolve correct values safely
                        const buildingName = st.building?.name || st.building_name || 'N/A';
                        const floorName = st.floor_name || st.floor?.name || 'Unnamed Floor';
                        const floorNumber = st.floor_number || st.floor?.floor_number || null;

                        return (
                          <tr key={st.id} className="hover:bg-gray-50">
                            <td className="px-3 py-2 font-medium">{st.id}</td>
                            <td className="px-3 py-2 font-medium">{st.name}</td>
                            
                            {/* NEW: Unit Code Column */}
                            <td className="px-3 py-2">
                              <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded font-medium">
                                {st.unit_code || 'N/A'}
                              </span>
                            </td>
                            
                            <td className="px-3 py-2">
                              <span className="px-1.5 py-0.5 text-xs bg-orange-100 text-orange-800 rounded">
                                ₹{parseFloat(st.price_per_month || 0).toLocaleString('en-IN')}
                              </span>
                            </td>

                            {/* Building Name */}
                            <td className="px-3 py-2 text-gray-700 font-medium">
                              {buildingName}
                            </td>

                            {/* Floor Name + Floor Number */}
                            <td className="px-3 py-2 text-gray-600">
                              <div>
                                <div className="font-medium">{floorName}</div>
                                {floorNumber && (
                                  <div className="text-gray-500 text-xs">Floor {floorNumber}</div>
                                )}
                              </div>
                            </td>

                            <td className="px-3 py-2 text-gray-600">
                              {st.area_sqft ? `${parseFloat(st.area_sqft).toLocaleString()} sqft` : 'N/A'}
                            </td>

                            <td className="px-3 py-2 text-gray-600 max-w-xs">
                              {Array.isArray(st.amenities) && st.amenities.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {st.amenities.slice(0, 3).map((a, i) => (
                                    <span key={i} className="px-1.5 py-0.5 text-xs bg-green-100 text-green-800 rounded">{a}</span>
                                  ))}
                                  {st.amenities.length > 3 && (
                                    <span className="px-1.5 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                                      +{st.amenities.length - 3} more
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-gray-400">None</span>
                              )}
                            </td>

                            <td className="px-3 py-2 text-gray-500">
                              {st.created_at ? new Date(st.created_at).toLocaleDateString('en-GB') : 'N/A'}
                            </td>

                            <td className="px-3 py-2">
                              <div className="flex gap-2">
                                <button onClick={() => handleEdit(st)} className="text-orange-500 hover:text-orange-700 p-1 rounded hover:bg-orange-50">
                                  <Edit size={14} />
                                </button>
                                <button onClick={() => handleDelete(st.id)} className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50">
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}