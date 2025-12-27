import React, { useState, useEffect, useMemo } from "react";
import { getRoles, updateRole, deleteRole, getAllPermissions } from "../api";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { FaEye, FaEdit, FaTrash, FaSearch, FaTimes } from "react-icons/fa";

const RoleManagementPage = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewingRole, setViewingRole] = useState(null);
  const [editingRole, setEditingRole] = useState(null);
  const [roleName, setRoleName] = useState("");
  const [permissions, setPermissions] = useState([]);
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [permissionSearch, setPermissionSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  // Fetch roles on component mount
  useEffect(() => {
    fetchRoles();
  }, []);

  // Fetch all permissions when editing
  useEffect(() => {
    if (editingRole) {
      fetchPermissions();
    }
  }, [editingRole]);

  const fetchRoles = async () => {
    setLoading(true);
    try {
      const response = await getRoles();
      console.log('Roles response:', response);
      // Check if roles are in response.body or response directly
      const rolesData = response?.body || response || [];
      setRoles(Array.isArray(rolesData) ? rolesData : []);
    } catch (error) {
      console.error("Failed to fetch roles:", error);
      toast.error("Failed to load roles");
    } finally {
      setLoading(false);
    }
  };

  const fetchPermissions = async () => {
    try {
      const response = await getAllPermissions();
      console.log('Permissions response:', response);
      
      const perms = response?.body || response || [];
      const formatted = perms.map((perm, index) => ({
        id: index + 1,
        name: perm.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        value: perm,
      }));
      setPermissions(formatted);

      // If editing, set the role's current permissions
      if (editingRole) {
        console.log('Editing role permissions:', editingRole.permissions);
        setSelectedPermissions(editingRole.permissions || []);
        setRoleName(editingRole.name || "");
      }
    } catch (error) {
      console.error("Failed to fetch permissions:", error);
      toast.error("Failed to load permissions");
    }
  };

  const handleViewRole = (role) => {
    console.log('Viewing role:', role);
    setViewingRole(role);
  };

  const handleEditRole = (role) => {
    console.log('Editing role:', role);
    setEditingRole(role);
  };

  const handleDeleteRole = async (roleId, roleName) => {
    if (window.confirm(`Are you sure you want to delete role "${roleName}"?`)) {
      try {
        await deleteRole(roleId);
        toast.success(`Role "${roleName}" deleted successfully`);
        fetchRoles(); // Refresh the list
      } catch (error) {
        toast.error(error.response?.data?.message || "Failed to delete role");
      }
    }
  };

  const handleUpdateRole = async (e) => {
    e.preventDefault();

    if (!roleName.trim()) {
      toast.error("Role name is required");
      return;
    }

    if (selectedPermissions.length === 0) {
      toast.error("Select at least one permission");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: roleName.trim(),
        permissions: selectedPermissions,
      };

      console.log('Updating role with payload:', payload);
      await updateRole(editingRole.id, payload);
      toast.success(`Role "${roleName}" updated successfully!`);
      setEditingRole(null);
      setRoleName("");
      setSelectedPermissions([]);
      setPermissionSearch("");
      fetchRoles(); // Refresh the list
    } catch (error) {
      console.error('Update error:', error);
      const msg = error.response?.data?.message || "Failed to update role";
      const errors = error.response?.data?.errors;

      let errorMessage = msg;
      if (errors) {
        for (const key in errors) {
          if (errors[key]?.length) {
            errorMessage += `\n${key}: ${errors[key].join(", ")}`;
          }
        }
      }
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionToggle = (permValue) => {
    setSelectedPermissions((prev) =>
      prev.includes(permValue)
        ? prev.filter((p) => p !== permValue)
        : [...prev, permValue]
    );
  };

  const filteredRoles = useMemo(() => {
    if (!searchTerm.trim()) return roles;
    const term = searchTerm.toLowerCase();
    return roles.filter((role) =>
      role.name?.toLowerCase().includes(term)
    );
  }, [roles, searchTerm]);

  const filteredPermissions = useMemo(() => {
    if (!permissionSearch.trim()) return permissions;
    const term = permissionSearch.toLowerCase();
    return permissions.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.value.toLowerCase().includes(term)
    );
  }, [permissions, permissionSearch]);

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <Sidebar collapsed={sidebarCollapsed} onToggle={setSidebarCollapsed} />

      {/* Main Content - Added z-10 to ensure content appears above sidebar */}
      <div className="flex-1 flex flex-col relative z-10">
        <Navbar />

        <main className="flex-1 p-2 md:p-4 max-w-6xl mx-auto w-full mt-16 mr-20">
          {/* Header - Reduced spacing */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-3 gap-2">
            <div>
              <h1 className="text-lg font-bold text-gray-800">Role Management</h1>
              <p className="text-xs text-gray-600 mt-0.5">Manage and assign permissions to roles</p>
            </div>
            {/* <button
              onClick={() => navigate("/create-role")}
              className="px-3 py-1.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs font-medium rounded-md hover:from-orange-600 hover:to-orange-700 transition flex items-center gap-1"
            >
              <span>+</span> Create New Role
            </button> */}
          </div>

          {/* Search Bar - Reduced padding */}
          <div className="bg-white p-2 rounded-md shadow-sm border border-gray-200 mb-3">
            <div className="relative max-w-md">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search roles by name..."
                className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-300 rounded-md focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none"
              />
              <FaSearch className="absolute left-2.5 top-2 w-3 h-3 text-gray-400" />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-2 w-3 h-3 text-gray-400 hover:text-gray-600"
                >
                  <FaTimes />
                </button>
              )}
            </div>
          </div>

          {/* Roles Table - Reduced padding and font sizes */}
          <div className="bg-white rounded-md shadow-sm border border-gray-200 overflow-hidden">
            {loading ? (
              <div className="text-center py-6">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-orange-500 border-t-transparent"></div>
                <p className="text-xs text-gray-500 mt-2">Loading roles...</p>
              </div>
            ) : filteredRoles.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-xs text-gray-500">
                  {searchTerm ? "No roles found matching your search." : "No roles available."}
                </p>
                <button
                  onClick={() => navigate("/create-role")}
                  className="mt-2 px-3 py-1 text-xs text-orange-600 hover:text-orange-700 font-medium"
                >
                  Create your first role
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Role Name
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Permissions
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Created
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredRoles.map((role) => (
                      <tr key={role.id} className="hover:bg-gray-50">
                        <td className="px-3 py-2">
                          <div className="text-xs font-medium text-gray-900">{role.name}</div>
                        </td>
                        <td className="px-3 py-2">
                          <span className="px-1.5 py-0.5 text-xs font-medium bg-orange-100 text-orange-800 rounded">
                            {role.permissions?.length || 0} perms
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-500">
                          {role.createdAt ? new Date(role.createdAt).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleViewRole(role)}
                              className="p-1 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                              title="View Permissions"
                            >
                              <FaEye className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleEditRole(role)}
                              className="p-1 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded transition"
                              title="Edit Role"
                            >
                              <FaEdit className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteRole(role.id, role.name)}
                              className="p-1 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded transition"
                              title="Delete Role"
                            >
                              <FaTrash className="w-3 h-3" />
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

          {/* View Permissions Modal - Fixed with higher z-index and proper data display */}
          {viewingRole && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 z-[9999]">
              <div className="bg-white rounded-md max-w-md w-full max-h-[80vh] overflow-hidden">
                <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2">
                  <div className="flex justify-between items-center">
                    <h2 className="text-sm font-semibold">Permissions for {viewingRole.name}</h2>
                    <button
                      onClick={() => setViewingRole(null)}
                      className="text-white hover:text-gray-200 text-lg"
                    >
                      &times;
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {viewingRole.permissions?.length > 0 ? (
                      viewingRole.permissions.map((perm, index) => {
                        // Format permission for display
                        const formattedPerm = perm
                          .replace(/_/g, " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase());
                        
                        return (
                          <div
                            key={index}
                            className="p-2 bg-gray-50 rounded border border-gray-200"
                          >
                            <div className="text-xs font-medium text-gray-900">
                              {formattedPerm}
                            </div>
                            <code className="text-xs text-gray-500 font-mono mt-0.5 block">
                              {perm}
                            </code>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-xs text-gray-500 text-center py-3">No permissions assigned</p>
                    )}
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() => setViewingRole(null)}
                      className="px-2 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200 transition"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Edit Role Modal - Fixed with higher z-index and proper checkbox initialization */}
          {editingRole && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 z-[9999]">
              <div className="bg-white rounded-md max-w-xl w-full max-h-[90vh] overflow-y-auto">
                <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2">
                  <div className="flex justify-between items-center">
                    <h2 className="text-sm font-semibold">Edit Role: {editingRole.name}</h2>
                    <button
                      onClick={() => {
                        setEditingRole(null);
                        setSelectedPermissions([]);
                        setRoleName("");
                      }}
                      className="text-white hover:text-gray-200 text-lg"
                      disabled={submitting}
                    >
                      &times;
                    </button>
                  </div>
                </div>
                <form onSubmit={handleUpdateRole} className="p-3 space-y-3">
                  {/* Role Name */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-0.5">
                      Role Name
                    </label>
                    <input
                      type="text"
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition"
                      disabled={submitting}
                    />
                  </div>

                  {/* Search Permissions */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-0.5">
                      Search Permissions
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={permissionSearch}
                        onChange={(e) => setPermissionSearch(e.target.value)}
                        placeholder="Search permissions..."
                        className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none"
                      />
                      <FaSearch className="absolute left-2 top-1.5 w-3 h-3 text-gray-400" />
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {selectedPermissions.length} of {permissions.length} selected
                    </p>
                  </div>

                  {/* Permissions Grid */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-xs font-medium text-gray-800">Permissions</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-48 overflow-y-auto p-0.5">
                      {filteredPermissions.map((perm) => (
                        <label
                          key={perm.id}
                          className="flex items-start space-x-1.5 p-1.5 bg-gray-50 rounded border border-gray-200 hover:border-orange-400 cursor-pointer transition-all has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50"
                        >
                          <input
                            type="checkbox"
                            checked={selectedPermissions.includes(perm.value)}
                            onChange={() => handlePermissionToggle(perm.value)}
                            className="mt-0.5 w-3 h-3 text-orange-600 rounded focus:ring-orange-400"
                            disabled={submitting}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-medium text-gray-900 truncate">
                              {perm.name}
                            </div>
                            <code className="text-xs text-gray-500 font-mono block mt-0.5 truncate">
                              {perm.value}
                            </code>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="flex justify-end gap-1.5 pt-2 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRole(null);
                        setSelectedPermissions([]);
                        setRoleName("");
                      }}
                      className="px-2 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50 transition"
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !roleName.trim() || selectedPermissions.length === 0}
                      className="px-3 py-1 text-xs font-medium text-white bg-gradient-to-r from-orange-500 to-orange-600 rounded shadow hover:shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-1"
                    >
                      {submitting ? (
                        <>
                          <div className="animate-spin rounded-full h-2.5 w-2.5 border-2 border-white border-t-transparent"></div>
                          Updating...
                        </>
                      ) : (
                        <>Update Role</>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default RoleManagementPage;