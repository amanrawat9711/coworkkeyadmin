import React, { useState, useEffect } from 'react';
import { Calendar, Download, Search, User, DoorOpen, Clock } from 'lucide-react';
import { getAllConferenceBookings } from '../api';
import { message } from 'antd';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { format } from 'date-fns';

// CSV Export
const exportToCSV = (data) => {
  if (!data.length) return message.warning("No data to export");

  const headers = ["ID", "Room", "Customer", "Date", "Time", "Title", "Status"];
  const rows = data.map(b => [
    b.id,
    b.room?.name || "N/A",
    b.customer?.customer_name || "N/A",
    b.booking_date.split("T")[0],
    `${b.start_time} - ${b.end_time}`,
    b.title || "-",
    b.status || "active"
  ]);

  const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `conference-bookings-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
};

export default function ConferenceBookingReport() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    start_date: '',
    end_date: '',
    room_name: '',
    customer_name: ''
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      if (filters.room_name) params.room_name = filters.room_name;
      if (filters.customer_name) params.customer_name = filters.customer_name;

      const res = await getAllConferenceBookings(params);
      console.log(res);
      
      if (res?.status === 200 && res.body) {
  setBookings(res.body);   // because body IS the array
}

    } catch (err) {
      message.error("Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [filters]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const handleSidebarToggle = () => {
    if (isMobile) setIsMobileSidebarOpen(v => !v);
    else setSidebarCollapsed(v => !v);
  };

  const filteredBookings = bookings.filter(b => {
    const roomMatch = !filters.room_name || 
      b.room?.name?.toLowerCase().includes(filters.room_name.toLowerCase());
    const custMatch = !filters.customer_name || 
      b.customer?.customer_name?.toLowerCase().includes(filters.customer_name.toLowerCase());
    return roomMatch && custMatch;
  });

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />

      <div className="flex-1 flex flex-col overflow-hidden"
        style={{ marginLeft: isMobile ? 0 : (sidebarCollapsed ? '4rem' : '16rem') }}>
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={true} />

        <main className="flex-1 overflow-auto p-3 pt-16">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="bg-white rounded-lg shadow-sm p-3 mb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <Calendar size={18} className="text-orange-600" />
                  Booking Report
                </h1>
                <p className="text-xs text-gray-500">Total: {filteredBookings.length} booking(s)</p>
              </div>
              <button
                onClick={() => exportToCSV(filteredBookings)}
                className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5"
              >
                <Download size={14} />
                Export CSV
              </button>
            </div>

            {/* Filters - Compact */}
            <div className="bg-white rounded-lg shadow-sm p-3 mb-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input
                  type="date"
                  value={filters.start_date}
                  onChange={e => setFilters(f => ({ ...f, start_date: e.target.value }))}
                  className="px-2 py-1.5 border rounded text-xs"
                  placeholder="Start Date"
                />
                <input
                  type="date"
                  value={filters.end_date}
                  onChange={e => setFilters(f => ({ ...f, end_date: e.target.value }))}
                  className="px-2 py-1.5 border rounded text-xs"
                />
                <div className="relative">
                  <Search size={14} className="absolute left-2 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    value={filters.room_name}
                    onChange={e => setFilters(f => ({ ...f, room_name: e.target.value }))}
                    placeholder="Room name..."
                    className="w-full pl-8 pr-2 py-1.5 border rounded text-xs"
                  />
                </div>
                <div className="relative">
                  <Search size={14} className="absolute left-2 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    value={filters.customer_name}
                    onChange={e => setFilters(f => ({ ...f, customer_name: e.target.value }))}
                    placeholder="Customer..."
                    className="w-full pl-8 pr-2 py-1.5 border rounded text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Table - Super Compact */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-xs text-gray-500">Loading...</div>
              ) : filteredBookings.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Calendar size={40} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-xs">No bookings found</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 text-gray-600 text-left text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2">Room</th>
                        <th className="px-3 py-2">Customer</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Time</th>
                        <th className="px-3 py-2">Title</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredBookings.map(booking => (
                        <tr key={booking.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <DoorOpen size={12} className="text-gray-400" />
                              <div>
                                <div className="font-medium text-gray-900">{booking.room?.name || "N/A"}</div>
                                <div className="text-xs text-gray-500">{booking.room?.room_code}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <User size={12} className="text-gray-400" />
                              <span className="font-medium">{booking.customer?.customer_name || "N/A"}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-gray-700">
                            {booking.booking_date.split("T")[0]}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1">
                              <Clock size={12} className="text-gray-400" />
                              <span>{booking.start_time} - {booking.end_time}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-gray-700 truncate max-w-32">
                            {booking.title || "-"}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                              booking.status === "confirmed" ? "bg-green-100 text-green-800" :
                              booking.status === "cancelled" ? "bg-red-100 text-red-800" :
                              "bg-yellow-100 text-yellow-800"
                            }`}>
                              {booking.status || "active"}
                            </span>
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
    </div>
  );
}