
import { useEffect, useState } from 'react';
import { listAdminThresholds, updateAdminThreshold } from '../api';
import Swal from 'sweetalert2';
import Sidebar from '../components/common/Sidebar';
import Navbar from '../components/common/Navbar';

export default function AdminThresholdReport() {
  const [thresholds, setThresholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [formData, setFormData] = useState({
    start_date_time: '',
    end_date_time: '',
    break_duration_minutes: '',
  })

  // Utility function to format ISO date to YYYY-MM-DD
  const formatDate = (isoString) => {
    if (!isoString) return 'N/A';
    try {
      const date = new Date(isoString);
      return date.toISOString().split('T')[0];
    } catch (err) {
      console.error('Error formatting date:', err);
      return 'N/A';
    }
  };

  // Utility function to format ISO date for datetime-local input
  const formatDateTimeLocal = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toISOString().slice(0, 16);
    } catch (err) {
      console.error('Error formatting datetime-local:', err);
      return '';
    }
  };

  const fetchThresholds = async () => {
    try {
      setLoading(true);
      const res = await listAdminThresholds();
      const data = res?.body?.thresholds || [];
      if (!Array.isArray(data)) {
        throw new Error('Invalid thresholds data');
      }
      setThresholds(data);
    } catch (err) {
      console.error('Error fetching thresholds:', err);
      Swal.fire({
        icon: 'error',
        title: 'Fetch Failed',
        text: `Failed to load thresholds: ${err.message || 'Unknown error'}`,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThresholds();
  }, []);

  const openEditModal = (threshold) => {
    setEditing(threshold);
    setFormData({
      start_date_time: formatDateTimeLocal(threshold.start_date_time),
      end_date_time: formatDateTimeLocal(threshold.end_date_time),
      break_duration_minutes: threshold.break_duration_minutes || '',
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleUpdate = async () => {
    try {
      if (!formData.start_date_time || !formData.end_date_time) {
        throw new Error('Start and end dates are required');
      }
      if (!formData.break_duration_minutes || isNaN(formData.break_duration_minutes)) {
        throw new Error('Break duration must be a valid number');
      }
      await updateAdminThreshold(editing.id, {
        start_date_time: new Date(formData.start_date_time).toISOString(),
        end_date_time: new Date(formData.end_date_time).toISOString(),
        break_duration_minutes: parseInt(formData.break_duration_minutes, 10),
      });
      Swal.fire({
        icon: 'success',
        title: 'Updated Successfully',
        text: `Threshold ID ${editing.id} updated`,
        confirmButtonColor: '#3085d6',
      });
      setEditing(null);
      fetchThresholds();
    } catch (err) {
      console.error('Error updating threshold:', err);
      Swal.fire({
        icon: 'error',
        title: 'Update Failed',
        text: `Failed to update threshold: ${err.message || 'Unknown error'}`,
      });
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
    <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
         <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
   
        <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-16 p-6 transition-all duration-300`}>
        <div className="pt-20 pl-64 pr-6 pb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-6">Admin Threshold Report</h1>

          {loading ? (
            <div className="text-center py-10 text-gray-500 flex items-center justify-center">
              <svg
                className="animate-spin h-5 w-5 mr-3 text-teal-500"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8h8a8 8 0 01-8 8 8 8 0 01-8-8z"
                ></path>
              </svg>
              Loading...
            </div>
          ) : thresholds.length === 0 ? (
            <div className="text-center py-10 text-gray-500 bg-white rounded-lg shadow">
              No thresholds found
            </div>
          ) : (
            <div className="overflow-x-auto bg-white shadow-lg rounded-lg">
              <table className="min-w-full text-sm divide-y divide-gray-200">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <tr>
                    <th className="p-4 text-left">ID</th>
                    <th className="p-4 text-left">Start Date</th>
                    <th className="p-4 text-left">End Date</th>
                    <th className="p-4 text-left">Break Duration</th>
                    <th className="p-4 text-left">Created At</th>
                    <th className="p-4 text-left">Updated At</th>
                    <th className="p-4 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {thresholds.map((t) => (
                    <tr key={t.id || Math.random()} className="hover:bg-gray-50">
                      <td className="p-4">{t.id || 'N/A'}</td>
                      <td className="p-4">{formatDate(t.start_date_time)}</td>
                      <td className="p-4">{formatDate(t.end_date_time)}</td>
                      <td className="p-4">{t.break_duration_minutes || 0} mins</td>
                      <td className="p-4">{formatDate(t.created_at)}</td>
                      <td className="p-4">{formatDate(t.updated_at)}</td>
                      <td className="p-4">
                        <button
                          onClick={() => openEditModal(t)}
                          className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 transition-colors"
                          aria-label={`Edit threshold ${t.id}`}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Edit Modal */}
          {editing && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
                <h2 className="text-2xl font-semibold text-gray-800 mb-6">
                  Edit Threshold (ID: {editing.id})
                </h2>
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Start Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      name="start_date_time"
                      value={formData.start_date_time}
                      onChange={handleChange}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                      required
                      aria-label="Start date and time"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      End Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      name="end_date_time"
                      value={formData.end_date_time}
                      onChange={handleChange}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                      required
                      aria-label="End date and time"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Break Duration (minutes)
                    </label>
                    <input
                      type="number"
                      name="break_duration_minutes"
                      value={formData.break_duration_minutes}
                      onChange={handleChange}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                      min="0"
                      required
                      aria-label="Break duration in minutes"
                    />
                  </div>
                  <div className="flex justify-end space-x-4 mt-6">
                    <button
                      onClick={() => setEditing(null)}
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
                      aria-label="Cancel edit"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleUpdate}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-colors"
                      aria-label="Update threshold"
                    >
                      Update
                    </button>
                  </div>
                </div>
              </div>
            </div>
              
     
          )}
        </div>
        </main>
      </div>

  );
}
