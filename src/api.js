export const BASE_URL = 'https://coworkkeys.algo2bot.com/api';
// Add a simple in-memory cache for GET requests to speed up repeated fetches
const apiCache = new Map();

// Generic API Call Function
export const apiCall = async (endpoint, method = 'GET', body = null, isFormData = false, skipAuth = false) => {
  const token = localStorage.getItem('token');

  const options = {
    method,
    headers: {
      Accept: 'application/json',
    },
  };

  // Add Authorization header only if token exists and not skipping auth
  if (token && !skipAuth) {
    options.headers.Authorization = `Bearer ${token}`;
  }

  // Add Content-Type only if not using FormData
  if (!isFormData && !(body instanceof FormData)) {
    options.headers['Content-Type'] = 'application/json';
  }

  if (body) {
    options.body = isFormData || body instanceof FormData ? body : JSON.stringify(body);
  }

  const fullUrl = `${BASE_URL}/${endpoint}`;

  // Cache optimization: For GET requests, check cache first
  if (method === 'GET') {
    const cachedResponse = apiCache.get(fullUrl);
    if (cachedResponse) {
      console.log(`Cache hit for ${fullUrl}`);
      return cachedResponse;
    }
  }

  try {
    const response = await fetch(fullUrl, options);

    if (!response.ok) {
      const errorText = await response.text();
      const error = new Error(`API Error ${response.status}: ${errorText}`);

      // Handle 401 errors globally, except for logout
      if (response.status === 401 && !endpoint.includes('logout')) {
        console.warn('Unauthorized request detected:', errorText);
        localStorage.removeItem('token');
        localStorage.clear(); // Clear all storage for safety
        window.location.href = '/';
      }

      throw error;
    }

    const contentType = response.headers.get('Content-Type');
    let result;
    if (contentType?.includes('application/json')) {
      const data = await response.json();
      result = { status: response.status, body: data, success: true };
    } else {
      const text = await response.text();
      result = { status: response.status, body: text, success: true };
    }

    // Cache optimization: Cache successful GET responses
    if (method === 'GET') {
      apiCache.set(fullUrl, result);
      console.log(`Cached response for ${fullUrl}`);
    }

    return result;
  } catch (err) {
    console.error('Fetch Error:', err);
    throw err;
  }
};

// Auth APIs
export const loginUser = (credentials) => apiCall('login', 'POST', credentials);

export const logoutUser = () => {
  const token = localStorage.getItem('token');

  if (!token) {
    throw new Error('No token found. User might not be logged in.');
  }

  return apiCall('logout', 'POST');
};

export const getUserDetails = () => apiCall('user', 'GET');

// Attendance APIs
export const getBreakTimes = (date, timePeriod, adminThreshold = 0, minBreakDuration = null) => {
  let url = `attendance/break-times?date=${date}&time_period=${timePeriod}`;
  if (adminThreshold !== null) {
    url += `&admin_threshold=${adminThreshold}`;
  }
  if (minBreakDuration !== null) {
    url += `&min_break_duration=${minBreakDuration}`;
  }
  return apiCall(url, 'GET');
};

export const uploadCsv = (file) => {
  const formData = new FormData();
  formData.append('csv_file', file);
  return apiCall('attendance/upload-csv', 'POST', formData, true);
};

export const getPaginatedEmployees = (page = 1, pageSize = 100, adminThreshold = null, minBreakDuration = null) => {
  let url = `employee-break-report/all?page=${page}&pageSize=${pageSize}`;
  if (adminThreshold !== null) {
    url += `&admin_threshold=${adminThreshold}`;
  }
  if (minBreakDuration !== null) {
    url += `&min_break_duration=${minBreakDuration}`;
  }
  return apiCall(url, 'GET');
};

// api.js
export const getEmployeeBreakReport = (
  personnelId,
  startDate,
  endDate,
  timePeriod = null,
  adminThreshold = null,
  department = null
) => {
  let query = `by-date-range-all?personnel_id=${personnelId}&from_date=${startDate}&to_date=${endDate}`;

  if (timePeriod !== null) {
    query += `&time_period=${timePeriod}`;
  }
  if (adminThreshold !== null) {
    query += `&admin_threshold=${adminThreshold}`;
  }
  if (department !== null) {
    query += `&department=${department}`;
  }

  return apiCall(query, 'GET');
};

export const getTrendGraphData = ({
  startDate,
  endDate,
  timePeriod,
  personnelId,
  adminThreshold,
  minBreakDuration,
  department, // new parameter
}) => {
  const params = new URLSearchParams();
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  if (timePeriod) params.append('time_period', timePeriod);
  if (personnelId) params.append('personnel_id', personnelId);
  if (adminThreshold) params.append('admin_threshold', adminThreshold);
  if (minBreakDuration) params.append('min_break_duration', minBreakDuration);
  if (department) params.append('department', department); // add department

  return apiCall(`attendance/trend-graph?${params.toString()}`, 'get');
};



export const searchCustomers = (name) =>
  apiCall(`customers/search?name=${encodeURIComponent(name)}`, 'GET');


export const createUser = (userData) => apiCall('users', 'POST', userData);

// List all users (admin-only)
export const listUsers = (search = '') =>
  apiCall(`users?search=${encodeURIComponent(search)}`, 'GET');

// Update user details
export const updateUser = (personnel_id, userData) =>
  apiCall(`users/${personnel_id}`, 'PUT', userData);

// Toggle user status
export const toggleUserStatus = (personnel_id) =>
  apiCall(`users/${personnel_id}/toggle-status`, 'PUT');

// View user details (admin-only)
export const viewUserDetails = (personnel_id) =>
  apiCall(`user/${personnel_id}`, 'GET');

// Update user password
export const updatePassword = (personnel_id, passwordData) =>
  apiCall(`user/${personnel_id}/password`, 'POST', passwordData);

// Reset user password (admin-only)
export const resetPassword = (personnel_id, passwordData) =>
  apiCall(`user/${personnel_id}/reset-password`, 'POST', passwordData);



export const getRecordsByDateRange = (selectedDate = null, timePeriod = 'week', adminThreshold = null) => {
  const params = new URLSearchParams();
  if (selectedDate) params.append('selected_date', selectedDate);
  if (timePeriod) params.append('time_period', timePeriod);
  if (adminThreshold !== null && adminThreshold !== undefined) {
    params.append('admin_threshold', parseInt(adminThreshold, 10));
  }

  return apiCall(`by-date-range?${params.toString()}`, 'get');
};


export const getRecordsByDateRangeAll = (
  fromDate,
  toDate,
  adminThreshold = null,
  minBreakDuration = null,
  department = null
) => {
  let url = `by-date-range-all?from_date=${fromDate}`;
  
  if (toDate) url += `&to_date=${toDate}`;
  if (adminThreshold !== null) url += `&admin_threshold=${adminThreshold}`;
  if (minBreakDuration !== null) url += `&min_break_duration=${minBreakDuration}`;
  if (department !== null && department.trim() !== '') url += `&department=${encodeURIComponent(department)}`;

  return apiCall(url, 'GET');
};


export const getDynamicRecords = (searchValue) => {
  let url = `dynamic-records`;

  if (searchValue) {
    url += `?search=${encodeURIComponent(searchValue)}`;
  }

  return apiCall(url, 'POST');
};


export const getEmployeeBreakAndExtraTime = (
  fromDate,
  toDate,
  personnelId = null,
  adminThreshold = null,
  minBreakDuration = null,
  department = null // New parameter
) => {
  let url = `attendance/break-extra-time?from_date=${fromDate}`;
  if (toDate) url += `&to_date=${toDate}`;
  if (personnelId !== null) url += `&personnel_id=${personnelId}`;
  if (adminThreshold !== null) url += `&admin_threshold=${adminThreshold}`;
  if (minBreakDuration !== null) url += `&min_break_duration=${minBreakDuration}`;
  if (department !== null && department !== '') url += `&department=${encodeURIComponent(department)}`; // Add department
  console.log('API URL:', url); // Log the URL
  return apiCall(url, 'GET').catch((error) => {
    console.error('Fetch Error:', error);
    throw new Error(
      `API Error ${error.response?.status || 'Unknown'}: ${error.response?.data?.message || error.message}`
    );
  });
};


// Attendance CRUD
export const getAllAttendance = () => apiCall('attendance');
export const getAttendanceById = (id) => apiCall(`attendance/${id}`);
export const createAttendance = (data) => apiCall('attendance', 'POST', data);
export const updateAttendance = (id, data) => apiCall(`attendance/${id}`, 'PUT', data);
export const deleteAttendance = (id) => apiCall(`attendance/${id}`, 'DELETE');

// Admin Threshold APIs
export const getAdminThreshold = async (startDate, endDate) => {
  const query = `admin-thresholds?start_date=${startDate}&end_date=${endDate}`;
  return apiCall(query, 'GET');
};



export const listAdminThresholds = () => apiCall('get-thresholds');
export const storeAdminThreshold = (data) => apiCall('admin-thresholds', 'POST', data);
export const updateAdminThreshold = (id, data) => apiCall(`admin-thresholds/${id}`, 'PUT', data);

//csv update details
export const getCsvUploadDetails = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiCall(`csv/uploads${query ? `?${query}` : ''}`, 'GET');
};

export const fetchCsvData = (csvFileName, params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiCall(`csv/data/${csvFileName}${query ? `?${query}` : ''}`, 'GET');
};

export const updateCsvData = (csvFileName, records) => {
  return apiCall(`csv/data/${csvFileName}`, 'PUT', { records });
};

// Create a new incident
export const createIncident = (data) => {
  return apiCall('incidents', 'POST', data);
};

// Get all incidents
// Add page parameter support
export const getAllIncidents = (page = 1) => {
  return apiCall(`incidents?page=${page}`, 'GET');  // Append ?page= to the URL
};

export const viewIncidentReportByUser = (userId, token) => {
  return apiCall(`incident-report/${userId}`, "GET", null, token);
};

// Assign an incident to a user
export const assignIncident = (incident_id, data) => {
  return apiCall(`incidents/${incident_id}/assign`, 'POST', data);
};

// GROUP MANAGEMENT APIs

// Create a new group
export const createGroup = (data) => {
  return apiCall('groups', 'POST', data);
};

// Get all groups
export const getAllGroups = () => {
  return apiCall('groups', 'GET');
};

// View specific group details by ID
export const viewGroupDetails = (groupId) => {
  return apiCall(`groups/${groupId}`, 'GET');
};

// Assign user(s) to a group
export const assignUserToGroup = (groupId, data) => {
  return apiCall(`groups/${groupId}/assign`, 'POST', data);
};

// Remove user(s) from a group
export const removeUserFromGroup = (groupId, data) => {
  return apiCall(`groups/${groupId}/remove`, 'POST', data);
};

// Toggle group status (active/inactive)
export const toggleGroupStatus = (groupId, data) => {
  return apiCall(`groups/${groupId}/status`, 'PUT', data);
};

// Update group info
export const updateGroup = (groupId, data) => {
  return apiCall(`groups/${groupId}`, 'PUT', data);
};

// api/incidentTypes.js

// import apiCall from './apiCall'; // adjust path if needed

export const getIncidentTypes = () => apiCall('incident-types', 'GET');

export const addIncidentType = (data) => apiCall('incident-types', 'POST', data);

export const updateIncidentType = (id, data) => apiCall(`incident-types/${id}`, 'PUT', data);

// Delete Incident Type
export const deleteIncidentType = (incidentTypeId) => {
  return apiCall(`incident-types/${incidentTypeId}`, 'DELETE');
}

// Reassign an incident type and update assignees
export const reassignIncidentType = (incidentId, data) =>
  apiCall(`incidents/${incidentId}/reassign-type`, 'POST', data);

// // Get incident report (optionally filtered by assigned_by)
// export const getIncidentReport = (assignedByUserId = null) => {
//   const url = assignedByUserId
//     ? `incidents/report?assigned_by=${assignedByUserId}`
//     : 'incidents/report';
//   return apiCall(url, 'GET');
// };

// Update status of an incident (with remark)
export const updateIncidentStatus = (incidentId, data) =>
  apiCall(`incidents/${incidentId}/status`, 'POST', data);

// Get remark report for an incident (optional status filter)
export const getRemarkReport = (incidentId, status = null) => {
  const url = status
    ? `incidents/${incidentId}/remarks?status=${status}`
    : `incidents/${incidentId}/remarks`;
  return apiCall(url, 'GET');
};

// Get average resolution time for all incidents
export const getAverageResolutionTime = () =>
  apiCall('incidents/resolution-time', 'GET');

// Get average resolution time for a specific incident
export const getIncidentResolutionTime = (incidentId) =>
  apiCall(`incidents/${incidentId}/resolution-time`, 'GET');

// Get incident task report for a user (optional)
export const getIncidentTaskReport = (userId = null) => {
  const url = userId
    ? `incidents/task-report/${userId}`
    : 'incidents/task-report';
  return apiCall(url, 'GET');
};
export const getCategories = () => apiCall('categories');

export const getCategory = (id) => apiCall(`categories/${id}`);

export const createCategory = (data) => apiCall('categories', 'POST', data);

export const updateCategory = (id, data) => apiCall(`categories/${id}`, 'PUT', data);

export const deleteCategory = (id) => apiCall(`categories/${id}`, 'DELETE');


// SUBCATEGORY MANAGEMENT APIs

// Get all subcategories
export const getSubCategories = () => apiCall('categories/subcategories', 'GET');

// Get a single subcategory
export const getSubCategory = (id) => apiCall(`categories/subcategories/${id}`, 'GET');

// Create a subcategory
export const createSubCategory = (data) => apiCall('categories/subcategories', 'POST', data);

// Update a subcategory
export const updateSubCategory = (id, data) => apiCall(`categories/subcategories/${id}`, 'PUT', data);

// Delete a subcategory
export const deleteSubCategory = (id) => apiCall(`categories/subcategories/${id}`, 'DELETE');


// Get all assets
export const getAssets = () => apiCall('assets');

// Get asset by ID
export const getAsset = (id) => apiCall(`assets/${id}`);

// Create asset
export const createAsset = (data) => apiCall('assets', 'POST', data);

// Update asset
export const updateAsset = (id, data) => apiCall(`assets/${id}`, 'PUT', data);

// Delete asset
export const deleteAsset = (id) => apiCall(`assets/${id}`, 'DELETE');

export const getQuantityByInventory = (inventoryId = null) => {
    let url = 'assets/quantity-by-inventory';

    // Optional: filter by specific inventory
    if (inventoryId) {
        url += `?inventory_id=${inventoryId}`;
    }

    return apiCall(url); // your existing wrapper that adds token, baseURL, etc.
};

// Fetch leads dashboard summary
export const getLeadsDashboardSummary = () => apiCall('leads/dashboard-summary', 'GET');


// Assign asset to a user
// export const assignAsset = (id, data) => apiCall(`assets/${id}/assign`, 'POST', data);

// Unassign asset from a user
export const unassignAsset = (id, data) => apiCall(`assets/${id}/unassign`, 'POST', data);

// 1. Fetch asset by itemCode (GET)
export const getAssetByItemCode = async (itemCode) => {
  return await apiCall(`assets/item-code/${itemCode}`, 'GET');
};

// 2. Assign asset by itemCode (POST)
export const assignAssetByItemCode = async (itemCode, payload) => {
  return await apiCall(`assets/assign/item-code/${itemCode}`, 'POST', payload);
};

// Create Inventory
export const createInventory = (data) =>
  apiCall('inventories', 'POST', data);

// Get All Inventories
export const getInventories = () =>
  apiCall('inventories', 'GET');

// Get Single Inventory by ID
export const getInventoryById = (id) =>
  apiCall(`inventories/${id}`, 'GET');

// Update Inventory
export const updateInventory = (id, data) =>
  apiCall(`inventories/${id}`, 'PUT', data);

// Delete Inventory
export const deleteInventory = (id) =>
  apiCall(`inventories/${id}`, 'DELETE');

// Generate Serial Numbers by Item Code
export const generateSerialNumbersByItemCode = (itemCode, data) =>
  apiCall(`assets/item-code/${itemCode}/generate-serial-numbers`, "POST", data);

export const fetchSerialNumberReport = () =>
  apiCall("serial-numbers/report", "GET");


// Create move order
export const createMoveOrder = (data) =>
  apiCall("move-orders", "POST", data);

// Get all move orders
export const getMoveOrders = () =>
  apiCall("move-orders", "GET");

// Get a specific move order
export const getMoveOrderById = (id) =>
  apiCall(`move-orders/${id}`, "GET");

// Update move order
export const updateMoveOrder = (id, data) =>
  apiCall(`move-orders/${id}`, "PUT", data);

// Delete move order
export const deleteMoveOrder = (id) =>
  apiCall(`move-orders/${id}`, "DELETE");

// Get inventories for move orders
// export const getInventories = () =>
//   apiCall("move-orders/inventories", "GET");

// Complete move order
export const completeMoveOrder = (id, data = {}) =>
  apiCall(`move-orders/${id}/complete`, "POST", data);

export const getIncidentsByUserId = (userId) => {
  return apiCall(`incidents/user?user_id=${userId}`, 'GET');
};

export const getAssignedAssetsReport = () => 
  apiCall('assigned-report', 'GET');
// api.js

export const getIncidentReportByPersonnelId = (personnelId, token) =>
  apiCall(`incident-report/${personnelId}`, 'GET', 
    { personnel_id: personnelId },   // raw body
  );

export const getIncidentReportByUserId = (user_id) =>
  apiCall('incidents/report', 'POST', { user_id })

// Incident Report API
export const getIncidentReport = () => apiCall('reports/incidents', 'GET');

// Asset Report API
export const getAssetReport = () => apiCall('reports/assets', 'GET');


export const getApiAttendanceRecords = () => {
  return apiCall('api-attendance-records', 'GET');
}; 

export const fetchByPersonnelId = (data) =>
  apiCall("assets/fetchByPersonnelId", "POST", data);

export const getOutHourReport = (startDate, endDate, personnelId) => {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    ...(personnelId ? { personnel_id: personnelId } : {}),
  });

  return apiCall(`outhourreport?${params.toString()}`, 'GET');
};

// // API call for move orders (add this to ../../api.js)
// export const getMoveOrders = () => {
//   return apiCall('move-orders', 'GET');
// };
// API call
export const getFailedApiRecords = () => {
  return apiCall('getfailedapi', 'GET');
};


// Fetch all severities
export const fetchSeverities = () => apiCall('severities', 'GET');

// Create a new severity
export const createSeverity = (data) => apiCall('severities', 'POST', data);

// Update a severity
export const updateSeverity = (id, data) => apiCall(`severities/${id}`, 'PUT', data);

// Delete a severity
export const deleteSeverity = (id) => apiCall(`severities/${id}`, 'DELETE');

// Disable a severity
export const disableSeverity = (id) => apiCall(`severities/${id}/disable`, 'POST');


export const getAssignedSerialNumbers = () => apiCall('serials/assigned', 'GET');

// Get assigned serial numbers by item code
export const getAssignedSerialNumbersByItemCode = (itemCode) =>
  apiCall(`serial-numbers/item?item_code=${encodeURIComponent(itemCode)}`, 'GET');

// Unassign inventory from move order
export const unassignInventory = (payload) =>
  apiCall('move-orders/unassign-inventory', 'POST', payload);


// Get all vendors
export const getVendors = () => {
  return apiCall('vendors', 'GET');
};

// Get a single vendor by ID
export const getVendorById = (vendorId) => {
  return apiCall(`vendors/${vendorId}`, 'GET');
};

// Create a new vendor
export const createVendor = (data) => {
  return apiCall('vendors', 'POST', data);
};

// Update an existing vendor
export const updateVendor = (vendorId, data) => {
  return apiCall(`vendors/${vendorId}`, 'PUT', data);
};

// Toggle vendor status (active/inactive)
export const toggleVendorStatus = (vendorId) => {
  return apiCall(`vendors/${vendorId}/toggle`, 'POST');
};

// Delete a vendor
export const deleteVendor = (vendorId) => {
  return apiCall(`vendors/${vendorId}`, 'DELETE');
};

// Get all gatepasses
export const getGatepasses = () => apiCall('gatepass', 'GET');

// Get single gatepass by ID
export const getGatepassById = (id) => apiCall(`gatepass/${id}`, 'GET');

// Create new gatepass
export const createGatepass = (data) => apiCall('gatepass', 'POST', data);

// Update gatepass
export const updateGatepass = (id, data) => apiCall(`gatepass/${id}`, 'PUT', data);

// Delete gatepass
export const deleteGatepass = (id) => apiCall(`gatepass/${id}`, 'DELETE');

export const reassignIncidentToGroup = (incidentId, groupId, personnelId) => {
  return apiCall(`incidents/${incidentId}/reassign-to-group`, 'POST', {
    group_id: groupId,
    personnel_id: personnelId,
  });
};

// Send password reset OTP
export const sendPasswordResetOTP = (data) => {
  return apiCall('reset/otp', 'POST', data);
};

// Verify OTP and reset password
export const verifyOTPAndResetPassword = (data) => {
  return apiCall('reset /verify', 'POST', data);
};

// Fetch total time spent on an incident
export const getIncidentTotalTime = (incident_id) =>
  apiCall(`incidents/${incident_id}/total-time`, 'GET');


export const fetchSerialNumber = async (serialNumberId) => {
  if (!serialNumberId) {
    throw new Error("serialNumberId is required");
  }

  return apiCall(`serial-numbers/${serialNumberId}`, "GET");
};


export const createAMC = async (amcData) => {
  const formData = new FormData();
  Object.keys(amcData).forEach((key) => {
    if (amcData[key] !== null && amcData[key] !== undefined) {
      if (key === 'qr_image' && amcData[key] instanceof File) {
        formData.append(key, amcData[key]);
      } else {
        formData.append(key, typeof amcData[key] === 'boolean' ? (amcData[key] ? '1' : '0') : amcData[key]);
      }
    }
  });
  return apiCall('amc', 'POST', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

/**
 * Get all AMC records
 */
export const getAllAMC = async () => {
  return apiCall('amc', 'GET');
};

/**
 * Get expired AMC records
 */
export const getExpiredAMC = async () => {
  return apiCall('amc/expired', 'GET');
};

/**
 * Get AMC by ID
 * @param {number|string} id
 */
export const getAMCById = async (id) => {
  return apiCall(`amc/${id}`, 'GET');
};

/**
 * Update AMC by ID
 * @param {number|string} id
 * @param {Object} updateData
 */
export const updateAMC = async (id, updateData) => {
  const formData = new FormData();
  Object.keys(updateData).forEach(key => {
    if (updateData[key] !== null && updateData[key] !== undefined) {
      formData.append(key, updateData[key]);
    }
  });
  return apiCall(`amc/${id}`, 'PUT', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

/**
 * Delete AMC by ID
 * @param {number|string} id
 */
export const deleteAMC = async (id) => {
  return apiCall(`amc/${id}`, 'DELETE');
};

export const extendAMC = async (type, id, extendData) => {
  return apiCall(`amc/extend/${type}/${id}`, 'POST', extendData);
};



// api/attendance.js
export const fetchAllAttendance = (perPage = 10, cursor = null, additionalParams = {}) => {
  const params = {
    per_page: perPage,
    ...(cursor && { cursor }),
    ...additionalParams
  };
  return apiCall('attendance/all', 'GET', null, params);
};



export const searchByName = (name = null) => {
  const params = new URLSearchParams();
  if (name) params.append('name', name);

  return apiCall(`assets/search?${params.toString()}`, 'get');
};





// Fetch serial numbers by item code
export const getSerialNumbersByItemCode = async (itemCode) => {
    return await apiCall(`serial-numbers/item/${itemCode}`, 'GET');
};

// Fetch serial number history
export const getSerialHistory = async (serialNumber) => {
    return await apiCall('history', 'POST', { serial_numbers: serialNumber });
};


// src/api/index.js (or wherever your API calls are defined)
export const getSerialNumberHistories = () => apiCall('history/all');



//Role and Permission Wise api
export const getRoles = () => {
  return apiCall(`roles`, 'GET');
};

export const createRole = (data) => {
  return apiCall(`roles`, 'POST', data);
};

export const getRoleById = (roleId) => {
  return apiCall(`roles/${roleId}`, 'GET');
};

export const updateRole = (roleId, data) => {
  return apiCall(`roles/${roleId}`, 'PUT', data);
};

export const deleteRole = (roleId) => {
  return apiCall(`roles/${roleId}`, 'DELETE');
};

export const updateRolePermissions = (roleId, data) => {
  return apiCall(`roles/${roleId}/permissions`, 'PUT', data);
};

export const getAllPermissions = () => {
  return apiCall(`permissions`, 'GET');
};

// ---------------------- CUSTOMERS ----------------------

// GET /customers
export const getCustomers = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiCall(`customers${query ? `?${query}` : ''}`, 'GET');
};

export const getCustomerProposals = () =>
  apiCall('customer/proposals', 'GET');

// POST /customers
export const addCustomer = (data) => {
  return apiCall('customers', 'POST', data);
};

// GET /customers/:id
export const getCustomerById = (id) => {
  return apiCall(`customers/${id}`, 'GET');
};

// PUT /customers/:id
export const updateCustomer = (id, data) => {
  return apiCall(`customers/${id}`, 'PUT', data);
};



// DELETE /customers/:id
export const deleteCustomer = (id) => {
  return apiCall(`customers/${id}`, 'DELETE');
};


// ---------------------- LEADS ----------------------

// GET /leads
export const getAllLeads = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiCall(`leads${query ? `?${query}` : ''}`, 'GET');
};

// POST /leads
export const createLead = (data) => {
  return apiCall('leads', 'POST', data);
};

// GET /leads/:id
export const getLeadById = (id) => {
  return apiCall(`leads/${id}`, 'GET');
};


// UPDATE /leads/:id
export const updateLead = (id, data) => {
  return apiCall(`leads/${id}`, 'PUT', data);
};


// DELETE /leads/:id
export const deleteLead = (id) => {
  return apiCall(`leads/${id}`, 'DELETE');
};

// POST /leads/:id/convert
export const convertLeadToCustomer = (id, data = {}) => {
  return apiCall(`leads/${id}/convert`, 'POST', data);
};

export const updateLeadStatus = (id, data) =>
  apiCall(`leads/${id}/status`, "post", data);

export const assignLead = (id, data) =>
  apiCall(`leads/${id}/assign`, "POST", data);


export const getAssignedLeadsReport = () =>
  apiCall(`leads/leads/report`, "GET");


export const createProposal = (leadId, data) =>
  apiCall(`leads/${leadId}/proposals`, "POST", data);

export const updateProposal = (proposalId, data) =>
  apiCall(`proposals/${proposalId}`, "PUT", data);

export const sendProposal = (proposalId) =>
  apiCall(`leads/proposals/${proposalId}/send`, "POST");

export const acceptProposal = (proposalId) =>
  apiCall(`leads/proposals/${proposalId}/accept`, "POST");

export const rejectProposal = (proposalId, data = {}) => {
  return apiCall(`leads/proposals/${proposalId}/reject`, "POST", data);
};

export const getSpacesByBuilding = (buildingId) =>
  apiCall(`leads/buildings/${buildingId}/spaces`, "GET");

export const getProposalReport = () =>
  apiCall(`leads/proposals/report`, "GET");


//space type
export const getSpaceTypes = () => apiCall(`space-types`, "GET");

export const getSpaceType = (id) => apiCall(`space-types/${id}`, "GET");

export const createSpaceType = (data) =>
  apiCall(`space-types`, "POST", data);

export const updateSpaceType = (id, data) =>
  apiCall(`space-types/${id}`, "PUT", data);

export const deleteSpaceType = (id) =>
  apiCall(`space-types/${id}`, "DELETE");

//spaces
export const getSpaces = () => apiCall(`spaces`, "GET");

export const getSpace = (id) => apiCall(`spaces/${id}`, "GET");

export const createSpace = (data) =>
  apiCall(`spaces`, "POST", data);

export const updateSpace = (id, data) =>
  apiCall(`spaces/${id}`, "PUT", data);

export const deleteSpace = (id) =>
  apiCall(`spaces/${id}`, "DELETE");

//bookings
export const getBookings = () => apiCall(`bookings`, "GET");

export const getBooking = (id) => apiCall(`bookings/${id}`, "GET");

export const createBooking = (data) =>
  apiCall(`bookings`, "POST", data);

export const updateBooking = (id, data) =>
  apiCall(`bookings/${id}`, "PUT", data);

export const deleteBooking = (id) =>
  apiCall(`bookings/${id}`, "DELETE");


//Allocations
export const getAllocations = () => apiCall(`allocations`, "GET");

export const getAllocation = (id) => apiCall(`allocations/${id}`, "GET");

export const createAllocation = (data) =>
  apiCall(`allocations`, "POST", data);

export const updateAllocation = (id, data) =>
  apiCall(`allocations/${id}`, "PUT", data);

export const deleteAllocation = (id) =>
  apiCall(`allocations/${id}`, "DELETE");

// Custom vacate API
export const vacateAllocation = (id) =>
  apiCall(`allocations/${id}/vacate`, "POST");

//vacating checklist
export const getVacatingChecklists = () =>
  apiCall(`vacating-checklists`, "GET");

export const getVacatingChecklist = (id) =>
  apiCall(`vacating-checklists/${id}`, "GET");

export const createVacatingChecklist = (data) =>
  apiCall(`vacating-checklists`, "POST", data);

export const updateVacatingChecklist = (id, data) =>
  apiCall(`vacating-checklists/${id}`, "PUT", data);

export const deleteVacatingChecklist = (id) =>
  apiCall(`vacating-checklists/${id}`, "DELETE");

// complete checklist
export const completeVacatingChecklist = (id) =>
  apiCall(`vacating-checklists/${id}/complete`, "PATCH");


export const generateAgreement = (data) =>
  apiCall(`generate-agreement`, "POST", data);

export const getFloorsWithSpaces = (buildingId) =>
  apiCall(`buildings/${buildingId}/floors-with-spaces`, "GET");


export const getAgreements = () =>
  apiCall(`agreements`, "GET");

export const downloadAgreement = (id) =>
  apiCall(`agreement/${id}/download`, "GET");


export const getCoworkKeysApplications = () =>
  apiCall(`coworkkeys`, "GET");

export const createCoworkKeysApplication = (data) =>
  apiCall(`coworkkeys`, "POST", data);


export const getCoworkKeysApplication = (id) =>
  apiCall(`coworkkeys/${id}`, "GET");

export const updateCoworkKeysApplication = (id, data) =>
  apiCall(`coworkkeys/${id}`, "PUT", data);


export const downloadCoworkkeys = (applicationId, format) =>
  apiCall(`coworkkeys/${applicationId}/download/${format}`, "GET");


// Get all buildings
export const getBuildings = () =>
  apiCall("admin/conference/buildings", "GET");

// Create a building
export const createBuilding = (data) =>
  apiCall("admin/conference/buildings", "POST", data);

// Create a floor
export const createFloor = (data) =>
  apiCall("admin/conference/floors", "POST", data);



export const getFloors = () =>
  apiCall("admin/conference/floors", "GET");

export const updateFloor = (id, data) =>
  apiCall(`admin/conference/floors/${id}`, "PUT", data);

export const checkFloorExists = (data) =>
  apiCall("admin/conference/floors/check", "POST", data);


// Create a conference room
export const createRoom = (data) =>
  apiCall("admin/conference/rooms", "POST", data);

// Get all rooms
export const getRooms = () =>
  apiCall("admin/conference/rooms", "GET");

// Update a specific room
export const updateRoom = (id, roomData) =>
  apiCall(`rooms/${id}`, "PUT", roomData);




// Get floors for a specific building
export const getFloorsByBuilding = (buildingId) =>
  apiCall(`conference/buildings/${buildingId}/floors`, "GET");

// Get rooms list
export const getConferenceRooms = () =>
  apiCall("conference/rooms", "GET");

// Check room availability
export const checkConferenceAvailability = (data) =>
  apiCall("conference/check", "POST", data);

// Book a conference room
export const bookConferenceRoom = (data) =>
  apiCall("conference/book", "POST", data);

// Dashboard data
export const getConferenceDashboard = () =>
  apiCall("conference/dashboard", "GET");

// My bookings
export const getAllConferenceBookings = () =>
  apiCall("conference/my-bookings", "GET");

// Cancel booking
export const cancelConferenceBooking = (bookingId) =>
  apiCall(`conference/cancel/${bookingId}`, "POST");


export const getDashboard = () =>
  apiCall("dashboard", "GET");



export const getEmployees = () => apiCall(`employees`, "GET");

export const createEmployee = (data) => apiCall(`employees`, "POST", data);

export const getEmployeeById = (id) => apiCall(`employees/${id}`, "GET");

export const updateEmployee = (id, data) =>
  apiCall(`employees/${id}`, "PUT", data);

export const deleteEmployee = (id) =>
  apiCall(`employees/${id}`, "DELETE");



export const getDepartments = () => apiCall(`departments`, "GET");

export const createDepartment = (data) =>
  apiCall(`departments`, "POST", data);

export const getDepartmentById = (id) =>
  apiCall(`departments/${id}`, "GET");

export const updateDepartment = (id, data) =>
  apiCall(`departments/${id}`, "PUT", data);

export const deleteDepartment = (id) =>
  apiCall(`departments/${id}`, "DELETE");


export const getUserLeads = (user_id) =>
  apiCall(`leads/user/${user_id}`, "GET");

export const getMyLeads = () =>
  apiCall("my-leads", "GET");

export const getMyDashboard = () =>
  apiCall("leads/my-dashboard", "GET");


export const getUsersByType = (userType) => {
  return apiCall(`users/by-type?user_type=${userType}`,'GET');
};

export const trackLeadStatus = (data) =>
  apiCall("leads/track-status", "POST", data);



export const getBookedSlots = (date, conference_room_id) => {
  const payload = {
    date: date,
    conference_room_id: conference_room_id.toString() 
  };
  
  console.log('Sending booked-slots payload:', payload);
  return apiCall("booked-slots", "POST", payload);
};

export const bookRoom = async (payload) => {
  return await apiCall("customer/conference/book", "POST", payload);
};

export const getConferenceRoomsByFloor = (floorId) =>
  apiCall(`conference-rooms/floor/${floorId}`, "GET");

export const getMyBookings = async () => {
  return await apiCall("customerbookings", "GET");
};

export const updateSecurityDeposit = (proposalId, data) => {
  return apiCall(`${proposalId}/security-deposit, "POST", data`);
};

export const getAgreementsByCustomerId = (customerId) => {
  return apiCall(`agreements/customer/${customerId}`, "GET");
};



export const generateAgreementByCustomer = (customerId, data = {}) => {
  return apiCall(
   `agreements/generate/customer/${customerId}`,
    "POST",
    data
  );
};

 export const getProposalsByCustomer = (customerId) =>
  apiCall(`proposals/customer/${customerId}`, "GET");

 export const getMyProposalsReport = (params = {}) =>
  apiCall("my-proposals-report", "GET", params)

export const getSecurityDepositSummary = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return apiCall(`reports/security-deposit/summary${query ? `?${query}` : ''}`, 'GET');
};

 export const recordSecurityDepositPayment = (proposalId, data) =>
  apiCall(`leads/${proposalId}/record-deposit-payment`, 'POST', data)

 export const getSpaceTypesWithAssetsByFloor = (floorId) =>
  apiCall(`floors/${floorId}/space-types-assets`, "GET");