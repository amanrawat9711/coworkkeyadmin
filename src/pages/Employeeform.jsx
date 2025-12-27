import React, { useState, useEffect, useCallback } from "react";
import { createEmployee, getRoles, getDepartments } from "../api";
import { toast } from "react-toastify";
import { Plus, X, User, Building, Banknote, Shield, Upload, Camera, FileText, Image } from "lucide-react";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const EmployeeForm = () => {
  const [loading, setLoading] = useState(false);
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [profilePreview, setProfilePreview] = useState(null);

  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // Form state
  const [formData, setFormData] = useState({
    // Personal
    joiner_type: "New",
    name: "",
    gender: "Male",
    dob: "",
    department_id: "",
    mobile: "",
    email: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    pan_number: "",
    aadhaar_number: "",

    // Job
    old_organization: "",
    deputed_location: "",
    last_ctc: "",
    current_ctc_offered: "",
    tentative_doj: "",
    exact_doj: "",
    notice_period: "",
    notice_served: "No",
    job_role: "",
    job_description: "",
    anniversary_date: "",
    offer_letter_release_date: "",
    date_of_leaving: "",

    // Banking
    bank_name: "",
    account_holder_name: "",
    account_number: "",
    account_type: "Savings",
    ifsc_code: "",

    // Files
    profile_image: null,
    pan_card_image: null,
    aadhaar_card_image: null,
    offer_letter: null,
    cancel_cheque_image: null,
    leaving_letter: null,

    // Dynamic Role
    role_id: "",
  });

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

  // Helper function to safely extract array from API response
  const extractArrayFromResponse = (response) => {
    if (!response) return [];
    
    // Handle different possible response structures
    if (Array.isArray(response)) return response;
    if (Array.isArray(response.body)) return response.body;
    if (Array.isArray(response.data)) return response.data;
    if (response.body && Array.isArray(response.body.data)) return response.body.data;
    if (response.data && Array.isArray(response.data.data)) return response.data.data;
    
    console.warn("Unexpected API response structure:", response);
    return [];
  };

  // Fetch roles and departments
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [rolesRes, deptRes] = await Promise.all([
          getRoles(),
          getDepartments()
        ]);

        console.log("Roles API Response:", rolesRes);
        console.log("Departments API Response:", deptRes);

        // Safely extract arrays from API responses
        const rolesArray = extractArrayFromResponse(rolesRes);
        const deptArray = extractArrayFromResponse(deptRes);

        setRoles(rolesArray);
        setDepartments(deptArray);

        if (rolesArray.length === 0) {
          console.warn("No roles loaded from API");
        }
        if (deptArray.length === 0) {
          console.warn("No departments loaded from API");
        }

      } catch (error) {
        console.error("Error loading data:", error);
        toast.error("Failed to load roles or departments");
        
        // Set empty arrays as fallback
        setRoles([]);
        setDepartments([]);
      }
    };
    fetchData();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Convert to uppercase for PAN number
    if (name === 'pan_number') {
      setFormData((prev) => ({ ...prev, [name]: value.toUpperCase() }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleFileChange = (e) => {
    const { name, files } = e.target;
    const file = files[0];
    
    if (file) {
      setFormData((prev) => ({ ...prev, [name]: file }));
      
      // Create preview for profile image
      if (name === 'profile_image') {
        const reader = new FileReader();
        reader.onload = (e) => {
          setProfilePreview(e.target.result);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const handleProfileImageClick = () => {
    document.getElementById('profile_image_input').click();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate required fields
    const requiredFields = [
      'name', 'email', 'mobile', 'gender', 'dob', 'address', 'city', 'state', 
      'pincode', 'department_id', 'job_role', 'current_ctc_offered', 'pan_number', 
      'aadhaar_number', 'role_id'
    ];
    
    const missingFields = requiredFields.filter(field => !formData[field]);
    if (missingFields.length > 0) {
      toast.error("Please fill all required fields");
      return;
    }

    // Validate mobile number format (Indian mobile: starts with 6-9, 10 digits)
    const mobileRegex = /^[6-9]\d{9}$/;
    if (!mobileRegex.test(formData.mobile)) {
      toast.error("Please enter a valid 10-digit mobile number starting with 6-9");
      return;
    }

    // Validate PAN format
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!panRegex.test(formData.pan_number)) {
      toast.error("Please enter a valid PAN number (e.g., ABCDE1234F)");
      return;
    }

    // Validate Aadhaar format (12 digits)
    const aadhaarRegex = /^\d{12}$/;
    if (!aadhaarRegex.test(formData.aadhaar_number)) {
      toast.error("Please enter a valid 12-digit Aadhaar number");
      return;
    }

    // Validate pincode (6 digits)
    const pincodeRegex = /^\d{6}$/;
    if (!pincodeRegex.test(formData.pincode)) {
      toast.error("Please enter a valid 6-digit pincode");
      return;
    }

    setLoading(true);
    const data = new FormData();

    // Append all fields
    Object.keys(formData).forEach((key) => {
      if (formData[key] !== null && formData[key] !== "") {
        data.append(key, formData[key]);
      }
    });

    try {
      await createEmployee(data);
      toast.success("Employee created successfully!");
      // Reset form
      setFormData({
        joiner_type: "New",
        name: "",
        gender: "Male",
        dob: "",
        department_id: "",
        mobile: "",
        email: "",
        address: "",
        city: "",
        state: "",
        pincode: "",
        pan_number: "",
        aadhaar_number: "",
        old_organization: "",
        deputed_location: "",
        last_ctc: "",
        current_ctc_offered: "",
        tentative_doj: "",
        exact_doj: "",
        notice_period: "",
        notice_served: "No",
        job_role: "",
        job_description: "",
        anniversary_date: "",
        offer_letter_release_date: "",
        date_of_leaving: "",
        bank_name: "",
        account_holder_name: "",
        account_number: "",
        account_type: "Savings",
        ifsc_code: "",
        profile_image: null,
        pan_card_image: null,
        aadhaar_card_image: null,
        offer_letter: null,
        cancel_cheque_image: null,
        leaving_letter: null,
        role_id: "",
      });
      setProfilePreview(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const RequiredStar = () => <span className="text-red-500">*</span>;

  // Safe department name extraction
  const getDepartmentName = (dept) => {
    return dept?.name || dept?.department_name || `Department ${dept?.id}`;
  };

  // Safe role name extraction
  const getRoleName = (role) => {
    return role?.name || role?.role_name || `Role ${role?.id}`;
  };

  // File upload component
  const FileUploadField = ({ name, label, accept, icon: Icon }) => (
    <div className="col-span-1">
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={`${name}_input`}
          type="file"
          name={name}
          onChange={handleFileChange}
          accept={accept}
          className="hidden"
        />
        <label
          htmlFor={`${name}_input`}
          className="flex items-center justify-center w-full px-2 py-2 border-2 border-dashed border-orange-300 rounded-lg cursor-pointer hover:bg-orange-50 transition-colors group"
        >
          <div className="text-center">
            <Icon className="h-4 w-4 text-orange-500 mx-auto mb-1 group-hover:text-orange-600" />
            <span className="text-xs text-orange-600 group-hover:text-orange-700">Choose File</span>
          </div>
        </label>
      </div>
      {formData[name] && (
        <p className="text-xs text-green-600 mt-1 truncate">
          ✓ {formData[name].name}
        </p>
      )}
    </div>
  );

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
                    <h1 className="text-lg font-bold text-gray-900">Employee Onboarding</h1>
                    <p className="text-xs text-gray-500">Create new employee records</p>
                  </div>
                </div>
                <div className="mt-2 sm:mt-0 flex space-x-2">
                  <button
                    onClick={() => window.history.back()}
                    className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white hover:bg-gray-50 flex items-center transition-colors"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="px-3 py-1.5 text-xs bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded hover:from-orange-600 hover:to-orange-700 flex items-center disabled:opacity-50 transition-all duration-200 shadow"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    {loading ? "Creating..." : "Create Employee"}
                  </button>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Personal Information */}
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="bg-gradient-to-r from-orange-50 to-orange-100 px-4 py-2 border-b border-orange-200">
                  <div className="flex items-center space-x-2">
                    <User className="h-4 w-4 text-orange-600" />
                    <h3 className="text-sm font-semibold text-gray-900">Employee Information</h3>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Joiner Type <RequiredStar />
                      </label>
                      <select 
                        name="joiner_type" 
                        value={formData.joiner_type} 
                        onChange={handleChange} 
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                      >
                        <option value="New">New</option>
                        <option value="Old">Old</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Full Name <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="name" 
                        value={formData.name}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Gender <RequiredStar />
                      </label>
                      <select 
                        name="gender" 
                        value={formData.gender} 
                        onChange={handleChange} 
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Date of Birth <RequiredStar />
                      </label>
                      <input 
                        type="date" 
                        name="dob" 
                        value={formData.dob}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Department <RequiredStar />
                      </label>
                      <select 
                        name="department_id" 
                        value={formData.department_id}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                      >
                        <option value="">Select Department</option>
                        {Array.isArray(departments) && departments.map((dept) => (
                          <option key={dept.id} value={dept.id}>
                            {getDepartmentName(dept)}
                          </option>
                        ))}
                      </select>
                      {!Array.isArray(departments) || departments.length === 0 ? (
                        <p className="text-xs text-red-500 mt-1">No departments available</p>
                      ) : null}
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Mobile No <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="mobile" 
                        value={formData.mobile}
                        onChange={handleChange}
                        required
                        pattern="[6-9]\d{9}"
                        title="Enter a valid 10-digit mobile number starting with 6-9"
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Email Address <RequiredStar />
                      </label>
                      <input 
                        type="email" 
                        name="email" 
                        value={formData.email}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    {/* Profile Image Upload with Preview */}
                    <div className="col-span-1">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Profile Image
                      </label>
                      <div className="flex items-center space-x-3">
                        <div 
                          onClick={handleProfileImageClick}
                          className="w-16 h-16 border-2 border-dashed border-orange-300 rounded-lg flex items-center justify-center cursor-pointer hover:bg-orange-50 transition-colors group"
                        >
                          {profilePreview ? (
                            <img 
                              src={profilePreview} 
                              alt="Profile preview" 
                              className="w-14 h-14 rounded object-cover"
                            />
                          ) : (
                            <Camera className="h-5 w-5 text-orange-400 group-hover:text-orange-500" />
                          )}
                        </div>
                        <div className="flex-1">
                          <input
                            id="profile_image_input"
                            type="file"
                            name="profile_image"
                            onChange={handleFileChange}
                            accept="image/*"
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={handleProfileImageClick}
                            className="text-xs bg-orange-500 text-white px-3 py-1.5 rounded hover:bg-orange-600 transition-colors flex items-center space-x-1"
                          >
                            <Upload className="h-3 w-3" />
                            <span>Choose Image</span>
                          </button>
                          <p className="text-xs text-gray-500 mt-1">JPG, PNG (Max 2MB)</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="md:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Address <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="address" 
                        value={formData.address}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        City <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="city" 
                        value={formData.city}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        State <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="state" 
                        value={formData.state}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Pincode <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="pincode" 
                        value={formData.pincode}
                        onChange={handleChange}
                        required
                        maxLength={6}
                        pattern="\d{6}"
                        title="Enter a valid 6-digit pincode"
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        PAN Number <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="pan_number" 
                        value={formData.pan_number}
                        onChange={handleChange}
                        required
                        maxLength={10}
                        pattern="[A-Z]{5}[0-9]{4}[A-Z]{1}"
                        title="Enter a valid PAN number (e.g., ABCDE1234F)"
                        className="w-full px-2 py-1.5 border rounded text-xs uppercase focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <FileUploadField 
                      name="pan_card_image"
                      label="Upload PAN Card"
                      accept=".jpg,.jpeg,.png,.pdf"
                      icon={FileText}
                    />
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Aadhaar Number <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="aadhaar_number" 
                        value={formData.aadhaar_number}
                        onChange={handleChange}
                        required
                        maxLength={12}
                        pattern="\d{12}"
                        title="Enter a valid 12-digit Aadhaar number"
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <FileUploadField 
                      name="aadhaar_card_image"
                      label="Upload Aadhaar Card"
                      accept=".jpg,.jpeg,.png,.pdf"
                      icon={Image}
                    />
                  </div>
                </div>
              </div>

              {/* Organization Information */}
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="bg-gradient-to-r from-orange-50 to-orange-100 px-4 py-2 border-b border-orange-200">
                  <div className="flex items-center space-x-2">
                    <Building className="h-4 w-4 text-orange-600" />
                    <h3 className="text-sm font-semibold text-gray-900">Organization Information</h3>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Old Organization
                      </label>
                      <input 
                        type="text" 
                        name="old_organization" 
                        value={formData.old_organization}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Deputed Location
                      </label>
                      <input 
                        type="text" 
                        name="deputed_location" 
                        value={formData.deputed_location}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Last CTC
                      </label>
                      <input 
                        type="number" 
                        name="last_ctc" 
                        value={formData.last_ctc}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Current CTC Offered <RequiredStar />
                      </label>
                      <input 
                        type="number" 
                        name="current_ctc_offered" 
                        value={formData.current_ctc_offered}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Tentative Date of Joining
                      </label>
                      <input 
                        type="date" 
                        name="tentative_doj" 
                        value={formData.tentative_doj}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Exact Date of Joining
                      </label>
                      <input 
                        type="date" 
                        name="exact_doj" 
                        value={formData.exact_doj}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Notice Period
                      </label>
                      <input 
                        type="text" 
                        name="notice_period" 
                        value={formData.notice_period}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Notice Served
                      </label>
                      <select 
                        name="notice_served" 
                        value={formData.notice_served}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                      >
                        <option value="No">No</option>
                        <option value="Yes">Yes</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Job Role <RequiredStar />
                      </label>
                      <input 
                        type="text" 
                        name="job_role" 
                        value={formData.job_role}
                        onChange={handleChange}
                        required
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Job Description
                      </label>
                      <input 
                        type="text" 
                        name="job_description" 
                        value={formData.job_description}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Anniversary Date
                      </label>
                      <input 
                        type="date" 
                        name="anniversary_date" 
                        value={formData.anniversary_date}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Offer Letter Release Date
                      </label>
                      <input 
                        type="date" 
                        name="offer_letter_release_date" 
                        value={formData.offer_letter_release_date}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <FileUploadField 
                      name="offer_letter"
                      label="Upload Offer Letter"
                      accept=".pdf"
                      icon={FileText}
                    />
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Date of Leaving
                      </label>
                      <input 
                        type="date" 
                        name="date_of_leaving" 
                        value={formData.date_of_leaving}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <FileUploadField 
                      name="leaving_letter"
                      label="Upload Leaving Letter"
                      accept=".pdf"
                      icon={FileText}
                    />
                  </div>
                </div>
              </div>

              {/* Banking Information */}
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="bg-gradient-to-r from-orange-50 to-orange-100 px-4 py-2 border-b border-orange-200">
                  <div className="flex items-center space-x-2">
                    <Banknote className="h-4 w-4 text-orange-600" />
                    <h3 className="text-sm font-semibold text-gray-900">Banking Information</h3>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Bank Name
                      </label>
                      <input 
                        type="text" 
                        name="bank_name" 
                        value={formData.bank_name}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Account Holder Name
                      </label>
                      <input 
                        type="text" 
                        name="account_holder_name" 
                        value={formData.account_holder_name}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Account Number
                      </label>
                      <input 
                        type="text" 
                        name="account_number" 
                        value={formData.account_number}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Account Type
                      </label>
                      <select 
                        name="account_type" 
                        value={formData.account_type}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                      >
                        <option value="Savings">Savings</option>
                        <option value="Current">Current</option>
                        <option value="Salary">Salary</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        IFSC Code
                      </label>
                      <input 
                        type="text" 
                        name="ifsc_code" 
                        value={formData.ifsc_code}
                        onChange={handleChange}
                        className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors" 
                      />
                    </div>
                    
                    <FileUploadField 
                      name="cancel_cheque_image"
                      label="Upload Cancel Cheque"
                      accept=".jpg,.jpeg,.png,.pdf"
                      icon={FileText}
                    />
                  </div>
                </div>
              </div>

              {/* Role Assignment */}
              <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="bg-gradient-to-r from-orange-50 to-orange-100 px-4 py-2 border-b border-orange-200">
                  <div className="flex items-center space-x-2">
                    <Shield className="h-4 w-4 text-orange-600" />
                    <h3 className="text-sm font-semibold text-gray-900">Role Assignment</h3>
                  </div>
                </div>
                <div className="p-4">
                  <div className="max-w-md">
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Assign Role <RequiredStar />
                    </label>
                    <select
                      name="role_id"
                      value={formData.role_id}
                      onChange={handleChange}
                      required
                      className="w-full px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                    >
                      <option value="">-- Select Role --</option>
                      {Array.isArray(roles) && roles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {getRoleName(role)}
                        </option>
                      ))}
                    </select>
                    {!Array.isArray(roles) || roles.length === 0 ? (
                      <p className="text-xs text-red-500 mt-1">No roles available</p>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="bg-white rounded-lg shadow-sm border p-4">
                <div className="flex justify-center">
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-6 py-2 text-sm bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 flex items-center shadow transition-all duration-200"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {loading ? "Creating Employee..." : "Create Employee"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
};

export default EmployeeForm;