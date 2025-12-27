import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { getPaginatedEmployees } from '../../api'// adjust the path

export default function TotalRecords() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const pageSize = 100

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        const response = await getPaginatedEmployees(page, pageSize)
        setRecords(response?.data || [])
      } catch (error) {
        console.error('Error fetching records:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [page])

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="bg-white rounded-xl shadow-md overflow-hidden"
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Card Number</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Check-ins</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Check-outs</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Break Time</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Work Time</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {records.map((record) => (
              <motion.tr 
                key={record.personnel_id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="hover:bg-gray-50"
              >
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{record.personnel_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.first_name} {record.last_name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.card_number}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.checkin_count}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.checkout_count}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.total_break_time_minutes} mins</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.net_effective_work_minutes} mins</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Simple Pagination Controls */}
      <div className="flex justify-end p-4 space-x-2">
        <button 
          onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
          className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
          disabled={page === 1}
        >
          Prev
        </button>
        <button 
          onClick={() => setPage((prev) => prev + 1)}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Next
        </button>
      </div>
    </motion.div>
  )
}
