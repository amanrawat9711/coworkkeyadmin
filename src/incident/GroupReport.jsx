import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';
import { 
  getAllGroups, 
  viewGroupDetails, 
  assignUserToGroup, 
  removeUserFromGroup, 
  listUsers 
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const GroupReport = () => {
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [groupDetails, setGroupDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [groupSearchTerm, setGroupSearchTerm] = useState('');
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('assigned');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  
  const navigate = useNavigate();

  const fetchGroups = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await getAllGroups();
      const groupsData = response?.body?.data || [];
      const validGroups = groupsData.filter(group => {
        if (!group.id || isNaN(parseInt(group.id))) {
          console.warn(`Invalid ID for group: ${JSON.stringify(group)}`);
          return false;
        }
        return true;
      });
      setGroups(validGroups);
      setError(null);
    } catch (err) {
      console.error('Error fetching groups:', err);
      setError('Failed to load groups. Please try again later.');
      setGroups([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups, refreshTrigger]);

  const handleGroupClick = async (groupId) => {
    if (!groupId || isNaN(parseInt(groupId))) {
      console.warn(`Invalid group ID: ${groupId}`);
      setError('Invalid group ID');
      return;
    }
    if (selectedGroupId === groupId) {
      setSelectedGroupId(null);
      setGroupDetails(null);
      setMemberSearchTerm('');
      return;
    }
    
    setIsLoading(true);
    try {
      const [groupResponse, usersResponse] = await Promise.all([
        viewGroupDetails(groupId),
        listUsers(),
      ]);
      
      const groupData = groupResponse?.body?.data || {};
      const allUsers = usersResponse?.body?.data || [];
      
      const unassignedUsers = allUsers.filter(
        (user) => !groupData.users?.some((u) => u.personnel_id === user.personnel_id)
      );
      
      const updatedGroupDetails = {
        ...groupData,
        users: groupData.users || [],
        unassignedUsers,
      };
      
      setGroupDetails(updatedGroupDetails);
      setSelectedGroupId(groupId);
      setActiveTab('assigned');
      setUserSearchTerm('');
      setMemberSearchTerm('');
      setError(null);
    } catch (err) {
      console.error('Error fetching group details or users:', err);
      setError('Failed to load group details or users. Please try again.');
      setGroupDetails(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssignUser = async (groupId, userId) => {
    if (!groupId || !userId) {
      console.warn(`Invalid group ID (${groupId}) or user ID (${userId})`);
      Swal.fire({
        title: 'Error',
        text: 'Invalid group or user ID',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return;
    }
    setIsLoading(true);
    try {
      const user = groupDetails.unassignedUsers.find(u => u.personnel_id === userId);
      if (!user) {
        throw new Error('User not found in unassigned users');
      }

      const payload = {
        group_id: groupId,
        personnel_id: userId,
        name: user.name,
        username: user.username
      };
      const result = await assignUserToGroup(groupId, payload);
      
      if (result.success) {
        Swal.fire({
          title: 'Success',
          text: `User ${user.name || user.username} assigned successfully!`,
          icon: 'success',
          timer: 1000,
          showConfirmButton: false,
          customClass: {
            popup: 'swal2-custom-popup',
            title: 'swal2-custom-title',
            content: 'swal2-custom-content',
          },
        });
        // Trigger refresh of groups and details
        setRefreshTrigger(prev => prev + 1);
        // Re-fetch group details
        handleGroupClick(groupId);
      } else {
        Swal.fire({
          title: 'Error',
          text: result.message || 'Unable to assign user',
          icon: 'error',
          timer: 1500,
          showConfirmButton: false,
          customClass: {
            popup: 'swal2-custom-popup',
            title: 'swal2-custom-title',
            content: 'swal2-custom-content',
          },
        });
      }
    } catch (err) {
      console.error('Error assigning user:', err);
      Swal.fire({
        title: 'Error',
        text: 'Failed to connect to server or user not found',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveUser = async (groupId, userId) => {
    if (!groupId || !userId) {
      console.warn(`Invalid group ID (${groupId}) or user ID (${userId})`);
      Swal.fire({
        title: 'Error',
        text: 'Invalid group or user ID',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
      return;
    }
    setIsLoading(true);
    try {
      const result = await removeUserFromGroup(groupId, { personnel_id: userId });
      
      if (result.success) {
        Swal.fire({
          title: 'Success',
          text: 'User removed successfully!',
          icon: 'success',
          timer: 1000,
          showConfirmButton: false,
          customClass: {
            popup: 'swal2-custom-popup',
            title: 'swal2-custom-title',
            content: 'swal2-custom-content',
          },
        });
        // Trigger refresh of groups and details
        setRefreshTrigger(prev => prev + 1);
        // Re-fetch group details
        handleGroupClick(groupId);
      } else {
        Swal.fire({
          title: 'Error',
          text: result.message || 'Unable to remove user',
          icon: 'error',
          timer: 1500,
          showConfirmButton: false,
          customClass: {
            popup: 'swal2-custom-popup',
            title: 'swal2-custom-title',
            content: 'swal2-custom-content',
          },
        });
      }
    } catch (err) {
      console.error('Error removing user:', err);
      Swal.fire({
        title: 'Error',
        text: 'Failed to connect to server',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: {
          popup: 'swal2-custom-popup',
          title: 'swal2-custom-title',
          content: 'swal2-custom-content',
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredGroups = groups.filter(group =>
    group.name.toLowerCase().includes(groupSearchTerm.toLowerCase()) ||
    group.description.toLowerCase().includes(groupSearchTerm.toLowerCase())
  );

  const filteredUnassignedUsers = groupDetails?.unassignedUsers?.filter(user =>
    user.name?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    user.username?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    user.department?.toLowerCase().includes(userSearchTerm.toLowerCase())
  ) || [];

  const filteredMembers = groupDetails?.users?.filter(user =>
    user.user_name?.toLowerCase().includes(memberSearchTerm.toLowerCase()) ||
    user.username?.toLowerCase().includes(memberSearchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(memberSearchTerm.toLowerCase())
  ) || [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 transition-colors duration-300 pt-12">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'pl-12' : 'pl-48'} pt-10 px-3`}>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="max-w-5xl mx-auto bg-white dark:bg-gray-900 rounded-lg shadow-sm border border-orange-200 dark:border-orange-900 p-3"
        >
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center">
              <svg className="w-4 h-4 mr-1.5 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-6m3 6v-2m-6 0h6m-9 4h12" />
              </svg>
              Group Management Report
            </h2>
            <div className="bg-orange-100 dark:bg-orange-900/50 px-2 py-0.5 rounded-md">
              <p className="text-xs font-medium text-orange-700 dark:text-orange-300">
                Total Groups: <span className="text-orange-900 dark:text-orange-100 font-bold">{groups.length}</span>
              </p>
            </div>
          </div>

          <div className="mb-3 text-xs text-gray-600 dark:text-gray-400">
            Organize and manage team groups efficiently
          </div>

          <div className="mb-4">
            <div className="relative w-full max-w-md">
              <svg className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
              </svg>
              <input
                type="text"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-orange-300 dark:border-orange-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-all duration-300"
                placeholder="Search groups by name or description..."
                value={groupSearchTerm}
                onChange={(e) => setGroupSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="mb-3 bg-red-50 dark:bg-red-900/30 border-l-3 border-red-500 p-2 rounded-md">
              <div className="flex items-center">
                <svg className="h-3.5 w-3.5 text-red-500 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
              </div>
            </div>
          )}

          {isLoading && !groupDetails && (
            <div className="flex justify-center items-center py-4">
              <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-orange-600 dark:border-orange-400"></div>
            </div>
          )}

          {!isLoading && (
            <div className="bg-white dark:bg-gray-800 rounded-md shadow-sm overflow-hidden">
              {filteredGroups.length === 0 ? (
                <div className="p-4 text-center">
                  <svg className="mx-auto h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="mt-1 text-sm font-medium text-gray-900 dark:text-gray-100">No groups found</h3>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {groupSearchTerm ? 'Try a different search term' : 'No groups have been created'}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredGroups.map((group, index) => (
                    <li key={group.id || index} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-200">
                      <div 
                        className="px-3 py-2 cursor-pointer"
                        onClick={() => handleGroupClick(group.id)}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center">
                                <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 truncate">
                                  {group.name}
                                </p>
                                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 dark:bg-orange-900/50 text-orange-800 dark:text-orange-300">
                                  {group.user_count || 0} members
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                                {group.description || 'No description available'}
                              </p>
                            </div>
                          </div>
                          <div className="ml-2 flex-shrink-0 flex items-center">
                            <span className={`px-1.5 py-0.5 inline-flex text-xs font-medium rounded-full 
                              ${group.status === 'active' ? 'bg-orange-100 dark:bg-orange-900/50 text-orange-800 dark:text-orange-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-400'}`}>
                              {group.status}
                            </span>
                            <svg
                              className={`ml-1 h-3.5 w-3.5 text-gray-400 dark:text-gray-500 transform transition-transform duration-300 
                                ${selectedGroupId === group.id ? 'rotate-180' : ''}`}
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </div>
                        </div>
                      </div>

                      <AnimatePresence>
                        {selectedGroupId === group.id && groupDetails && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.3, ease: 'easeInOut' }}
                            className="overflow-hidden bg-gray-50 dark:bg-gray-800 p-3"
                          >
                            <div className="max-w-3xl mx-auto">
                              <div className="mb-3">
                                <nav className="flex space-x-3 border-b border-gray-200 dark:border-gray-700">
                                  <button
                                    onClick={() => setActiveTab('assigned')}
                                    className={`pb-1.5 px-3 text-xs font-medium 
                                      ${activeTab === 'assigned' 
                                        ? 'border-b-2 border-orange-600 text-orange-600 dark:text-orange-400' 
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                  >
                                    Members ({groupDetails.users.length})
                                  </button>
                                  <button
                                    onClick={() => setActiveTab('unassigned')}
                                    className={`pb-1.5 px-3 text-xs font-medium 
                                      ${activeTab === 'unassigned' 
                                        ? 'border-b-2 border-orange-600 text-orange-600 dark:text-orange-400' 
                                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                  >
                                    Available Users ({groupDetails.unassignedUsers.length})
                                  </button>
                                </nav>
                              </div>

                              {(activeTab === 'assigned' || activeTab === 'unassigned') && (
                                <div className="mb-3">
                                  <div className="relative w-full max-w-md">
                                    <svg className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                                    </svg>
                                    <input
                                      type="text"
                                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-orange-300 dark:border-orange-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-all duration-300"
                                      placeholder={activeTab === 'assigned' ? 'Search members...' : 'Search available users...'}
                                      value={activeTab === 'assigned' ? memberSearchTerm : userSearchTerm}
                                      onChange={(e) => activeTab === 'assigned' ? setMemberSearchTerm(e.target.value) : setUserSearchTerm(e.target.value)}
                                    />
                                  </div>
                                </div>
                              )}

                              <div className="bg-white dark:bg-gray-800 rounded-md shadow-sm max-h-56 overflow-y-auto">
                                <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                                  {activeTab === 'assigned' ? (
                                    filteredMembers.length > 0 ? (
                                      filteredMembers.map((user) => (
                                        <li key={user.personnel_id} className="px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center min-w-0">
                                              <div className="min-w-0 flex-1">
                                                <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
                                                  {user.user_name || user.name}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                                  {user.username || user.email || 'No username/email'}
                                                </p>
                                              </div>
                                            </div>
                                            <motion.button
                                              whileHover={{ scale: 1.03 }}
                                              whileTap={{ scale: 0.97 }}
                                              onClick={() => handleRemoveUser(group.id, user.personnel_id)}
                                              className="ml-2 inline-flex items-center px-2 py-0.5 border border-transparent text-xs font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-red-500 disabled:bg-red-400 transition-colors duration-300"
                                              disabled={isLoading}
                                            >
                                              Remove
                                            </motion.button>
                                          </div>
                                        </li>
                                      ))
                                    ) : (
                                      <li className="px-3 py-3 text-center text-xs text-gray-500 dark:text-gray-400">
                                        {memberSearchTerm ? 'No members match your search' : 'No members assigned'}
                                      </li>
                                    )
                                  ) : (
                                    filteredUnassignedUsers.length > 0 ? (
                                      filteredUnassignedUsers.map((user) => (
                                        <li key={user.personnel_id} className="px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center min-w-0">
                                              <div className="min-w-0 flex-1">
                                                <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
                                                  {user.user_name || user.name}
                                                </p>
                                                <div className="flex items-center space-x-1">
                                                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                                    {user.username || user.email || 'No username/email'}
                                                  </p>
                                                  {user.department && (
                                                    <span className="inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-gray-600 text-gray-800 dark:text-gray-200">
                                                      {user.department}
                                                    </span>
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                            <motion.button
                                              whileHover={{ scale: 1.03 }}
                                              whileTap={{ scale: 0.97 }}
                                              onClick={() => handleAssignUser(group.id, user.personnel_id)}
                                              className="ml-2 inline-flex items-center px-2 py-0.5 border border-transparent text-xs font-medium rounded-md text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-1 focus:ring-offset-1 focus:ring-orange-500 disabled:bg-orange-400 transition-colors duration-300"
                                              disabled={isLoading}
                                            >
                                              Assign
                                            </motion.button>
                                          </div>
                                        </li>
                                      ))
                                    ) : (
                                      <li className="px-3 py-3 text-center text-xs text-gray-500 dark:text-gray-400">
                                        {userSearchTerm ? 'No users match your search' : 'No available users'}
                                      </li>
                                    )
                                  )}
                                </ul>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </motion.div>
      </div>
      <style jsx global>{`
        .swal2-custom-popup {
          border-radius: 6px;
          padding: 12px;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
          background: #ffffff;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .dark .swal2-custom-popup {
          background: #1f2937;
          color: #e5e7eb;
        }
        .swal2-custom-title {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 6px;
        }
        .dark .swal2-custom-title {
          color: #ffffff;
        }
        .swal2-custom-content {
          font-size: 0.75rem;
          color: #4b5563;
        }
        .dark .swal2-custom-content {
          color: #d1d5db;
        }
      `}</style>
    </div>
  );
};

export default GroupReport;