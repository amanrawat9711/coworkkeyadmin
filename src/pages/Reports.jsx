import { useEffect, useState } from 'react';
import {
  Table,
  Pagination,
  Input,
  Button,
  Card,
  Row,
  Col,
  Form,
  Space,
  Tag,
  Typography,
  Modal,
  Descriptions,
  List,
  message,
  Tooltip,
  Alert,
  Statistic,
  Empty,
} from 'antd';
import { SearchOutlined, FilterOutlined, EyeOutlined, FileExcelOutlined } from '@ant-design/icons';
import { getRecordsByDateRangeAll, getAdminThreshold } from '../api';
import Sidebar from '../components/common/Sidebar';
import Navbar from '../components/common/Navbar';
import moment from 'moment';
import Swal from 'sweetalert2';

const { Text } = Typography;

export default function EmployeeReportsPage() {
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [sortedInfo, setSortedInfo] = useState({});
  const [adminThreshold, setAdminThreshold] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dateRange, setDateRange] = useState([
    moment().subtract(30, 'days'),
    moment(),
  ]);
  const [form] = Form.useForm();
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [daysInRange, setDaysInRange] = useState(1);
  const [breakTimeFilter, setBreakTimeFilter] = useState(null);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const cache = useState(new Map())[0];

  // Retrieve user info from local storage
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isSuperAdmin = user.role === 'admin' && !user.department;
  const userDepartment = user.department || '';

  // Calculate days in selected date range
  const calculateDaysInRange = (startDate, endDate) => {
    if (!startDate || !endDate || !moment(startDate).isValid() || !moment(endDate).isValid()) {
      return 1;
    }
    const days = endDate.diff(startDate, 'days') + 1;
    return days > 0 ? days : 1;
  };

  // Normalize employee data from API response
  const normalizeEmployeeData = (employee) => {
    const threshold = employee.admin_threshold ?? adminThreshold ?? 0;
    const skipReasons = employee.skipped_events?.map((event) => event.reason).filter(Boolean) || [];
    const uniqueSkipReasons = [...new Set(skipReasons)];
    const skipReasonMessage = uniqueSkipReasons.length > 0
      ? `Skipped events: ${uniqueSkipReasons.join(', ')}`
      : 'No skipped events';

    const breakTime = employee.total_break_time_minutes ?? 0;
    const dailyBreakdowns = employee.daily_breakdowns || [];
    const computedTotalDays = dailyBreakdowns.length > 0
      ? [...new Set(dailyBreakdowns.map(b => b.date))].length
      : employee.total_days ?? 1;
    const totalDays = computedTotalDays > 0 ? computedTotalDays : 1;
    const adjustedThreshold = threshold * totalDays;
    const computedExtra = breakTime > adjustedThreshold ? breakTime - adjustedThreshold : 0;
    const extraTimeConsumer = employee.extra_time_consumer_minutes ?? computedExtra;
    const officeTime = employee.total_office_time_minutes ?? 0;
    const workingHours = officeTime - breakTime;

    const checkinCount = employee.checkin_count || 0;
    const checkoutCount = employee.checkout_count || 0;

    const dailyBreakdownsCount = dailyBreakdowns.length;
    const inOutCheckins = employee.in_out_times?.filter(t => t.event_point === 'IN').length || 0;
    const inOutCheckouts = employee.in_out_times?.filter(t => t.event_point === 'OUT').length || 0;

    // Log warnings for data inconsistencies
    if (employee.days_count && employee.days_count !== dailyBreakdownsCount) {
      console.warn(`Days count mismatch for personnel_id ${employee.personnel_id}: days_count=${employee.days_count}, daily_breakdowns_count=${dailyBreakdownsCount}`);
    }
    if (checkinCount !== inOutCheckins || checkoutCount !== inOutCheckouts) {
      console.warn(`Check-in/out count mismatch for personnel_id ${employee.personnel_id}: API=${checkinCount}/${checkoutCount}, in_out_times=${inOutCheckins}/${inOutCheckouts}`);
    }
    if (employee.total_days && employee.total_days !== totalDays) {
      console.warn(`Total days adjusted for personnel_id ${employee.personnel_id}: API total_days=${employee.total_days}, computed total_days=${totalDays}`);
    }

    console.log(`Normalized data for personnel_id ${employee.personnel_id}:`, JSON.stringify({
      personnel_id: employee.personnel_id,
      total_days: totalDays,
      daily_breakdowns_count: dailyBreakdownsCount,
      break_time: breakTime,
      office_time: officeTime,
      working_hours: workingHours,
      extra_time_consumer: extraTimeConsumer,
      admin_threshold: threshold,
    }, null, 2));

    return {
      personnel_id: employee.personnel_id || '',
      first_name: employee.first_name || '',
      last_name: employee.last_name || '',
      department: employee.department || '',
      designation: employee.designation || '',
      reporting_manager: employee.reporting_manager || '',
      card_number: employee.card_number || '',
      checkin_count: checkinCount,
      checkout_count: checkoutCount,
      total_break_time_minutes: breakTime,
      total_office_time_minutes: officeTime,
      extra_time_consumer_minutes: extraTimeConsumer,
      net_effective_work_minutes: workingHours,
      total_working_hours: workingHours,
      total_days: totalDays,
      break_sessions: employee.break_sessions || [],
      in_out_times: employee.in_out_times || [],
      skipped_events: employee.skipped_events || [],
      daily_breakdowns: dailyBreakdowns,
      daily_break_time_minutes: employee.daily_break_time_minutes ?? 0,
      weekly_break_time_minutes: employee.weekly_break_time_minutes ?? 0,
      monthly_break_time_minutes: employee.monthly_break_time_minutes ?? 0,
      time_period: employee.time_period || 'N/A',
      message: employee.message || (adminThreshold === 0
        ? 'No admin threshold set. Using default (0 min).'
        : breakTime > adjustedThreshold
          ? `Exceeded threshold of ${threshold} min/day × ${totalDays} day${totalDays > 1 ? 's' : ''} (${adjustedThreshold} min) by ${extraTimeConsumer} min. ${skipReasonMessage}`
          : `Within threshold of ${threshold} min/day × ${totalDays} day${totalDays > 1 ? 's' : ''} (${adjustedThreshold} min). ${skipReasonMessage}`),
      admin_threshold: threshold,
    };
  };

  // Fetch admin threshold with caching and fallback
  const fetchAdminThreshold = async (startDate, endDate) => {
    let fromMoment = moment(startDate).isValid() ? moment(startDate) : moment().subtract(30, 'days');
    let toMoment = moment(endDate).isValid() ? moment(endDate) : moment();
    const cacheKey = `adminThreshold-${fromMoment.format('YYYY-MM-DD')}-${toMoment.format('YYYY-MM-DD')}`;

    if (cache.has(cacheKey)) {
      const cachedThreshold = cache.get(cacheKey);
      setAdminThreshold(cachedThreshold);
      form.setFieldsValue({ dailyThreshold: cachedThreshold });
      return cachedThreshold;
    }

    try {
      const response = await getAdminThreshold(fromMoment.format('YYYY-MM-DD'), toMoment.format('YYYY-MM-DD'));
      console.log('Admin Threshold Response:', JSON.stringify(response, null, 2));

      if (
        !response ||
        !response.body ||
        !Array.isArray(response.body.thresholds) ||
        response.body.thresholds.length === 0
      ) {
        const fallbackResponse = await getAdminThreshold(
          moment().subtract(1, 'year').format('YYYY-MM-DD'),
          fromMoment.format('YYYY-MM-DD')
        );
        console.log('Fallback Threshold Response:', JSON.stringify(fallbackResponse, null, 2));

        if (
          !fallbackResponse ||
          !fallbackResponse.body ||
          !Array.isArray(fallbackResponse.body.thresholds) ||
          fallbackResponse.body.thresholds.length === 0
        ) {
          await Swal.fire({
            icon: 'warning',
            title: 'No Admin Threshold Found',
            text: 'No admin threshold is set for the selected period or prior. Using default threshold of 0 minutes.',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'OK',
            customClass: {
              popup: 'rounded-md',
              title: 'text-lg font-semibold',
              content: 'text-sm',
            },
          });
          setAdminThreshold(0);
          form.setFieldsValue({ dailyThreshold: 0 });
          cache.set(cacheKey, 0);
          setErrorMessage('No admin threshold set for the selected period.');
          return 0;
        }

        const thresholds = fallbackResponse.body.thresholds;
        const latestThreshold = thresholds.reduce((latest, current) => {
          return moment(current.start_date_time).isAfter(moment(latest.start_date_time))
            ? current
            : latest;
        }, thresholds[0]);

        const fetchedThreshold = latestThreshold.break_duration_minutes;
        if (typeof fetchedThreshold !== 'number' || fetchedThreshold < 0) {
          throw new Error('Invalid threshold value received');
        }

        cache.set(cacheKey, fetchedThreshold);
        setAdminThreshold(fetchedThreshold);
        form.setFieldsValue({ dailyThreshold: fetchedThreshold });
        message.info('No threshold found for the selected date range. Using most recent prior threshold.');
        return fetchedThreshold;
      }

      const thresholds = response.body.thresholds;
      const validThresholds = thresholds.filter((t) => {
        const start = moment(t.start_date_time);
        const end = moment(t.end_date_time);
        return (
          start.isBetween(fromMoment, toMoment, null, '[]') ||
          end.isBetween(fromMoment, toMoment, null, '[]') ||
          (start.isSameOrBefore(fromMoment) && end.isSameOrAfter(toMoment))
        );
      });

      if (validThresholds.length === 0) {
        const fallbackResponse = await getAdminThreshold(
          moment().subtract(1, 'year').format('YYYY-MM-DD'),
          fromMoment.format('YYYY-MM-DD')
        );

        if (
          !fallbackResponse ||
          !fallbackResponse.body ||
          !Array.isArray(fallbackResponse.body.thresholds) ||
          fallbackResponse.body.thresholds.length === 0
        ) {
          await Swal.fire({
            icon: 'warning',
            title: 'No Admin Threshold Found',
            text: 'No admin threshold is set for the selected period or prior. Using default threshold of 0 minutes.',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'OK',
            customClass: {
              popup: 'rounded-md',
              title: 'text-lg font-semibold',
              content: 'text-sm',
            },
          });
          setAdminThreshold(0);
          form.setFieldsValue({ dailyThreshold: 0 });
          cache.set(cacheKey, 0);
          setErrorMessage('No admin threshold set for the selected period.');
          return 0;
        }

        const thresholds = fallbackResponse.body.thresholds;
        const latestThreshold = thresholds.reduce((latest, current) => {
          return moment(current.start_date_time).isAfter(moment(latest.start_date_time))
            ? current
            : latest;
        }, thresholds[0]);

        const fetchedThreshold = latestThreshold.break_duration_minutes;
        if (typeof fetchedThreshold !== 'number' || fetchedThreshold < 0) {
          throw new Error('Invalid threshold value received');
        }

        cache.set(cacheKey, fetchedThreshold);
        setAdminThreshold(fetchedThreshold);
        form.setFieldsValue({ dailyThreshold: fetchedThreshold });
        message.info('No threshold found for the selected date range. Using most recent prior threshold.');
        return fetchedThreshold;
      }

      const latestThreshold = validThresholds.reduce((latest, current) => {
        return moment(current.start_date_time).isAfter(moment(latest.start_date_time))
          ? current
          : latest;
      }, validThresholds[0]);

      const fetchedThreshold = latestThreshold.break_duration_minutes;
      if (typeof fetchedThreshold !== 'number' || fetchedThreshold < 0) {
        throw new Error('Invalid threshold value received');
      }

      cache.set(cacheKey, fetchedThreshold);
      setAdminThreshold(fetchedThreshold);
      form.setFieldsValue({ dailyThreshold: fetchedThreshold });
      return fetchedThreshold;
    } catch (err) {
      console.error('Fetch Admin Threshold Error:', err);
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Failed to fetch admin threshold. Using default threshold of 0 minutes.',
        confirmButtonColor: '#2563eb',
        confirmButtonText: 'OK',
        customClass: {
          popup: 'rounded-md',
          title: 'text-lg font-semibold',
          content: 'text-sm',
        },
      });
      setAdminThreshold(0);
      form.setFieldsValue({ dailyThreshold: 0 });
      cache.set(cacheKey, 0);
      setErrorMessage('Error fetching admin threshold.');
      return 0;
    }
  };

  // Fetch employee data with department filtering
  const fetchData = async (page = 1, personnelId = null) => {
    setLoading(true);
    setErrorMessage('');
    try {
      let startDate = dateRange[0] || moment().subtract(30, 'days');
      let endDate = dateRange[1] || moment();

      if (dateRange.length === 2 && moment(dateRange[0]).isValid() && moment(dateRange[1]).isValid()) {
        [startDate, endDate] = dateRange;
        if (startDate.isAfter(endDate)) {
          message.error('Start date cannot be after end date.');
          setLoading(false);
          return;
        }
        if (endDate.isAfter(moment())) {
          message.error('End date cannot be in the future. Resetting to current date.');
          endDate = moment();
          setDateRange([startDate, endDate]);
        }
      } else {
        startDate = moment().subtract(30, 'days');
        endDate = moment();
        setDateRange([startDate, endDate]);
      }

      const threshold = await fetchAdminThreshold(startDate, endDate);
      const days = calculateDaysInRange(startDate, endDate);
      setDaysInRange(days);

      const departmentParam = isSuperAdmin ? (departmentFilter || null) : userDepartment;
      console.log(departmentParam);
      form.setFieldsValue({
        breakTimeFilter: breakTimeFilter,
        dailyThreshold: threshold,
        dateRangeStart: startDate,
        dateRangeEnd: endDate,
        departmentFilter: isSuperAdmin ? departmentFilter : userDepartment,
      });

      const res = await getRecordsByDateRangeAll(
        startDate.format('YYYY-MM-DD'),
        endDate.format('YYYY-MM-DD'),
        threshold,
        personnelId,
        departmentParam
      );

      console.log('API Response:', JSON.stringify(res, null, 2));

      let employees = [];
      if (res?.body?.employees) {
        employees = res.body.employees;
      } else if (res?.body?.personnel_id) {
        employees = [res.body];
      } else {
        console.warn('Unexpected API response structure:', res);
        setErrorMessage('No employee data found for the selected criteria.');
        message.info(
          dateRange.length === 2
            ? `No records found from ${startDate.format('YYYY-MM-DD')} to ${endDate.format('YYYY-MM-DD')}`
            : 'No employee records found.'
        );
        setData([]);
        setFilteredData([]);
        setPagination((prev) => ({ ...prev, total: 0, current: 1 }));
        setLoading(false);
        return;
      }

      if (employees.length === 0) {
        setErrorMessage('No employee records found for the selected date range.');
        message.info(
          dateRange.length === 2
            ? `No records found from ${startDate.format('YYYY-MM-DD')} to ${endDate.format('YYYY-MM-DD')}`
            : 'No employee records found.'
        );
        setData([]);
        setFilteredData([]);
        setPagination((prev) => ({ ...prev, total: 0, current: 1 }));
        setLoading(false);
        return;
      }

      const normalizedEmployees = employees.map((emp) => normalizeEmployeeData(emp));

      let filteredEmployees = normalizedEmployees;

      if (isSuperAdmin && departmentFilter) {
        filteredEmployees = filteredEmployees.filter((emp) =>
          emp.department.toLowerCase().includes(departmentFilter)
        );
      }

      if (breakTimeFilter !== null && breakTimeFilter >= 0) {
        const totalBreakFilter = breakTimeFilter * daysInRange;
        console.log('Applying break time filter:', { breakTimeFilter, daysInRange, totalBreakFilter });
        filteredEmployees = filteredEmployees.filter(
          (emp) => emp.extra_time_consumer_minutes >= totalBreakFilter
        );
      }

      if (searchText) {
        filteredEmployees = filteredEmployees.filter((item) => {
          const personnelIdMatch = String(item.personnel_id).includes(searchText);
          const firstNameMatch = item.first_name.toLowerCase().includes(searchText.toLowerCase());
          const lastNameMatch = item.last_name.toLowerCase().includes(searchText.toLowerCase());
          return personnelIdMatch || firstNameMatch || lastNameMatch;
        });
      }

      const total = filteredEmployees.length;
      setData(normalizedEmployees);
      setFilteredData(filteredEmployees);
      setPagination((prev) => ({
        ...prev,
        current: page,
        total,
      }));

      if (filteredEmployees.length === 0 && breakTimeFilter !== null) {
        message.warning(`No employees found with extra break time ≥ ${breakTimeFilter * daysInRange} minutes.`);
      }
    } catch (err) {
      console.error('Fetch Data Error:', err);
      setErrorMessage(
        err.message.includes('404') ? 'No records found for the selected criteria.' :
        err.message.includes('422') ? 'Invalid date range selected.' :
        'Failed to fetch employee data.'
      );
      message.error(
        err.message.includes('404') ? 'No records found for the selected criteria.' :
        err.message.includes('422') ? 'Invalid date range selected.' :
        'Failed to fetch employee data.'
      );
      setData([]);
      setFilteredData([]);
      setPagination((prev) => ({ ...prev, total: 0, current: 1 }));
    } finally {
      setLoading(false); 
    }
  };

  // Handle form submission for filtering
  const handleSearch = (values) => {
    const startDate = values.dateRangeStart ? moment(values.dateRangeStart) : moment().subtract(30, 'days');
    const endDate = values.dateRangeEnd ? moment(values.dateRangeEnd) : moment();
    const newDateRange = [startDate, endDate];
    const newBreakTimeFilter = values.breakTimeFilter !== undefined ? Number(values.breakTimeFilter) : null;
    const newDepartmentFilter = isSuperAdmin ? (values.departmentFilter?.trim().toLowerCase() || '') : userDepartment;
    setDateRange(newDateRange);
    setBreakTimeFilter(newBreakTimeFilter);
    setDepartmentFilter(newDepartmentFilter);
    cache.clear();
    fetchData(1);
  };

  // Reset form and filters
  const handleReset = () => {
    form.resetFields();
    const defaultRange = [moment().subtract(30, 'days'), moment()];
    setDateRange(defaultRange);
    setSearchText('');
    setBreakTimeFilter(null);
    setDepartmentFilter(isSuperAdmin ? '' : userDepartment);
    setDaysInRange(calculateDaysInRange(defaultRange[0], defaultRange[1]));
    cache.clear();
    fetchData(1);
  };

  // Initial data fetch
  useEffect(() => {
    if (!isSuperAdmin && userDepartment) {
      setDepartmentFilter(userDepartment);
      form.setFieldsValue({ departmentFilter: userDepartment });
    }
    fetchData(1);
  }, []);

  // Handle pagination change
  const handlePageChange = (page) => {
    setPagination((prev) => ({
      ...prev,
      current: page,
    }));
    fetchData(page);
  };

  // Handle search input change
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchText(value);

    let filtered = data;
    if (value) {
      filtered = data.filter((item) => {
        const personnelIdMatch = String(item.personnel_id).includes(value);
        const firstNameMatch = item.first_name.toLowerCase().includes(value.toLowerCase());
        const lastNameMatch = item.last_name.toLowerCase().includes(value.toLowerCase());
        return personnelIdMatch || firstNameMatch || lastNameMatch;
      });
    }

    if (isSuperAdmin && departmentFilter) {
      filtered = filtered.filter((emp) =>
        emp.department.toLowerCase().includes(departmentFilter)
      );
    }

    if (breakTimeFilter !== null && breakTimeFilter >= 0) {
      const totalBreakFilter = breakTimeFilter * daysInRange;
      console.log('Applying break time filter in search:', { breakTimeFilter, daysInRange, totalBreakFilter });
      filtered = filtered.filter(
        (item) => item.extra_time_consumer_minutes >= totalBreakFilter
      );
    }

    setFilteredData(filtered);
    setPagination((prev) => ({
      ...prev,
      current: 1,
      total: filtered.length,
    }));

    if (filtered.length === 0 && breakTimeFilter !== null) {
      message.warning(`No employees found with extra break time ≥ ${breakTimeFilter * daysInRange} minutes.`);
    }
  };

  // Handle table sorting
  const handleTableChange = (pagination, filters, sorter) => {
    setSortedInfo(sorter);
  };

  // View employee details
  const handleViewMore = (record) => {
    setSelectedEmployee(record);
  };

  // Close employee details modal
  const handleModalClose = () => {
    setSelectedEmployee(null);
  };

  // Export all data to CSV
  const exportAllToCSV = () => {
    setIsExporting(true);
    try {
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Personnel ID,First Name,Last Name,Department,Designation,Reporting Manager,Card Number,Check-in Count,Check-out Count,Office Time (min),Break Time (min),Working Hours (min),Total Days,Extra Time Beyond Threshold (min),Status Message,Skipped Events\n";

      filteredData.forEach((employee) => {
        const adjustedThreshold = employee.admin_threshold * employee.total_days;
        const extraTimeBeyond = employee.extra_time_consumer_minutes;
        const skippedEvents = employee.skipped_events
          .map((event) => `Time: ${event.date_time || 'N/A'}, Reason: ${event.reason || 'N/A'}`)
          .join('; ');

        csvContent += `${employee.personnel_id},"${employee.first_name}","${employee.last_name}","${employee.department}","${employee.designation}","${employee.reporting_manager}",${employee.card_number},${employee.checkin_count},${employee.checkout_count},${employee.total_office_time_minutes},${employee.total_break_time_minutes},${employee.total_working_hours},${employee.total_days},${extraTimeBeyond},"${employee.message.replace(/"/g, '""')}","${skippedEvents.replace(/"/g, '""')}"\n`;
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      const dateStr = dateRange.length === 2
        ? `${dateRange[0].format('YYYY-MM-DD')}_to_${dateRange[1].format('YYYY-MM-DD')}`
        : moment().format('YYYY-MM-DD');
      link.setAttribute('download', `employee_reports_${dateStr}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Export CSV Error:', error);
      message.error('Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  // Export single employee data to CSV
  const exportEmployeeToCSV = (employee) => {
    try {
      const adjustedThreshold = employee.admin_threshold * employee.total_days;
      const extraTimeBeyond = employee.extra_time_consumer_minutes;

      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Employee Details\n";
      csvContent += `Personnel ID,${employee.personnel_id}\n`;
      csvContent += `Name,"${employee.first_name} ${employee.last_name}"\n`;
      csvContent += `Department,${employee.department || ''}\n`;
      csvContent += `Designation,${employee.designation || ''}\n`;
      csvContent += `Reporting Manager,${employee.reporting_manager || ''}\n`;
      csvContent += `Card Number,${employee.card_number || ''}\n`;
      csvContent += `Check-in Count,${employee.checkin_count}\n`;
      csvContent += `Check-out Count,${employee.checkout_count}\n`;
      csvContent += `Total Days,${employee.total_days}\n`;
      csvContent += `Total Break Time,${employee.total_break_time_minutes} min\n`;
      csvContent += `Daily Break Time,${employee.daily_break_time_minutes} min\n`;
      csvContent += `Weekly Break Time,${employee.weekly_break_time_minutes} min\n`;
      csvContent += `Monthly Break Time,${employee.monthly_break_time_minutes} min\n`;
      csvContent += `Total Office Time,${employee.total_office_time_minutes} min\n`;
      csvContent += `Total Working Hours,${employee.total_working_hours} min\n`;
      csvContent += `Extra Time Beyond Threshold,${extraTimeBeyond} min\n`;
      csvContent += `Time Period,${employee.time_period}\n`;
      csvContent += `Status,${employee.message}\n\n`;

      csvContent += "Break Sessions\n";
      csvContent += "Start Time,End Time,Duration (min)\n";
      employee.break_sessions.forEach((session) => {
        csvContent += `${session.break_from || ''},${session.break_to || ''},${session.break_duration || ''}\n`;
      });

      csvContent += "\nIn/Out Times\n";
      csvContent += "Date Time,Event Point,Skipped,Skip Reason\n";
      employee.in_out_times.forEach((time) => {
        csvContent += `${time.date_time || ''},${time.event_point || ''},${time.skipped ? 'Yes' : 'No'},"${time.skip_reason || ''}"\n`;
      });

      csvContent += "\nSkipped Events\n";
      csvContent += "Date Time,Event Point,Skip Reason\n";
      employee.skipped_events.forEach((event) => {
        csvContent += `${event.date_time || ''},${event.event_point || ''},"${event.reason || ''}"\n`;
      });

      csvContent += "\nDaily Breakdowns\n";
      csvContent += "Date,Working Time (min),Break Time (min),Message,Session Details\n";
      employee.daily_breakdowns.forEach((breakdown) => {
        const sessionDetails = breakdown.session_details?.map((s) => `From: ${s.break_from}, To: ${s.break_to}, Duration: ${s.break_duration} min`).join('; ') || '';
        csvContent += `${breakdown.date || ''},${breakdown.working_time_minutes || 0},${breakdown.break_time_minutes || 0},"${breakdown.message || ''}","${sessionDetails}"\n`;
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `employee_${employee.personnel_id}_details_${moment().format('YYYYMMDD')}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Export Employee CSV Error:', error);
      message.error('Failed to export employee data');
    }
  };

  // Utility functions for table rendering
  const getBreakTime = (record) => record.total_break_time_minutes || 0;
  const getOfficeTime = (record) => record.total_office_time_minutes || 0;
  const getWorkingHours = (record) => record.total_working_hours || 0;
  const getExtraTimeBeyondThreshold = (record) => record.extra_time_consumer_minutes || 0;
  const getMessage = (record) => record.message || 'No status available';

  // Table columns definition
  const columns = [
    {
      title: 'Personnel ID',
      dataIndex: 'personnel_id',
      key: 'personnel_id',
      sorter: (a, b) => a.personnel_id.localeCompare(b.personnel_id),
      sortOrder: sortedInfo.columnKey === 'personnel_id' && sortedInfo.order,
      width: 100,
      fixed: 'left',
      render: (text) => <span className="font-medium text-gray-800 text-xs">{text}</span>,
    },
    {
      title: 'First Name',
      dataIndex: 'first_name',
      key: 'first_name',
      sorter: (a, b) => a.first_name.localeCompare(b.first_name),
      sortOrder: sortedInfo.columnKey === 'first_name' && sortedInfo.order,
      width: 120,
      render: (text) => <span className="font-medium text-gray-800 text-xs">{text || '-'}</span>,
    },
    {
      title: 'Last Name',
      dataIndex: 'last_name',
      key: 'last_name',
      sorter: (a, b) => a.last_name.localeCompare(b.last_name),
      sortOrder: sortedInfo.columnKey === 'last_name' && sortedInfo.order,
      width: 120,
      render: (text) => <span className="font-medium text-gray-800 text-xs">{text || '-'}</span>,
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      sorter: (a, b) => a.department.localeCompare(b.department),
      sortOrder: sortedInfo.columnKey === 'department' && sortedInfo.order,
      width: 120,
      render: (text) => <span className="font-medium text-gray-800 text-xs">{text || '-'}</span>,
    },
    {
      title: 'Designation',
      dataIndex: 'designation',
      key: 'designation',
      sorter: (a, b) => a.designation.localeCompare(b.designation),
      sortOrder: sortedInfo.columnKey === 'designation' && sortedInfo.order,
      width: 120,
      render: (text) => <span className="font-medium text-gray-800 text-xs">{text || '-'}</span>,
    },
    {
      title: 'Reporting Manager',
      dataIndex: 'reporting_manager',
      key: 'reporting_manager',
      sorter: (a, b) => a.reporting_manager.localeCompare(b.reporting_manager),
      sortOrder: sortedInfo.columnKey === 'reporting_manager' && sortedInfo.order,
      width: 120,
      render: (text) => <span className="font-medium text-gray-800 text-xs">{text || '-'}</span>,
    },
    {
      title: 'Card No.',
      dataIndex: 'card_number',
      key: 'card_number',
      sorter: (a, b) => a.card_number.localeCompare(b.card_number),
      sortOrder: sortedInfo.columnKey === 'card_number' && sortedInfo.order,
      width: 100,
      render: (text) => <span className="text-gray-600 text-xs">{text || '-'}</span>,
    },
    {
      title: 'Check-in/out',
      key: 'check',
      sorter: (a, b) => a.checkin_count - b.checkin_count || a.checkout_count - b.checkout_count,
      sortOrder: sortedInfo.columnKey === 'check' && sortedInfo.order,
      width: 100,
      render: (_, record) => (
        <span className="text-gray-600 text-xs">{record.checkin_count}/{record.checkout_count}</span>
      ),
    },
    {
      title: 'Office Time',
      key: 'total_office_time_minutes',
      sorter: (a, b) => getOfficeTime(a) - getOfficeTime(b),
      sortOrder: sortedInfo.columnKey === 'total_office_time_minutes' && sortedInfo.order,
      width: 100,
      render: (_, record) => <span className="text-gray-600 text-xs">{getOfficeTime(record)} min</span>,
    },
    {
      title: 'Break Time',
      key: 'total_break_time_minutes',
      sorter: (a, b) => getBreakTime(a) - getBreakTime(b),
      sortOrder: sortedInfo.columnKey === 'total_break_time_minutes' && sortedInfo.order,
      width: 100,
      render: (_, record) => {
        const breakTime = getBreakTime(record);
        const adjustedThreshold = record.admin_threshold * record.total_days;
        return (
          <Tooltip title={record.admin_threshold ? `Threshold: ${record.admin_threshold} min/day × ${record.total_days} day${record.total_days > 1 ? 's' : ''} (${adjustedThreshold} min)` : 'No threshold set'}>
            <Tag
              color={record.admin_threshold && breakTime <= adjustedThreshold ? 'green' : 'red'}
              className="font-semibold px-2 py-0.5 rounded-full text-xs"
            >
              {breakTime} min
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Working Hours',
      key: 'total_working_hours',
      sorter: (a, b) => getWorkingHours(a) - getWorkingHours(b),
      sortOrder: sortedInfo.columnKey === 'total_working_hours' && sortedInfo.order,
      width: 100,
      render: (_, record) => <span className="text-gray-600 text-xs">{getWorkingHours(record)} min</span>,
    },
    {
      title: 'Total Days',
      dataIndex: 'total_days',
      key: 'total_days',
      sorter: (a, b) => a.total_days - b.total_days,
      sortOrder: sortedInfo.columnKey === 'total_days' && sortedInfo.order,
      width: 90,
      render: (text) => <span className="text-gray-600 text-xs">{text || 0} day{text > 1 ? 's' : ''}</span>,
    },
    {
      title: 'Extra Time',
      key: 'extra_time_beyond_threshold',
      sorter: (a, b) => getExtraTimeBeyondThreshold(a) - getExtraTimeBeyondThreshold(b),
      sortOrder: sortedInfo.columnKey === 'extra_time_beyond_threshold' && sortedInfo.order,
      width: 110,
      render: (_, record) => {
        const extraTime = getExtraTimeBeyondThreshold(record);
        const adjustedThreshold = record.admin_threshold * record.total_days;
        return (
          <Tooltip title={record.admin_threshold ? `Threshold: ${record.admin_threshold} min/day × ${record.total_days} day${record.total_days > 1 ? 's' : ''} (${adjustedThreshold} min)` : 'No threshold set'}>
            <Tag
              color={record.admin_threshold && getBreakTime(record) <= adjustedThreshold ? 'green' : 'red'}
              className="font-semibold px-2 py-0.5 rounded-full text-xs"
            >
              {extraTime} min
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      sorter: (a, b) => getMessage(a).localeCompare(getMessage(b)),
      sortOrder: sortedInfo.columnKey === 'status' && sortedInfo.order,
      width: 150,
      render: (_, record) => {
        const breakTime = getBreakTime(record);
        const adjustedThreshold = record.admin_threshold * record.total_days;
        return (
          <Tooltip title={getMessage(record)}>
            <span className="truncate block text-xs">
              {record.admin_threshold === 0 ? (
                <Tag color="red" className="px-2 py-0.5 rounded-full">No Threshold</Tag>
              ) : breakTime <= adjustedThreshold ? (
                <Tag color="green" className="px-2 py-0.5 rounded-full">Within Threshold</Tag>
              ) : (
                <Tag color="red" className="px-2 py-0.5 rounded-full">Exceeded by {breakTime - adjustedThreshold} min</Tag>
              )}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Skipped Events',
      key: 'skipped_events',
      sorter: (a, b) => (a.skipped_events?.length || 0) - (b.skipped_events?.length || 0),
      sortOrder: sortedInfo.columnKey === 'skipped_events' && sortedInfo.order,
      width: 120,
      render: (_, record) => {
        const skippedEvents = record.skipped_events || [];
        if (skippedEvents.length === 0) {
          return <Tag color="blue" className="px-2 py-0.5 rounded-full text-xs">None</Tag>;
        }
        return (
          <Tooltip
            title={
              <List
                size="small"
                dataSource={skippedEvents}
                renderItem={(event) => (
                  <List.Item>
                    <div className="text-xs">
                      <strong>{event.date_time || 'N/A'}</strong> ({event.event_point || 'N/A'}): {event.reason || 'No reason provided'}
                    </div>
                  </List.Item>
                )}
              />
            }
            placement="top"
            overlayStyle={{ maxWidth: 300 }}
            overlayInnerStyle={{ backgroundColor: '#fff', color: '#000', border: '1px solid #d9d9d9' }}
          >
            <Tag color="orange" className="cursor-pointer px-2 py-0.5 rounded-full text-xs">
              {skippedEvents.length} Skipped
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Action',
      key: 'action',
      width: 90,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => handleViewMore(record)}
          className="text-blue-600 hover:text-blue-800 text-xs p-0"
        >
          View
        </Button>
      ),
    },
  ];

  // Pagination data
  const startIndex = (pagination.current - 1) * pagination.pageSize;
  const endIndex = startIndex + pagination.pageSize;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  // Empty state rendering
  const renderEmpty = () => (
    <Empty
      description={
        <span className="text-gray-600 text-xs">
          {errorMessage || (
            dateRange.length === 2
              ? `No records found from ${dateRange[0]?.format('YYYY-MM-DD') || 'N/A'} to ${dateRange[1]?.format('YYYY-MM-DD') || 'N/A'}`
              : 'No employee data available'
          )}
        </span>
      }
      className="py-8"
    />
  );

  // JSX rendering
  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <main
        className={`pt-14 p-4 transition-all duration-300 ${sidebarCollapsed ? 'ml-16' : 'ml-56'}`}
      >
        <Card
          title={<span className="text-base font-semibold text-gray-800">Employee Break Time Reports</span>}
          bordered={false}
          className="shadow-md rounded-md"
        >
          <Form
            form={form}
            onFinish={handleSearch}
            layout="inline"
            className="mb-2 w-full"
            initialValues={{
              breakTimeFilter: null,
              dailyThreshold: adminThreshold,
              dateRangeStart: dateRange[0],
              dateRangeEnd: dateRange[1],
              departmentFilter: isSuperAdmin ? '' : userDepartment,
            }}
          >
            <Row gutter={[4, 4]} align="middle" className="w-full">
              <Col xs={24} sm={12} md={5}>
                <Form.Item
                  name="dateRangeStart"
                  label={<span className="text-xs text-gray-700">Start Date</span>}
                  rules={[
                    { required: true, message: 'Start date required' },
                    {
                      validator: (_, value) => {
                        if (value && moment(value).isAfter(moment())) {
                          return Promise.reject(new Error('Start date cannot be in the future'));
                        }
                        if (
                          form.getFieldValue('dateRangeEnd') &&
                          value &&
                          moment(value).isAfter(moment(form.getFieldValue('dateRangeEnd')))
                        ) {
                          return Promise.reject(new Error('Start date cannot be after end date'));
                        }
                        return Promise.resolve();
                      },
                    },
                  ]}
                >
                  <input
                    type="date"
                    className="w-full px-2 py-1 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    max={moment().format('YYYY-MM-DD')}
                    onChange={(e) => {
                      const startDate = e.target.value ? moment(e.target.value) : null;
                      const endDate = dateRange[1];
                      setDateRange([startDate, endDate]);
                      setDaysInRange(calculateDaysInRange(startDate, endDate));
                    }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={5}>
                <Form.Item
                  name="dateRangeEnd"
                  label={<span className="text-xs text-gray-700">End Date</span>}
                  rules={[
                    { required: true, message: 'End date required' },
                    {
                      validator: (_, value) => {
                        if (value && moment(value).isAfter(moment())) {
                          return Promise.reject(new Error('End date cannot be in the future'));
                        }
                        if (
                          form.getFieldValue('dateRangeStart') &&
                          value &&
                          moment(value).isBefore(moment(form.getFieldValue('dateRangeStart')))
                        ) {
                          return Promise.reject(new Error('End date cannot be before start date'));
                        }
                        return Promise.resolve();
                      },
                    },
                  ]}
                >
                  <input
                    type="date"
                    className="w-full px-2 py-1 border border-gray-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    max={moment().format('YYYY-MM-DD')}
                    onChange={(e) => {
                      const startDate = dateRange[0];
                      const endDate = e.target.value ? moment(e.target.value) : null;
                      setDateRange([startDate, endDate]);
                      setDaysInRange(calculateDaysInRange(startDate, endDate));
                    }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={5}>
                <Form.Item
                  name="dailyThreshold"
                  label={<span className="text-xs text-gray-700">Daily Threshold</span>}
                >
                  <Input
                    type="number"
                    suffix="min/day"
                    value={adminThreshold !== null ? adminThreshold : 'Not Set'}
                    disabled
                    className="w-full bg-gray-100 border-gray-300 rounded-md text-xs"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={5}>
                <Form.Item
                  name="breakTimeFilter"
                  label={<span className="text-xs text-gray-700">Min Extra Break</span>}
                  rules={[
                    {
                      validator: (_, value) =>
                        value && value < 0
                          ? Promise.reject(new Error('Cannot be negative'))
                          : Promise.resolve(),
                    },
                  ]}
                >
                  <Input
                    type="number"
                    placeholder="Min extra break"
                    min={0}
                    className="w-full border-gray-300 rounded-md text-xs"
                    onChange={(e) => {
                      const value = e.target.value ? Number(e.target.value) : null;
                      setBreakTimeFilter(value);
                    }}
                    addonAfter="min/day"
                  />
                </Form.Item>
              </Col>
              {isSuperAdmin ? (
                <Col xs={24} sm={12} md={5}>
                  <Form.Item
                    name="departmentFilter"
                    label={<span className="text-xs text-gray-700">Department</span>}
                  >
                    <Input
                      placeholder="Department name"
                      className="w-full border-gray-300 rounded-md text-xs"
                    />
                  </Form.Item>
                </Col>
              ) : userDepartment && (
                <Col xs={24} sm={12} md={5}>
                  <Form.Item
                    name="departmentFilter"
                    label={<span className="text-xs text-gray-700">Department</span>}
                  >
                    <Input
                      value={userDepartment}
                      disabled
                      className="w-full bg-gray-100 border-gray-300 rounded-md text-xs"
                    />
                  </Form.Item>
                </Col>
              )}
              <Col xs={24} sm={12} md={5}>
                <Form.Item label={<span className="text-xs text-gray-700">Search</span>}>
                  <Input
                    placeholder="Search by ID or Name"
                    value={searchText}
                    onChange={handleSearchChange}
                    prefix={<SearchOutlined />}
                    className="w-full border-gray-300 rounded-md text-xs"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={4}>
                <Space size="small">
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<FilterOutlined />}
                    className="bg-blue-600 hover:bg-blue-700 rounded-md text-xs"
                  >
                    Filter
                  </Button>
                  <Button
                    type="default"
                    onClick={handleReset}
                    className="border-gray-300 rounded-md text-xs"
                  >
                    Reset
                  </Button>
                  <Button
                    type="default"
                    icon={<FileExcelOutlined />}
                    onClick={exportAllToCSV}
                    disabled={filteredData.length === 0 || isExporting}
                    loading={isExporting}
                    className="border-gray-300 rounded-md text-xs"
                  >
                    Export
                  </Button>
                </Space>
              </Col>
            </Row>
            <Row className="mt-1">
              <Col>
                {dateRange.length === 2 && dateRange[0] && dateRange[1] && (
                  <Text type="secondary" className="text-xs text-gray-500">
                    {daysInRange} day{daysInRange > 1 ? 's' : ''} selected (
                    {dateRange[0].format('YYYY-MM-DD')} to {dateRange[1].format('YYYY-MM-DD')})
                    {breakTimeFilter !== null && (
                      <span> | Total min extra break: {breakTimeFilter * daysInRange} min</span>
                    )}
                    {!isSuperAdmin && userDepartment && (
                      <span> | Department: {userDepartment}</span>
                    )}
                  </Text>
                )}
              </Col>
            </Row>
          </Form>

          {filteredData.length === 0 && !loading ? renderEmpty() : (
            <>
              <div className="mt-2">
                <Table
                  columns={columns}
                  dataSource={paginatedData}
                  pagination={false}
                  loading={loading}
                  rowKey="personnel_id"
                  onChange={handleTableChange}
                  scroll={{ x: 1600, y: 500 }}
                  size="small"
                  className="shadow-sm rounded-md bg-white"
                  rowClassName={(record) => {
                    const adjustedThreshold = record.admin_threshold * record.total_days;
                    return record.admin_threshold && getBreakTime(record) <= adjustedThreshold
                      ? 'hover:bg-green-50'
                      : 'hover:bg-red-50';
                  }}
                  components={{
                    header: {
                      cell: (props) => (
                        <th
                          {...props}
                          className="bg-gray-100 text-gray-800 font-semibold text-xs border-b border-gray-200 sticky top-0 z-10"
                        />
                      ),
                    },
                  }}
                />
              </div>
              <div className="flex justify-between items-center mt-2">
                <div className="text-xs text-gray-600">
                  Showing {startIndex + 1} to {Math.min(endIndex, filteredData.length)} of{' '}
                  {filteredData.length} records
                </div>
                <Pagination
                  current={pagination.current}
                  pageSize={pagination.pageSize}
                  total={filteredData.length}
                  onChange={handlePageChange}
                  showSizeChanger={false}
                  size="small"
                  className="text-xs"
                />
              </div>
            </>
          )}
        </Card>
      </main>

      <Modal
        title={
          <span className="text-base font-semibold text-gray-900">
            Employee Details: {selectedEmployee ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` : ''}
          </span>
        }
        open={!!selectedEmployee}
        onCancel={handleModalClose}
        footer={[
          <Button key="close" onClick={handleModalClose} className="rounded-md text-xs">
            Close
          </Button>,
          <Button
            key="export"
            type="primary"
            icon={<FileExcelOutlined />}
            onClick={() => exportEmployeeToCSV(selectedEmployee)}
            className="rounded-md text-xs"
          >
            Export Details
          </Button>,
        ]}
        width={800}
        className="rounded-md"
      >
        {selectedEmployee && (
          <div className="space-y-2">
            <Descriptions title="Basic Information" bordered column={2} size="small">
              <Descriptions.Item label="Personnel ID" span={1} className="text-xs">{selectedEmployee.personnel_id}</Descriptions.Item>
              <Descriptions.Item label="Name" span={1} className="text-xs">{`${selectedEmployee.first_name} ${selectedEmployee.last_name}`}</Descriptions.Item>
              <Descriptions.Item label="Department" span={1} className="text-xs">{selectedEmployee.department || '-'}</Descriptions.Item>
              <Descriptions.Item label="Designation" span={1} className="text-xs">{selectedEmployee.designation || '-'}</Descriptions.Item>
              <Descriptions.Item label="Reporting Manager" span={1} className="text-xs">{selectedEmployee.reporting_manager || '-'}</Descriptions.Item>
              <Descriptions.Item label="Card Number" span={1} className="text-xs">{selectedEmployee.card_number || '-'}</Descriptions.Item>
              <Descriptions.Item label="Check-in Count" span={1} className="text-xs">{selectedEmployee.checkin_count}</Descriptions.Item>
              <Descriptions.Item label="Check-out Count" span={1} className="text-xs">{selectedEmployee.checkout_count}</Descriptions.Item>
              <Descriptions.Item label="Total Days" span={1} className="text-xs">{selectedEmployee.total_days}</Descriptions.Item>
              <Descriptions.Item label="Time Period" span={1} className="text-xs">{selectedEmployee.time_period}</Descriptions.Item>
            </Descriptions>

            <Descriptions title="Time Summary" bordered column={2} size="small">
              <Descriptions.Item label="Total Break Time" span={1}>
                <Statistic
                  value={getBreakTime(selectedEmployee)}
                  suffix="min"
                  valueStyle={{
                    color: selectedEmployee.admin_threshold && getBreakTime(selectedEmployee) <= (selectedEmployee.admin_threshold * selectedEmployee.total_days) ? '#3f8600' : '#cf1322',
                    fontSize: '12px',
                    fontWeight: 'bold',
                  }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Daily Break Time" span={1}>
                <Statistic value={selectedEmployee.daily_break_time_minutes} suffix="min" valueStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
              </Descriptions.Item>
              <Descriptions.Item label="Weekly Break Time" span={1}>
                <Statistic value={selectedEmployee.weekly_break_time_minutes} suffix="min" valueStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
              </Descriptions.Item>
              <Descriptions.Item label="Monthly Break Time" span={1}>
                <Statistic value={selectedEmployee.monthly_break_time_minutes} suffix="min" valueStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
              </Descriptions.Item>
              <Descriptions.Item label="Total Office Time" span={1}>
                <Statistic value={getOfficeTime(selectedEmployee)} suffix="min" valueStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
              </Descriptions.Item>
              <Descriptions.Item label="Total Working Hours" span={1}>
                <Statistic value={getWorkingHours(selectedEmployee)} suffix="min" valueStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
              </Descriptions.Item>
              <Descriptions.Item label="Extra Time Beyond Threshold" span={1}>
                <Statistic
                  value={getExtraTimeBeyondThreshold(selectedEmployee)}
                  suffix={selectedEmployee.admin_threshold ? `min (beyond ${selectedEmployee.admin_threshold} min/day × ${selectedEmployee.total_days} day${selectedEmployee.total_days > 1 ? 's' : ''})` : 'min (no threshold set)'}
                  valueStyle={{
                    color: selectedEmployee.admin_threshold && getBreakTime(selectedEmployee) <= (selectedEmployee.admin_threshold * selectedEmployee.total_days) ? '#3f8600' : '#cf1322',
                    fontSize: '12px',
                    fontWeight: 'bold',
                  }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Status" span={2}>
                <Alert
                  message={getMessage(selectedEmployee)}
                  type={selectedEmployee.admin_threshold && getBreakTime(selectedEmployee) <= (selectedEmployee.admin_threshold * selectedEmployee.total_days) ? 'success' : 'error'}
                  showIcon
                  className="text-xs"
                />
              </Descriptions.Item>
            </Descriptions>

            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-1">Break Sessions</h4>
              {selectedEmployee.break_sessions?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.break_sessions}
                  renderItem={(session) => (
                    <List.Item className="py-1">
                      <List.Item.Meta
                        title={<span className="text-xs">{`${session.break_from || 'N/A'} to ${session.break_to || 'N/A'}`}</span>}
                        description={<div className="text-xs">Duration: {session.break_duration || 0} minutes</div>}
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No break sessions recorded" type="info" showIcon className="text-xs" />
              )}
            </div>

            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-1">Skipped Events</h4>
              {selectedEmployee.skipped_events?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.skipped_events}
                  renderItem={(event) => (
                    <List.Item className="py-1">
                      <List.Item.Meta
                        title={<span className="text-xs">{`${event.date_time || 'N/A'} - ${event.event_point || 'N/A'}`}</span>}
                        description={<div className="text-xs">Skip Reason: {event.reason || 'No reason provided'}</div>}
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No skipped events recorded" type="info" showIcon className="text-xs" />
              )}
            </div>

            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-1">In/Out Times</h4>
              {selectedEmployee.in_out_times?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.in_out_times}
                  renderItem={(time) => (
                    <List.Item className="py-1">
                      <List.Item.Meta
                        title={<span className="text-xs">{`${time.date_time || 'N/A'} - ${time.event_point || 'N/A'}`}</span>}
                        description={
                          <div className="text-xs">
                            <div>Skipped: {time.skipped ? 'Yes' : 'No'}</div>
                            {time.skip_reason && <div>Skip Reason: {time.skip_reason}</div>}
                          </div>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No in/out times available" type="info" showIcon className="text-xs" />
              )}
            </div>

            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-1">Daily Breakdowns</h4>
              {selectedEmployee.daily_breakdowns?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.daily_breakdowns}
                  renderItem={(breakdown) => (
                    <List.Item className="py-1">
                      <List.Item.Meta
                        title={<span className="text-xs">{`Date: ${breakdown.date || 'N/A'}`}</span>}
                        description={
                          <div className="text-xs">
                            <div>Working Time: {breakdown.working_time_minutes || 0} min</div>
                            <div>Break Time: {breakdown.break_time_minutes || 0} min</div>
                            {breakdown.message && <div>Message: {breakdown.message}</div>}
                            {breakdown.session_details?.length > 0 && (
                              <div>
                                Session Details:
                                <List
                                  size="small"
                                  dataSource={breakdown.session_details}
                                  renderItem={(session) => (
                                    <List.Item className="py-0.5">
                                      <span className="text-xs">
                                        From: {session.break_from || 'N/A'}, To: {session.break_to || 'N/A'}, Duration: {session.break_duration || 0} min
                                      </span>
                                    </List.Item>
                                  )}
                                />
                              </div>
                            )}
                            {breakdown.skipped_events?.length > 0 && (
                              <div>
                                Skipped Events:
                                <List
                                  size="small"
                                  dataSource={breakdown.skipped_events}
                                  renderItem={(event) => (
                                    <List.Item className="py-0.5">
                                      <span className="text-xs">
                                        {event.date_time || 'N/A'} ({event.event_point || 'N/A'}): {event.reason || 'No reason'}
                                      </span>
                                    </List.Item>
                                  )}
                                />
                              </div>
                            )}
                          </div>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No daily breakdowns available" type="info" showIcon className="text-xs" />
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}