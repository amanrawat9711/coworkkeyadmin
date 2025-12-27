import React, { useState, useEffect, useCallback } from "react";
import { bookRoom, getMyBookings, getBookedSlots } from "../api.js";
import { getBuildings, getFloorsByBuilding, getConferenceRoomsByFloor } from "../api.js";
// Import the new API function
import { getUsersByType } from "../api.js";
import {
  Calendar,
  Clock,
  Users,
  Building,
  MapPin,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  User,
  Briefcase,
} from "lucide-react";
import { message } from "antd";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function RoomManagement() {
  const [form, setForm] = useState({
    conference_room_id: "",
    booking_date: "",
    start_time: "",
    end_time: "",
    title: "",
    // Add fields for customer/employee selection
    customer_id: "",
    employee_id: "",
  });
  
  // Data states
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState("");
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  
  // Bookings
  const [bookings, setBookings] = useState([]);
  
  // UI states
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  
  // Calendar states
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState("");
  const [timeSlots, setTimeSlots] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  
  // New states for user selection
  const [userType, setUserType] = useState(""); // "customer" or "employee"
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [searchCustomer, setSearchCustomer] = useState("");
  const [searchEmployee, setSearchEmployee] = useState("");
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [isUserSelectionCompleted, setIsUserSelectionCompleted] = useState(false);

  // ==========================
  // LAYOUT EFFECTS
  // ==========================
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) setIsMobileSidebarOpen((v) => !v);
    else setSidebarCollapsed((v) => !v);
  }, [isMobile]);

  // ==========================
  // FETCH INITIAL DATA
  // ==========================
  useEffect(() => {
    fetchBuildings();
    fetchBookings();
    setTimeSlots(generateTimeSlots());
  }, []);

  // Fetch users when userType changes
  useEffect(() => {
    if (userType) {
      fetchUsersByType(userType);
    }
  }, [userType]);

  // Filter customers based on search
  useEffect(() => {
    if (searchCustomer && customers.length > 0) {
      const filtered = customers.filter(customer =>
        customer.name?.toLowerCase().includes(searchCustomer.toLowerCase()) ||
        customer.email?.toLowerCase().includes(searchCustomer.toLowerCase())
      );
      setFilteredCustomers(filtered);
    } else {
      setFilteredCustomers(customers);
    }
  }, [searchCustomer, customers]);

  // Filter employees based on search
  useEffect(() => {
    if (searchEmployee && employees.length > 0) {
      const filtered = employees.filter(employee =>
        employee.name?.toLowerCase().includes(searchEmployee.toLowerCase()) ||
        employee.email?.toLowerCase().includes(searchEmployee.toLowerCase()) ||
        employee.department?.toLowerCase().includes(searchEmployee.toLowerCase())
      );
      setFilteredEmployees(filtered);
    } else {
      setFilteredEmployees(employees);
    }
  }, [searchEmployee, employees]);

  const fetchUsersByType = async (type) => {
    try {
      const res = await getUsersByType(type);
      console.log(`${type}s response:`, res);
      
      const data = res?.body?.data || [];
      
      if (type === "customer") {
        setCustomers(data);
        setFilteredCustomers(data);
      } else if (type === "employee") {
        setEmployees(data);
        setFilteredEmployees(data);
      }
    } catch (err) {
      console.error(`Failed to load ${type}s`, err);
      message.error(`Failed to load ${type}s`);
    }
  };

  const fetchBuildings = async () => {
    setFetching(true);
    try {
      const res = await getBuildings();
      console.log("Buildings response:", res);
      setBuildings(res?.body?.data || []);
    } catch (err) {
      console.error("Failed to load buildings", err);
      message.error("Failed to load buildings");
    } finally {
      setFetching(false);
    }
  };

  // When building changes → fetch floors
  useEffect(() => {
    if (selectedBuilding) {
      fetchFloors(selectedBuilding);
      setSelectedFloor("");
      setRooms([]);
      setSelectedRoom(null);
      setForm({ ...form, conference_room_id: "" });
      setSelectedDate("");
      setSelectedTimeSlot(null);
    }
  }, [selectedBuilding]);

  const fetchFloors = async (buildingId) => {
    setFetching(true);
    try {
      const res = await getFloorsByBuilding(buildingId);
      console.log("Floors response for building", buildingId, ":", res);
      setFloors(res?.body?.data || []);
    } catch (err) {
      console.error("Failed to load floors", err);
      message.error("Failed to load floors");
    } finally {
      setFetching(false);
    }
  };

  // When floor changes → fetch rooms
  useEffect(() => {
    if (selectedFloor) {
      fetchRooms(selectedFloor);
      setSelectedRoom(null);
      setForm({ ...form, conference_room_id: "" });
      setSelectedDate("");
      setSelectedTimeSlot(null);
    }
  }, [selectedFloor]);

  const fetchRooms = async (floorId) => {
    setFetching(true);
    try {
      const res = await getConferenceRoomsByFloor(floorId);
      console.log("Rooms response for floor", floorId, ":", res);
      setRooms(res?.body?.data || []);
    } catch (err) {
      console.error("Failed to load rooms", err);
      message.error("Failed to load rooms");
    } finally {
      setFetching(false);
    }
  };

  // Fetch bookings
  const fetchBookings = async () => {
    try {
      const res = await getMyBookings();
      console.log("Bookings response:", res);

      const raw = res?.body?.data;

      // handle both: Array OR Pagination object { data: [] }
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];

      setBookings(list);
    } catch (err) {
      console.error("Failed to fetch bookings", err);
      message.error("Failed to load bookings");
      setBookings([]); // keep it safe
    }
  };

  // ==========================
  // USER SELECTION HANDLERS
  // ==========================
  const handleUserTypeSelect = (type) => {
    setUserType(type);
    // Reset other selections
    setForm({
      ...form,
      customer_id: "",
      employee_id: "",
    });
    setIsUserSelectionCompleted(false);
  };

  const handleCustomerSelect = (customerId) => {
    setForm({
      ...form,
      customer_id: customerId,
      employee_id: "", // Clear employee if customer is selected
    });
    setIsUserSelectionCompleted(true);
    message.success("Customer selected. You can now proceed with booking.");
  };

  const handleEmployeeSelect = (employeeId) => {
    setForm({
      ...form,
      employee_id: employeeId,
      customer_id: "", // Clear customer if employee is selected
    });
    setIsUserSelectionCompleted(true);
    message.success("Employee selected. You can now proceed with booking.");
  };

  const handleResetSelection = () => {
    setUserType("");
    setForm({
      ...form,
      customer_id: "",
      employee_id: "",
    });
    setSearchCustomer("");
    setSearchEmployee("");
    setIsUserSelectionCompleted(false);
    setCustomers([]);
    setEmployees([]);
    setFilteredCustomers([]);
    setFilteredEmployees([]);
  };

  // ==========================
  // CALENDAR & TIME SLOTS
  // ==========================
  // Generate time slots from 8 AM to 8 PM, 1-hour intervals
  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 8; hour <= 20; hour++) {
      const startTime = `${hour.toString().padStart(2, "0")}:00`;
      const endTime = `${(hour + 1).toString().padStart(2, "0")}:00`;
      slots.push({
        startTime,
        endTime,
        label: `${startTime} - ${endTime}`,
      });
    }
    return slots;
  };

  // Fetch booked slots when room and date are selected
  useEffect(() => {
    if (form.conference_room_id && selectedDate) {
      fetchBookedSlots();
    }
  }, [form.conference_room_id, selectedDate]);

  // Update the fetchBookedSlots function in your component
  const fetchBookedSlots = async () => {
    try {
      if (!selectedDate || !form.conference_room_id) {
        setBookedSlots([]);
        return;
      }
      
      const date = selectedDate;
      const conferenceRoomId = parseInt(form.conference_room_id);
      
      console.log("Fetching booked slots with:", { date, conferenceRoomId });
      
      const res = await getBookedSlots(date, conferenceRoomId);
      
      console.log("Booked slots response:", res);
      
      // The API returns { body: { data: [array of bookings], success: true } }
      // So we just need to get the data array
      const bookedSlotsArray = res?.body?.data || [];
      
      console.log("Booked slots array:", bookedSlotsArray);
      
      // Directly set the booked slots
      setBookedSlots(bookedSlotsArray);
    } catch (err) {
      console.error("Failed to fetch booked slots:", err);
      
      // Log detailed error information
      if (err.response) {
        console.error("Error response:", err.response);
        console.error("Error status:", err.response.status);
        console.error("Error body:", err.response.body);
      }
      
      message.error(`Failed to load booked slots: ${err.message}`);
      setBookedSlots([]);
    }
  };
  
  // Check if a time slot is booked
  const isSlotBooked = (slot) => {
    if (!bookedSlots.length) return false;
    
    const slotStart = slot.startTime; // e.g., "12:00"
    const slotEnd = slot.endTime; // e.g., "13:00"
    
    return bookedSlots.some((bookedSlot) => {
      // Handle different time formats from API
      let bookedStart = "";
      let bookedEnd = "";
      
      if (bookedSlot.start_time) {
        // Format: "HH:MM:SS" or "HH:MM"
        bookedStart = bookedSlot.start_time.slice(0, 5);
      }
      
      if (bookedSlot.end_time) {
        // Format: "HH:MM:SS" or "HH:MM"
        bookedEnd = bookedSlot.end_time.slice(0, 5);
      }
      
      // Exact match for 1-hour slots
      return bookedStart === slotStart && bookedEnd === slotEnd;
    });
  };
  
  // Check if a time slot is selected
  const isSlotSelected = (slot) => {
    return (
      selectedTimeSlot &&
      selectedTimeSlot.startTime === slot.startTime &&
      selectedTimeSlot.endTime === slot.endTime
    );
  };
  
  // Handle time slot selection
  const handleSlotSelect = (slot) => {
    const bookedSlotData = bookedSlots.find((bs) => {
      const bsStart = bs.start_time?.slice(0, 5) || "";
      const bsEnd = bs.end_time?.slice(0, 5) || "";
      return bsStart === slot.startTime && bsEnd === slot.endTime;
    });
    
    if (bookedSlotData) {
      let messageText = "This time slot is already booked";
      if (bookedSlotData.title && bookedSlotData.title !== "booking data") {
        messageText += `: "${bookedSlotData.title}"`;
      }
      message.warning(messageText);
      return;
    }
    
    setSelectedTimeSlot(slot);
    setForm({
      ...form,
      start_time: slot.startTime,
      end_time: slot.endTime,
      booking_date: selectedDate,
    });
  };
  
  // Calendar navigation
  const navigateMonth = (direction) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setCurrentDate(newDate);
  };
  
  // Generate calendar days
  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    const startDay = firstDay.getDay();
    // Previous month days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const date = new Date(year, month - 1, prevMonthLastDay - i);
      days.push({
        date,
        isCurrentMonth: false,
        isToday: false,
      });
    }
    // Current month days
    const today = new Date();
    const todayStr = formatDateToYYYYMMDD(today);
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const date = new Date(year, month, i);
      const dateStr = formatDateToYYYYMMDD(date);
      days.push({
        date,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
      });
    }
    return days;
  };
  
  // Helper function to format date to YYYY-MM-DD (fixes timezone issue)
  const formatDateToYYYYMMDD = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  
  // Helper function to format date for display
  const formatDateForDisplay = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
  
  // Handle date selection
  const handleDateSelect = (date) => {
    const dateStr = formatDateToYYYYMMDD(date);
    setSelectedDate(dateStr);
    setSelectedTimeSlot(null);
    setForm({
      ...form,
      booking_date: dateStr,
      start_time: "",
      end_time: "",
    });
  };
  
  // ==========================
  // ROOM SELECTION
  // ==========================
  const handleRoomSelect = (roomId) => {
    const room = rooms.find((r) => r.id === Number(roomId));
    setSelectedRoom(room);
    setForm({ ...form, conference_room_id: String(roomId) });
    setSelectedDate("");
    setSelectedTimeSlot(null);
    setBookedSlots([]);
  };
  
  // ==========================
  // MODIFIED SUBMIT HANDLER
  // ==========================
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setSuccessMsg("");
    
    // Enhanced validation including user selection
    if (!form.customer_id && !form.employee_id) {
      message.error("Please select either a customer or an employee");
      return;
    }
    
    if (!form.conference_room_id) {
      message.error("Please select a room");
      return;
    }
    
    if (!selectedDate) {
      message.error("Please select a date");
      return;
    }
    
    if (!selectedTimeSlot) {
      message.error("Please select a time slot");
      return;
    }
    
    if (!form.title.trim()) {
      message.error("Please enter a meeting title");
      return;
    }
    
    setLoading(true);
    try {
      // Add user_type to the form data
      const bookingData = {
        ...form,
        user_type: form.customer_id ? "customer" : "employee",
        user_id: form.customer_id || form.employee_id,
      };
      
      const res = await bookRoom(bookingData);
      console.log("Booking submission response:", res);
      const newBooking = res?.body?.data;
      message.success("Booking created successfully!");
      
      // Add new booking to top
      if (newBooking) {
        setBookings((prev) => [newBooking, ...prev]);
      } else {
        fetchBookings();
      }
      
      // Reset form but keep user selection
      setForm({
        ...form,
        conference_room_id: "",
        booking_date: "",
        start_time: "",
        end_time: "",
        title: "",
      });
      setSelectedRoom(null);
      setSelectedDate("");
      setSelectedTimeSlot(null);
      
      // Refresh booked slots
      if (selectedDate && form.conference_room_id) {
        fetchBookedSlots();
      }
    } catch (error) {
      console.error("Booking error:", error);
      if (error?.response?.data?.errors) {
        setErrors(error.response.data.errors);
        message.error(error.response.data.message || "Validation error");
      } else {
        message.error("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-orange-50 to-yellow-50">
      <div className="flex">
        <Sidebar
          collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
          onToggle={handleSidebarToggle}
          isMobileSidebarOpen={isMobileSidebarOpen}
          onMobileSidebarToggle={setIsMobileSidebarOpen}
        />

        <div
          className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
          style={{
            marginLeft: isMobile ? "0" : sidebarCollapsed ? "4rem" : "16rem",
          }}
        >
          <Navbar
            onSidebarToggle={handleSidebarToggle}
            showHamburger={true}
          />

          <main className="flex-1 overflow-auto bg-gray-50 p-4 md:p-6 pt-10 md:pt-20">
            <div className="max-w-7xl mx-auto">
              {/* Header */}
              <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6 mb-4 md:mb-6">
                <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-gray-800 flex items-center gap-2 md:gap-3 mb-1 md:mb-2">
                  <Calendar className="text-orange-600 w-6 h-6 md:w-8 md:h-8" />
                  Conference Room Booking System
                </h1>
                <p className="text-sm md:text-base text-gray-600">
                  Book conference rooms for customers or employees
                </p>
              </div>
              
              {successMsg && (
                <div className="mb-4 md:mb-6 p-3 md:p-4 bg-green-50 border border-green-200 rounded-lg text-green-800 text-center font-medium text-sm md:text-base">
                  {successMsg}
                </div>
              )}
              
              {/* User Selection Section */}
              {!isUserSelectionCompleted && (
                <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6 mb-4 md:mb-6">
                  <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-3 md:mb-4 flex items-center gap-2">
                    <User className="text-orange-600 w-5 h-5 md:w-6 md:h-6" />
                    Select User Type for Booking
                  </h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6">
                    {/* Customer Selection Card */}
                    <div className="border border-gray-200 rounded-xl p-4 hover:border-orange-300 hover:shadow-md transition-all">
                      <div 
                        className="flex items-center justify-between cursor-pointer mb-3"
                        onClick={() => handleUserTypeSelect("customer")}
                      >
                        <div className="flex items-center gap-2">
                          <div className="p-2 bg-blue-50 rounded-lg">
                            <User className="text-blue-600 w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-800">Book for Customer</h3>
                            <p className="text-xs text-gray-500">External clients or visitors</p>
                          </div>
                        </div>
                        <div className={`w-4 h-4 rounded-full border-2 ${userType === "customer" ? 'bg-orange-500 border-orange-500' : 'border-gray-300'}`}></div>
                      </div>
                      
                      {userType === "customer" && (
                        <div className="space-y-3 mt-3">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <input
                              type="text"
                              placeholder="Search customers by name or email..."
                              value={searchCustomer}
                              onChange={(e) => setSearchCustomer(e.target.value)}
                              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                            />
                          </div>
                          
                          <div className="max-h-60 overflow-y-auto space-y-2">
                            {filteredCustomers.length === 0 ? (
                              <p className="text-center text-gray-500 text-sm py-4">
                                {searchCustomer ? "No customers found" : "No customers available"}
                              </p>
                            ) : (
                              filteredCustomers.map((customer) => (
                                <div
                                  key={customer.id}
                                  onClick={() => handleCustomerSelect(customer.id)}
                                  className={`p-3 border rounded-lg cursor-pointer transition-all ${form.customer_id === customer.id ? 'bg-orange-50 border-orange-300' : 'border-gray-200 hover:bg-gray-50'}`}
                                >
                                  <div className="font-medium text-gray-800">{customer.name}</div>
                                  <div className="text-xs text-gray-500 mt-1">{customer.email}</div>
                                  {customer.company && (
                                    <div className="text-xs text-gray-600 mt-1">Company: {customer.company}</div>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    
                    {/* Employee Selection Card */}
                    <div className="border border-gray-200 rounded-xl p-4 hover:border-orange-300 hover:shadow-md transition-all">
                      <div 
                        className="flex items-center justify-between cursor-pointer mb-3"
                        onClick={() => handleUserTypeSelect("employee")}
                      >
                        <div className="flex items-center gap-2">
                          <div className="p-2 bg-green-50 rounded-lg">
                            <Briefcase className="text-green-600 w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-800">Book for Employee</h3>
                            <p className="text-xs text-gray-500">Internal team members</p>
                          </div>
                        </div>
                        <div className={`w-4 h-4 rounded-full border-2 ${userType === "employee" ? 'bg-orange-500 border-orange-500' : 'border-gray-300'}`}></div>
                      </div>
                      
                      {userType === "employee" && (
                        <div className="space-y-3 mt-3">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <input
                              type="text"
                              placeholder="Search employees by name, email or department..."
                              value={searchEmployee}
                              onChange={(e) => setSearchEmployee(e.target.value)}
                              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                            />
                          </div>
                          
                          <div className="max-h-60 overflow-y-auto space-y-2">
                            {filteredEmployees.length === 0 ? (
                              <p className="text-center text-gray-500 text-sm py-4">
                                {searchEmployee ? "No employees found" : "No employees available"}
                              </p>
                            ) : (
                              filteredEmployees.map((employee) => (
                                <div
                                  key={employee.id}
                                  onClick={() => handleEmployeeSelect(employee.id)}
                                  className={`p-3 border rounded-lg cursor-pointer transition-all ${form.employee_id === employee.id ? 'bg-orange-50 border-orange-300' : 'border-gray-200 hover:bg-gray-50'}`}
                                >
                                  <div className="font-medium text-gray-800">{employee.name}</div>
                                  <div className="text-xs text-gray-500 mt-1">{employee.email}</div>
                                  {employee.department && (
                                    <div className="text-xs text-gray-600 mt-1">Department: {employee.department}</div>
                                  )}
                                  {employee.employee_id && (
                                    <div className="text-xs text-gray-600 mt-1">ID: {employee.employee_id}</div>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {userType && (
                    <button
                      onClick={handleResetSelection}
                      className="text-sm text-orange-600 hover:text-orange-800 font-medium"
                    >
                      ← Change selection
                    </button>
                  )}
                </div>
              )}
              
              {/* Booking Form (only show if user is selected) */}
              {isUserSelectionCompleted && (
                <>
                  {/* Selected User Info */}
                  <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6 mb-4 md:mb-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${form.customer_id ? 'bg-blue-50' : 'bg-green-50'}`}>
                          {form.customer_id ? (
                            <User className="text-blue-600 w-5 h-5" />
                          ) : (
                            <Briefcase className="text-green-600 w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-800">
                            {form.customer_id ? "Booking for Customer" : "Booking for Employee"}
                          </h3>
                          <p className="text-sm text-gray-600">
                            {form.customer_id 
                              ? filteredCustomers.find(c => c.id === form.customer_id)?.name || "Customer"
                              : filteredEmployees.find(e => e.id === form.employee_id)?.name || "Employee"}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={handleResetSelection}
                        className="text-sm text-gray-500 hover:text-orange-600 font-medium"
                      >
                        Change User
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid lg:grid-cols-2 gap-4 md:gap-6">
                    {/* Left Column - Booking Form */}
                    <div className="space-y-4 md:space-y-6">
                      {/* Room Selection Card */}
                      <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6">
                        <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-3 md:mb-4 flex items-center gap-2">
                          <Building className="text-orange-600 w-5 h-5 md:w-6 md:h-6" />
                          Select Room
                        </h2>
                        <div className="space-y-3 md:space-y-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1 md:mb-2">
                              Building
                            </label>
                            <select
                              value={selectedBuilding}
                              onChange={(e) => setSelectedBuilding(e.target.value)}
                              className="w-full px-3 md:px-4 py-2.5 md:py-3 border border-gray-300 rounded-lg md:rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white text-sm md:text-base"
                              disabled={fetching}
                            >
                              <option value="">Select Building</option>
                              {buildings.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1 md:mb-2">
                              Floor
                            </label>
                            <select
                              value={selectedFloor}
                              onChange={(e) => setSelectedFloor(e.target.value)}
                              className="w-full px-3 md:px-4 py-2.5 md:py-3 border border-gray-300 rounded-lg md:rounded-xl focus:ring-2 focus:ring-orange-500 text-sm md:text-base"
                              disabled={!selectedBuilding || fetching}
                            >
                              <option value="">Select Floor</option>
                              {floors.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name || `Floor ${f.floor_number}`}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1 md:mb-2">
                              Conference Room
                            </label>
                            <select
                              value={form.conference_room_id}
                              onChange={(e) => handleRoomSelect(e.target.value)}
                              className="w-full px-3 md:px-4 py-2.5 md:py-3 border border-gray-300 rounded-lg md:rounded-xl focus:ring-2 focus:ring-orange-500 text-sm md:text-base"
                              disabled={!selectedFloor || fetching}
                            >
                              <option value="">Select Room</option>
                              {rooms.map((room) => (
                                <option key={room.id} value={room.id}>
                                  {room.name} ({room.room_code}) - Capacity:{" "}
                                  {room.capacity}
                                </option>
                              ))}
                            </select>
                          </div>
                          {selectedRoom && (
                            <div className="p-3 md:p-4 bg-orange-50 border border-orange-200 rounded-lg md:rounded-xl">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <h4 className="font-semibold text-orange-900 text-base md:text-lg mb-1 md:mb-2">
                                    {selectedRoom.name}
                                  </h4>
                                  <div className="space-y-1 md:space-y-1.5 text-xs md:text-sm text-orange-800">
                                    <p className="flex items-center gap-1 md:gap-2">
                                      <span className="font-medium">Code:</span>{" "}
                                      {selectedRoom.room_code}
                                    </p>
                                    <p className="flex items-center gap-1 md:gap-2">
                                      <Users className="w-4 h-4 md:w-5 md:h-5" />
                                      <span className="font-medium">
                                        Capacity:
                                      </span>{" "}
                                      {selectedRoom.capacity} people
                                    </p>
                                    <p className="flex items-center gap-1 md:gap-2">
                                      <MapPin className="w-4 h-4 md:w-5 md:h-5" />
                                      <span className="font-medium">
                                        Location:
                                      </span>{" "}
                                      {selectedRoom.building}, {selectedRoom.floor}
                                    </p>
                                  </div>
                                </div>
                                <div
                                  className="w-3 h-3 md:w-4 md:h-4 rounded-full ml-2 md:ml-4 flex-shrink-0 mt-1"
                                  style={{
                                    backgroundColor: selectedRoom.color || "#ea580c",
                                  }}
                                ></div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      {/* Calendar Card */}
                      <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6">
                        <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-3 md:mb-4 flex items-center gap-2">
                          <Calendar className="text-orange-600 w-5 h-5 md:w-6 md:h-6" />
                          Select Date
                        </h2>
                        <div className="mb-3 md:mb-4">
                          <div className="flex items-center justify-between mb-3 md:mb-4">
                            <button
                              onClick={() => navigateMonth(-1)}
                              className="p-1.5 md:p-2 hover:bg-orange-50 rounded-lg"
                            >
                              <ChevronLeft className="w-5 h-5 md:w-6 md:h-6" />
                            </button>
                            <h3 className="font-semibold text-gray-700 text-sm md:text-base">
                              {currentDate.toLocaleDateString("en-US", {
                                month: "long",
                                year: "numeric",
                              })}
                            </h3>
                            <button
                              onClick={() => navigateMonth(1)}
                              className="p-1.5 md:p-2 hover:bg-orange-50 rounded-lg"
                            >
                              <ChevronRight className="w-5 h-5 md:w-6 md:h-6" />
                            </button>
                          </div>
                          <div className="grid grid-cols-7 gap-1 mb-1 md:mb-2">
                            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                              (day) => (
                                <div
                                  key={day}
                                  className="text-center text-xs md:text-sm font-medium text-gray-500 py-1"
                                >
                                  {day}
                                </div>
                              )
                            )}
                          </div>
                          <div className="grid grid-cols-7 gap-1">
                            {generateCalendarDays().map((day, index) => {
                              const dateStr = formatDateToYYYYMMDD(day.date);
                              const isSelected = dateStr === selectedDate;
                              const isPast = day.date < new Date() && !day.isToday;
                              return (
                                <button
                                  key={index}
                                  onClick={() =>
                                    !isPast && handleDateSelect(day.date)
                                  }
                                  disabled={isPast || !day.isCurrentMonth}
                                  className={`
                                    p-1.5 md:p-2 rounded-lg text-xs md:text-sm font-medium transition-colors
                                    ${!day.isCurrentMonth ? "text-gray-300" : ""}
                                    ${
                                      isPast ? "text-gray-300 cursor-not-allowed" : ""
                                    }
                                    ${
                                      day.isToday && !isSelected
                                        ? "bg-orange-50 text-orange-600"
                                        : ""
                                    }
                                    ${
                                      isSelected
                                        ? "bg-orange-600 text-white"
                                        : "hover:bg-orange-50"
                                    }
                                  `}
                                >
                                  {day.date.getDate()}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {selectedDate && (
                          <div className="mt-3 md:mt-4 pt-3 md:pt-4 border-t">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 md:mb-3">
                              <h4 className="font-medium text-gray-700 text-sm md:text-base">
                                Selected Date:
                              </h4>
                              <span className="bg-orange-100 text-orange-800 px-2 md:px-3 py-1 rounded-full text-xs md:text-sm font-medium">
                                {formatDateForDisplay(selectedDate)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Right Column - Time Slots & Booking Details */}
                    <div className="space-y-4 md:space-y-6">
                      {/* Time Slots Card */}
                      {selectedDate && form.conference_room_id && (
                        <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6">
                          <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-3 md:mb-4 flex items-center gap-2">
                            <Clock className="text-orange-600 w-5 h-5 md:w-6 md:h-6" />
                            Select Time Slot
                          </h2>
                          <p className="text-xs md:text-sm text-gray-600 mb-3 md:mb-4">
                            Booked slots are shown in red. Available slots are in
                            light orange. Click on an available slot to select.
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-3">
                            {timeSlots.map((slot, index) => {
                              const bookedSlotData = bookedSlots.find((bs) => {
                                // Find the exact matching slot
                                const bsStart = bs.start_time?.slice(0, 5) || "";
                                const bsEnd = bs.end_time?.slice(0, 5) || "";
                                return bsStart === slot.startTime && bsEnd === slot.endTime;
                              });
                              
                              const booked = !!bookedSlotData;
                              const selected = isSlotSelected(slot);
                              
                              return (
                                <button
                                  key={index}
                                  onClick={() => handleSlotSelect(slot)}
                                  disabled={booked}
                                  className={`
                                    p-2.5 md:p-4 rounded-lg border transition-all duration-200 text-center relative
                                    ${booked
                                      ? "bg-red-50 border-red-300 text-red-700 cursor-not-allowed font-medium"
                                      : selected
                                      ? "bg-orange-600 border-orange-600 text-white font-medium shadow-md"
                                      : "bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100 hover:border-orange-400 hover:text-orange-900 font-medium"
                                    }
                                  `}
                                >
                                  <div className="font-medium text-xs md:text-sm">{slot.startTime}</div>
                                  <div className="text-xs opacity-75">to</div>
                                  <div className="font-medium text-xs md:text-sm">{slot.endTime}</div>
                                  
                                  {/* Show booking status if booked */}
                                  {booked && (
                                    <div className="mt-1 md:mt-2">
                                      <div className="text-xs font-semibold text-red-600">
                                        Booked
                                      </div>
                                      {/* Show meeting title if available */}
                                      {bookedSlotData?.title && bookedSlotData.title !== "booking data" && (
                                        <div className="text-xs text-red-500 truncate max-w-full mt-0.5 md:mt-1">
                                          {bookedSlotData.title}
                                        </div>
                                      )}
                                      {/* Show status if available */}
                                      {bookedSlotData?.status && (
                                        <div className={`text-xs font-medium mt-1 px-2 py-0.5 rounded-full inline-block
                                          ${bookedSlotData.status === 'confirmed' || bookedSlotData.status === 'approved' 
                                            ? 'bg-green-100 text-green-800' 
                                            : bookedSlotData.status === 'pending' 
                                            ? 'bg-yellow-100 text-yellow-800'
                                            : 'bg-gray-100 text-gray-800'
                                          }`}
                                        >
                                          {bookedSlotData.status}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {selectedTimeSlot && (
                            <div className="mt-3 md:mt-4 p-3 md:p-4 bg-orange-50 border border-orange-200 rounded-lg md:rounded-xl">
                              <div className="flex items-center justify-between">
                                <div>
                                  <h4 className="font-semibold text-orange-900 text-sm md:text-base mb-0.5 md:mb-1">
                                    Selected Time Slot:
                                  </h4>
                                  <p className="text-orange-800 font-medium text-sm md:text-base">
                                    {selectedTimeSlot.startTime} -{" "}
                                    {selectedTimeSlot.endTime}
                                  </p>
                                </div>
                                <Check className="text-orange-600 w-5 h-5 md:w-6 md:h-6" />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {/* Booking Details Card */}
                      <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6">
                        <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-3 md:mb-4">
                          Booking Details
                        </h2>
                        <div className="space-y-3 md:space-y-4">
                          {/* Meeting Title */}
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1 md:mb-2">
                              Meeting Title
                            </label>
                            <input
                              type="text"
                              placeholder="e.g., Quarterly Review Meeting"
                              value={form.title}
                              onChange={(e) =>
                                setForm({ ...form, title: e.target.value })
                              }
                              className="w-full px-3 md:px-4 py-2.5 md:py-3 border border-gray-300 rounded-lg md:rounded-xl focus:ring-2 focus:ring-orange-500 text-sm md:text-base"
                              required
                            />
                          </div>
                          {/* Submit Button */}
                          <button
                            onClick={handleSubmit}
                            disabled={
                              loading ||
                              !form.conference_room_id ||
                              !selectedDate ||
                              !selectedTimeSlot ||
                              !form.title.trim()
                            }
                            className="w-full bg-gradient-to-r from-orange-600 to-yellow-600 text-white font-semibold py-3 md:py-3.5 rounded-lg md:rounded-xl hover:from-orange-700 hover:to-yellow-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base"
                          >
                            {loading ? (
                              <div className="flex items-center justify-center gap-2">
                                <div className="w-4 h-4 md:w-5 md:h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                Creating Booking...
                              </div>
                            ) : (
                              "Book Conference Room"
                            )}
                          </button>
                        </div>
                      </div>
                      
                      {/* My Bookings Card */}
                      <div className="bg-white rounded-xl md:rounded-2xl shadow-sm p-4 md:p-6">
                        <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-3 md:mb-4">
                          My Bookings
                        </h2>
                        {bookings.length === 0 ? (
                          <div className="text-center py-6 md:py-8">
                            <div className="w-12 h-12 md:w-16 md:h-16 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                              <Calendar className="text-orange-400 w-5 h-5 md:w-6 md:h-6" />
                            </div>
                            <p className="text-gray-500 text-sm md:text-base">No bookings yet</p>
                            <p className="text-xs md:text-sm text-gray-400 mt-1">
                              Create your first booking above
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2 md:space-y-3 max-h-64 md:max-h-80 overflow-y-auto pr-1 md:pr-2">
                            {bookings.map((b) => (
                              <div
                                key={b.id}
                                className="p-3 md:p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow"
                              >
                                <div className="flex justify-between items-start mb-1.5 md:mb-2">
                                  <div className="flex-1">
                                    <h4 className="font-bold text-gray-900 text-sm md:text-base">
                                      {b.title}
                                    </h4>
                                    <div className="flex items-center gap-1 md:gap-2 text-xs md:text-sm text-gray-600 mt-1">
                                      <Building className="w-3 h-3 md:w-4 md:h-4" />
                                      <span>{b.room?.name}</span>
                                      <span className="text-gray-400">•</span>
                                      <span>{b.room?.room_code}</span>
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 md:px-3 py-0.5 md:py-1 rounded-full text-xs font-medium ${
                                      b.status === "approved" ||
                                      b.status === "confirmed"
                                        ? "bg-green-100 text-green-800"
                                        : b.status === "pending"
                                        ? "bg-yellow-100 text-yellow-800"
                                        : "bg-red-100 text-red-800"
                                    }`}
                                  >
                                    {b.status}
                                  </span>
                                </div>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs md:text-sm text-gray-700 mt-2 md:mt-3">
                                  <div className="flex items-center gap-1">
                                    <Calendar className="text-gray-400 w-3 h-3 md:w-4 md:h-4" />
                                    <span>
                                      {new Date(b.booking_date).toLocaleDateString()}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Clock className="text-gray-400 w-3 h-3 md:w-4 md:h-4" />
                                    <span>
                                      {b.start_time} - {b.end_time}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}