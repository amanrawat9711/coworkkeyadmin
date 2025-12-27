import { useState } from 'react';
import { getEmployeeBreakReport } from '../../api';
import Navbar from '../common/Navbar';
import Sidebar from '../common/Sidebar';

export default function DailyReport() {
  const [date, setDate] = useState('');
  const [timePeriod, setTimePeriod] = useState('day');
  const [adminThreshold, setAdminThreshold] = useState(30); // Default threshold of 30 minutes
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    if (!date) {
      setError('Date is required.');
      return;
    }
  
    setError('');
    setLoading(true);
    setData(null);
  
    try {
      const res = await getEmployeeBreakReport(date, timePeriod);
      setData(res.body);
    } catch (err) {
      console.error('Error fetching employee break report:', err);
      setError('No data found or an error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (!data) return;
    
    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Add headers
    csvContent += "Name,ID,Card Number,Check-ins,Check-outs,Total Break Time,Threshold Status,Total Office Time,Total Working Time,Net Effective Work Time\n";
    
    // Add data row
    const thresholdStatus = data.total_break_time_minutes <= adminThreshold ? "Within Limit" : "Exceeded";
    csvContent += `"${data.first_name} ${data.last_name}",${data.personnel_id},${data.card_number},${data.checkin_count},${data.checkout_count},${data.total_break_time_minutes},"${thresholdStatus}",${data.total_office_time_minutes},${data.total_working_time_minutes},${data.net_effective_work_minutes}\n`;
    
    // Add break sessions if available
    if (data.break_sessions && data.break_sessions.length > 0) {
      csvContent += "\nBreak Sessions\n";
      csvContent += "Start Time,End Time,Duration (minutes)\n";
      data.break_sessions.forEach(session => {
        csvContent += `${session.start_time},${session.end_time},${session.duration}\n`;
      });
    }
    
    // Add in/out times
    csvContent += "\nIn/Out Times\n";
    csvContent += "Event,Time\n";
    data.in_out_times.forEach(time => {
      csvContent += `${time.event_point},${time.date_time}\n`;
    });
    
    // Create download link
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `break_report_${date}_${data.personnel_id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Check if break time is within threshold
  const isWithinThreshold = data && data.total_break_time_minutes <= adminThreshold;

  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar />
      <Sidebar />

      <main className="ml-64 pt-16 p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Employee Total Break Report</h1>

          {/* Filter Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 rounded-md shadow mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Time Period</label>
              <select
                value={timePeriod}
                onChange={(e) => setTimePeriod(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-md px-3 py-2"
              >
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Threshold (minutes)</label>
              <input
                type="number"
                value={adminThreshold}
                onChange={(e) => setAdminThreshold(Number(e.target.value))}
                className="mt-1 w-full border border-gray-300 rounded-md px-3 py-2"
                placeholder="Set break threshold"
              />
            </div>

            <div className="flex items-end space-x-2">
              <button
                onClick={handleSearch}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md w-full"
              >
                Search
              </button>
              {data && (
                <button
                  onClick={exportToCSV}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md"
                  title="Export to CSV"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Error */}
          {error && <div className="text-red-600 mb-4">{error}</div>}

          {/* Loading */}
          {loading && (
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          )}

          {/* Result */}
          {!loading && data && (
            <div className={`bg-white shadow-md rounded-lg p-6 ${isWithinThreshold ? 'border-l-4 border-green-500' : 'border-l-4 border-red-500'}`}>
              <div className="flex justify-between items-start">
                <h2 className="text-xl font-semibold mb-4">
                  {data.first_name} {data.last_name} (ID: {data.personnel_id})
                </h2>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${isWithinThreshold ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {isWithinThreshold ? 'Within Threshold' : 'Exceeds Threshold'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">General Information</h3>
                  <ul className="space-y-2 text-gray-700">
                    <li><strong>Card Number:</strong> {data.card_number}</li>
                    <li><strong>Check-ins:</strong> {data.checkin_count}</li>
                    <li><strong>Check-outs:</strong> {data.checkout_count}</li>
                    <li><strong>Time Period:</strong> {data.time_period}</li>
                    <li><strong>Total Office Time:</strong> {data.total_office_time_minutes} minutes</li>
                    <li><strong>Total Working Time:</strong> {data.total_working_time_minutes} minutes</li>
                    <li><strong>Net Effective Work Time:</strong> {data.net_effective_work_minutes} minutes</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">Break Information</h3>
                  <div className={`p-3 rounded-lg mb-3 ${isWithinThreshold ? 'bg-green-50' : 'bg-red-50'}`}>
                    <p className={`text-lg font-bold ${isWithinThreshold ? 'text-green-700' : 'text-red-700'}`}>
                      <strong>Total Break Time:</strong> {data.total_break_time_minutes} minutes
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                      Threshold: {adminThreshold} minutes
                    </p>
                    {!isWithinThreshold && (
                      <p className="text-sm text-red-600 mt-1">
                        Exceeds by {data.total_break_time_minutes - adminThreshold} minutes
                      </p>
                    )}
                  </div>
                  <p className={isWithinThreshold ? 'text-green-600' : 'text-red-600'}><strong>Message:</strong> {data.message}</p>
                </div>
              </div>

              <h3 className="mt-6 font-semibold text-gray-800">In/Out Times:</h3>
              <ul className="mt-2 pl-4 list-disc text-gray-700">
                {data.in_out_times.map((entry, idx) => (
                  <li key={idx}>{entry.event_point} - {entry.date_time}</li>
                ))}
              </ul>

              {data.break_sessions && data.break_sessions.length > 0 && (
                <>
                  <h3 className="mt-6 font-semibold text-gray-800">Break Sessions:</h3>
                  <ul className="mt-2 pl-4 list-disc text-gray-700">
                    {data.break_sessions.map((b, idx) => (
                      <li key={idx}>
                        From: {b.start_time} — To: {b.end_time} ({b.duration} min)
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}