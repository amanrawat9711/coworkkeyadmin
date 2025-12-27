import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
// import { useHistory } from 'react-router-dom'; // For navigation
import { getUserDetails } from '../../api'; // <-- adjust if needed

export default function EmployeeRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortField, setSortField] = useState('personnel_id');
  const [sortOrder, setSortOrder] = useState('asc');
  const [searchId, setSearchId] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const recordsPerPage = 100;

//   const history = useHistory(); // For navigation

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await getUserDetails();
      console.log(response); // Check structure
      
      let data = [];

      // Fix: Get data from response.body
      if (response?.body && Array.isArray(response.body)) {
        data = response.body;
      } else {
        console.error('Invalid API response format');
      }

      // Apply search filter
      if (searchId) {
        data = data.filter(record => record.personnel_id?.toString().includes(searchId));
      }

      // Apply date filter
      if (dateFilter) {
        data = data.filter(record => record.date_time && record.date_time.startsWith(dateFilter));
      }

      // Apply sorting
      data = data.sort((a, b) => {
        if (!a[sortField] || !b[sortField]) return 0;
        const fieldA = a[sortField].toString().toLowerCase();
        const fieldB = b[sortField].toString().toLowerCase();
        if (sortOrder === 'asc') return fieldA > fieldB ? 1 : -1;
        else return fieldA < fieldB ? 1 : -1;
      });

      setRecords(data);
    } catch (error) {
      console.error('Error fetching records:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [sortField, sortOrder, searchId, dateFilter]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Pagination helpers
  const totalPages = Math.ceil(records.length / recordsPerPage);
  const currentRecords = records.slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage);

  const goToNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-white rounded-xl shadow overflow-hidden"
      >
        {/* Back Button */}
        <button
          onClick={() => history.push('/dashboard')} // Navigate back to the dashboard
          className="px-4 py-2 bg-gray-500 text-white rounded mb-4"
        >
          Back to Dashboard
        </button>

        {/* Filters */}
        <div className="p-4 flex flex-col md:flex-row gap-4 items-center">
          <input
            type="text"
            placeholder="Search Personnel ID"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            className="border rounded px-3 py-2 w-full md:w-1/3"
          />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="border rounded px-3 py-2 w-full md:w-1/3"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-300">
            <thead className="bg-gray-50">
              <tr>
                {[
                  'id',
                  'csv_file_name',
                  'personnel_id',
                  'first_name',
                  'last_name',
                  'card_number',
                  'device_name',
                  'event_point',
                  'verify_type',
                  'in_out_status',
                  'event_description',
                  'remarks',
                  'date_time',
                  'created_by',
                  'cost_centre',
                  'status',
                  'created_at',
                  'updated_at',
                ].map((field) => (
                  <th
                    key={field}
                    onClick={() => handleSort(field)}
                    className="px-4 py-2 text-left text-xs font-bold text-gray-700 uppercase tracking-wider cursor-pointer hover:text-blue-500"
                  >
                    {field.replaceAll('_', ' ')}
                    {sortField === field && (sortOrder === 'asc' ? ' ▲' : ' ▼')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="18" className="text-center py-10">
                    <div className="animate-spin h-10 w-10 border-4 border-blue-400 border-t-transparent rounded-full mx-auto"></div>
                  </td>
                </tr>
              ) : currentRecords.length === 0 ? (
                <tr>
                  <td colSpan="18" className="text-center py-10 text-gray-500">
                    No records found.
                  </td>
                </tr>
              ) : (
                currentRecords.map((record) => (
                  <motion.tr
                    layout
                    key={record.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="hover:bg-gray-50 text-sm"
                  >
                    <td className="px-4 py-2">{record.id}</td>
                    <td className="px-4 py-2">{record.csv_file_name}</td>
                    <td className="px-4 py-2">{record.personnel_id}</td>
                    <td className="px-4 py-2">{record.first_name}</td>
                    <td className="px-4 py-2">{record.last_name}</td>
                    <td className="px-4 py-2">{record.card_number}</td>
                    <td className="px-4 py-2">{record.device_name}</td>
                    <td className="px-4 py-2">{record.event_point}</td>
                    <td className="px-4 py-2">{record.verify_type}</td>
                    <td className="px-4 py-2">{record.in_out_status}</td>
                    <td className="px-4 py-2">{record.event_description}</td>
                    <td className="px-4 py-2">{record.remarks}</td>
                    <td className="px-4 py-2">{record.date_time}</td>
                    <td className="px-4 py-2">{record.created_by}</td>
                    <td className="px-4 py-2">{record.cost_centre}</td>
                    <td className="px-4 py-2">{record.status}</td>
                    <td className="px-4 py-2">{record.created_at}</td>
                    <td className="px-4 py-2">{record.updated_at}</td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex justify-between items-center mt-4">
          <button
            onClick={goToPreviousPage}
            disabled={currentPage === 1}
            className="px-4 py-2 bg-blue-500 text-white rounded disabled:bg-gray-300"
          >
            Previous
          </button>
          <span className="text-gray-700">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={goToNextPage}
            disabled={currentPage === totalPages}
            className="px-4 py-2 bg-blue-500 text-white rounded disabled:bg-gray-300"
          >
            Next
          </button>
        </div>
      </motion.div>
    </div>
  );
}
