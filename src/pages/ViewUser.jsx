import React, { useState, useEffect, useMemo } from 'react';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { listUsers, toggleUserStatus } from '../api';
import EditUserDialog from './EditUserDialog';
import UpdatePasswordDialog from './UpdatePasswordDialog';
import { format, parseISO } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiFilter, FiDownload, FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiCalendar, FiUser, FiHash, FiAtSign, FiSearch, FiUserCheck, FiActivity, FiBriefcase } from 'react-icons/fi';
import { Edit, VpnKey, ToggleOn, ToggleOff, Visibility } from '@mui/icons-material';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar, Alert, Tooltip, useTheme } from '@mui/material';

const ViewUser = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [filters, setFilters] = useState({
    name: '',
    personnelId: '',
    username: '',
    email: '',
    role: '',
    department: '',
    status: '',
    startDate: '',
    endDate: ''
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(100);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [showExportPrompt, setShowExportPrompt] = useState(false);
  const [toggleDialogOpen, setToggleDialogOpen] = useState(false);
  const [userToToggle, setUserToToggle] = useState(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

  // === Fetch Department from localStorage (matching Dashboard logic) ===
  const storedUser = localStorage.getItem("user");
  const parsedUser = storedUser ? JSON.parse(storedUser) : null;
  const storedDepartment = parsedUser && parsedUser.department && parsedUser.department !== null ? parsedUser.department : null;
  const allowedDepartment = storedDepartment?.trim() || null;

  // === Dynamic Departments List ===
  const departments = useMemo(() => {
    if (allowedDepartment) {
      return [allowedDepartment];
    }
    return [...new Set(records.map(item => item.department))].filter(Boolean);
  }, [records, allowedDepartment]);

  // === Auto-set Department Filter ===
  useEffect(() => {
    if (allowedDepartment && filters.department === '') {
      setFilters(prev => ({ ...prev, department: allowedDepartment }));
    }
  }, [allowedDepartment, filters.department]);

  // === Get Unique Roles ===
  const roles = useMemo(() => [...new Set(records.map(item => item.role))].filter(Boolean), [records]);
  const statuses = ['Active', 'Inactive'];

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        setLoading(true);
        const response = await listUsers('', 1, 1000);
        if (process.env.NODE_ENV === 'development') {
          console.log("Fetched Users:", response.body.data);
        }

        if (response.success) {
          const recordsArray = response.body.data && Array.isArray(response.body.data) ? response.body.data : [];
          setRecords(recordsArray);
          setFilteredRecords(recordsArray);
        } else {
          console.error("API Error:", response.message || 'Failed to fetch users');
          setError(response.message || 'Failed to fetch users');
          setFilteredRecords([]);
        }
      } catch (err) {
        console.error("Fetch Error:", err.message);
        setError('Failed to fetch users');
        setFilteredRecords([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRecords();
  }, []);

  useEffect(() => {
    const applyFilters = () => {
      let filtered = Array.isArray(records) ? records : [];

      // === Always Filter by Allowed Department ===
      if (allowedDepartment) {
        filtered = filtered.filter(record => record.department === allowedDepartment);
      }

      if (filters.name) {
        filtered = filtered.filter(record =>
          record.name?.toLowerCase().includes(filters.name.toLowerCase())
        );
      }

      if (filters.personnelId) {
        filtered = filtered.filter(record =>
          record.personnel_id?.includes(filters.personnelId)
        );
      }

      if (filters.username) {
        filtered = filtered.filter(record =>
          record.username?.toLowerCase().includes(filters.username.toLowerCase())
        );
      }

      if (filters.email) {
        filtered = filtered.filter(record =>
          record.email?.toLowerCase().includes(filters.email.toLowerCase())
        );
      }

      if (filters.role) {
        filtered = filtered.filter(record =>
          record.role === filters.role
        );
      }

      // === Manual Department Filter Only if Not Restricted ===
      if (!allowedDepartment && filters.department) {
        filtered = filtered.filter(record =>
          record.department === filters.department
        );
      }

      if (filters.status) {
        filtered = filtered.filter(record =>
          (record.status ? 'Active' : 'Inactive') === filters.status
        );
      }

      if (filters.startDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.created_at) >= parseISO(filters.startDate);
          } catch {
            return false;
          }
        });
      }

      if (filters.endDate) {
        filtered = filtered.filter(record => {
          try {
            return parseISO(record.created_at) <= parseISO(filters.endDate);
          } catch {
            return false;
          }
        });
      }

      setFilteredRecords(filtered);
      setCurrentPage(1);
    };

    applyFilters();
  }, [filters, records, allowedDepartment]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const resetFilter = (filterName) => {
    setFilters(prev => ({ ...prev, [filterName]: '' }));
  };

  const clearFilters = () => {
    setFilters({
      name: '',
      personnelId: '',
      username: '',
      email: '',
      role: '',
      department: allowedDepartment || '',
      status: '',
      startDate: '',
      endDate: ''
    });
  };

  const handleSearch = () => {
    // Filters are applied automatically via useEffect
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const toggleRowExpansion = (id) => {
    const newExpandedRows = new Set(expandedRows);
    if (newExpandedRows.has(id)) {
      newExpandedRows.delete(id);
    } else {
      newExpandedRows.add(id);
    }
    setExpandedRows(newExpandedRows);
  };

  // Pagination logic
  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentRecords = filteredRecords.slice(indexOfFirstRecord, indexOfLastRecord);
  const totalPages = Math.ceil(filteredRecords.length / recordsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  const csvHeaders = [
    { label: 'S.No', key: 'sno', transform: (_, index) => indexOfFirstRecord + index + 1 },
    { label: 'Personnel ID', key: 'personnel_id' },
    { label: 'Name', key: 'name' },
    { label: 'Username', key: 'username' },
    { label: 'Email', key: 'email' },
    { label: 'Role', key: 'role' },
    { label: 'Department', key: 'department' },
    { label: 'Reporting Manager', key: 'reporting_manager_name' },
    { label: 'Status', key: 'status', transform: (value) => value ? 'Active' : 'Inactive' },
    { label: 'Created At', key: 'created_at', transform: (value) => format(parseISO(value), 'MMM dd, yyyy HH:mm') },
    { label: 'Updated At', key: 'updated_at', transform: (value) => format(parseISO(value), 'MMM dd, yyyy HH:mm') },
    { label: 'Branch', key: 'branch' },
    { label: 'Business Unit', key: 'business_unit' },
    { label: 'Company Name', key: 'company_name' },
    { label: 'Date of Birth', key: 'date_of_birth', transform: (value) => format(parseISO(value), 'MMM dd, yyyy') },
    { label: 'Date of Joining', key: 'date_of_joining', transform: (value) => format(parseISO(value), 'MMM dd, yyyy') },
    { label: 'Mobile Number', key: 'mobile_number' },
    { label: 'Employee Branch State', key: 'employee_branch_state' },
    { label: 'Employee Level', key: 'employee_level' },
    { label: 'Employment Status', key: 'employment_status' },
    { label: 'Gender', key: 'gender' },
    { label: 'Reporting Manager Email', key: 'reporting_manager_email' },
    { label: 'Reporting Manager Employee ID', key: 'reporting_manager_employee_id' },
    { label: 'Sub Branch', key: 'sub_branch' },
    { label: 'Sub Department', key: 'sub_department' }
  ];

  const inactiveRecords = filteredRecords.filter(record => !record.status);

  const handleExportClick = () => {
    setShowExportPrompt(true);
  };

  const handleExportSelection = (type) => {
    setShowExportPrompt(false);
    if (type === 'all') {
      document.getElementById('export-all-csv').click();
    } else if (type === 'inactive') {
      document.getElementById('export-inactive-csv').click();
    }
  };

  const handleToggleStatusClick = (user) => {
    setUserToToggle(user);
    setToggleDialogOpen(true);
  };

  const handleToggleStatusConfirm = async () => {
    if (!userToToggle) return;

    try {
      const response = await toggleUserStatus(userToToggle.personnel_id);
      if (response.success) {
        setSnackbar({
          open: true,
          message: `User ${userToToggle.name} has been ${userToToggle.status ? 'deactivated' : 'activated'}`,
          severity: 'success',
        });
        const newStatus = !userToToggle.status;
        setRecords(records.map(user =>
          user.personnel_id === userToToggle.personnel_id
            ? { ...user, status: newStatus }
            : user
        ));
      } else {
        setSnackbar({
          open: true,
          message: response.message || 'Failed to toggle user status',
          severity: 'error',
        });
      }
    } catch (err) {
      setSnackbar({
        open: true,
        message: `An error occurred while toggling the user status: ${err.message}`,
        severity: 'error',
      });
    } finally {
      setToggleDialogOpen(false);
      setUserToToggle(null);
    }
  };

  const handleEditClick = (user) => {
    setSelectedUser(user);
    setEditDialogOpen(true);
  };

  const handlePasswordClick = (user) => {
    setSelectedUser(user);
    setPasswordDialogOpen(true);
  };

  const handleUserUpdated = () => {
    setSnackbar({
      open: true,
      message: 'User updated successfully',
      severity: 'success',
    });
    const fetchRecords = async () => {
      try {
        const response = await listUsers('', 1, 1000);
        if (response.success) {
          setRecords(response.body.data || []);
        }
      } catch (err) {
        console.error("Refetch Error:", err.message);
      }
    };
    fetchRecords();
    setEditDialogOpen(false);
    setSelectedUser(null);
  };

  const handlePasswordUpdated = () => {
    setSnackbar({
      open: true,
      message: 'Password updated successfully',
      severity: 'success',
    });
    setPasswordDialogOpen(false);
    setSelectedUser(null);
  };

  const handleSnackbarClose = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const theme = useTheme();

  const formatDateTime = (dateString) => {
    try {
      return format(parseISO(dateString), 'MMM dd, yyyy HH:mm');
    } catch (err) {
      return 'N/A';
    }
  };

  const formatDate = (dateString) => {
    try {
      return format(parseISO(dateString), 'MMM dd, yyyy');
    } catch (err) {
      return 'N/A';
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <div className={`fixed inset-y-0 left-0 w-56 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 transition-transform duration-300 ease-in-out z-30 bg-gray-100 shadow-md`}>
        <Sidebar />
      </div>
      <div className={`flex-1 w-full flex flex-col transition-all duration-300 ${isSidebarOpen ? 'md:ml-20' : 'md:ml-0'}`}>
        <Navbar toggleSidebar={toggleSidebar} />
        <div className="p-3 sm:p-4 md:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 mt-16">
            <h1 className="text-lg md:text-xl font-bold text-gray-800 mb-3 md:mb-0">
              User Management{allowedDepartment && ` - ${allowedDepartment}`}
            </h1>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <select 
                  value={recordsPerPage}
                  onChange={(e) => setRecordsPerPage(parseInt(e.target.value))}
                  className="py-1 pl-2 pr-8 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="50">50 per page</option>
                  <option value="100">100 per page</option>
                  <option value="250">250 per page</option>
                  <option value="500">500 per page</option>
                </select>
              </div>
              <button
                onClick={handleExportClick}
                disabled={filteredRecords.length === 0}
                className={`flex items-center px-2 py-1 rounded-md text-xs transition-colors z-10 ${
                  filteredRecords.length === 0
                    ? 'bg-gray-400 text-white cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                <FiDownload className="mr-1 w-3 h-3" /> Export CSV
              </button>
              <CSVLink
                id="export-all-csv"
                data={filteredRecords}
                headers={csvHeaders}
                filename="users_all.csv"
                className="hidden"
              />
              <CSVLink
                id="export-inactive-csv"
                data={inactiveRecords}
                headers={csvHeaders}
                filename="users_inactive.csv"
                className="hidden"
              />
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center bg-white text-gray-700 px-2 py-1 rounded-md border border-gray-300 hover:bg-gray-50 transition-colors text-xs"
              >
                <FiFilter className="mr-1 w-3 h-3" /> {showFilters ? 'Hide Filters' : 'Show Filters'}
                {showFilters ? <FiChevronUp className="ml-1 w-3 h-3" /> : <FiChevronDown className="ml-1 w-3 h-3" />}
              </button>
            </div>
          </div>

          {showExportPrompt && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-4 rounded-md shadow-lg max-w-sm w-full">
                <h2 className="text-base font-semibold mb-3">Select Export Option</h2>
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleExportSelection('all')}
                    className={`flex-1 flex px-2 py-1 rounded-md text-xs ${
                      filteredRecords.length === 0
                        ? 'bg-gray-400 text-white cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                    disabled={filteredRecords.length === 0}
                  >
                    Export All Users
                  </button>
                  <button
                    onClick={() => handleExportSelection('inactive')}
                    className={`flex-1 flex px-2 py-1 rounded-md text-xs ${
                      inactiveRecords.length === 0
                        ? 'bg-gray-400 text-white cursor-not-allowed'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    }`}
                    disabled={inactiveRecords.length === 0}
                  >
                    Export Inactive Only
                  </button>
                </div>
                <button
                  onClick={() => setShowExportPrompt(false)}
                  className="mt-3 w-full px-2 py-1 rounded-md text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {showFilters && (
            <div className="mb-4 p-3 bg-white rounded-md shadow-sm border border-gray-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiUser className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="name"
                    placeholder="Filter by Name"
                    value={filters.name}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.name && (
                    <button
                      onClick={() => resetFilter('name')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiHash className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="personnelId"
                    placeholder="Filter by Personnel ID"
                    value={filters.personnelId}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.personnelId && (
                    <button
                      onClick={() => resetFilter('personnelId')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiUser className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="username"
                    placeholder="Filter by Username"
                    value={filters.username}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.username && (
                    <button
                      onClick={() => resetFilter('username')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiAtSign className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="text"
                    name="email"
                    placeholder="Filter by Email"
                    value={filters.email}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.email && (
                    <button
                      onClick={() => resetFilter('email')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiUserCheck className="text-gray-400 w-3 h-3" />
                  </div>
                  <select
                    name="role"
                    value={filters.role}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Roles</option>
                    {roles.map(role => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiBriefcase className="text-gray-400 w-3 h-3" />
                  </div>
                  <select
                    name="department"
                    value={filters.department}
                    onChange={handleFilterChange}
                    disabled={!!allowedDepartment}
                    className={`pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs ${allowedDepartment ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  >
                    <option value="">{allowedDepartment || 'All Departments'}</option>
                    {allowedDepartment ? null : departments.map(department => (
                      <option key={department} value={department}>{department}</option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiActivity className="text-gray-400 w-3 h-3" />
                  </div>
                  <select
                    name="status"
                    value={filters.status}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  >
                    <option value="">All Statuses</option>
                    {statuses.map(status => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiCalendar className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="date"
                    name="startDate"
                    value={filters.startDate}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.startDate && (
                    <button
                      onClick={() => resetFilter('startDate')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                    <FiCalendar className="text-gray-400 w-3 h-3" />
                  </div>
                  <input
                    type="date"
                    name="endDate"
                    value={filters.endDate}
                    onChange={handleFilterChange}
                    className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                  />
                  {filters.endDate && (
                    <button
                      onClick={() => resetFilter('endDate')}
                      className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <span className="text-xs">✕</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-3 flex justify-end space-x-2">
                <button
                  onClick={handleSearch}
                  className="flex items-center bg-blue-600 text-white px-2 py-1 rounded-md hover:bg-blue-700 transition-colors text-xs"
                >
                  <FiSearch className="mr-1 w-3 h-3" /> Search
                </button>
                <button
                  onClick={clearFilters}
                  className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Total Users</p>
              <p className="text-base font-semibold">{filteredRecords.length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Inactive Users</p>
              <p className="text-base font-semibold text-red-600">{inactiveRecords.length}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Current Page</p>
              <p className="text-base font-semibold">{currentPage} of {totalPages}</p>
            </div>
            <div className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
              <p className="text-xs text-gray-500">Users Per Page</p>
              <p className="text-base font-semibold">{recordsPerPage}</p>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">Loading users...</p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-red-500 text-sm">{error}</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="bg-white rounded-md shadow-sm p-6 text-center">
              <p className="text-gray-600 text-sm">No users found</p>
              {Object.values(filters).some(value => value) && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-blue-600 hover:text-blue-800 text-xs"
                >
                  Clear filters to see all users
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-md shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto max-h-[500px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      <th className="px-3 py-2">S.No</th>
                      <th className="px-3 py-2">Personnel</th>
                      <th className="px-3 py-2">Username</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Role</th>
                      <th className="px-3 py-2">Department</th>
                      <th className="px-3 py-2">Reporting Manager</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRecords.map((record, index) => (
                      <React.Fragment key={record.personnel_id}>
                        <tr className={`hover:bg-gray-50`}>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">
                            {indexOfFirstRecord + index + 1}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-7 w-7 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-800 font-medium text-xs">
                                  {record.name?.split(' ')?.[0]?.charAt(0) || ''}{record.name?.split(' ')?.[1]?.charAt(0) || ''}
                                </span>
                              </div>
                              <div className="ml-2">
                                <div className="text-xs font-medium text-gray-900">{record.name}</div>
                                <div className="text-xs text-gray-500">ID: {record.personnel_id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{record.username}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{record.email || 'N/A'}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{record.role}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{record.department || 'N/A'}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{record.reporting_manager_name || 'N/A'}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${record.status ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                              {record.status ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-xs font-medium">
                            <div className="flex space-x-2">
                              <Tooltip title="Edit User">
                                <button onClick={() => handleEditClick(record)} className="text-blue-600 hover:text-blue-900">
                                  <Edit className="h-4 w-4" />
                                </button>
                              </Tooltip>
                              <Tooltip title="Update Password">
                                <button onClick={() => handlePasswordClick(record)} className="text-yellow-600 hover:text-yellow-900">
                                  <VpnKey className="h-4 w-4" />
                                </button>
                              </Tooltip>
                              <Tooltip title={record.status ? 'Deactivate User' : 'Activate User'}>
                                <button onClick={() => handleToggleStatusClick(record)} className={record.status ? 'text-red-600 hover:text-red-900' : 'text-green-600 hover:text-green-900'}>
                                  {record.status ? <ToggleOff className="h-4 w-4" /> : <ToggleOn className="h-4 w-4" />}
                                </button>
                              </Tooltip>
                              <Tooltip title="View Details">
                                <button onClick={() => toggleRowExpansion(record.personnel_id)} className="text-indigo-600 hover:text-indigo-900">
                                  <Visibility className="h-4 w-4" />
                                </button>
                              </Tooltip>
                            </div>
                          </td>
                        </tr>
                        {expandedRows.has(record.personnel_id) && (
                          <tr>
                            <td colSpan="9" className="px-3 py-3 bg-gray-50">
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                                <div>
                                  <span className="font-medium">Created:</span> {formatDateTime(record.created_at)}
                                </div>
                                <div>
                                  <span className="font-medium">Updated:</span> {formatDateTime(record.updated_at)}
                                </div>
                                <div>
                                  <span className="font-medium">Branch:</span> {record.branch || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Department:</span> {record.department || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Designation:</span> {record.designation || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Date of Birth:</span> {formatDate(record.date_of_birth)}
                                </div>
                                <div>
                                  <span className="font-medium">Date of Joining:</span> {formatDate(record.date_of_joining)}
                                </div>
                                <div>
                                  <span className="font-medium">Gender:</span> {record.gender || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Mobile Number:</span> {record.mobile_number || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Employee Level:</span> {record.employee_level || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Employment Status:</span> {record.employment_status || 'N/A'}
                                </div>
                                <div>
                                  <span className="font-medium">Reporting Manager:</span> {record.reporting_manager_name || 'N/A'}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white px-3 py-2 flex items-center justify-between border-t border-gray-200 sm:px-4">
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-gray-700">
                      Showing <span className="font-medium">{indexOfFirstRecord + 1}</span> to{' '}
                      <span className="font-medium">
                        {indexOfLastRecord > filteredRecords.length ? filteredRecords.length : indexOfLastRecord}
                      </span> of{' '}
                      <span className="font-medium">{filteredRecords.length}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={() => paginate(currentPage > 1 ? currentPage - 1 : 1)}
                        disabled={currentPage === 1}
                        className={`relative inline-flex items-center px-2 py-1 rounded-l-md border border-gray-300 bg-white text-xs font-medium ${
                          currentPage === 1 ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <span className="sr-only">Previous</span>
                        <FiChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page => 
                          page === 1 || 
                          page === totalPages || 
                          (page >= currentPage - 1 && page <= currentPage + 1)
                        )
                        .map((pageNumber, index, array) => {
                          const showEllipsis = index > 0 && pageNumber - array[index - 1] > 1;
                          return (
                            <React.Fragment key={pageNumber}>
                              {showEllipsis && (
                                <span className="relative inline-flex items-center px-2 py-1 border border-gray-300 bg-white text-xs font-medium text-gray-700">
                                  ...
                                </span>
                              )}
                              <button
                                onClick={() => paginate(pageNumber)}
                                className={`relative inline-flex items-center px-2 py-1 border text-xs font-medium ${
                                  currentPage === pageNumber
                                    ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                    : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                                }`}
                              >
                                {pageNumber}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      <button
                        onClick={() => paginate(currentPage < totalPages ? currentPage + 1 : totalPages)}
                        disabled={currentPage === totalPages}
                        className={`relative inline-flex items-center px-2 py-1 rounded-r-md border border-gray-300 bg-white text-xs font-medium ${
                          currentPage === totalPages ? 'text-gray-300' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <span className="sr-only">Next</span>
                        <FiChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            </div>
          )}

          <Dialog
            open={toggleDialogOpen}
            onClose={() => setToggleDialogOpen(false)}
            fullWidth
            maxWidth="xs"
          >
            <DialogTitle>Confirm Status Change</DialogTitle>
            <DialogContent>
              {userToToggle && (
                `Are you sure you want to ${userToToggle.status ? 'deactivate' : 'activate'} user ${userToToggle.name} (${userToToggle.personnel_id})?`
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setToggleDialogOpen(false)} variant="outlined">
                Cancel
              </Button>
              <Button
                onClick={handleToggleStatusConfirm}
                color={userToToggle?.status ? 'error' : 'success'}
                variant="contained"
              >
                {userToToggle?.status ? 'Deactivate' : 'Activate'}
              </Button>
            </DialogActions>
          </Dialog>

          {selectedUser && (
            <EditUserDialog
              open={editDialogOpen}
              onClose={() => setEditDialogOpen(false)}
              user={selectedUser}
              onUserUpdated={handleUserUpdated}
            />
          )}

          {selectedUser && (
            <UpdatePasswordDialog
              open={passwordDialogOpen}
              onClose={() => setPasswordDialogOpen(false)}
              user={selectedUser}
              onPasswordUpdated={handlePasswordUpdated}
            />
          )}

          <Snackbar
            open={snackbar.open}
            autoHideDuration={6000}
            onClose={handleSnackbarClose}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          >
            <Alert
              onClose={handleSnackbarClose}
              severity={snackbar.severity}
              sx={{ width: '100%' }}
            >
              {snackbar.message}
            </Alert>
          </Snackbar>
        </div>
      </div>
    </div>
  );
};

export default ViewUser;