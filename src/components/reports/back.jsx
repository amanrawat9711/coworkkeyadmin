import { useEffect, useState } from 'react';
import {
  Table,
  Pagination,
  Input,
  Button,
  DatePicker,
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

const { RangePicker } = DatePicker;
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
  const [adminThreshold, setAdminThreshold] = useState(30); // Default from API response
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dateRange, setDateRange] = useState([]);
  const [form] = Form.useForm();
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [daysInRange, setDaysInRange] = useState(1);
  const [breakTimeFilter, setBreakTimeFilter] = useState(null);

  const calculateDaysInRange = (start, end) => {
    if (!start || !end) return 1;
    const startDate = moment(start).startOf("day");
    const endDate = moment(end).endOf("day");
    return endDate.diff(startDate, "days") + 1;
  };


  const normalizeEmployeeData = (employee) => {
    const threshold = employee.admin_threshold ?? adminThreshold;
    const skipReasons = employee.skipped_events?.map((event) => event.reason).filter(Boolean) || [];
    const uniqueSkipReasons = [...new Set(skipReasons)];
    const skipReasonMessage = uniqueSkipReasons.length > 0
      ? `Skipped events: ${uniqueSkipReasons.join(', ')}`
      : 'No skipped events';

    const breakTime = employee.total_break_time_minutes ?? 0;
    const daysCount = employee.days_count ?? 0;
    const adjustedThreshold = threshold * daysCount;
    const extraTimeConsumer = breakTime > adjustedThreshold ? breakTime - adjustedThreshold : 0;
    const officeTime = employee.total_office_time_minutes ?? 0;
    const workingHours = officeTime - breakTime;

    return {
      personnel_id: employee.personnel_id || '',
      first_name: employee.first_name || '',
      last_name: employee.last_name || '',
      card_number: employee.card_number || '',
      checkin_count: employee.checkin_count || 0,
      checkout_count: employee.checkout_count || 0,
      total_break_time_minutes: breakTime,
      total_office_time_minutes: officeTime,
      extra_time_consumer_minutes: extraTimeConsumer,
      net_effective_work_minutes: workingHours,
      total_working_hours: workingHours,
      days_count: daysCount,
      break_sessions: employee.break_sessions || [],
      in_out_times: employee.in_out_times || [],
      skipped_events: employee.skipped_events || [],
      daily_breakdowns: employee.daily_breakdowns || [],
      daily_break_time_minutes: employee.daily_break_time_minutes ?? 0,
      weekly_break_time_minutes: employee.weekly_break_time_minutes ?? 0,
      monthly_break_time_minutes: employee.monthly_break_time_minutes ?? 0,
      time_period: employee.time_period || 'N/A',
      message: breakTime > adjustedThreshold
        ? `Exceeded threshold of ${threshold} min/day × ${daysCount} day${daysCount > 1 ? 's' : ''} (${adjustedThreshold} min) by ${extraTimeConsumer} min. ${skipReasonMessage}`
        : `Within threshold of ${threshold} min/day × ${daysCount} day${daysCount > 1 ? 's' : ''} (${adjustedThreshold} min). ${skipReasonMessage}`,
      admin_threshold: threshold,
    };
  };

  const fetchAdminThreshold = async (date) => {
    try {
      const response = await getAdminThreshold(moment(date).format('YYYY-MM-DD'));
      console.log('Admin Threshold Response:', response);
      if (
        !response ||
        !response.body ||
        !Array.isArray(response.body.thresholds) ||
        response.body.thresholds.length === 0 ||
        typeof response.body.thresholds[0].break_duration_minutes !== 'number'
      ) {
        throw new Error('Invalid threshold response from API');
      }

      const fetchedThreshold = response.body.thresholds[0].break_duration_minutes;
      if (fetchedThreshold <= 0) {
        message.warning('Invalid threshold value received. Using default: 30 minutes.');
        setAdminThreshold(30);
        form.setFieldsValue({ dailyThreshold: 30 });
        return 30;
      }

      setAdminThreshold(fetchedThreshold);
      form.setFieldsValue({ dailyThreshold: fetchedThreshold });
      return fetchedThreshold;
    } catch (err) {
      console.error('Fetch Admin Threshold Error:', err);
      message.error('Failed to fetch admin threshold. Using default: 30 minutes.');
      setAdminThreshold(30);
      form.setFieldsValue({ dailyThreshold: 30 });
      return 30;
    }
  };

  const fetchData = async (page = 1, personnelId = null) => {
    setLoading(true);
    try {
      let startDate = moment().subtract(30, 'days').startOf('day'); // Default to last 30 days
      let endDate = moment().endOf('day');

      if (dateRange.length === 2 && moment(dateRange[0]).isValid() && moment(dateRange[1]).isValid()) {
        [startDate, endDate] = dateRange;
        if (startDate.isAfter(endDate)) {
          message.error('Start date cannot be after end date.');
          setLoading(false);
          return;
        }
        if (endDate.isAfter(moment())) {
          message.error('End date cannot be in the future.');
          setLoading(false);
          return;
        }
      }

      const threshold = await fetchAdminThreshold(startDate);
      const days = calculateDaysInRange(startDate, endDate);
      setDaysInRange(days);
      form.setFieldsValue({
        breakTimeFilter: breakTimeFilter,
        dailyThreshold: threshold,
      });

      const res = await getRecordsByDateRangeAll(
        startDate.format('YYYY-MM-DD'),
        endDate.format('YYYY-MM-DD'),
        threshold,
        personnelId
      );

      console.log('API Response:', JSON.stringify(res, null, 2));

      let employees = [];
      if (res?.body?.employees) {
        employees = res.body.employees;
      } else if (res?.body?.personnel_id) {
        employees = [res.body];
      }

      if (employees.length === 0) {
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

      if (breakTimeFilter !== null && breakTimeFilter >= 0) {
        const totalBreakFilter = breakTimeFilter * days;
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
    } catch (err) {
      console.error('Fetch Data Error:', err);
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

  const handleSearch = (values) => {
    const newDateRange = values.dateRange || [];
    const newBreakTimeFilter = values.breakTimeFilter !== undefined ? Number(values.breakTimeFilter) : null;
    setDateRange(newDateRange);
    setBreakTimeFilter(newBreakTimeFilter);
    fetchData(1);
  };

  const handleReset = () => {
    form.resetFields();
    setDateRange([]);
    setSearchText('');
    setBreakTimeFilter(null);
    setDaysInRange(1);
    fetchData(1);
  };

  useEffect(() => {
    fetchData(1);
  }, []);

  const handlePageChange = (page) => {
    setPagination((prev) => ({
      ...prev,
      current: page,
    }));
    fetchData(page);
  };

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

    if (breakTimeFilter !== null && breakTimeFilter >= 0) {
      const totalBreakFilter = breakTimeFilter * daysInRange;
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
  };

  const handleTableChange = (pagination, filters, sorter) => {
    setSortedInfo(sorter);
  };

  const handleViewMore = (record) => {
    setSelectedEmployee(record);
  };

  const handleModalClose = () => {
    setSelectedEmployee(null);
  };

  const exportAllToCSV = () => {
    setIsExporting(true);
    try {
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Personnel ID,First Name,Last Name,Card Number,Check-in Count,Check-out Count,Office Time (min),Break Time (min),Working Hours (min),Days,Extra Time Beyond Threshold (min),Status Message,Skipped Events\n";

      filteredData.forEach((employee) => {
        const adjustedThreshold = employee.admin_threshold * employee.days_count;
        const extraTimeBeyond = employee.total_break_time_minutes > adjustedThreshold
          ? employee.total_break_time_minutes - adjustedThreshold
          : 0;
        const skippedEvents = employee.skipped_events
          .map((event) => `Time: ${event.date_time || 'N/A'}, Reason: ${event.reason || 'N/A'}`)
          .join('; ');

        csvContent += `${employee.personnel_id},"${employee.first_name}","${employee.last_name}",${employee.card_number},${employee.checkin_count},${employee.checkout_count},${employee.total_office_time_minutes},${employee.total_break_time_minutes},${employee.total_working_hours},${employee.days_count},${extraTimeBeyond},"${employee.message.replace(/"/g, '""')}","${skippedEvents.replace(/"/g, '""')}"\n`;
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

  const exportEmployeeToCSV = (employee) => {
    try {
      const adjustedThreshold = employee.admin_threshold * employee.days_count;
      const extraTimeBeyond = employee.total_break_time_minutes > adjustedThreshold
        ? employee.total_break_time_minutes - adjustedThreshold
        : 0;

      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Employee Details\n";
      csvContent += `Personnel ID,${employee.personnel_id}\n`;
      csvContent += `Name,"${employee.first_name} ${employee.last_name}"\n`;
      csvContent += `Card Number,${employee.card_number || ''}\n`;
      csvContent += `Check-in Count,${employee.checkin_count}\n`;
      csvContent += `Check-out Count,${employee.checkout_count}\n`;
      csvContent += `Days,${employee.days_count}\n`;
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
        csvContent += `${session.start || ''},${session.end || ''},${session.duration_minutes || ''}\n`;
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
        const sessionDetails = breakdown.session_details?.map((s) => `Start: ${s.start}, End: ${s.end}, Duration: ${s.duration_minutes} min`).join('; ') || '';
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

  const getBreakTime = (record) => record.total_break_time_minutes || 0;
  const getOfficeTime = (record) => record.total_office_time_minutes || 0;
  const getWorkingHours = (record) => record.total_working_hours || 0;
  const getExtraTimeBeyondThreshold = (record) => record.extra_time_consumer_minutes || 0;
  const getMessage = (record) => record.message || 'No status available';

  const columns = [
    {
      title: 'Personnel ID',
      dataIndex: 'personnel_id',
      key: 'personnel_id',
      sorter: (a, b) => a.personnel_id.localeCompare(b.personnel_id),
      sortOrder: sortedInfo.columnKey === 'personnel_id' && sortedInfo.order,
      width: 100,
      fixed: 'left',
      render: (text) => <span className="font-medium text-gray-700">{text}</span>,
    },
    {
      title: 'First Name',
      dataIndex: 'first_name',
      key: 'first_name',
      sorter: (a, b) => a.first_name.localeCompare(b.first_name),
      sortOrder: sortedInfo.columnKey === 'first_name' && sortedInfo.order,
      width: 150,
      render: (text) => <span className="font-medium text-gray-700">{text || '-'}</span>,
    },
    {
      title: 'Last Name',
      dataIndex: 'last_name',
      key: 'last_name',
      sorter: (a, b) => a.last_name.localeCompare(b.last_name),
      sortOrder: sortedInfo.columnKey === 'last_name' && sortedInfo.order,
      width: 150,
      render: (text) => <span className="font-medium text-gray-700">{text || '-'}</span>,
    },
    {
      title: 'Card No.',
      dataIndex: 'card_number',
      key: 'card_number',
      sorter: (a, b) => a.card_number.localeCompare(b.card_number),
      sortOrder: sortedInfo.columnKey === 'card_number' && sortedInfo.order,
      width: 120,
      render: (text) => <span className="text-gray-600">{text || '-'}</span>,
    },
    {
      title: 'Check-in/out',
      key: 'check',
      sorter: (a, b) => a.checkin_count - b.checkin_count || a.checkout_count - b.checkout_count,
      sortOrder: sortedInfo.columnKey === 'check' && sortedInfo.order,
      width: 120,
      render: (_, record) => (
        <span className="text-gray-600">
          {record.checkin_count}/{record.checkout_count}
        </span>
      ),
    },
    {
      title: 'Office Time (min)',
      key: 'total_office_time_minutes',
      sorter: (a, b) => getOfficeTime(a) - getOfficeTime(b),
      sortOrder: sortedInfo.columnKey === 'total_office_time_minutes' && sortedInfo.order,
      width: 150,
      render: (_, record) => <span className="text-gray-600">{getOfficeTime(record)} min</span>,
    },
    {
      title: 'Break Time (min)',
      key: 'total_break_time_minutes',
      sorter: (a, b) => getBreakTime(a) - getBreakTime(b),
      sortOrder: sortedInfo.columnKey === 'total_break_time_minutes' && sortedInfo.order,
      width: 150,
      render: (_, record) => {
        const breakTime = getBreakTime(record);
        const adjustedThreshold = record.admin_threshold * record.days_count;
        return (
          <Tooltip title={`Threshold: ${record.admin_threshold} min/day × ${record.days_count} day${record.days_count > 1 ? 's' : ''} (${adjustedThreshold} min)`}>
            <Tag
              color={breakTime <= adjustedThreshold ? 'green' : 'red'}
              className="font-semibold"
            >
              {breakTime} min
            </Tag>
          </Tooltip>
        );
      },
    },
    {
    
      title: 'Working Hours (min)',
      key: 'total_working_hours',
      sorter: (a, b) => getWorkingHours(a) - getWorkingHours(b),
      sortOrder: sortedInfo.columnKey === 'total_working_hours' && sortedInfo.order,
      width: 150,
      render: (_, record) => <span className="text-gray-600">{getWorkingHours(record)} min</span>,
    },
    {
      title: 'Days',
      dataIndex: 'days_count',
      key: 'days_count',
      sorter: (a, b) => a.days_count - b.days_count,
      sortOrder: sortedInfo.columnKey === 'days_count' && sortedInfo.order,
      width: 100,
      render: (text) => <span className="text-gray-600">{text || 0} day{text > 1 ? 's' : ''}</span>,
    },
    {
      title: 'Extra Time Beyond (min)',
      key: 'extra_time_beyond_threshold',
      sorter: (a, b) => getExtraTimeBeyondThreshold(a) - getExtraTimeBeyondThreshold(b),
      sortOrder: sortedInfo.columnKey === 'extra_time_beyond_threshold' && sortedInfo.order,
      width: 180,
      render: (_, record) => {
        const extraTime = getExtraTimeBeyondThreshold(record);
        const adjustedThreshold = record.admin_threshold * record.days_count;
        return (
          <Tooltip title={`Threshold: ${record.admin_threshold} min/day × ${record.days_count} day${record.days_count > 1 ? 's' : ''} (${adjustedThreshold} min)`}>
            <Tag
              color={getBreakTime(record) <= adjustedThreshold ? 'green' : 'red'}
              className="font-semibold"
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
      width: 200,
      render: (_, record) => {
        const breakTime = getBreakTime(record);
        const adjustedThreshold = record.admin_threshold * record.days_count;
        return (
          <Tooltip title={getMessage(record)}>
            <span className="text-gray-600 truncate block">
              {breakTime <= adjustedThreshold ? (
                <Tag color="green">Within {record.admin_threshold} min/day × {record.days_count} day{record.days_count > 1 ? 's' : ''}</Tag>
              ) : (
                <Tag color="red">Exceeded by {breakTime - adjustedThreshold} min</Tag>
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
      width: 200,
      render: (_, record) => {
        const skippedEvents = record.skipped_events || [];
        if (skippedEvents.length === 0) {
          return <Tag color="blue">None</Tag>;
        }
        return (
          <Tooltip
            title={
              <List
                size="small"
                dataSource={skippedEvents}
                renderItem={(event) => (
                  <List.Item>
                    <div>
                      <strong>{event.date_time || 'N/A'}</strong> ({event.event_point || 'N/A'}): {event.reason || 'No reason provided'}
                    </div>
                  </List.Item>
                )}
              />
            }
            placement="top"
            overlayStyle={{ maxWidth: 400 }}
            overlayInnerStyle={{ backgroundColor: '#ffffff', color: '#000000', border: '1px solid #d9d9d9' }}
          >
            <Tag color="orange" className="cursor-pointer">
              {skippedEvents.length} Skipped
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: 'Action',
      key: 'action',
      width: 120,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => handleViewMore(record)}
          className="text-blue-600 hover:text-blue-800"
        >
          View More
        </Button>
      ),
    },
  ];

  const startIndex = (pagination.current - 1) * pagination.pageSize;
  const endIndex = startIndex + pagination.pageSize;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`pt-16 p-6 transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'}`}
      >
        <Card
          title={<span className="text-lg font-semibold text-gray-800">Employee Break Time Reports</span>}
          bordered={false}
          className="shadow-lg rounded-lg"
        >
          <Form
            form={form}
            onFinish={handleSearch}
            layout="vertical"
            className="mb-6"
            initialValues={{
              breakTimeFilter: null,
              dailyThreshold: adminThreshold,
            }}
          >
            <Row gutter={[16, 16]} align="bottom">
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item name="dateRange" label="Date Range">
                  <RangePicker
                    className="w-full"
                    format="YYYY-MM-DD"
                    disabledDate={(current) => current && current > moment().endOf('day')}
                    onChange={(dates) => {
                      setDateRange(dates || []);
                      const days = calculateDaysInRange(dates?.[0], dates?.[1]);
                      setDaysInRange(days);
                    }}
                  />
                </Form.Item>
                {dateRange.length === 2 && (
                  <Text type="secondary" className="text-sm block mt-1">
                    {daysInRange} day{daysInRange > 1 ? 's' : ''} selected
                  </Text>
                )}
              </Col>
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item name="dailyThreshold" label="Daily Threshold">
                  <Input
                    type="number"
                    suffix="min/day"
                    disabled
                    className="bg-gray-50"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item
                  name="breakTimeFilter"
                  label={
                    <span>
                      Min Extra Break Time (per day)
                      {dateRange.length === 2 && (
                        <Text type="secondary" className="ml-2 text-xs">
                          ({daysInRange} day{daysInRange > 1 ? 's' : ''})
                        </Text>
                      )}
                    </span>
                  }
                  rules={[
                    {
                      validator: (_, value) =>
                        value && value < 0
                          ? Promise.reject(new Error('Break time cannot be negative'))
                          : Promise.resolve(),
                    },
                  ]}
                >
                  <Input
                    type="number"
                    placeholder="Enter min extra break time (optional)"
                    min={0}
                    className="border-gray-300"
                    onChange={(e) => {
                      const value = e.target.value ? Number(e.target.value) : null;
                      setBreakTimeFilter(value);
                    }}
                    addonAfter="min/day"
                  />
                </Form.Item>
                {breakTimeFilter !== null && dateRange.length === 2 && (
                  <Text type="secondary" className="text-sm block mt-1">
                    Total min extra break time: {breakTimeFilter * daysInRange} min
                  </Text>
                )}
              </Col>
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item label="Search">
                  <Input
                    placeholder="Search by ID or Name"
                    value={searchText}
                    onChange={handleSearchChange}
                    prefix={<SearchOutlined />}
                    className="border-gray-300"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8} lg={6}>
                <Space direction="vertical" size="small">
                  <Space>
                    <Button
                      type="primary"
                      htmlType="submit"
                      icon={<FilterOutlined />}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      Apply Filters
                    </Button>
                    <Button
                      type="default"
                      onClick={handleReset}
                      className="border-gray-300"
                    >
                      Reset
                    </Button>
                    <Button
                      type="default"
                      icon={<FileExcelOutlined />}
                      onClick={exportAllToCSV}
                      disabled={filteredData.length === 0 || isExporting}
                      loading={isExporting}
                      className="border-gray-300"
                    >
                      Export All
                    </Button>
                  </Space>
                  {dateRange.length === 2 && (
                    <Text type="secondary" className="text-sm">
                      Showing {daysInRange} day{daysInRange > 1 ? 's' : ''} ({dateRange[0].format('YYYY-MM-DD')} to {dateRange[1].format('YYYY-MM-DD')})
                    </Text>
                  )}
                </Space>
              </Col>
            </Row>
          </Form>

          {filteredData.length === 0 && !loading ? (
            <Empty
              description={
                <span className="text-gray-600">
                  {dateRange.length === 2
                    ? `No records found from ${dateRange[0]?.format('YYYY-MM-DD') || 'N/A'} to ${dateRange[1]?.format('YYYY-MM-DD') || 'N/A'}`
                    : 'No employee data available'}
                </span>
              }
              className="py-12"
            />
          ) : (
            <>
              <div className="mt-4">
                <Table
                  columns={columns}
                  dataSource={paginatedData}
                  pagination={false}
                  loading={loading}
                  rowKey="personnel_id"
                  onChange={handleTableChange}
                  scroll={{ x: 1900, y: 600 }}
                  size="middle"
                  className="shadow-sm rounded-lg bg-white"
                  rowClassName={(record) => {
                    const adjustedThreshold = record.admin_threshold * record.days_count;
                    return getBreakTime(record) <= adjustedThreshold
                      ? 'hover:bg-green-50 transition-colors'
                      : 'hover:bg-red-50 transition-colors';
                  }}
                  components={{
                    header: {
                      cell: (props) => (
                        <th
                          {...props}
                          className="bg-gray-50 text-gray-800 font-semibold border-b border-gray-200 sticky top-0 z-10"
                        />
                      ),
                    },
                  }}
                />
              </div>

              <div className="flex justify-between items-center mt-4">
                <div className="text-sm text-gray-600">
                  Showing {startIndex + 1} to {Math.min(endIndex, filteredData.length)} of {filteredData.length} records
                </div>
                <Pagination
                  current={pagination.current}
                  pageSize={pagination.pageSize}
                  total={filteredData.length}
                  onChange={handlePageChange}
                  showSizeChanger={false}
                  size="small"
                  className="text-sm"
                />
              </div>
            </>
          )}
        </Card>
      </main>

      <Modal
        title={
          <span className="text-lg font-semibold">
            Employee Details: {selectedEmployee ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` : ''}
          </span>
        }
        open={!!selectedEmployee}
        onCancel={handleModalClose}
        footer={[
          <Button key="close" onClick={handleModalClose}>
            Close
          </Button>,
          <Button
            key="export"
            type="primary"
            icon={<FileExcelOutlined />}
            onClick={() => exportEmployeeToCSV(selectedEmployee)}
          >
            Export Details
          </Button>,
        ]}
        width={1000}
        className="rounded-lg"
      >
        {selectedEmployee && (
          <div>
            <Descriptions title="Basic Information" bordered column={2} size="small">
              <Descriptions.Item label="Personnel ID">{selectedEmployee.personnel_id}</Descriptions.Item>
              <Descriptions.Item label="Name">{`${selectedEmployee.first_name} ${selectedEmployee.last_name}`}</Descriptions.Item>
              <Descriptions.Item label="Card Number">{selectedEmployee.card_number || '-'}</Descriptions.Item>
              <Descriptions.Item label="Check-in Count">{selectedEmployee.checkin_count}</Descriptions.Item>
              <Descriptions.Item label="Check-out Count">{selectedEmployee.checkout_count}</Descriptions.Item>
              <Descriptions.Item label="Days">{selectedEmployee.days_count || 0}</Descriptions.Item>
              <Descriptions.Item label="Time Period">{selectedEmployee.time_period}</Descriptions.Item>
            </Descriptions>

            <Descriptions title="Time Summary" bordered column={2} style={{ marginTop: 16 }} size="small">
              <Descriptions.Item label="Total Break Time">
                <Statistic
                  value={getBreakTime(selectedEmployee)}
                  suffix="min"
                  valueStyle={{
                    color: getBreakTime(selectedEmployee) <= (selectedEmployee.admin_threshold * selectedEmployee.days_count) ? '#3f8600' : '#cf1322',
                    fontWeight: 'bold',
                  }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Daily Break Time">
                <Statistic
                  value={selectedEmployee.daily_break_time_minutes}
                  suffix="min"
                  valueStyle={{ fontWeight: 'bold' }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Weekly Break Time">
                <Statistic
                  value={selectedEmployee.weekly_break_time_minutes}
                  suffix="min"
                  valueStyle={{ fontWeight: 'bold' }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Monthly Break Time">
                <Statistic
                  value={selectedEmployee.monthly_break_time_minutes}
                  suffix="min"
                  valueStyle={{ fontWeight: 'bold' }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Total Office Time">
                <Statistic
                  value={getOfficeTime(selectedEmployee)}
                  suffix="min"
                  valueStyle={{ fontWeight: 'bold' }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Total Working Hours">
                <Statistic
                  value={getWorkingHours(selectedEmployee)}
                  suffix="min"
                  valueStyle={{ fontWeight: 'bold' }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Extra Time Beyond Threshold">
                <Statistic
                  value={getExtraTimeBeyondThreshold(selectedEmployee)}
                  suffix={`min (beyond ${selectedEmployee.admin_threshold} min/day × ${selectedEmployee.days_count} day${selectedEmployee.days_count > 1 ? 's' : ''})`}
                  valueStyle={{
                    color: getBreakTime(selectedEmployee) <= (selectedEmployee.admin_threshold * selectedEmployee.days_count) ? '#3f8600' : '#cf1322',
                    fontWeight: 'bold',
                  }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Status" span={2}>
                <Alert
                  message={getMessage(selectedEmployee)}
                  type={getBreakTime(selectedEmployee) <= (selectedEmployee.admin_threshold * selectedEmployee.days_count) ? 'success' : 'error'}
                  showIcon
                />
              </Descriptions.Item>
            </Descriptions>

            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold mb-4">Break Sessions</h4>
              {selectedEmployee.break_sessions?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.break_sessions}
                  renderItem={(session) => (
                    <List.Item>
                      <List.Item.Meta
                        title={`${session.date_time || 'N/A'} to ${session.end || 'N/A'}`}
                        description={
                          <div>Duration: {session.duration_minutes || 0} minutes</div>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No break sessions recorded" type="info" showIcon />
              )}
            </div>

            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold mb-4">Skipped Events</h4>
              {selectedEmployee.skipped_events?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.skipped_events}
                  renderItem={(event) => (
                    <List.Item>
                      <List.Item.Meta
                        title={`${event.date_time || 'N/A'} - ${event.event_point || 'N/A'}`}
                        description={
                          <div>Skip Reason: {event.reason || 'No reason provided'}</div>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No skipped events recorded" type="info" showIcon />
              )}
            </div>

            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold mb-4">In/Out Times</h4>
              {selectedEmployee.in_out_times?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.in_out_times}
                  renderItem={(time) => (
                    <List.Item>
                      <List.Item.Meta
                        title={`${time.date_time || 'N/A'} - ${time.event_point || 'N/A'}`}
                        description={
                          <>
                            <div>Skipped: {time.skipped ? 'Yes' : 'No'}</div>
                            {time.skip_reason && <div>Skip Reason: {time.skip_reason}</div>}
                          </>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No in/out times available" type="info" showIcon />
              )}
            </div>

            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold mb-4">Daily Breakdowns</h4>
              {selectedEmployee.daily_breakdowns?.length > 0 ? (
                <List
                  dataSource={selectedEmployee.daily_breakdowns}
                  renderItem={(breakdown) => (
                    <List.Item>
                      <List.Item.Meta
                        title={`Date: ${breakdown.date || 'N/A'}`}
                        description={
                          <>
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
                                    <List.Item>
                                      Start: {session.start || 'N/A'}, End: {session.end || 'N/A'}, Duration: {session.duration_minutes || 0} min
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
                                    <List.Item>
                                      {event.date_time || 'N/A'} ({event.event_point || 'N/A'}): {event.reason || 'No reason'}
                                    </List.Item>
                                  )}
                                />
                              </div>
                            )}
                          </>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Alert message="No daily breakdowns available" type="info" showIcon />
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}