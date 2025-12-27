import React, { useState, useEffect } from 'react';
import { getRecordsByDateRangeAll, getAdminThreshold } from '../../api';
import Sidebar from '../common/Sidebar';
import Navbar from '../common/Navbar';
import { CSVLink } from 'react-csv';
import * as XLSX from 'xlsx';
import moment from 'moment';

const DateRangeReport = () => {
  const [fromDate, setFromDate] = useState(moment().startOf('day').format('YYYY-MM-DD'));
  const [toDate, setToDate] = useState(moment().endOf('day').format('YYYY-MM-DD'));
  const [timePeriod, setTimePeriod] = useState('day');
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedEmployee, setExpandedEmployee] = useState(null);
  const [stats, setStats] = useState({
    totalEmployees: 0,
    totalCheckins: 0,
    totalCheckouts: 0,
    averageWorkHours: 0,
    averageBreakTime: 0,
  });
  const [thresholdCache, setThresholdCache] = useState({});

  // Toggle for debug logging (set to false in production)
  const DEBUG_MODE = true;

  const calculateDateRange = (period) => {
    switch (period) {
      case 'day':
        return {
          from: moment().startOf('day').format('YYYY-MM-DD'),
          to: moment().endOf('day').format('YYYY-MM-DD'),
        };
      case 'week':
        return {
          from: moment().startOf('week').format('YYYY-MM-DD'),
          to: moment().endOf('week').isAfter(moment())
            ? moment().endOf('day').format('YYYY-MM-DD')
            : moment().endOf('week').format('YYYY-MM-DD'),
        };
      case 'month':
        return {
          from: moment().startOf('month').format('YYYY-MM-DD'),
          to: moment().endOf('month').isAfter(moment())
            ? moment().endOf('day').format('YYYY-MM-DD')
            : moment().endOf('month').format('YYYY-MM-DD'),
        };
      default:
        return {
          from: moment().startOf('day').format('YYYY-MM-DD'),
          to: moment().endOf('day').format('YYYY-MM-DD'),
        };
    }
  };

  const handlePeriodChange = (period) => {
    setTimePeriod(period);
    const range = calculateDateRange(period);
    setFromDate(range.from);
    setToDate(range.to);
  };

  const checkAdminThreshold = async (date) => {
    // Check cache first
    if (thresholdCache[date]) {
      return thresholdCache[date];
    }

    try {
      const response = await getAdminThreshold(date);
      if (DEBUG_MODE) {
        console.log(`Admin Threshold for ${date}:`, JSON.stringify(response, null, 2));
      }

      if (!response.success) {
        console.warn(`Failed to fetch threshold for ${date}:`, response.message);
        return null;
      }

      const thresholds = response?.body?.thresholds || [];
      if (!thresholds.length) {
        console.warn(`No thresholds found for ${date}`);
        return null;
      }

      const targetDate = moment(date);
      for (const threshold of thresholds) {
        const start = moment(threshold.start_date_time);
        const end = moment(threshold.end_date_time);
        if (targetDate.isBetween(start, end, 'day', '[]')) {
          // Cache the result
          setThresholdCache(prev => ({
            ...prev,
            [date]: threshold.break_duration_minutes
          }));
          return threshold.break_duration_minutes;
        }
      }

      console.warn(`No valid threshold found for ${date} within date range`);
      return null;
    } catch (err) {
      console.error(`Failed to fetch admin threshold for ${date}:`, err);
      return null;
    }
  };

  const checkAdminThresholdForRange = async (from, to) => {
    const dates = [];
    let current = moment(from);
    while (current <= moment(to)) {
      dates.push(current.format('YYYY-MM-DD'));
      current.add(1, 'day');
    }

    const missingDates = [];
    
    for (const date of dates) {
      const threshold = await checkAdminThreshold(date);
      if (threshold === null) {
        missingDates.push(date);
      }
    }
    
    if (missingDates.length > 0) {
      return { 
        valid: false, 
        missingDates,
        message: `Missing thresholds for dates: ${missingDates.join(', ')}`
      };
    }
    
    return { valid: true };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setReport([]);
    setExpandedEmployee(null);

    // Validate dates
    const from = moment(fromDate, 'YYYY-MM-DD');
    const to = moment(toDate, 'YYYY-MM-DD');
    if (!from.isValid() || !to.isValid()) {
      setError('Please select valid dates.');
      setLoading(false);
      return;
    }
    if (from.isAfter(to)) {
      setError('From date cannot be after to date.');
      setLoading(false);
      return;
    }
    if (to.isAfter(moment())) {
      setError('To date cannot be in the future.');
      setLoading(false);
      return;
    }
    if (from.isBefore(moment().subtract(1, 'year'))) {
      setError('Date range is too far in the past. Please select a range within the last year.');
      setLoading(false);
      return;
    }
    if (to.diff(from, 'days') > 31) {
      setError('Date range exceeds 31 days. Please select a shorter range.');
      setLoading(false);
      return;
    }

    if (DEBUG_MODE) {
      console.log('API Request:', { fromDate, toDate });
    }

    // Check admin thresholds for the entire date range
    const thresholdCheck = await checkAdminThresholdForRange(fromDate, toDate);
    if (!thresholdCheck.valid) {
      setError(
        `No admin thresholds defined for some dates in the range. Missing thresholds for: ${thresholdCheck.missingDates.join(', ')}. Please configure thresholds for these dates.`
      );
      setLoading(false);
      return;
    }

    try {
      const data = await getRecordsByDateRangeAll(fromDate, toDate);
      if (DEBUG_MODE) {
        console.log('API Response:', JSON.stringify(data, null, 2));
      }

      const employees = Array.isArray(data.body?.employees) ? data.body.employees : [];
      if (employees.length === 0) {
        setError('No records found for the selected date range.');
      }

      const totalCheckins = employees.reduce((sum, emp) => sum + (emp.checkin_count || 0), 0);
      const totalCheckouts = employees.reduce((sum, emp) => sum + (emp.checkout_count || 0), 0);
      const totalWorkMinutes = employees.reduce(
        (sum, emp) => sum + (emp.break_times?.net_effective_work_minutes || 0),
        0
      );
      const totalBreakMinutes = employees.reduce(
        (sum, emp) => sum + (emp.break_times?.total_break_time_minutes || 0),
        0
      );

      setStats({
        totalEmployees: employees.length,
        totalCheckins,
        totalCheckouts,
        averageWorkHours: employees.length ? (totalWorkMinutes / employees.length / 60).toFixed(2) : 0,
        averageBreakTime: employees.length ? (totalBreakMinutes / employees.length / 60).toFixed(2) : 0,
      });

      setReport(employees);
    } catch (err) {
      console.error('API Error:', err.response?.data || err.message);
      let errorMessage = 'Failed to fetch attendance data. Please try again.';
      if (err.response?.status === 422 && err.response?.data?.error?.includes('admin threshold')) {
        errorMessage = `No admin threshold defined for one or more dates in the range. Please try a different date range or contact support to configure the admin threshold. (Error: ${err.response.data.error})`;
      } else if (err.response?.data?.error || err.response?.data?.message) {
        errorMessage = err.response.data.error || err.response.data.message;
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const toggleEmployeeExpand = (personnelId) => {
    setExpandedEmployee(expandedEmployee === personnelId ? null : personnelId);
  };

  const formatDuration = (minutes) => {
    if (!minutes && minutes !== 0) return '0h 0m';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const getTimePeriodMessage = () => {
    switch (timePeriod) {
      case 'day':
        return `Showing data for ${moment(fromDate).format('MMMM D, YYYY')}`;
      case 'week':
        return `Showing weekly data from ${moment(fromDate).format('MMM D')} to ${moment(toDate).format('MMM D, YYYY')}`;
      case 'month':
        return `Showing monthly data for ${moment(fromDate).format('MMMM YYYY')}`;
      default:
        return `Showing data from ${moment(fromDate).format('MMM D, YYYY')} to ${moment(toDate).format('MMM D, YYYY')}`;
    }
  };

  const exportToCSV = () => {
    const csvData = [];
    report.forEach((employee) => {
      (employee.records || []).forEach((record) => {
        csvData.push({
          Period: getTimePeriodMessage(),
          'Personnel ID': employee.personnel_id || '-',
          Name: `${employee.first_name || ''} ${employee.last_name || ''}`,
          'Card Number': employee.card_number || '-',
          'Event Point': record.event_point || '-',
          'Date Time': record.date_time ? moment(record.date_time).format('YYYY-MM-DD HH:mm:ss') : '-',
          'Device Name': record.device_name || '-',
          'Verify Type': record.verify_type || '-',
          Status: record.status || '-',
          'Total Break Time': formatDuration(employee.break_times?.total_break_time_minutes || 0),
          'Total Office Time': formatDuration(employee.break_times?.total_office_time_minutes || 0),
          'Net Work Time': formatDuration(employee.break_times?.net_effective_work_minutes || 0),
          'Extra Time': formatDuration(employee.break_times?.extra_time_consumer_minutes || 0),
          'Daily Break Time': formatDuration(employee.break_times?.daily_break_time_minutes || 0),
          'Weekly Break Time': formatDuration(employee.break_times?.weekly_break_time_minutes || 0),
          'Monthly Break Time': formatDuration(employee.break_times?.monthly_break_time_minutes || 0),
          'Admin Threshold': employee.break_times?.admin_threshold || 0,
          'Adjusted Threshold': employee.break_times?.adjusted_threshold || 0,
        });
      });
    });
    return csvData;
  };

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(exportToCSV());
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance Report');
    XLSX.writeFile(workbook, `Attendance_Report_${timePeriod}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  useEffect(() => {
    handleSubmit({ preventDefault: () => {} });
  }, []);

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <div className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-16 h-full flex flex-col transition-all duration-300`}>
          <div className="bg-white shadow-sm z-10">
            <div className="max-w-7xl mx-auto px-6 py-4">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">Employee Attendance Report</h1>
                  <p className="text-sm text-gray-600 mt-1">{getTimePeriodMessage()}</p>
                </div>
                {report.length > 0 && (
                  <div className="flex space-x-2">
                    <CSVLink
                      data={exportToCSV()}
                      filename={`attendance_report_${timePeriod}_${new Date().toISOString().slice(0, 10)}.csv`}
                      className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded text-sm flex items-center"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      Export CSV
                    </CSVLink>
                    <button
                      onClick={exportToExcel}
                      className="bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded text-sm flex items-center"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      Export Excel
                    </button>
                  </div>
                )}
              </div>

              {report.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
                  <div className="bg-blue-50 rounded-lg shadow p-4">
                    <h3 className="text-sm font-medium text-gray-500">Total Employees</h3>
                    <p className="text-2xl font-semibold text-gray-800">{stats.totalEmployees}</p>
                  </div>
                  <div className="bg-green-50 rounded-lg shadow p-4">
                    <h3 className="text-sm font-medium text-gray-500">Total Check-ins</h3>
                    <p className="text-2xl font-semibold text-blue-600">{stats.totalCheckins}</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg shadow p-4">
                    <h3 className="text-sm font-medium text-gray-500">Avg Work Hours</h3>
                    <p className="text-2xl font-semibold text-green-600">{stats.averageWorkHours} hrs</p>
                  </div>
                  <div className="bg-orange-50 rounded-lg shadow p-4">
                    <h3 className="text-sm font-medium text-gray-500">Avg Break Time</h3>
                    <p className="text-2xl font-semibold text-orange-600">{stats.averageBreakTime} hrs</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-6 py-6">
              <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 mb-8">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Time Period</label>
                    <select
                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      value={timePeriod}
                      onChange={(e) => handlePeriodChange(e.target.value)}
                    >
                      <option value="day">Daily</option>
                      <option value="week">Weekly</option>
                      <option value="month">Monthly</option>
                      <option value="custom">Custom Range</option>
                    </select>
                  </div>
                  {timePeriod === 'custom' && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
                        <input
                          type="date"
                          className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          value={fromDate}
                          onChange={(e) => setFromDate(e.target.value)}
                          max={moment().format('YYYY-MM-DD')}
                          min={moment().subtract(1, 'year').format('YYYY-MM-DD')}
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
                        <input
                          type="date"
                          className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          value={toDate}
                          onChange={(e) => setToDate(e.target.value)}
                          max={moment().format('YYYY-MM-DD')}
                          min={fromDate}
                          required
                        />
                      </div>
                    </>
                  )}
                  <div className="flex items-end justify-center space-x-2 col-span-2">
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded transition duration-200 w-full flex items-center justify-center"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Loading...
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                          Generate Report
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>

              {error && (
                <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-lg shadow-md">
                  <div className="flex items-center">
                    <svg
                      className="h-6 w-6 text-red-500 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      ></path>
                    </svg>
                    <div>
                      <p className="font-medium">{error}</p>
                      {error.includes('Missing thresholds') && (
                        <p className="text-sm mt-1">
                          Please configure thresholds in the admin settings or contact your administrator.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {report.length > 0 ? (
                <div className="space-y-4 pb-6">
                  {report.map((employee) => (
                    <div key={employee.personnel_id} className="bg-white rounded-lg shadow-md overflow-hidden">
                      <div
                        className="px-6 py-4 border-b cursor-pointer hover:bg-gray-50 transition-colors duration-150"
                        onClick={() => toggleEmployeeExpand(employee.personnel_id)}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-4">
                            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                              <span className="text-blue-600 font-medium">
                                {employee.first_name?.charAt(0) || ''}{employee.last_name?.charAt(0) || ''}
                              </span>
                            </div>
                            <div>
                              <h2 className="text-lg font-semibold text-gray-800">
                                {employee.first_name || '-'} {employee.last_name || '-'}
                              </h2>
                              <div className="flex flex-wrap gap-4 mt-1 text-sm">
                                <div>
                                  <span className="text-gray-500">ID:</span>{' '}
                                  <span className="font-medium">{employee.personnel_id || '-'}</span>
                                </div>
                                <div>
                                  <span className="text-gray-500">Card:</span>{' '}
                                  <span className="font-medium">{employee.card_number || '-'}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-4">
                            <div className="text-center">
                              <div className="text-blue-600 font-medium">{employee.checkin_count || 0}</div>
                              <div className="text-xs text-gray-500">Check-ins</div>
                            </div>
                            <div className="text-center">
                              <div className="text-green-600 font-medium">{employee.checkout_count || 0}</div>
                              <div className="text-xs text-gray-500">Check-outs</div>
                            </div>
                            <div className="text-center">
                              <div className="text-purple-600 font-medium">
                                {formatDuration(employee.break_times?.total_break_time_minutes || 0)}
                              </div>
                              <div className="text-xs text-gray-500">Break Time</div>
                            </div>
                            <div className="text-center">
                              <div className="text-indigo-600 font-medium">
                                {formatDuration(employee.break_times?.net_effective_work_minutes || 0)}
                              </div>
                              <div className="text-xs text-gray-500">Work Time</div>
                            </div>
                            <div className="flex items-center">
                              <svg
                                className={`w-5 h-5 text-gray-400 transform transition-transform duration-200 ${
                                  expandedEmployee === employee.personnel_id ? 'rotate-180' : ''
                                }`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      </div>

                      {expandedEmployee === employee.personnel_id && (
                        <div className="px-6 py-4 bg-gray-50">
                          <div className="mb-6">
                            <h3 className="text-lg font-medium text-gray-900 mb-3">General Information</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <span className="text-gray-500">Personnel ID:</span>{' '}
                                <span className="font-medium">{employee.personnel_id || '-'}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Name:</span>{' '}
                                <span className="font-medium">
                                  {employee.first_name || '-'} {employee.last_name || '-'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Card Number:</span>{' '}
                                <span className="font-medium">{employee.card_number || '-'}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Time Period:</span>{' '}
                                <span className="font-medium">{employee.time_period || '-'}</span>
                              </div>
                            </div>
                          </div>

                          {(employee.records || []).length > 0 && (
                            <div className="mb-6">
                              <h3 className="text-lg font-medium text-gray-900 mb-3">Attendance Records</h3>
                              <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Date/Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Event
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Device
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Verification
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Status
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                    {employee.records.map((record, idx) => (
                                      <tr key={idx}>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {record.date_time
                                            ? moment(record.date_time).format('MMM D, YYYY h:mm A')
                                            : '-'}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap">
                                          <span
                                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                              record.event_point === 'IN'
                                                ? 'bg-green-100 text-green-800'
                                                : 'bg-blue-100 text-blue-800'
                                            }`}
                                          >
                                            {record.event_point || '-'}
                                          </span>
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                                          {record.device_name || '-'}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                                          {record.verify_type || '-'}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                                          {record.status || '-'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {(employee.break_times?.break_sessions || []).length > 0 && (
                            <div className="mb-6">
                              <h3 className="text-lg font-medium text-gray-900 mb-3">Break Sessions</h3>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {employee.break_times.break_sessions.map((session, idx) => (
                                  <div key={idx} className="bg-white p-3 rounded border shadow-sm">
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <div className="font-medium">
                                          {session.break_from
                                            ? moment(session.break_from).format('h:mm A')
                                            : '- '}
                                          {session.break_to ? moment(session.break_to).format('h:mm A') : '-'}
                                        </div>
                                        <div className="text-sm text-gray-600">
                                          Duration: {formatDuration(session.break_duration || 0)}
                                        </div>
                                      </div>
                                      <span
                                        className={`px-2 py-1 text-xs rounded-full ${
                                          session.status?.includes('exceeded')
                                            ? 'bg-red-100 text-red-800'
                                            : 'bg-green-100 text-green-800'
                                        }`}
                                      >
                                        {session.status || '-'}
                                      </span>
                                    </div>
                                    {session.notes && (
                                      <div className="mt-2 text-sm text-gray-600">
                                        <span className="font-medium">Notes:</span> {session.notes}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {(employee.break_times?.daily_breakdowns || []).length > 0 && (
                            <div className="mb-6">
                              <h3 className="text-lg font-medium text-gray-900 mb-3">Daily Breakdowns</h3>
                              <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Date
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Working Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Break Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Message
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                    {employee.break_times.daily_breakdowns.map((breakdown, idx) => (
                                      <tr key={idx}>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {breakdown.date || '-'}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {formatDuration(breakdown.working_time_minutes || 0)}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {formatDuration(breakdown.break_time_minutes || 0)}
                                        </td>
                                        <td className="px-4 py-2 text-sm text-gray-500">{breakdown.message || '-'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {(employee.break_times?.weekly_breakdowns || []).length > 0 && (
                            <div className="mb-6">
                              <h3 className="text-lg font-medium text-gray-900 mb-3">Weekly Breakdowns</h3>
                              <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Week
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Working Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Break Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Message
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                    {employee.break_times.weekly_breakdowns.map((breakdown, idx) => (
                                      <tr key={idx}>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {breakdown.week_start
                                            ? moment(breakdown.week_start).format('MMM D')
                                            : '- '}
                                          {breakdown.week_end
                                            ? moment(breakdown.week_end).format('MMM D, YYYY')
                                            : '-'}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {formatDuration(breakdown.working_time_minutes || 0)}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {formatDuration(breakdown.break_time_minutes || 0)}
                                        </td>
                                        <td className="px-4 py-2 text-sm text-gray-500">{breakdown.message || '-'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {(employee.break_times?.monthly_breakdowns || []).length > 0 && (
                            <div className="mb-6">
                              <h3 className="text-lg font-medium text-gray-900 mb-3">Monthly Breakdowns</h3>
                              <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Month
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Working Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Break Time
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Message
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                    {employee.break_times.monthly_breakdowns.map((breakdown, idx) => (
                                      <tr key={idx}>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {breakdown.month
                                            ? moment(breakdown.month, 'YYYY-MM').format('MMMM YYYY')
                                            : '-'}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {formatDuration(breakdown.working_time_minutes || 0)}
                                        </td>
                                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900">
                                          {formatDuration(breakdown.break_time_minutes || 0)}
                                        </td>
                                        <td className="px-4 py-2 text-sm text-gray-500">{breakdown.message || '-'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          <div className="mb-6">
                            <h3 className="text-lg font-medium text-gray-900 mb-3">Time Summary</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div>
                                <span className="text-gray-500">Total Break Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.total_break_time_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Total Office Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.total_office_time_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Net Work Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.net_effective_work_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Extra Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.extra_time_consumer_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Daily Break Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.daily_break_time_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Weekly Break Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.weekly_break_time_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Monthly Break Time:</span>{' '}
                                <span className="font-medium">
                                  {formatDuration(employee.break_times?.monthly_break_time_minutes || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Admin Threshold:</span>{' '}
                                <span className="font-medium">
                                  {employee.break_times?.admin_threshold || 0} minutes
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Adjusted Threshold:</span>{' '}
                                <span className="font-medium">
                                  {employee.break_times?.adjusted_threshold || 0} minutes
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                !loading && (
                  <div className="text-center py-12 bg-white rounded-lg shadow">
                    <svg
                      className="mx-auto h-12 w-12 text-gray-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No attendance records found</h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {getTimePeriodMessage()}. Try adjusting your time period or date range.
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DateRangeReport;  