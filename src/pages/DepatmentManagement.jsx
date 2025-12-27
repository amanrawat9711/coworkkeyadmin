import React, { useState, useEffect, useCallback } from "react";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "../api";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Building, 
  Search, 
  X,
  Users,
  FileText
} from "lucide-react";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const DepartmentManagement = () => {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
  });

  // Handle resizing for sidebar
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const res = await getDepartments();
      console.log(res);
      setDepartments(res.body?.data || []);
    } catch (err) {
      toast.error("Failed to load departments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'code') {
      setFormData((prev) => ({ ...prev, [name]: value.toUpperCase() }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.code) {
      return toast.error("Name and Code are required!");
    }

    const exists = departments.some(
      (d) =>
        d.code === formData.code ||
        (d.name.toLowerCase() === formData.name.toLowerCase() &&
          d.id !== editingDept?.id)
    );

    if (exists && !editingDept) {
      return toast.error("Department with this Code or Name already exists!");
    }

    try {
      if (editingDept) {
        await updateDepartment(editingDept.id, formData);
        toast.success("Department updated successfully!");
      } else {
        await createDepartment(formData);
        toast.success("Department created successfully!");
      }

      setIsModalOpen(false);
      resetForm();
      fetchDepartments();
    } catch (err) {
      toast.error(err.response?.data?.message || "Operation failed");
    }
  };

  const handleEdit = (dept) => {
    setEditingDept(dept);
    setFormData({
      name: dept.name,
      code: dept.code,
      description: dept.description || "",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this department?")) return;

    try {
      await deleteDepartment(id);
      toast.success("Department deleted successfully");
      fetchDepartments();
    } catch (err) {
      toast.error("Cannot delete: Department may have employees assigned");
    }
  };

  const resetForm = () => {
    setEditingDept(null);
    setFormData({ name: "", code: "", description: "" });
  };

  const openModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  // FIXED: Handle null description in filter
 const filteredDepartments = departments.filter(dept => {
  const name = (dept.name || "").toLowerCase();
  const code = (dept.code || "").toLowerCase();
  const desc = (dept.description || "").toLowerCase();
  const search = searchTerm.toLowerCase();

  return (
    name.includes(search) ||
    code.includes(search) ||
    desc.includes(search)
  );
});

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
      {/* Sidebar */}
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />

      {/* Main Content */}
      <div
        className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{
          marginLeft: isMobile ? "0" : sidebarCollapsed ? "4rem" : "16rem",
        }}
      >
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={true} />

        <main className="flex-1 overflow-y-auto p-2 md:p-4 mt-8"> {/* Reduced padding and margin-top */}
          <div className="max-w-7xl mx-auto">
            {/* Header - Made more compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-4 mt-10">
              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg flex items-center justify-center shadow">
                    <Building className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-gray-900">Department Management</h1>
                    <p className="text-xs text-gray-500">Manage and organize company departments</p>
                  </div>
                </div>
                <div className="mt-2 sm:mt-0">
                  <button
                    onClick={openModal}
                    className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold py-2 px-4 rounded-lg shadow hover:shadow-md transition-all duration-200 flex items-center space-x-1 text-xs"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Department</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Stats Cards - Made more compact */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Total Departments</p>
                    <p className="text-xl font-bold text-gray-900">{departments.length}</p>
                  </div>
                  <div className="w-8 h-8 bg-orange-50 rounded flex items-center justify-center">
                    <Building className="h-4 w-4 text-orange-500" />
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Active</p>
                    <p className="text-xl font-bold text-gray-900">{departments.length}</p>
                  </div>
                  <div className="w-8 h-8 bg-green-50 rounded flex items-center justify-center">
                    <Users className="h-4 w-4 text-green-500" />
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">This Month</p>
                    <p className="text-xl font-bold text-gray-900">0</p>
                  </div>
                  <div className="w-8 h-8 bg-purple-50 rounded flex items-center justify-center">
                    <FileText className="h-4 w-4 text-purple-500" />
                  </div>
                </div>
              </div>
            </div>

            {/* Search Bar - Made more compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search departments..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                  />
                </div>
                <div className="text-xs text-gray-500">
                  {filteredDepartments.length} of {departments.length} departments
                </div>
              </div>
            </div>

            {/* Table - Made more compact */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="px-4 py-2 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-900">All Departments</h3>
              </div>

              {loading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-500 mx-auto"></div>
                  <p className="text-gray-500 text-xs mt-2">Loading departments...</p>
                </div>
              ) : filteredDepartments.length === 0 ? (
                <div className="p-8 text-center">
                  <Building className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No departments found</p>
                  <p className="text-gray-400 text-xs mt-1">
                    {searchTerm ? "Try adjusting your search" : "Create your first department"}
                  </p>
                  {!searchTerm && (
                    <button
                      onClick={openModal}
                      className="mt-2 bg-orange-500 hover:bg-orange-600 text-white py-1 px-3 rounded text-xs transition-colors"
                    >
                      Create Department
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          S.No
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Code
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Department Name
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Description
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredDepartments.map((dept, i) => (
                        <tr 
                          key={dept.id} 
                          className="hover:bg-gray-50 transition-colors duration-150"
                        >
                          <td className="px-3 py-2 whitespace-nowrap font-medium text-gray-900">
                            {i + 1}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                              {dept.code}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-semibold text-gray-900">
                            {dept.name}
                          </td>
                          <td className="px-3 py-2 text-gray-500 max-w-xs truncate">
                            {dept.description || (
                              <span className="text-gray-400 italic">No description</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-right font-medium">
                            <div className="flex justify-end space-x-1">
                              <button
                                onClick={() => handleEdit(dept)}
                                className="text-orange-600 hover:text-orange-800 p-1 rounded hover:bg-orange-50 transition-colors"
                                title="Edit department"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleDelete(dept.id)}
                                className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 transition-colors"
                                title="Delete department"
                              >
                                <Trash2 className="h-3 w-3" />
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

      {/* Modal - Made more compact */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm transform transition-all">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900">
                {editingDept ? "Edit Department" : "Create Department"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-0.5 rounded hover:bg-gray-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Department Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                  placeholder="Enter department name"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Department Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="code"
                  maxLength="10"
                  value={formData.code}
                  onChange={handleChange}
                  required
                  className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors uppercase font-mono"
                  placeholder="e.g., HR, IT, FIN"
                />
                <p className="text-xs text-gray-500 mt-0.5">Code will be converted to uppercase</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  rows="2"
                  value={formData.description}
                  onChange={handleChange}
                  className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors resize-none"
                  placeholder="Optional department description..."
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-3 py-1.5 text-xs border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-3 py-1.5 text-xs bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded hover:from-orange-600 hover:to-orange-700 shadow transition-all duration-200"
                >
                  {editingDept ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentManagement;