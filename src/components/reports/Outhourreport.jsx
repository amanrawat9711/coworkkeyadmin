import React, { useState, useEffect } from 'react';
import { format, parseISO, isAfter } from 'date-fns';
import { CSVLink } from 'react-csv';
import { FiSearch, FiDownload, FiCalendar } from 'react-icons/fi';
import { getOutHourReport } from '../../api'; // Assumes this is defined in api.js

const OutHourReport = () => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [filters, setFilters] = useState({ startDate: '', endDate: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showExportPrompt, setShowExportPrompt] = useState(false);

  // Preprocess records to combine IN and OUT events
  const preprocessRecords = (rawRecords) => {
    const groupedRecords = {};
    (rawRecords || []).forEach((record) => {
      if (!record.personnel_id || !record.concat_key || !record.event_point) {
        console.warn('Skipping invalid record:', record);
        return;
      }
      try {
        const timestamp = record.concat_key.split('|')[0];
        const date = format(parseISO(timestamp), 'yyyy-MM-dd');
        const key = `${record.personnel_id}_${date}`;
        const eventTime = parseISO(timestamp).getTime();

        if (!groupedRecords[key]) {
          groupedRecords[key] = {
            id: key,
            personnel_id: record.personnel_id.toString(),
            full_name: record.full_name || 'Unknown',
            date: date,
            in_time: null,
            out_time: null,
            in_time_ms: null,
            out_time_ms: null,
            working_hours: record.working_hours || '0',
            break_hours: record.break_hours || '0',
            total_office_hours: record.total_office_hours || '0',
            department: record.department || '',
            designation: record.designation || '',
            branch: record.branch || '',
          };
        }

        if (record.event_point === 'IN') {
          if (!groupedRecords[key].in_time_ms || eventTime < groupedRecords[key].in_time_ms) {
            groupedRecords[key].in_time = timestamp;
            groupedRecords[key].in_time_ms = eventTime;
          }
        } else if (record.event_point === 'OUT') {
          if (!groupedRecords[key].out_time_ms || eventTime > groupedRecords[key].out_time_ms) {
            groupedRecords[key].out_time = timestamp;
            groupedRecords[key].out_time_ms = eventTime;
          }
        }
      } catch (err) {
        console.warn('Error processing record:', record, err);
      }
    });

    return Object.values(groupedRecords).map(({ in_time_ms, out_time_ms, ...rest }) => rest);
  };

  // Fetch records based on date range
  useEffect(() => {
    const fetchRecords = async () => {
      if (!filters.startDate || !filters.endDate) return;
      try {
        setLoading(true);
        setError(null);
        const response = await getOutHourReport({
          startDate: filters.startDate,
          endDate: filters.endDate,
        });
        const recordsArray = Array.isArray(response?.body?.data) ? response.body.data : [];
        const processedRecords = preprocessRecords(recordsArray);
        setRecords(processedRecords);
        setFilteredRecords(processedRecords);
      } catch (err) {
        console.error('Fetch Error:', err);
        setError('Failed to fetch out hour records. Please try again.');
        setFilteredRecords([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRecords();
  }, [filters.startDate, filters.endDate]);

  // Handle filter input changes
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  // Handle search button
  const handleSearch = () => {
    console.log('Search applied with filters:', filters);
  };

  // CSV headers for export
  const csvHeaders = [
    { label: 'S.No', key: 'sno', transform: (_, index) => index + 1 },
    { label: 'Personnel ID', key: 'personnel_id' },
    { label: 'Full Name', key: 'full_name' },
    { label: 'Date', key: 'date' },
    {
      label: 'IN Time',
      key: 'in_time',
      transform: (value) => (value ? format(parseISO(value), 'HH:mm') : 'N/A'),
    },
    {
      label: 'OUT Time',
      key: 'out_time',
      transform: (value) => (value ? format(parseISO(value), 'HH:mm') : 'N/A'),
    },
    { label: 'Working Hours', key: 'working_hours' },
    { label: 'Break Hours', key: 'break_hours' },
    { label: 'Total Office Hours', key: 'total_office_hours' },
    { label: 'Department', key: 'department' },
    { label: 'Designation', key: 'designation' },
    { label: 'Branch', key: 'branch' },
  ];

  // Filter for Out Hour records (late outs after 18:00)
  const outHourRecords = filteredRecords.filter((record) => {
    if (!record.out_time) return false;
    try {
      const outDate = parseISO(record.out_time);
      const threshold = parseISO(`${record.date}T18:00:00`);
      return isAfter(outDate, threshold);
    } catch {
      console.warn('Invalid date for out hour check:', record);
      return false;
    }
  });

  // Format date and time for display
  const formatDateTime = (record) => {
    try {
      const date = format(parseISO(record.date), 'MMM dd, yyyy');
      const inTime = record.in_time ? format(parseISO(record.in_time), 'HH:mm') : 'N/A';
      const outTime = record.out_time ? format(parseISO(record.out_time), 'HH:mm') : 'N/A';
      return `${date} | IN: ${inTime} | OUT: ${outTime}`;
    } catch (err) {
      console.warn('Invalid date or time in record:', record, err);
      return 'N/A';
    }
  };

  // Handle export button click
  const handleExportClick = () => {
    setShowExportPrompt(true);
  };

  // Export data based on user selection
  const handleExportSelection = (type) => {
    setShowExportPrompt(false);
    if (type === 'all') {
      document.getElementById('export-all-csv').click();
    } else if (type === 'outhours') {
      document.getElementById('export-outhours-csv').click();
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50 p-5">
      <div className="w-full">
        <h1 className="text-xl font-bold text-gray-800 mb-4">Out Hour Report</h1>

        {/* Date Range Filters */}
        <div className="mb-4 p-3 bg-white rounded-md shadow-sm border border-gray-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                <FiCalendar className="text-gray-400 w-3 h-3" />
              </div>
              <input
                type="date"
                name="startDate"
                placeholder="Start Date"
                value={filters.startDate}
                onChange={handleFilterChange}
                className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
              />
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                <FiCalendar className="text-gray-400 w-3 h-3" />
              </div>
              <input
                type="date"
                name="endDate"
                placeholder="End Date"
                value={filters.endDate}
                onChange={handleFilterChange}
                className="pl-7 p-1 w-full border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleSearch}
              className="flex items-center bg-blue-600 text-white px-2 py-1 rounded-md hover:bg-blue-700 transition-colors text-xs"
              disabled={!filters.startDate || !filters.endDate}
            >
              <FiSearch className="mr-1 w-3 h-3" /> Search
            </button>
          </div>
        </div>

        {/* Export Button */}
        <div className="flex justify-end mb-4">
          <button
            onClick={handleExportClick}
            disabled={filteredRecords.length === 0}
            className={`flex items-center px-2 py-1 rounded-md text-xs transition-colors ${
              filteredRecords.length === 0
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            <FiDownload className="mr-1 w-3 h-3" /> Export CSV
          </button>
          <CSVLink
            id="export-all-csv"
            data={filteredRecords}
            headers={csvHeaders}
            filename="outhour_report_all.csv"
            className="hidden"
          />
          <CSVLink
            id="export-outhours-csv"
            data={outHourRecords}
            headers={csvHeaders}
            filename="outhour_report_lateouts.csv"
            className="hidden"
          />
        </div>

        {/* Export Prompt Modal */}
        {showExportPrompt && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded-md shadow-lg max-w-sm w-full">
              <h2 className="text-base font-semibold mb-3">Select Export Option</h2>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleExportSelection('all')}
                  className={`flex-1 px-2 py-1 rounded-md text-xs ${
                    filteredRecords.length === 0
                      ? 'bg-gray-400 text-white cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                  disabled={filteredRecords.length === 0}
                >
                  Export All Data
                </button>
                <button
                  onClick={() => handleExportSelection('outhours')}
                  className={`flex-1 px-2 py-1 rounded-md text-xs ${
                    outHourRecords.length === 0
                      ? 'bg-gray-400 text-white cursor-not-allowed'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                  disabled={outHourRecords.length === 0}
                >
                  Export Out Hours Only
                </button>
              </div>
              <button
                onClick={() => setShowExportPrompt(false)}
                className="mt-3 w-full px-2 py-1 rounded-md text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Report Table */}
        {loading ? (
          <div className="bg-white rounded-md shadow-sm p-6 text-center">
            <p className="text-gray-600 text-sm">Loading out hour records...</p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-md shadow-sm p-6 text-center">
            <p className="text-red-500 text-sm">{error}</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="bg-white rounded-md shadow-sm p-6 text-center">
            <p className="text-gray-600 text-sm">No records found. Please select a date range and search.</p>
          </div>
        ) : (
          <div className="bg-white rounded-md shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <th className="px-3 py-2">S.No</th>
                    <th className="px-3 py-2">Personnel</th>
                    <th className="px-3 py-2">Date & Time</th>
                    <th className="px-3 py-2">Hours</th>
                    <th className="px-3 py-2">Department</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredRecords.map((record, index) => {
                    const isLateOut = record.out_time && isAfter(parseISO(record.out_time), parseISO(`${record.date}T18:00:00`));
                    return (
                      <tr key={record.id} className={`hover:bg-gray-50 ${isLateOut ? 'bg-red-50' : ''}`}>
                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900">{index + 1}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="text-xs font-medium text-gray-900">{record.full_name}</div>
                          <div className="text-xs text-gray-500">ID: {record.personnel_id}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="text-xs text-gray-900">{formatDateTime(record)}</div>
                          {isLateOut && <div className="text-xs text-red-600 font-medium">Late Out</div>}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                          <div>Work: {record.working_hours || '0'}</div>
                          <div>Break: {record.break_hours || '0'}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-500">
                          <div>{record.department}</div>
                          <div>{record.designation}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OutHourReport;