// components/Spaces.js
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Search, X, Edit, Trash2 } from 'lucide-react';
import { 
  getSpaces, 
  createSpace, 
  updateSpace, 
  deleteSpace,
  getSpaceTypes 
} from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const SPACE_STATUSES = ['available', 'booked', 'occupied', 'maintenance'];

export default function Spaces() {
  const [spaces, setSpaces] = useState([]);
  const [spaceTypes, setSpaceTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [spaceTypeSearch, setSpaceTypeSearch] = useState('');
  const [showSpaceTypeDropdown, setShowSpaceTypeDropdown] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm();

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

  const fetchSpaces = async () => {
    setLoading(true);
    try {
      const res = await getSpaces();
      console.log('Spaces API Response:', res);
      
      let spacesData = [];
      if (Array.isArray(res)) {
        spacesData = res;
      } else if (res?.data) {
        spacesData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        spacesData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        spacesData = Array.isArray(res.body) ? res.body : [];
      }
      
      setSpaces(spacesData);
    } catch (err) {
      console.error('Failed to load spaces:', err);
      alert('Failed to load spaces');
      setSpaces([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSpaceTypes = async () => {
    try {
      const res = await getSpaceTypes();
      console.log('Space Types API Response:', res);
      
      let spaceTypesData = [];
      if (Array.isArray(res)) {
        spaceTypesData = res;
      } else if (res?.data) {
        spaceTypesData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        spaceTypesData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        // This is your case - data is in res.body array
        spaceTypesData = Array.isArray(res.body) ? res.body : [];
      }
      
      console.log('Processed Space Types:', spaceTypesData);
      setSpaceTypes(spaceTypesData);
    } catch (err) {
      console.error('Failed to load space types:', err);
      setSpaceTypes([]);
    }
  };

  useEffect(() => {
    fetchSpaces();
    fetchSpaceTypes();
  }, []);

  const onSubmit = async (data) => {
    try {
      const formData = {
        ...data,
        space_type_id: parseInt(data.space_type_id)
      };

      console.log('Submitting form data:', formData);

      if (editingId) {
        await updateSpace(editingId, formData);
        alert('Space updated successfully');
      } else {
        await createSpace(formData);
        alert('Space created successfully');
      }
      reset();
      setShowForm(false);
      setEditingId(null);
      setSpaceTypeSearch('');
      fetchSpaces();
    } catch (err) {
      console.error('Error saving space:', err);
      alert(err.response?.data?.message || 'Error saving space');
    }
  };

  const handleEdit = (space) => {
    const spaceType = spaceTypes.find(st => st.id === space.space_type_id);
    setValue('space_type_id', space.space_type_id || '');
    setValue('unit_number', space.unit_number || '');
    setValue('floor', space.floor || '');
    setValue('notes', space.notes || '');
    
    if (spaceType) {
      setSpaceTypeSearch(spaceType.name);
    }
    
    setEditingId(space.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this space?')) {
      return;
    }

    try {
      await deleteSpace(id);
      alert('Space deleted successfully');
      fetchSpaces();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting space');
    }
  };

  const cancelForm = () => {
    reset();
    setShowForm(false);
    setEditingId(null);
    setSpaceTypeSearch('');
    setShowSpaceTypeDropdown(false);
  };

  const handleSpaceTypeSelect = (spaceType) => {
    console.log('Selected space type:', spaceType);
    setValue('space_type_id', spaceType.id);
    setSpaceTypeSearch(spaceType.name);
    setShowSpaceTypeDropdown(false);
  };

  const filteredSpaceTypes = spaceTypes.filter(spaceType =>
    spaceType.name?.toLowerCase().includes(spaceTypeSearch.toLowerCase())
  );

  const filteredSpaces = spaces.filter((space) =>
    space.unit_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    space.floor?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    space.status?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getSpaceTypeName = (spaceTypeId) => {
    const spaceType = spaceTypes.find(st => st.id === spaceTypeId);
    return spaceType ? spaceType.name : 'Unknown';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-800';
      case 'booked': return 'bg-blue-100 text-blue-800';
      case 'occupied': return 'bg-orange-100 text-orange-800';
      case 'maintenance': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusDisplay = (status) => {
    switch (status) {
      case 'available': return 'Available';
      case 'booked': return 'Booked';
      case 'occupied': return 'Occupied';
      case 'maintenance': return 'Maintenance';
      default: return status;
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />
      
      {/* Main content area with proper sidebar spacing */}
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
              <h1 className="text-xl font-bold text-gray-800">Spaces</h1>
              <div className="text-sm font-medium text-gray-600">
                Total: <span className="font-bold text-orange-500">{spaces.length}</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap gap-2 mb-4 items-center justify-between">
              <div className="flex gap-2">
                <button
                  onClick={() => setShowForm(!showForm)}
                  className="bg-orange-500 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-orange-600 transition-colors"
                >
                  <Plus size={14} />
                  {showForm ? 'Cancel' : 'New Space'}
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-2 top-1.5 text-gray-400" size={14} />
                <input
                  type="text"
                  placeholder="Search spaces..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-1.5 border rounded text-xs w-48 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            {/* Compact Form */}
            {showForm && (
              <div className="bg-white border rounded-lg shadow-xs p-4 mb-4 text-xs">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-base font-semibold text-gray-800">
                    {editingId ? 'Edit Space' : 'Add New Space'}
                  </h2>
                  <button 
                    onClick={cancelForm} 
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Space Type Search */}
                  <div className="md:col-span-3 relative">
                    <label className="block font-medium mb-1 text-xs">
                      Space Type <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={spaceTypeSearch}
                      onChange={(e) => {
                        setSpaceTypeSearch(e.target.value);
                        setShowSpaceTypeDropdown(true);
                      }}
                      onFocus={() => {
                        setShowSpaceTypeDropdown(true);
                        console.log('Space types available:', spaceTypes);
                      }}
                      placeholder="Search and select space type..."
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    />
                    <input 
                      type="hidden" 
                      {...register('space_type_id', { required: 'Space type is required' })} 
                    />
                    
                    {showSpaceTypeDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredSpaceTypes.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-gray-500">
                            {spaceTypeSearch ? 'No space types found' : 'Start typing to search space types'}
                          </div>
                        ) : (
                          filteredSpaceTypes.map((spaceType) => (
                            <div
                              key={spaceType.id}
                              onClick={() => handleSpaceTypeSelect(spaceType)}
                              className="px-3 py-2 text-xs hover:bg-orange-50 cursor-pointer border-b last:border-b-0"
                            >
                              <div className="font-medium">{spaceType.name}</div>
                              <div className="text-gray-600">
                                ₹{parseFloat(spaceType.price_per_month || 0).toLocaleString('en-IN')}/month • 
                                Capacity: {spaceType.capacity || 0} people
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                    {errors.space_type_id && (
                      <p className="text-red-500 text-xs mt-0.5">{errors.space_type_id.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Unit Number <span className="text-red-500">*</span>
                    </label>
                    <input 
                      {...register('unit_number', { required: 'Unit number is required' })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., A-101, B-205"
                    />
                    {errors.unit_number && <p className="text-red-500 text-xs mt-0.5">{errors.unit_number.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">Floor</label>
                    <input 
                      {...register('floor')} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., Ground, 1st, 2nd"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block font-medium mb-1 text-xs">Notes</label>
                    <textarea 
                      {...register('notes')} 
                      rows="3" 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      placeholder="Additional notes about the space..."
                    ></textarea>
                  </div>

                  {/* Submit Buttons */}
                  <div className="md:col-span-3 flex gap-2 mt-2">
                    <button
                      type="submit"
                      className="bg-orange-500 text-white px-4 py-1.5 rounded font-medium hover:bg-orange-600 text-xs transition-colors"
                    >
                      {editingId ? 'Update Space' : 'Save Space'}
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

            {/* Table */}
            <div className="bg-white rounded-lg shadow-xs border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">ID</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Unit Number</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Space Type</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Floor</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Status</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Notes</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Created</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr><td colSpan="8" className="text-center py-6">Loading spaces...</td></tr>
                    ) : filteredSpaces.length === 0 ? (
                      <tr><td colSpan="8" className="text-center py-6 text-gray-500">
                        {spaces.length === 0 ? 'No spaces found' : 'No spaces match your search'}
                      </td></tr>
                    ) : (
                      filteredSpaces.map((space) => (
                        <tr key={space.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium">{space.id}</td>
                          <td className="px-3 py-2 font-medium">{space.unit_number}</td>
                          <td className="px-3 py-2">
                            <span className="px-1.5 py-0.5 text-xs bg-orange-100 text-orange-800 rounded">
                              {getSpaceTypeName(space.space_type_id)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {space.floor || 'N/A'}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`px-1.5 py-0.5 text-xs rounded ${getStatusColor(space.status)}`}>
                              {getStatusDisplay(space.status)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-600 max-w-xs truncate">
                            {space.notes || 'No notes'}
                          </td>
                          <td className="px-3 py-2 text-gray-500">
                            {space.created_at ? new Date(space.created_at).toLocaleDateString('en-GB') : 'N/A'}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <button 
                                onClick={() => handleEdit(space)} 
                                className="text-orange-500 hover:text-orange-700 transition-colors p-1 rounded hover:bg-orange-50"
                                title="Edit Space"
                              >
                                <Edit size={14} />
                              </button>
                              <button 
                                onClick={() => handleDelete(space.id)} 
                                className="text-red-500 hover:text-red-700 transition-colors p-1 rounded hover:bg-red-50"
                                title="Delete Space"
                              >
                                <Trash2 size={14} />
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
          </div>
        </main>
      </div>
    </div>
  );
}