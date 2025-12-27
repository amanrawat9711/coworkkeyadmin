import React, { useEffect, useState, useCallback } from "react";
import {
  createAllocation,
  getAllocations,
  updateAllocation,
  getBookings,
  getSpaceTypes,
} from "../api";
import { useForm } from "react-hook-form";
import {
  Plus,
  Search,
  Edit,
  Calendar,
  User,
  MapPin,
  Download,
  Filter,
  X,
  AlertCircle,
  CheckCircle,
  RefreshCw,
} from "lucide-react";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function AllocationPage() {
  const [allocations, setAllocations] = useState([]);
  const [spaceTypes, setSpaceTypes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [apiErrors, setApiErrors] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({
    show: false,
    message: '',
    type: 'success'
  });

  // Date Range Filter
  const [dateRange, setDateRange] = useState({ start: "", end: "" });

  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm();

  const watchedStartDate = watch("start_date");

  // Auto-hide notification after 5 seconds
  useEffect(() => {
    if (notification.show) {
      const timer = setTimeout(() => {
        setNotification({ show: false, message: '', type: 'success' });
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notification.show]);

  const showNotification = (message, type = 'success') => {
    setNotification({
      show: true,
      message,
      type
    });
  };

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

  // Fetch initial data
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [spaceRes, bookingRes, allocationRes] = await Promise.all([
        getSpaceTypes(),
        getBookings(),
        getAllocations(),
      ]);

      console.log('Space Types API Response:', spaceRes);
      console.log('Bookings API Response:', bookingRes);
      console.log('Allocations API Response:', allocationRes);

      // FIX: Handle different API response structures
      // For space types
      let spaceTypesData = [];
      if (Array.isArray(spaceRes)) {
        spaceTypesData = spaceRes;
      } else if (spaceRes?.data) {
        spaceTypesData = Array.isArray(spaceRes.data) ? spaceRes.data : [];
      } else if (spaceRes?.body?.data) {
        spaceTypesData = Array.isArray(spaceRes.body.data) ? spaceRes.body.data : [];
      } else if (spaceRes?.body) {
        spaceTypesData = Array.isArray(spaceRes.body) ? spaceRes.body : [];
      }
      setSpaceTypes(spaceTypesData);

      // For bookings
      let bookingsData = [];
      if (Array.isArray(bookingRes)) {
        bookingsData = bookingRes;
      } else if (bookingRes?.data) {
        bookingsData = Array.isArray(bookingRes.data) ? bookingRes.data : [];
      } else if (bookingRes?.body?.data) {
        bookingsData = Array.isArray(bookingRes.body.data) ? bookingRes.body.data : [];
      } else if (bookingRes?.body) {
        bookingsData = Array.isArray(bookingRes.body) ? bookingRes.body : [];
      }
      setBookings(bookingsData);

      // For allocations
      let allocationsData = [];
      if (Array.isArray(allocationRes)) {
        allocationsData = allocationRes;
      } else if (allocationRes?.data) {
        allocationsData = Array.isArray(allocationRes.data) ? allocationRes.data : [];
      } else if (allocationRes?.body?.data) {
        allocationsData = Array.isArray(allocationRes.body.data) ? allocationRes.body.data : [];
      } else if (allocationRes?.body) {
        allocationsData = Array.isArray(allocationRes.body) ? allocationRes.body : [];
      }
      setAllocations(allocationsData);
      
    } catch (error) {
      console.error("Error loading data:", error);
      showNotification('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data) => {
    try {
      setApiErrors(null);

      // Prevent duplicate booking allocation
      const isDuplicate = allocations.some(
        (a) => a.booking_id === Number(data.booking_id) && a.id !== editingId
      );

      if (isDuplicate && !editingId) {
        setApiErrors({ booking_id: ["This booking is already allocated to a space."] });
        return;
      }

      const formData = {
        booking_id: parseInt(data.booking_id),
        space_type_id: parseInt(data.space_type_id),
        start_date: data.start_date,
        end_date: data.end_date,
      };

      console.log('Sending allocation data:', formData);

      if (editingId) {
        await updateAllocation(editingId, formData);
        showNotification('Allocation updated successfully!');
      } else {
        await createAllocation(formData);
        showNotification('Allocation created successfully!');
      }

      resetForm();
      loadData();
    } catch (err) {
      console.error('Error saving allocation:', err.response?.data || err);
      const errorBody = err.response?.data;
      if (errorBody?.errors) {
        // Custom user-friendly messages
        const formattedErrors = {};
        if (errorBody.errors.booking_id?.includes("already been taken")) {
          formattedErrors.booking_id = ["This booking is already allocated."];
        }
        if (errorBody.errors.end_date?.includes("after start date")) {
          formattedErrors.end_date = ["End date must be after start date."];
        }
        if (errorBody.errors.space_type_id) {
          formattedErrors.space_type_id = errorBody.errors.space_type_id;
        }
        setApiErrors(formattedErrors);
      } else {
        const msg = errorBody?.message || 'Failed to save allocation';
        showNotification(msg, 'error');
        setApiErrors({ general: ["Something went wrong. Please try again."] });
      }
    }
  };

  const handleEdit = (alloc) => {
    setEditingId(alloc.id);
    setShowForm(true);
    reset({
      booking_id: alloc.booking_id,
      space_type_id: alloc.space_type_id,
      start_date: alloc.start_date ? alloc.start_date.split('T')[0] : '',
      end_date: alloc.end_date ? alloc.end_date.split('T')[0] : '',
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    reset();
    setEditingId(null);
    setShowForm(false);
    setApiErrors(null);
  };

  const handleNewAllocation = () => {
    setShowForm(true);
    setEditingId(null);
    reset();
    // Scroll to form
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 100);
  };

  const exportToCSV = () => {
    const headers = "ID,Booking ID,Customer,Space Type,Start Date,End Date\n";
    const rows = filteredAllocations
      .map((a) => {
        const customer = getBookingCustomer(a.booking_id);
        const spaceName = getSpaceTypeName(a.space_type_id);
        return `${a.id},${a.booking_id},"${customer}","${spaceName}",${a.start_date || ""},${a.end_date || ""}`;
      })
      .join("\n");

    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `allocations_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
  };

  // Get pending bookings count
  const pendingBookingsCount = bookings.filter(b => b.status === 'pending').length;

  // Filter logic
  const filteredAllocations = allocations.filter((alloc) => {
    const matchesSearch =
      alloc.id.toString().includes(searchTerm) ||
      alloc.booking_id.toString().includes(searchTerm) ||
      getBookingCustomer(alloc.booking_id).toLowerCase().includes(searchTerm.toLowerCase()) ||
      getSpaceTypeName(alloc.space_type_id).toLowerCase().includes(searchTerm.toLowerCase());

    const allocStart = alloc.start_date;
    const allocEnd = alloc.end_date;

    const withinDateRange =
      !dateRange.start ||
      !dateRange.end ||
      (allocStart >= dateRange.start && allocEnd <= dateRange.end) ||
      (allocStart <= dateRange.end && allocEnd >= dateRange.start);

    return matchesSearch && withinDateRange;
  });

  const getBookingCustomer = (bookingId) => {
    const booking = bookings.find((b) => b.id === bookingId);
    // FIX: Handle nested customer object or direct customer_name
    if (!booking) return "Unknown Booking";
    
    // Check if customer is nested object
    if (booking.customer && typeof booking.customer === 'object') {
      return booking.customer.customer_name || booking.customer.contact_person_name || booking.customer.name || "Unknown Customer";
    }
    
    return booking.customer_name || "Unknown Customer";
  };

  const getSpaceTypeName = (spaceTypeId) => {
    const spaceType = spaceTypes.find((s) => s.id === spaceTypeId);
    // Return the space type name directly
    return spaceType?.name || `Space Type ${spaceTypeId}`;
  };

  const getStatusColor = (startDate, endDate) => {
    const today = new Date().toISOString().split('T')[0];
    
    if (!startDate) return 'bg-gray-100 text-gray-800';
    if (endDate && endDate < today) return 'bg-red-100 text-red-800';
    if (startDate > today) return 'bg-blue-100 text-blue-800';
    return 'bg-green-100 text-green-800';
  };

  const getStatusDisplay = (startDate, endDate) => {
    const today = new Date().toISOString().split('T')[0];
    
    if (!startDate) return 'Pending';
    if (endDate && endDate < today) return 'Completed';
    if (startDate > today) return 'Upcoming';
    return 'Active';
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

      {/* Notification Toast */}
      {notification.show && (
        <div className={`fixed top-20 right-4 z-50 max-w-sm ${notification.type === 'success' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border rounded-lg shadow-lg p-4 flex items-start space-x-3 animate-slide-in`}>
          <div className={`flex-shrink-0 ${notification.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
            {notification.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
          </div>
          <div className="flex-1">
            <p className={`text-sm font-medium ${notification.type === 'success' ? 'text-green-800' : 'text-red-800'}`}>
              {notification.message}
            </p>
          </div>
          <button
            onClick={() => setNotification({ show: false, message: '', type: 'success' })}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div
        className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{
          marginLeft: isMobile ? "0" : sidebarCollapsed ? "4rem" : "16rem",
        }}
      >
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={true} />

        {/* FIX: Reduced padding and smaller text throughout */}
        <main className="flex-1 overflow-y-auto p-2 md:p-4 lg:p-6">
          <div className="max-w-7xl mx-auto">
            {/* Header - Made more compact */}
            <div className="bg-white rounded-lg shadow-sm border mb-4 mt-12">
              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                    <Calendar className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-gray-900">Allocation Manager</h1>
                    <p className="text-xs text-gray-500">Manage space allocations</p>
                  </div>
                </div>
                <div className="mt-2 sm:mt-0 flex space-x-2">
                  <button
                    onClick={() => loadData()}
                    className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white hover:bg-gray-50 flex items-center"
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Refresh
                  </button>
                  <button
                    onClick={exportToCSV}
                    className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white hover:bg-gray-50 flex items-center"
                  >
                    <Download className="h-3 w-3 mr-1" />
                    Export
                  </button>
                  <button
                    onClick={handleNewAllocation}
                    className="px-3 py-1.5 text-xs bg-orange-500 text-white rounded hover:bg-orange-600 flex items-center"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    New Allocation
                  </button>
                </div>
              </div>
            </div>

            {/* Stats - Made more compact */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div className="bg-white p-3 rounded-lg border shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Total Allocations</p>
                    <p className="text-xl font-bold text-gray-900">{allocations.length}</p>
                  </div>
                  <Calendar className="h-6 w-6 text-orange-500" />
                </div>
              </div>
              <div className="bg-white p-3 rounded-lg border shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Pending Bookings</p>
                    <p className="text-xl font-bold text-gray-900">
                      {pendingBookingsCount}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">Available for allocation</p>
                  </div>
                  <User className="h-6 w-6 text-blue-500" />
                </div>
              </div>
              <div className="bg-white p-3 rounded-lg border shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Space Types</p>
                    <p className="text-xl font-bold text-gray-900">{spaceTypes.length}</p>
                  </div>
                  <MapPin className="h-6 w-6 text-green-500" />
                </div>
              </div>
            </div>

            {/* Search & Date Filter - Made more compact */}
            <div className="bg-white rounded-lg shadow-sm border p-3 mb-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative col-span-1 md:col-span-2">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search by ID, customer, space..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 border rounded text-xs focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div className="flex gap-1">
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                    className="flex-1 px-2 py-1.5 border rounded text-xs"
                  />
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                    className="flex-1 px-2 py-1.5 border rounded text-xs"
                  />
                  {(dateRange.start || dateRange.end) && (
                    <button
                      onClick={() => setDateRange({ start: "", end: "" })}
                      className="text-gray-500 hover:text-red-600 p-1"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Form - Made more compact */}
            {showForm && (
              <div className="bg-white rounded-lg shadow-sm border p-4 mb-4">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-base font-semibold">
                    {editingId ? "Edit Allocation" : "New Allocation"}
                  </h2>
                  <button onClick={resetForm} className="text-gray-500 hover:text-gray-700">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {apiErrors && (
                  <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded flex items-start text-xs">
                    <AlertCircle className="h-3 w-3 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
                    <div className="text-red-800">
                      {Object.values(apiErrors).map((msgArr, i) => (
                        <div key={i}>{msgArr[0]}</div>
                      ))}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Booking <span className="text-red-500">*</span>
                    </label>
                    <select
                      {...register("booking_id", { required: "Booking is required" })}
                      className="w-full px-2 py-1.5 border rounded text-xs"
                      disabled={!!editingId}
                    >
                      <option value="">Select Booking</option>
                      {pendingBookingsCount === 0 ? (
                        <option value="" disabled className="text-gray-400">
                          No pending bookings available
                        </option>
                      ) : (
                        bookings.filter(b => b.status === 'pending').map((b) => (
                          <option key={b.id} value={b.id}>
                            #{b.id} - {getBookingCustomer(b.id)} (Pending)
                          </option>
                        ))
                      )}
                    </select>
                    {errors.booking_id && <p className="text-xs text-red-600 mt-1">{errors.booking_id.message}</p>}
                    {pendingBookingsCount === 0 && !editingId && (
                      <p className="text-xs text-amber-600 mt-1">
                        No pending bookings available. Please check booking status or refresh data.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Space Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      {...register("space_type_id", { required: "Space type is required" })}
                      className="w-full px-2 py-1.5 border rounded text-xs"
                    >
                      <option value="">Select Space Type</option>
                      {spaceTypes.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} - {s.seat_count} seats
                        </option>
                      ))}
                    </select>
                    {errors.space_type_id && <p className="text-xs text-red-600 mt-1">{errors.space_type_id.message}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Start Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      {...register("start_date", { required: "Start date is required" })}
                      className="w-full px-2 py-1.5 border rounded text-xs"
                    />
                    {errors.start_date && <p className="text-xs text-red-600 mt-1">{errors.start_date.message}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      End Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      min={watchedStartDate || undefined}
                      {...register("end_date", {
                        required: "End date is required",
                        validate: (value) =>
                          !watchedStartDate || value > watchedStartDate || "End date must be after start date",
                      })}
                      className="w-full px-2 py-1.5 border rounded text-xs"
                    />
                    {errors.end_date && <p className="text-xs text-red-600 mt-1">{errors.end_date.message}</p>}
                  </div>

                  <div className="md:col-span-2 flex justify-end gap-2 pt-3 border-t">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-3 py-1.5 text-xs border rounded hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs bg-orange-500 text-white rounded hover:bg-orange-600"
                      disabled={pendingBookingsCount === 0 && !editingId}
                    >
                      {editingId ? "Update" : "Create"} Allocation
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Table - Made more compact */}
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
              <div className="px-4 py-2 border-b flex justify-between items-center">
                <h3 className="text-sm font-medium text-gray-900">All Allocations</h3>
                <span className="text-xs text-gray-500">
                  Showing {filteredAllocations.length} of {allocations.length} allocations
                </span>
              </div>

              {loading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
                  <p className="text-sm text-gray-500 mt-2">Loading allocations...</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Booking</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Space Type</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Period</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredAllocations.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="py-8 text-center text-gray-500 text-sm">
                            <Calendar className="h-8 w-8 mx-auto text-gray-300 mb-2" />
                            <p>No allocations found</p>
                            {searchTerm || dateRange.start || dateRange.end ? (
                              <p className="text-xs text-gray-400 mt-1">
                                Try adjusting your search or filter criteria
                              </p>
                            ) : (
                              <button
                                onClick={handleNewAllocation}
                                className="mt-2 px-3 py-1.5 text-xs bg-orange-500 text-white rounded hover:bg-orange-600 inline-flex items-center"
                              >
                                <Plus className="h-3 w-3 mr-1" />
                                Create Your First Allocation
                              </button>
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredAllocations.map((alloc) => (
                          <tr key={alloc.id} className="hover:bg-gray-50">
                            <td className="px-3 py-2 text-xs font-medium">#{alloc.id}</td>
                            <td className="px-3 py-2 text-xs">
                              <div>Booking #{alloc.booking_id}</div>
                              <div className="text-xs text-gray-500">{getBookingCustomer(alloc.booking_id)}</div>
                            </td>
                            <td className="px-3 py-2 text-xs">{getSpaceTypeName(alloc.space_type_id)}</td>
                            <td className="px-3 py-2 text-xs">
                              <div>{alloc.start_date ? new Date(alloc.start_date).toLocaleDateString('en-GB') : "—"}</div>
                              <div className="text-xs text-gray-500">to {alloc.end_date ? new Date(alloc.end_date).toLocaleDateString('en-GB') : "—"}</div>
                            </td>
                            <td className="px-3 py-2">
                              <span className={`px-1.5 py-0.5 text-xs rounded-full ${getStatusColor(alloc.start_date, alloc.end_date)}`}>
                                {getStatusDisplay(alloc.start_date, alloc.end_date)}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                onClick={() => handleEdit(alloc)}
                                className="text-orange-600 hover:text-orange-800 text-xs font-medium"
                              >
                                <Edit className="h-3 w-3 inline mr-1" /> Edit
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}