import React, { useState, useEffect } from 'react';
import { getRecordsByDateRange } from '../../api';
import { format } from 'date-fns';

const SingleDateReport = () => {
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getRecordsByDateRange(selectedDate, 40);
      console.log('API Response:', response);
      setReport(response.body?.employees || []);
    } catch (err) {
      console.error('API Error:', err);
      setError(err.message.includes('422')
        ? 'Invalid date. Please try again.'
        : `Failed to load report: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedDate) {
      setError('Please select a date.');
      return;
    }
    fetchReport();
  };

  return (
    <div className="container mx-auto p-4 bg-gray-100 min-h-screen">
      <h1 className="text-2xl font-bold mb-4 text-center">Single Date Attendance Report</h1>

      {/* Date Input */}
      <div className="mb-6 flex justify-center">
        <div className="flex items-center space-x-4">
          <input
            type="date"
            value={selectedDate}
            onChange={handleDateChange}
            className="border rounded px-3 py-2"
          />
          <button
            onClick={handleSubmit}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Fetch Report'}
          </button>
        </div>
      </div>

      {error && (
        <div className="text-red-500 text-center mb-4">{error}</div>
      )}

      {report.length > 0 ? (
        report.map((employee) => (
          <div key={employee.personnel_id} className="bg-white p-6 rounded shadow-md mb-6">
            {/* Summary */}
            <div className="mb-6">
              <h2 className="text-xl font-semibold mb-2">Summary for {selectedDate}</h2>
              <p className="text-gray-700">
                Employee: {employee.first_name} {employee.last_name} (ID: {employee.personnel_id})<br />
                Total Records: {employee.records?.length || 0}<br />
                Check-ins: {employee.checkin_count}<br />
                Check-outs: {employee.checkout_count}<br />
                Total Break Time: {employee.break_times?.total_break_time_minutes ?? 0} minutes<br />
                Total Office Time: {employee.break_times?.total_office_time_minutes ?? 0} minutes<br />
                Net Effective Work Time: {employee.break_times?.net_effective_work_minutes ?? 0} minutes
              </p>
            </div>

            {/* Attendance Records Table */}
            {employee.records?.length > 0 && (
              <>
                <h3 className="text-lg font-semibold mb-2">Attendance Records</h3>
                <div className="overflow-x-auto">
                  <table className="w-full table-auto border-collapse mb-4">
                    <thead>
                      <tr className="bg-gray-200">
                        <th className="border px-4 py-2">Personnel Id</th>
                        <th className="border px-4 py-2">Event Point</th>
                        <th className="border px-4 py-2">Date Time</th>
                        <th className="border px-4 py-2">Device Name</th>
                        <th className="border px-4 py-2">Verify Type</th>
                        <th className="border px-4 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employee.records.map((record) => (
                        <tr key={record.id} className="hover:bg-gray-50">
                          <td className="border px-4 py-2">{record.personnel_id}</td>
                          <td className="border px-4 py-2">{record.event_point}</td>
                          <td className="border px-4 py-2">{record.date_time}</td>
                          <td className="border px-4 py-2">{record.device_name}</td>
                          <td className="border px-4 py-2">{record.verify_type}</td>
                          <td className="border px-4 py-2">{record.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Skipped Events */}
            {employee.break_times?.skipped_events?.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold mb-2">Skipped Events</h3>
                <ul className="list-disc pl-5">
                  {employee.break_times.skipped_events.map((event, idx) => (
                    <li key={idx} className="text-gray-700">
                      {event.event_point} at {event.date_time}: {event.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))
      ) : (
        <div className="text-center text-gray-600">No records found for the selected date.</div>
      )}
    </div>
  );
};

export default SingleDateReport;
