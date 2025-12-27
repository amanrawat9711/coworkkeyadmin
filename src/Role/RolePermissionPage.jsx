import React, { useState, useEffect, useMemo } from "react";
import { createRole, getAllPermissions } from "../api";
import { toast } from "react-hot-toast";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const RolePermissionPage = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [permissions, setPermissions] = useState([]);
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch permissions
  useEffect(() => {
    const fetchPermissions = async () => {
      setLoading(true);
      try {
        const response = await getAllPermissions();
        const perms = response?.body || [];

        const formatted = perms.map((perm, index) => ({
          id: index + 1,
          name: perm
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          value: perm,
        }));

        setPermissions(formatted);
      } catch (error) {
        console.error("Failed to fetch permissions:", error);
        toast.error("Failed to load permissions");
      } finally {
        setLoading(false);
      }
    };
    fetchPermissions();
  }, []);

  // Filtered permissions
  const filteredPermissions = useMemo(() => {
    if (!searchTerm.trim()) return permissions;
    const term = searchTerm.toLowerCase();
    return permissions.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.value.toLowerCase().includes(term)
    );
  }, [permissions, searchTerm]);

  const handlePermissionToggle = (permValue) => {
    setSelectedPermissions((prev) =>
      prev.includes(permValue)
        ? prev.filter((p) => p !== permValue)
        : [...prev, permValue]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!roleName.trim()) return toast.error("Role name is required");
    if (selectedPermissions.length === 0)
      return toast.error("Select at least one permission");

    setSubmitting(true);
    try {
      const payload = {
        name: roleName.trim(),
        permissions: selectedPermissions,
      };

      const response = await createRole(payload);
      toast.success(`Role "${roleName}" created successfully!`);
      setRoleName("");
      setSelectedPermissions([]);
      setSearchTerm("");
    } catch (error) {
      const msg = error.response?.data?.message || "Failed to create role";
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

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar - Assuming you'll update Sidebar component with orange theme */}
      <Sidebar collapsed={sidebarCollapsed} onToggle={setSidebarCollapsed} />

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Navbar - Assuming you'll update Navbar component with orange theme */}
        <Navbar />

        <main className="flex-1 p-3 md:p-4 max-w-4xl mx-auto w-full mt-10">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden mt-4">
            {/* Header - Orange theme */}
            <div className="bg-gradient-to-r from-orange-400 to-orange-500 text-white px-4 py-3">
              <h1 className="text-lg font-semibold">Create New Role</h1>
              <p className="text-xs opacity-90 mt-0.5">
                Define role name and assign permissions
              </p>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              {/* Role Name */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Role Name
                </label>
                <input
                  type="text"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="e.g. Content Editor"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition"
                  disabled={submitting}
                />
              </div>

              {/* Search */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Search Permissions
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search permissions..."
                    className="w-full pl-8 pr-3 py-2 text-xs border border-gray-300 rounded-md focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none"
                  />
                  <svg
                    className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
                {searchTerm && (
                  <p className="text-xs text-gray-500 mt-1">
                    Showing {filteredPermissions.length} of {permissions.length}{" "}
                    permissions
                  </p>
                )}
              </div>

              {/* Permissions Grid */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-medium text-gray-800">
                    Permissions{" "}
                    <span className="text-orange-600">
                      ({selectedPermissions.length} selected)
                    </span>
                  </h3>
                </div>

                {loading ? (
                  <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-orange-500 border-t-transparent"></div>
                    <p className="text-xs text-gray-500 mt-2">
                      Loading permissions...
                    </p>
                  </div>
                ) : filteredPermissions.length === 0 ? (
                  <div className="text-center py-8 bg-gray-50 rounded-md border border-dashed border-gray-300">
                    <p className="text-xs text-gray-500">
                      {searchTerm
                        ? "No permissions found matching your search."
                        : "No permissions available."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto p-0.5">
                    {filteredPermissions.map((perm) => (
                      <label
                        key={perm.id}
                        className="flex items-start space-x-2 p-2 bg-gray-50 rounded-md border border-gray-200 hover:border-orange-400 cursor-pointer transition-all has-[:checked]:border-orange-500 has-[:checked]:bg-orange-50"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissions.includes(perm.value)}
                          onChange={() => handlePermissionToggle(perm.value)}
                          className="mt-0.5 w-3.5 h-3.5 text-orange-500 rounded focus:ring-orange-400"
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
                )}
              </div>

              {/* Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setRoleName("");
                    setSelectedPermissions([]);
                    setSearchTerm("");
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition"
                  disabled={submitting}
                >
                  Clear
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    loading ||
                    !roleName.trim() ||
                    selectedPermissions.length === 0
                  }
                  className="px-4 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-orange-500 to-orange-600 rounded-md shadow hover:shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></div>
                      Creating...
                    </>
                  ) : (
                    <>Create Role</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
};

export default RolePermissionPage;