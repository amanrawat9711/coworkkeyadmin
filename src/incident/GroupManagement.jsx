import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { createGroup, getAllGroups, toggleGroupStatus, updateGroup, getBuildings, getFloorsByBuilding } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const GroupManagement = () => {
  const [formData, setFormData] = useState({ 
    name: '', 
    description: '', 
    building_id: '',
    floor_id: '' 
  });
  const [groups, setGroups] = useState([]);
  const [editGroup, setEditGroup] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('groups');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [loadingBuildings, setLoadingBuildings] = useState(false);
  const [loadingFloors, setLoadingFloors] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    fetchGroups();
    fetchBuildingsData();
  }, []); // Removed refreshKey dependency

  const fetchBuildingsData = async () => {
    setLoadingBuildings(true);
    try {
      const response = await getBuildings();
      const buildingsData = response?.data || response?.body?.data || [];
      setBuildings(buildingsData);
    } catch (error) {
      console.error('Error fetching buildings:', error);
      setBuildings([]);
    } finally {
      setLoadingBuildings(false);
    }
  };

  const fetchFloorsForBuilding = async (buildingId) => {
    if (!buildingId) {
      setFloors([]);
      setFormData(prev => ({ ...prev, floor_id: '' }));
      return;
    }

    setLoadingFloors(true);
    try {
      const response = await getFloorsByBuilding(buildingId);
      const floorsData = response?.data || response?.body?.data || [];
      setFloors(floorsData);
    } catch (error) {
      console.error('Error fetching floors:', error);
      setFloors([]);
    } finally {
      setLoadingFloors(false);
    }
  };

  const fetchGroups = async () => {
    setIsLoading(true);
    try {
      const response = await getAllGroups();
      const groupsData = response?.body?.data || response?.data || [];
      const validGroups = groupsData.filter(group => {
        const id = parseInt(group.id);
        return id && !isNaN(id);
      });
      setGroups(validGroups);
    } catch (error) {
      console.error('Error fetching groups:', error);
      setGroups([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'building_id') {
      setFormData(prev => ({ 
        ...prev, 
        building_id: value,
        floor_id: '' 
      }));
      fetchFloorsForBuilding(value);
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Please enter a group name');
      return;
    }
    
    if (!formData.building_id) {
      alert('Please select a building');
      return;
    }

    setIsLoading(true);
    try {
      // Convert building_id and floor_id to integers if they are numbers
      const groupData = {
        ...formData,
        building_id: parseInt(formData.building_id) || formData.building_id,
        floor_id: formData.floor_id ? (parseInt(formData.floor_id) || formData.floor_id) : null
      };

      const result = await createGroup(groupData);

      if (result.success || result.body?.success) {
        const newGroup = result?.body?.data || result?.data || {
          id: Date.now(), // Fallback ID for immediate UI update
          name: formData.name,
          description: formData.description,
          status: 'active',
          building: buildings.find(b => b.id == formData.building_id),
          floor: floors.find(f => f.id == formData.floor_id),
          user_count: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };

        // Add the new group to the state immediately
        setGroups(prevGroups => [newGroup, ...prevGroups]);
        
        // Reset form and navigate
        resetForm();
        setActiveTab('groups');

        // Navigate to assign group if needed
        const newGroupId = newGroup.id;
        const newGroupName = formData.name;
        
        navigate('/assign-group', {
          state: { groupId: newGroupId, groupName: newGroupName }
        });
      } else {
        alert(`Error: ${result.message || 'Failed to create group'}`);
      }
    } catch (error) {
      console.error('Error creating group:', error);
      alert('Failed to connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (group) => {
    setEditGroup({ 
      id: group.id, 
      name: group.name, 
      description: group.description || '',
      building_id: group.building?.id || '',
      floor_id: group.floor?.id || ''
    });
    
    // If group has a building, fetch its floors
    if (group.building?.id) {
      fetchFloorsForBuilding(group.building.id);
    }
    
    setIsModalOpen(true);
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'building_id') {
      setEditGroup(prev => ({ 
        ...prev, 
        building_id: value,
        floor_id: '' 
      }));
      fetchFloorsForBuilding(value);
    } else {
      setEditGroup(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editGroup?.name.trim()) return;

    setIsLoading(true);
    try {
      const result = await updateGroup(editGroup.id, {
        name: editGroup.name,
        description: editGroup.description,
        building_id: parseInt(editGroup.building_id) || editGroup.building_id,
        floor_id: editGroup.floor_id ? (parseInt(editGroup.floor_id) || editGroup.floor_id) : null
      });

      if (result.success) {
        // Update the group in state immediately
        const updatedGroup = result?.data || {
          ...editGroup,
          building: buildings.find(b => b.id == editGroup.building_id),
          floor: floors.find(f => f.id == editGroup.floor_id),
          updated_at: new Date().toISOString()
        };
        
        setGroups(prevGroups => 
          prevGroups.map(group => 
            group.id === editGroup.id ? { ...group, ...updatedGroup } : group
          )
        );
        
        setIsModalOpen(false);
        setFloors([]);
      } else {
        alert(`Error: ${result.message || 'Failed to update group'}`);
      }
    } catch (error) {
      console.error('Error updating group:', error);
      alert('Server error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (groupId, currentStatus) => {
    setIsLoading(true);
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      const result = await toggleGroupStatus(groupId, { status: newStatus });

      if (result.success) {
        // Update the group status in state immediately
        setGroups(prevGroups => 
          prevGroups.map(group => 
            group.id === groupId ? { ...group, status: newStatus } : group
          )
        );
      } else {
        alert(`Error: ${result.message || 'Failed to toggle status'}`);
      }
    } catch (error) {
      console.error('Error toggling status:', error);
      alert('Server error');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ 
      name: '', 
      description: '', 
      building_id: '',
      floor_id: '' 
    });
    setFloors([]);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />

      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'pl-16' : 'pl-56'} pt-16`}>
        <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:px-5 pt-4 pb-8">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-orange-200 dark:border-orange-900 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-400 to-orange-500 px-5 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-white/20 rounded-lg">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-white">
                      {activeTab === 'create' ? 'Create New Group' : 'Group Management'}
                    </h1>
                    <p className="text-white/80 text-xs mt-0.5">
                      {activeTab === 'create' ? 'Add a new user group' : 'Manage user groups'}
                    </p>
                  </div>
                </div>

                {activeTab === 'groups' && (
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 bg-white text-orange-600 font-semibold rounded-lg shadow hover:shadow-md transition flex items-center space-x-1.5 text-sm"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>New Group</span>
                  </motion.button>
                )}
              </div>
            </div>

            <div className="p-5">
              {activeTab === 'create' ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.1 }}
                >
                  <form onSubmit={handleSubmit} className="max-w-xl mx-auto space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                        Group Name *
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="e.g., Wifi Fixer Team"
                        required
                        className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                        Description
                      </label>
                      <textarea
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        placeholder="Describe the purpose of this group..."
                        rows="3"
                        className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700 transition resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                        Building *
                      </label>
                      <div className="relative">
                        <select
                          name="building_id"
                          value={formData.building_id}
                          onChange={handleChange}
                          required
                          className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700 transition appearance-none pr-10"
                          disabled={loadingBuildings}
                        >
                          <option value="">Select a building</option>
                          {buildings.map(building => (
                            <option key={building.id} value={building.id}>
                              {building.name} ({building.code})
                            </option>
                          ))}
                        </select>
                        {loadingBuildings && (
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-orange-500"></div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                        Floor (Optional)
                      </label>
                      <div className="relative">
                        <select
                          name="floor_id"
                          value={formData.floor_id}
                          onChange={handleChange}
                          className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700 transition appearance-none pr-10"
                          disabled={!formData.building_id || loadingFloors}
                        >
                          <option value="">Select a floor (optional)</option>
                          {floors.map(floor => (
                            <option key={floor.id} value={floor.id}>
                              {floor.name ? `${floor.name} (Floor ${floor.floor_number})` : `Floor ${floor.floor_number}`}
                            </option>
                          ))}
                        </select>
                        {loadingFloors && (
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-orange-500"></div>
                          </div>
                        )}
                      </div>
                      {!formData.building_id && (
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Please select a building first to see available floors
                        </p>
                      )}
                    </div>

                    <div className="flex justify-end space-x-3 pt-3">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          resetForm();
                          setActiveTab('groups');
                        }}
                        className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                      >
                        Cancel
                      </motion.button>

                      <motion.button
                        type="submit"
                        disabled={isLoading}
                        whileHover={{ scale: isLoading ? 1 : 1.03 }}
                        whileTap={{ scale: isLoading ? 1 : 0.97 }}
                        className={`px-5 py-2 rounded-lg font-semibold text-white shadow flex items-center space-x-1.5 text-sm transition ${
                          isLoading
                            ? 'bg-orange-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700'
                        }`}
                      >
                        {isLoading ? (
                          <>
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                            </svg>
                            <span>Creating...</span>
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/>
                            </svg>
                            <span>Create Group</span>
                          </>
                        )}
                      </motion.button>
                    </div>
                  </form>
                </motion.div>
              ) : (
                <>
                  {isLoading && groups.length === 0 ? (
                    <div className="flex justify-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>
                    </div>
                  ) : groups.length === 0 ? (
                    <div className="text-center py-10">
                      <div className="inline-flex p-4 bg-gray-100 dark:bg-gray-700 rounded-full mb-4">
                        <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </div>
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1.5">No groups yet</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">Start by creating your first group</p>
                      <motion.button
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setActiveTab('create')}
                        className="px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold rounded-lg shadow hover:shadow-md transition text-sm"
                      >
                        Create First Group
                      </motion.button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto text-sm">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200 dark:border-gray-700 text-xs">
                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Group</th>
                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Building</th>
                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Floor</th>
                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Description</th>
                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Status</th>
                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Members</th>
                            <th className="text-right py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {groups.map((group) => (
                            <motion.tr
                              key={group.id}
                              initial={{ opacity: 0, x: -15 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition text-sm"
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center space-x-3">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                    group.status === 'active' ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-500'
                                  }`}>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                    </svg>
                                  </div>
                                  <div className="font-medium text-gray-900 dark:text-white">{group.name}</div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                                {group.building ? (
                                  <div>
                                    <div className="font-medium">{group.building.name}</div>
                                    <div className="text-xs text-gray-500">{group.building.code}</div>
                                  </div>
                                ) : 'Not set'}
                              </td>
                              <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                                {group.floor ? (
                                  group.floor.name ? `${group.floor.name}` : `Floor ${group.floor.floor_number}`
                                ) : 'Not set'}
                              </td>
                              <td className="py-3 px-4 text-gray-600 dark:text-gray-400 max-w-xs truncate">
                                {group.description || 'No description'}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                  group.status === 'active'
                                    ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                                    : 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400'
                                }`}>
                                  {group.status?.charAt(0).toUpperCase() + group.status?.slice(1)}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-gray-700 dark:text-gray-300">
                                {group.user_count || 0} members
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex justify-end space-x-2">
                                  <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => handleEdit(group)}
                                    className="p-1.5 rounded-md bg-orange-100 text-orange-600 hover:bg-orange-200 dark:bg-orange-900/30 dark:hover:bg-orange-900/50 transition"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                  </motion.button>
                                  <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => handleToggleStatus(group.id, group.status)}
                                    className={`p-1.5 rounded-md transition ${
                                      group.status === 'active'
                                        ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        : 'bg-orange-100 text-orange-600 hover:bg-orange-200'
                                    }`}
                                  >
                                    {group.status === 'active' ? (
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                    ) : (
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                    )}
                                  </motion.button>
                                </div>
                              </td>
                            </motion.tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Edit Modal */}
      {isModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/40 flex items-center justify-center p-3 z-50"
          onClick={() => setIsModalOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-gray-800 rounded-xl shadow-lg w-full max-w-md overflow-hidden border border-orange-200 dark:border-orange-900"
          >
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-4">
              <h3 className="text-base font-bold text-white">Edit Group</h3>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Group Name *</label>
                <input
                  name="name"
                  value={editGroup?.name || ''}
                  onChange={handleEditChange}
                  className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Description</label>
                <textarea
                  name="description"
                  value={editGroup?.description || ''}
                  onChange={handleEditChange}
                  rows="3"
                  className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Building *</label>
                <div className="relative">
                  <select
                    name="building_id"
                    value={editGroup?.building_id || ''}
                    onChange={handleEditChange}
                    className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700"
                    required
                  >
                    <option value="">Select a building</option>
                    {buildings.map(building => (
                      <option key={building.id} value={building.id}>
                        {building.name} ({building.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Floor (Optional)</label>
                <div className="relative">
                  <select
                    name="floor_id"
                    value={editGroup?.floor_id || ''}
                    onChange={handleEditChange}
                    className="w-full px-4 py-2.5 text-sm border border-orange-300 dark:border-orange-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 dark:bg-gray-700"
                  >
                    <option value="">Select a floor (optional)</option>
                    {floors.map(floor => (
                      <option key={floor.id} value={floor.id}>
                        {floor.name ? `${floor.name} (Floor ${floor.floor_number})` : `Floor ${floor.floor_number}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setIsModalOpen(false);
                    setFloors([]);
                  }}
                  className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="submit"
                  disabled={isLoading}
                  whileHover={{ scale: isLoading ? 1 : 1.03 }}
                  whileTap={{ scale: isLoading ? 1 : 0.97 }}
                  className="px-5 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white font-semibold rounded-lg shadow hover:shadow-md disabled:opacity-70 disabled:cursor-not-allowed transition text-sm"
                >
                  {isLoading ? 'Updating...' : 'Update Group'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
};

export default GroupManagement;