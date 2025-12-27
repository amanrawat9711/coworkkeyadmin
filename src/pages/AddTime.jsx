import { useState } from 'react'
import Swal from 'sweetalert2'
import Sidebar from '../components/common/Sidebar'
import Navbar from '../components/common/Navbar'
import { storeAdminThreshold } from '../api'

export default function AddTime() {
  const [formData, setFormData] = useState({
    start_date_time: '',
    end_date_time: '',
    break_duration_minutes: ''
  })

  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      setLoading(true)
      const response = await storeAdminThreshold(formData)
      console.log('API response:', response)

      Swal.fire({
        icon: 'success',
        title: 'Time Added Successfully',
        text: 'Admin threshold has been saved.',
        confirmButtonColor: '#3085d6',
      })

      // Clear form
      setFormData({
        start_date_time: '',
        end_date_time: '',
        break_duration_minutes: ''
      })
    } catch (error) {
      console.error('Failed to submit:', error)

      Swal.fire({
        icon: 'error',
        title: 'Failed to Add Time',
        text: 'There was an error submitting the threshold. Please try again.',
        confirmButtonColor: '#e3342f',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <Sidebar />

      <div className="flex flex-col flex-grow">
        {/* Navbar */}
        <Navbar />

        {/* Page Content */}
        <main className="p-10 max-w-3xl mx-auto mt-40 bg-white rounded shadow">
          <h2 className="text-2xl font-semibold mb-6 text-gray-800">Add Admin Threshold Time</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Start Date Time */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="start_date_time">Start Date & Time</label>
              <input
                type="datetime-local"
                id="start_date_time"
                name="start_date_time"
                value={formData.start_date_time}
                onChange={handleChange}
                required
                className="w-full border rounded p-2"
              />
            </div>

            {/* End Date Time */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="end_date_time">End Date & Time</label>
              <input
                type="datetime-local"
                id="end_date_time"
                name="end_date_time"
                value={formData.end_date_time}
                onChange={handleChange}
                required
                className="w-full border rounded p-2"
              />
            </div>

            {/* Break Duration */}
            <div>
              <label className="block mb-1 font-medium" htmlFor="break_duration_minutes">Break Duration (minutes)</label>
              <input
                type="number"
                id="break_duration_minutes"
                name="break_duration_minutes"
                value={formData.break_duration_minutes}
                onChange={handleChange}
                required
                min="0"
                className="w-full border rounded p-2"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition-colors ${
                loading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {loading ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </main>
      </div>
    </div>
  )
}
