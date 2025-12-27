import React, { useState, useEffect, useCallback } from "react";
import { getEmployees, updateEmployee, deleteEmployee } from "../api";
import { toast } from "react-toastify";
import { 
  Plus, 
  Search, 
  Edit, 
  Eye, 
  Download, 
  Filter, 
  X, 
  User, 
  Building,
  Calendar,
  Phone,
  Mail,
  MapPin,
  FileText,
  Banknote,
  Briefcase,
  Trash2,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";


const EmployeeManagement = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({});

  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // Filters and search
  const [searchTerm, setSearchTerm] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [sortOrder, setSortOrder] = useState("desc");

  // Handle responsive sidebar
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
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

  // Fetch employees
  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await getEmployees();
      console.log("Employees API Response:", res);
      setEmployees(res.body?.employees || []);
    } catch (err) {
      toast.error("Failed to load employees");
      console.error("Error loading employees:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  // Get unique departments for filter
  const departments = [...new Set(employees.map(emp => emp.department?.name).filter(Boolean))];

  // Filter and sort employees
  const filteredAndSortedEmployees = employees
    .filter(emp => {
      const matchesSearch = 
        emp.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.mobile?.includes(searchTerm) ||
        emp.job_role?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDepartment = 
        !departmentFilter || emp.department?.name === departmentFilter;

      const matchesStatus = 
        !statusFilter || emp.status === statusFilter;

      return matchesSearch && matchesDepartment && matchesStatus;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "name":
          return sortOrder === "asc" 
            ? a.name?.localeCompare(b.name)
            : b.name?.localeCompare(a.name);
        case "date":
          return sortOrder === "asc"
            ? new Date(a.created_at) - new Date(b.created_at)
            : new Date(b.created_at) - new Date(a.created_at);
        case "department":
          return sortOrder === "asc"
            ? (a.department?.name || "").localeCompare(b.department?.name || "")
            : (b.department?.name || "").localeCompare(a.department?.name || "");
        default: // recent
          return sortOrder === "asc"
            ? new Date(a.created_at) - new Date(b.created_at)
            : new Date(b.created_at) - new Date(a.created_at);
      }
    });

  // View employee details
  const handleView = (employee) => {
    setSelectedEmployee(employee);
    setViewModalOpen(true);
  };

  // Edit employee
  const handleEdit = (employee) => {
    setSelectedEmployee(employee);
    setEditFormData({
      name: employee.name,
      email: employee.user?.email,
      mobile: employee.mobile,
      department_id: employee.department_id,
      job_role: employee.job_role,
      current_ctc_offered: employee.current_ctc_offered,
      status: employee.status,
      // Add other fields as needed
    });
    setEditModalOpen(true);
  };

  // Update employee
  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await updateEmployee(selectedEmployee.id, editFormData);
      toast.success("Employee updated successfully!");
      setEditModalOpen(false);
      fetchEmployees(); // Refresh the list
    } catch (err) {
      toast.error("Failed to update employee");
    }
  };

  // Delete employee
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this employee?")) return;
    
    try {
      await deleteEmployee(id);
      toast.success("Employee deleted successfully!");
      fetchEmployees(); // Refresh the list
    } catch (err) {
      toast.error("Failed to delete employee");
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    const headers = "Name,Email,Mobile,Department,Job Role,Status,Join Date,CTC\n";
    const rows = filteredAndSortedEmployees
      .map(emp => {
        const joinDate = new Date(emp.created_at).toLocaleDateString();
        return `"${emp.name}","${emp.user?.email}","${emp.mobile}","${emp.department?.name}","${emp.job_role}","${emp.status}","${joinDate}","${emp.current_ctc_offered}"`;
      })
      .join("\n");

    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `employees_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    toast.success("CSV exported successfully!");
  };

  // Stats calculation
  const stats = {
    total: employees.length,
    active: employees.filter(emp => emp.status === "active").length,
    inactive: employees.filter(emp => emp.status === "inactive").length,
    departments: departments.length
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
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

        <main className="flex-1 overflow-y-auto p-2 md:p-4 lg:p-6">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="bg-white rounded-lg shadow-sm border mb-4 mt-12">
              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg flex items-center justify-center shadow">
                    <User className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-gray-900">Employee Management</h1>
                    <p className="text-xs text-gray-500">Manage and view all employees</p>
                  </div>
                </div>
                <div className="mt-2 sm:mt-0 flex space-x-2">
                  <button
                    onClick={exportToCSV}
                    className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white hover:bg-gray-50 flex items-center transition-colors"
                  >
                    <Download className="h-3 w-3 mr-1" />
                    Export CSV
                  </button>
                </div>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Total Employees</p>
                    <p className="text-xl font-bold text-gray-900">{stats.total}</p>
                  </div>
                  <div className="w-8 h-8 bg-blue-50 rounded flex items-center justify-center">
                    <User className="h-4 w-4 text-blue-500" />
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Active</p>
                    <p className="text-xl font-bold text-green-600">{stats.active}</p>
                  </div>
                  <div className="w-8 h-8 bg-green-50 rounded flex items-center justify-center">
                    <User className="h-4 w-4 text-green-500" />
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Inactive</p>
                    <p className="text-xl font-bold text-red-600">{stats.inactive}</p>
                  </div>
                  <div className="w-8 h-8 bg-red-50 rounded flex items-center justify-center">
                    <User className="h-4 w-4 text-red-500" />
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Departments</p>
                    <p className="text-xl font-bold text-gray-900">{stats.departments}</p>
                  </div>
                  <div className="w-8 h-8 bg-purple-50 rounded flex items-center justify-center">
                    <Building className="h-4 w-4 text-purple-500" />
                  </div>
                </div>
              </div>
            </div>

            {/* Search and Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-4">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div className="md:col-span-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by name, email, mobile, job role..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-7 pr-3 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                    />
                  </div>
                </div>
                
                <div>
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                  >
                    <option value="">All Departments</option>
                    {departments.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                  >
                    <option value="">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                
                <div className="flex space-x-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                  >
                    <option value="recent">Recent</option>
                    <option value="name">Name</option>
                    <option value="department">Department</option>
                    <option value="date">Join Date</option>
                  </select>
                  <button
                    onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                    className="px-2 py-1.5 border border-gray-300 rounded text-xs hover:bg-gray-50 transition-colors"
                  >
                    {sortOrder === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Employees Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="px-4 py-2 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-900">
                  Employees ({filteredAndSortedEmployees.length})
                </h3>
              </div>

              {loading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-500 mx-auto"></div>
                  <p className="text-gray-500 text-xs mt-2">Loading employees...</p>
                </div>
              ) : filteredAndSortedEmployees.length === 0 ? (
                <div className="p-8 text-center">
                  <User className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No employees found</p>
                  <p className="text-gray-400 text-xs mt-1">
                    {searchTerm || departmentFilter || statusFilter ? "Try adjusting your filters" : "No employees in the system"}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Employee
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Contact
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Department
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Job Role
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Join Date
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredAndSortedEmployees.map((emp) => (
                        <tr key={emp.id} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-3 py-2">
                            <div className="flex items-center space-x-2">
                              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                                {emp.profile_image ? (
                                  <img 
                                    src={`http://localhost:8000/storage/${emp.profile_image}`} 
                                    alt={emp.name}
                                    className="w-8 h-8 rounded-full object-cover"
                                  />
                                ) : (
                                  <User className="h-4 w-4 text-orange-600" />
                                )}
                              </div>
                              <div>
                                <div className="font-semibold text-gray-900">{emp.name}</div>
                                <div className="text-gray-500">EMP#{emp.id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-1 text-gray-600">
                                <Mail className="h-3 w-3" />
                                <span className="truncate max-w-[120px]">{emp.user?.email}</span>
                              </div>
                              <div className="flex items-center space-x-1 text-gray-600">
                                <Phone className="h-3 w-3" />
                                <span>{emp.mobile}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                              {emp.department?.name || "N/A"}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-900 font-medium">
                            {emp.job_role || "N/A"}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                              emp.status === "active" 
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}>
                              {emp.status?.charAt(0).toUpperCase() + emp.status?.slice(1) || "N/A"}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-500">
                            {new Date(emp.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="flex justify-end space-x-1">
                              <button
                                onClick={() => handleView(emp)}
                                className="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-50 transition-colors"
                                title="View details"
                              >
                                <Eye className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleEdit(emp)}
                                className="text-orange-600 hover:text-orange-800 p-1 rounded hover:bg-orange-50 transition-colors"
                                title="Edit employee"
                              >
                                <Edit className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleDelete(emp.id)}
                                className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 transition-colors"
                                title="Delete employee"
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

      {/* View Modal */}
      {viewModalOpen && selectedEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Employee Details</h2>
              <button
                onClick={() => setViewModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-6">
              {/* Personal Information */}
              <div className="bg-orange-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-orange-800 mb-3 flex items-center">
                  <User className="h-4 w-4 mr-2" />
                  Personal Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-medium text-gray-700">Full Name</label>
                    <p className="text-gray-900">{selectedEmployee.name}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Gender</label>
                    <p className="text-gray-900">{selectedEmployee.gender}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Date of Birth</label>
                    <p className="text-gray-900">{selectedEmployee.dob}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">PAN Number</label>
                    <p className="text-gray-900 font-mono">{selectedEmployee.pan_number}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Aadhaar Number</label>
                    <p className="text-gray-900">{selectedEmployee.aadhaar_number}</p>
                  </div>
                  <div className="md:col-span-2">
                    <label className="font-medium text-gray-700">Address</label>
                    <p className="text-gray-900">
                      {selectedEmployee.address}, {selectedEmployee.city}, {selectedEmployee.state} - {selectedEmployee.pincode}
                    </p>
                  </div>
                </div>
              </div>

              {/* Organization Information */}
              <div className="bg-blue-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-blue-800 mb-3 flex items-center">
                  <Briefcase className="h-4 w-4 mr-2" />
                  Organization Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-medium text-gray-700">Department</label>
                    <p className="text-gray-900">{selectedEmployee.department?.name}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Job Role</label>
                    <p className="text-gray-900">{selectedEmployee.job_role}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Joiner Type</label>
                    <p className="text-gray-900">{selectedEmployee.joiner_type}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Current CTC</label>
                    <p className="text-gray-900">₹{selectedEmployee.current_ctc_offered}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Status</label>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      selectedEmployee.status === "active" 
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }`}>
                      {selectedEmployee.status}
                    </span>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Join Date</label>
                    <p className="text-gray-900">{new Date(selectedEmployee.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              {/* Banking Information */}
              <div className="bg-green-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-green-800 mb-3 flex items-center">
                  <Banknote className="h-4 w-4 mr-2" />
                  Banking Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-medium text-gray-700">Bank Name</label>
                    <p className="text-gray-900">{selectedEmployee.bank_name || "N/A"}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Account Holder</label>
                    <p className="text-gray-900">{selectedEmployee.account_holder_name || "N/A"}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Account Number</label>
                    <p className="text-gray-900">{selectedEmployee.account_number || "N/A"}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Account Type</label>
                    <p className="text-gray-900">{selectedEmployee.account_type || "N/A"}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">IFSC Code</label>
                    <p className="text-gray-900">{selectedEmployee.ifsc_code || "N/A"}</p>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="bg-purple-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-purple-800 mb-3 flex items-center">
                  <Phone className="h-4 w-4 mr-2" />
                  Contact Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-medium text-gray-700">Email</label>
                    <p className="text-gray-900">{selectedEmployee.user?.email}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-700">Mobile</label>
                    <p className="text-gray-900">{selectedEmployee.mobile}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setViewModalOpen(false)}
                className="px-4 py-2 text-xs bg-gray-300 text-gray-700 rounded hover:bg-gray-400 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editModalOpen && selectedEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Edit Employee</h2>
              <button
                onClick={() => setEditModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={editFormData.name || ""}
                  onChange={(e) => setEditFormData({...editFormData, name: e.target.value})}
                  className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editFormData.email || ""}
                  onChange={(e) => setEditFormData({...editFormData, email: e.target.value})}
                  className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Mobile
                </label>
                <input
                  type="text"
                  value={editFormData.mobile || ""}
                  onChange={(e) => setEditFormData({...editFormData, mobile: e.target.value})}
                  className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Job Role
                </label>
                <input
                  type="text"
                  value={editFormData.job_role || ""}
                  onChange={(e) => setEditFormData({...editFormData, job_role: e.target.value})}
                  className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Current CTC
                </label>
                <input
                  type="number"
                  value={editFormData.current_ctc_offered || ""}
                  onChange={(e) => setEditFormData({...editFormData, current_ctc_offered: e.target.value})}
                  className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={editFormData.status || ""}
                  onChange={(e) => setEditFormData({...editFormData, status: e.target.value})}
                  className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="flex-1 px-3 py-1.5 text-xs border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-3 py-1.5 text-xs bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded hover:from-orange-600 hover:to-orange-700 shadow transition-all duration-200"
                >
                  Update Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeManagement;