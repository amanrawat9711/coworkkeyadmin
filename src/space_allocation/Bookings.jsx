// components/Bookings.js
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Search, X, Edit, Trash2, CheckCircle, AlertCircle } from 'lucide-react';
import { 
  getBookings, 
  createBooking, 
  updateBooking, 
  deleteBooking,
  getCustomers,
  getSpaceTypes
} from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function Bookings() {
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [spaceSearch, setSpaceSearch] = useState('');
  const [showSpaceDropdown, setShowSpaceDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedSpace, setSelectedSpace] = useState(null);
  const [notification, setNotification] = useState({
    show: false,
    message: '',
    type: 'success'
  });
  const [bookingType, setBookingType] = useState('floor');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm();

  const watchBookingType = watch('booking_type');

  // Check if mobile on mount and resize
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Auto-hide notification after 5 seconds
  useEffect(() => {
    if (notification.show) {
      const timer = setTimeout(() => {
        setNotification({ show: false, message: '', type: 'success' });
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notification.show]);

  // Update booking type when form field changes
  useEffect(() => {
    if (watchBookingType) {
      setBookingType(watchBookingType);
    }
  }, [watchBookingType]);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  const showNotification = (message, type = 'success') => {
    setNotification({
      show: true,
      message,
      type
    });
  };

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await getBookings();
      console.log('Bookings API Response:', res);
      
      let bookingsData = [];
      if (Array.isArray(res)) {
        bookingsData = res;
      } else if (res?.data) {
        bookingsData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        bookingsData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        bookingsData = Array.isArray(res.body) ? res.body : [];
      }
      
      setBookings(bookingsData);
    } catch (err) {
      console.error('Failed to load bookings:', err);
      showNotification('Failed to load bookings', 'error');
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async (search = '') => {
    try {
      const params = {};
      if (search) {
        params.search = search;
      }
      
      const res = await getCustomers(params);
      console.log('Customers API Response:', res);
      
      let customersData = [];
      if (Array.isArray(res)) {
        customersData = res;
      } else if (res?.data) {
        customersData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        customersData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        customersData = Array.isArray(res.body) ? res.body : [];
      }
      
      setCustomers(customersData);
    } catch (err) {
      console.error('Failed to load customers:', err);
      setCustomers([]);
    }
  };

  const fetchSpaces = async () => {
    try {
      const res = await getSpaceTypes();
      console.log('Spaces API Response:', res);
      
      let spacesData = [];
      if (Array.isArray(res)) {
        spacesData = res;
      } else if (res?.data) {
        spacesData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        spacesData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        spacesData = Array.isArray(res.body) ? res.body : [];
      }
      
      // Filter spaces with seat_count > 1 AND available seats
      const filteredSpaces = spacesData.filter(space => {
        const seatCount = parseInt(space.seat_count) || 0;
        const occupiedSeats = Array.isArray(space.seats) ? space.seats.filter(seat => seat.is_occupied).length : 0;
        const availableSeats = seatCount - occupiedSeats;
        return seatCount > 1 && availableSeats > 0;
      });
      
      setSpaces(filteredSpaces);
    } catch (err) {
      console.error('Failed to load spaces:', err);
      setSpaces([]);
    }
  };

  useEffect(() => {
    fetchBookings();
    fetchCustomers();
    fetchSpaces();
  }, []);

  // Fetch customers when customer search changes
  useEffect(() => {
    if (customerSearch) {
      const timer = setTimeout(() => {
        fetchCustomers(customerSearch);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setCustomers([]);
    }
  }, [customerSearch]);

  const onSubmit = async (data) => {
    try {
      if (!selectedSpace) {
        showNotification('Please select a space type', 'error');
        return;
      }

      const formData = {
        customer_id: parseInt(data.customer_id),
        space_type_id: parseInt(data.space_type_id),
        booking_type: data.booking_type,
        preferred_start_date: data.preferred_start_date,
        duration_months: parseInt(data.duration_months),
        quoted_price: parseFloat(data.quoted_price),
        notes: data.notes || '',
        status: editingId ? data.status : 'pending'
      };

      // Add seat_count only if booking_type is single_seat
      if (data.booking_type === 'single_seat' && data.seat_count) {
        formData.seat_count = parseInt(data.seat_count); // Changed from number_of_seats to seat_count
      }

      console.log('Sending to backend:', formData);

      if (editingId) {
        await updateBooking(editingId, formData);
        showNotification('Booking updated successfully!');
      } else {
        await createBooking(formData);
        showNotification('Booking created successfully!');
      }

      cancelForm();
      fetchBookings();
      fetchSpaces();

    } catch (err) {
      console.error('Error saving booking:', err.response?.data || err);
      const msg = err.response?.data?.message || 'Failed to save booking';
      showNotification(msg, 'error');
    }
  };

  const handleEdit = (booking) => {
    const customer = customers.find(c => c.id === booking.customer_id);
    const space = spaces.find(s => s.id === booking.space_type_id);
    
    setValue('customer_id', booking.customer_id || '');
    setValue('space_type_id', booking.space_type_id || '');
    setValue('booking_type', booking.booking_type || 'floor');
    setValue('preferred_start_date', booking.preferred_start_date ? booking.preferred_start_date.split('T')[0] : '');
    setValue('duration_months', booking.duration_months || '');
    setValue('quoted_price', booking.quoted_price || '');
    setValue('notes', booking.notes || '');
    setValue('status', booking.status || 'pending');
    
    // Set seat_count if it exists
    if (booking.seat_count) {
      setValue('seat_count', booking.seat_count); // Changed from number_of_seats to seat_count
    }
    
    if (booking.booking_type) {
      setBookingType(booking.booking_type);
    }
    
    if (customer) {
      setCustomerSearch(customer.customer_name || customer.contact_person_name || customer.name || '');
      setSelectedCustomer(customer);
    }
    
    if (space) {
      setSpaceSearch(space.name || '');
      setSelectedSpace(space);
    }
    
    setEditingId(booking.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this booking?')) {
      return;
    }

    try {
      await deleteBooking(id);
      showNotification('Booking deleted successfully!');
      fetchBookings();
      fetchSpaces();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Error deleting booking';
      showNotification(errorMessage, 'error');
    }
  };

  const cancelForm = () => {
    reset();
    setShowForm(false);
    setEditingId(null);
    setCustomerSearch('');
    setSpaceSearch('');
    setShowCustomerDropdown(false);
    setShowSpaceDropdown(false);
    setSelectedCustomer(null);
    setSelectedSpace(null);
    setBookingType('floor');
  };

  const handleCustomerSelect = (customer) => {
    console.log('Selected customer:', customer);
    setValue('customer_id', customer.id);
    setCustomerSearch(customer.customer_name || customer.contact_person_name || customer.name || '');
    setSelectedCustomer(customer);
    setShowCustomerDropdown(false);
  };

  const handleSpaceSelect = (space) => {
    setValue('space_type_id', space.id);
    setSpaceSearch(space.name || '');
    setSelectedSpace(space);
    setShowSpaceDropdown(false);
  };

  // Filter spaces based on search term
  const filteredSpaces = spaces.filter(space =>
    space.name?.toLowerCase().includes(spaceSearch.toLowerCase()) ||
    space.unit_number?.toLowerCase().includes(spaceSearch.toLowerCase())
  );

  const filteredBookings = bookings.filter((booking) =>
    booking.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    booking.space_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    booking.space_unit_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    booking.status?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getCustomerName = (customerId) => {
    const customer = customers.find(c => c.id === customerId);
    return customer ? (customer.customer_name || customer.contact_person_name || customer.name || 'Unknown') : 'Unknown';
  };

  const getSpaceName = (spaceId) => {
    const space = spaces.find(s => s.id === spaceId);
    return space ? space.name : 'Unknown';
  };

  const getSpaceDetails = (spaceId) => {
    const space = spaces.find(s => s.id === spaceId);
    if (!space) return 'Unknown';
    
    const seatCount = parseInt(space.seat_count) || 0;
    const occupiedSeats = Array.isArray(space.seats) ? space.seats.filter(seat => seat.is_occupied).length : 0;
    const availableSeats = seatCount - occupiedSeats;
    
    return {
      name: space.name,
      seatCount: seatCount,
      availableSeats: availableSeats,
      floor: space.floor_name || `Floor ${space.floor_number || 'N/A'}`
    };
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'confirmed': return 'bg-green-100 text-green-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusDisplay = (status) => {
    switch (status?.toLowerCase()) {
      case 'confirmed': return 'Confirmed';
      case 'pending': return 'Pending';
      case 'cancelled': return 'Cancelled';
      case 'completed': return 'Completed';
      default: return status || 'Pending';
    }
  };

  const getBookingTypeDisplay = (type) => {
    switch (type?.toLowerCase()) {
      case 'floor': return 'Floor/Office';
      case 'single_seat': return 'Single Seat';
      default: return type || 'Floor/Office';
    }
  };

  const calculateEndDate = (startDate, durationMonths) => {
    if (!startDate || !durationMonths) return 'N/A';
    const start = new Date(startDate);
    const end = new Date(start);
    end.setMonth(start.getMonth() + parseInt(durationMonths));
    return end.toLocaleDateString('en-GB');
  };

  return (
    <div className="flex h-screen bg-gray-50">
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
      
      {/* Main content area with proper sidebar spacing */}
      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{
          marginLeft: isMobile ? '0' : (sidebarCollapsed ? '4rem' : '16rem')
        }}
      >
        <Navbar
          onSidebarToggle={handleSidebarToggle}
          showHamburger={isMobile || !sidebarCollapsed}
        />
        
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 bg-gray-50 mt-14">
          <div className="max-w-7xl mx-auto text-xs">
            <div className="flex justify-between items-center mb-4">
              <h1 className="text-xl font-bold text-gray-800">Bookings</h1>
              <div className="text-sm font-medium text-gray-600">
                Total: <span className="font-bold text-orange-500">{bookings.length}</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap gap-2 mb-4 items-center justify-between">
              <div className="flex gap-2">
                <button
                  onClick={() => setShowForm(!showForm)}
                  className="bg-orange-500 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-orange-600 transition-colors"
                >
                  <Plus size={14} />
                  {showForm ? 'Cancel' : 'New Booking'}
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-2 top-1.5 text-gray-400" size={14} />
                <input
                  type="text"
                  placeholder="Search bookings..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-1.5 border rounded text-xs w-48 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            {/* Compact Form */}
            {showForm && (
              <div className="bg-white border rounded-lg shadow-xs p-4 mb-4 text-xs">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-base font-semibold text-gray-800">
                    {editingId ? 'Edit Booking' : 'Add New Booking'}
                  </h2>
                  <button 
                    onClick={cancelForm} 
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Customer Search */}
                  <div className="md:col-span-3 relative">
                    <label className="block font-medium mb-1 text-xs">
                      Customer <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => {
                        setCustomerSearch(e.target.value);
                        setShowCustomerDropdown(true);
                      }}
                      onFocus={() => setShowCustomerDropdown(true)}
                      placeholder="Search customer by name or email..."
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    />
                    <input 
                      type="hidden" 
                      {...register('customer_id', { required: 'Customer is required' })} 
                    />
                    
                    {showCustomerDropdown && customers.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {customers.map((customer) => (
                          <div
                            key={customer.id}
                            onClick={() => handleCustomerSelect(customer)}
                            className="px-3 py-2 text-xs hover:bg-orange-50 cursor-pointer border-b last:border-b-0"
                          >
                            <div className="font-medium">
                              {customer.customer_name || customer.contact_person_name || customer.name}
                            </div>
                            <div className="text-gray-600">
                              {customer.contact_email && `${customer.contact_email} • `}
                              {customer.contact_phone || customer.phone}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {errors.customer_id && (
                      <p className="text-red-500 text-xs mt-0.5">{errors.customer_id.message}</p>
                    )}
                  </div>

                  {/* Space Search */}
                  <div className="md:col-span-3 relative">
                    <label className="block font-medium mb-1 text-xs">
                      Space <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={spaceSearch}
                      onChange={(e) => {
                        setSpaceSearch(e.target.value);
                        setShowSpaceDropdown(true);
                      }}
                      onFocus={() => setShowSpaceDropdown(true)}
                      placeholder="Search space by name..."
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                    />
                    
                    <input
                      type="hidden"
                      {...register('space_type_id', { required: 'Space is required' })}
                    />
                    
                    {showSpaceDropdown && filteredSpaces.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredSpaces.map((space) => {
                          const seatCount = parseInt(space.seat_count) || 0;
                          const occupiedSeats = Array.isArray(space.seats) ? space.seats.filter(seat => seat.is_occupied).length : 0;
                          const availableSeats = seatCount - occupiedSeats;
                          
                          return (
                            <div
                              key={space.id}
                              onClick={() => handleSpaceSelect(space)}
                              className="px-3 py-2 text-xs hover:bg-orange-50 cursor-pointer border-b last:border-b-0"
                            >
                              <div className="font-medium">{space.name}</div>
                              <div className="text-gray-600">
                                Seats: {availableSeats}/{seatCount} • 
                                Floor: {space.floor_name || `Floor ${space.floor_number || 'N/A'}`} • 
                                Price: ₹{parseFloat(space.price_per_month || 0).toLocaleString('en-IN')}/month
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {selectedSpace && (
                      <div className="mt-1 text-xs text-green-600">
                        Selected: {selectedSpace.name} • 
                        Seats: {selectedSpace.seat_count} • 
                        Floor: {selectedSpace.floor_name || `Floor ${selectedSpace.floor_number || 'N/A'}`}
                      </div>
                    )}
                    {errors.space_type_id && (
                      <p className="text-red-500 text-xs mt-0.5">{errors.space_type_id.message}</p>
                    )}
                  </div>

                  {/* Booking Type */}
                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Booking Type <span className="text-red-500">*</span>
                    </label>
                    <select 
                      {...register('booking_type', { required: 'Booking type is required' })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      defaultValue="floor"
                    >
                      <option value="floor">Floor/Office</option>
                      <option value="single_seat">Single Seat</option>
                    </select>
                    {errors.booking_type && (
                      <p className="text-red-500 text-xs mt-0.5">{errors.booking_type.message}</p>
                    )}
                  </div>

                  {/* Seat Count - Conditionally shown for single_seat */}
                  {watchBookingType === 'single_seat' && (
                    <div>
                      <label className="block font-medium mb-1 text-xs">
                        Number of Seats <span className="text-red-500">*</span>
                      </label>
                      <input 
                        type="number"
                        min="1"
                        max={selectedSpace?.seat_count || 10}
                        {...register('seat_count', { // Changed from number_of_seats to seat_count
                          required: watchBookingType === 'single_seat' ? 'Number of seats is required' : false,
                          min: { value: 1, message: 'At least 1 seat required' },
                          max: { 
                            value: selectedSpace?.seat_count || 10, 
                            message: `Maximum ${selectedSpace?.seat_count || 10} seats available` 
                          }
                        })} 
                        className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                        placeholder="1"
                        defaultValue={1}
                      />
                      {errors.seat_count && (
                        <p className="text-red-500 text-xs mt-0.5">{errors.seat_count.message}</p>
                      )}
                      {selectedSpace && (
                        <p className="text-xs text-gray-500 mt-1">
                          Available seats in {selectedSpace.name}: {selectedSpace.seat_count}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Preferred Start Date <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="date"
                      {...register('preferred_start_date', { required: 'Start date is required' })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      min={new Date().toISOString().split('T')[0]}
                    />
                    {errors.preferred_start_date && <p className="text-red-500 text-xs mt-0.5">{errors.preferred_start_date.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Duration (Months) <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="number"
                      min="1"
                      max="60"
                      {...register('duration_months', { 
                        required: 'Duration is required',
                        min: { value: 1, message: 'Duration must be at least 1 month' },
                        max: { value: 60, message: 'Duration cannot exceed 60 months' }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="e.g., 6, 12"
                    />
                    {errors.duration_months && <p className="text-red-500 text-xs mt-0.5">{errors.duration_months.message}</p>}
                  </div>

                  <div>
                    <label className="block font-medium mb-1 text-xs">
                      Quoted Price (₹) <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="number"
                      step="0.01"
                      min="0"
                      {...register('quoted_price', { 
                        required: 'Price is required',
                        min: { value: 0, message: 'Price must be positive' }
                      })} 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500" 
                      placeholder="0.00"
                    />
                    {errors.quoted_price && <p className="text-red-500 text-xs mt-0.5">{errors.quoted_price.message}</p>}
                  </div>

                  {editingId && (
                    <div>
                      <label className="block font-medium mb-1 text-xs">
                        Status
                      </label>
                      <select 
                        {...register('status')} 
                        className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                  )}

                  <div className="md:col-span-3">
                    <label className="block font-medium mb-1 text-xs">Notes</label>
                    <textarea 
                      {...register('notes')} 
                      rows="3" 
                      className="w-full px-2 py-1 border rounded text-xs focus:ring-1 focus:ring-orange-500"
                      placeholder="Additional notes about the booking..."
                    ></textarea>
                  </div>

                  {/* Submit Buttons */}
                  <div className="md:col-span-3 flex gap-2 mt-2">
                    <button
                      type="submit"
                      className="bg-orange-500 text-white px-4 py-1.5 rounded font-medium hover:bg-orange-600 text-xs transition-colors"
                    >
                      {editingId ? 'Update Booking' : 'Save Booking'}
                    </button>
                    <button
                      type="button"
                      onClick={cancelForm}
                      className="bg-gray-500 text-white px-4 py-1.5 rounded font-medium hover:bg-gray-600 text-xs transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Table */}
            <div className="bg-white rounded-lg shadow-xs border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">ID</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Customer</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Space</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Booking Type</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Seats</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Start Date</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Duration</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">End Date</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Price</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Status</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Created</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr><td colSpan="12" className="text-center py-6">Loading bookings...</td></tr>
                    ) : filteredBookings.length === 0 ? (
                      <tr><td colSpan="12" className="text-center py-6 text-gray-500">
                        {bookings.length === 0 ? 'No bookings found' : 'No bookings match your search'}
                      </td></tr>
                    ) : (
                      filteredBookings.map((booking) => {
                        const spaceDetails = getSpaceDetails(booking.space_type_id);
                        
                        return (
                          <tr key={booking.id} className="hover:bg-gray-50">
                            <td className="px-3 py-2 font-medium">{booking.id}</td>
                            <td className="px-3 py-2 font-medium">
                              {getCustomerName(booking.customer_id)}
                            </td>
                            <td className="px-3 py-2">
                              <div>
                                <span className="px-1.5 py-0.5 text-xs bg-orange-100 text-orange-800 rounded mb-1 inline-block">
                                  {spaceDetails.name}
                                </span>
                                <div className="text-xs text-gray-500">
                                  {spaceDetails.floor}
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <span className={`px-1.5 py-0.5 text-xs rounded ${
                                booking.booking_type === 'floor' 
                                  ? 'bg-purple-100 text-purple-800' 
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {getBookingTypeDisplay(booking.booking_type)}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              {booking.booking_type === 'single_seat' ? (
                                <span className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-800 rounded">
                                  {booking.seat_count || 1} seat{booking.seat_count > 1 ? 's' : ''}
                                </span>
                              ) : (
                                <span className="text-gray-500">Full space</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-gray-600">
                              {booking.preferred_start_date ? new Date(booking.preferred_start_date).toLocaleDateString('en-GB') : 'N/A'}
                            </td>
                            <td className="px-3 py-2">
                              <span className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-800 rounded">
                                {booking.duration_months} months
                              </span>
                            </td>
                            <td className="px-3 py-2 text-gray-600">
                              {calculateEndDate(booking.preferred_start_date, booking.duration_months)}
                            </td>
                            <td className="px-3 py-2">
                              <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-800 rounded">
                                ₹{parseFloat(booking.quoted_price || 0).toLocaleString('en-IN')}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              <span className={`px-1.5 py-0.5 text-xs rounded ${getStatusColor(booking.status)}`}>
                                {getStatusDisplay(booking.status)}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-gray-500">
                              {booking.created_at ? new Date(booking.created_at).toLocaleDateString('en-GB') : 'N/A'}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex gap-2">
                                <button 
                                  onClick={() => handleEdit(booking)} 
                                  className="text-orange-500 hover:text-orange-700 transition-colors p-1 rounded hover:bg-orange-50"
                                  title="Edit Booking"
                                >
                                  <Edit size={14} />
                                </button>
                                <button 
                                  onClick={() => handleDelete(booking.id)} 
                                  className="text-red-500 hover:text-red-700 transition-colors p-1 rounded hover:bg-red-50"
                                  title="Delete Booking"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}