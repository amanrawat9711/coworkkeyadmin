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
} from 'antd';
import { DownloadOutlined, SearchOutlined, FilterOutlined, EyeOutlined } from '@ant-design/icons';
import { getPaginatedEmployees, getRecordsByDateRangeAll, getAdminThreshold } from '../api';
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
  const [threshold, setThreshold] = useState(30);
  const [adminThreshold, setAdminThreshold] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dateRange, setDateRange] = useState([]);
  const [form] = Form.useForm();
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  // Normalize employee data to ensure consistent structure
  const normalizeEmployeeData = (employees) => {
    return employees.map((emp) => ({
      ...emp,
      personnel_id: emp.personnel_id || '',
      first_name: emp.first_name || '',
      last_name: emp.last_name || '',
      card_number: emp.card_number || '',
      checkin_count: emp.checkin_count || 0,
      checkout_count: emp.checkout_count || 0,
      break_times: {
        total_break_time_minutes: emp.break_times?.total_break_time_minutes ?? emp.total_break_time_minutes ?? 0,
        total_office_time_minutes: emp.break_times?.total_office_time_minutes ?? emp.total_office_time_minutes ?? 0,
        extra_time_consumer_minutes: emp.break_times?.extra_time_consumer_minutes ?? emp.extra_time_consumer_minutes ?? 0,
        message: emp.break_times?.message ?? emp.message ?? 'No status available',
        break_sessions: emp.break_sessions || emp.break_times?.break_sessions || [],
        skipped_events: emp.skipped_events || emp.break_times?.skipped_events || [],
      },
      in_out_times: emp.in_out_times || [],
      records: emp.records || [],
      daily_break_time_minutes: emp.daily_break_time_minutes ?? 0,
      weekly_break_time_minutes: emp.weekly_break_time_minutes ?? 0,
      monthly_break_time_minutes: emp.monthly_break_time_minutes ?? 0,
    }));
  };

  const fetchAdminThreshold = async (date) => {
    try {
      const response = await getAdminThreshold(date);
      const fetchedThreshold = response?.body?.admin_threshold || 30;
      setAdminThreshold(fetchedThreshold);
      setThreshold(fetchedThreshold);
    } catch (err) {
      console.error('Error fetching admin threshold:', err);
      setAdminThreshold(30);
      setThreshold(30);
      message.error('Failed to fetch admin threshold. Using default: 30 minutes.');
    }
  };

  const fetchData = async (page = 1, filterParams = {}) => {
    setLoading(true);
    try {
      let res;
      if (dateRange.length === 2) {
        const [startDate, endDate] = dateRange;
        res = await getRecordsByDateRangeAll(
          startDate.format('YYYY-MM-DD'),
          endDate.format('YYYY-MM-DD'),
          threshold
        );
      } else {
        res = await getPaginatedEmployees(page, pagination.pageSize);
      }

      const employees = res?.body?.employees || [];
      const normalizedEmployees = normalizeEmployeeData(employees);
      const total = dateRange.length === 2 ? normalizedEmployees.length : Number(res?.body?.total) || 0;

      if (normalizedEmployees.length === 0 && dateRange.length === 2) {
        message.info('No records found for the selected date range.');
      }

      console.log('API Response:', res?.body); // Debug: Log API response
      console.log('Normalized Employees:', normalizedEmployees); // Debug: Log normalized data

      setData(normalizedEmployees);
      setFilteredData(normalizedEmployees);
      setPagination((prev) => ({
        ...prev,
        current: page,
        total,
      }));
    } catch (err) {
      console.error('Fetch error:', err);
      message.error('Failed to fetch employee data.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (values) => {
    const newDateRange = values.dateRange || [];
    setDateRange(newDateRange);
    const dateToFetch = newDateRange?.[0]
      ? newDateRange[0].format('YYYY-MM-DD')
      : moment().format('YYYY-MM-DD');
    fetchAdminThreshold(dateToFetch);
    fetchData(1);
  };

  const handleReset = () => {
    form.resetFields();
    setDateRange([]);
    setSearchText('');
    fetchAdminThreshold(moment().format('YYYY-MM-DD'));
    fetchData(1);
  };

  useEffect(() => {
    const currentDate = moment().format('YYYY-MM-DD');
    fetchAdminThreshold(currentDate);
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

    const filtered = data.filter((item) => {
      const personnelIdMatch = String(item.personnel_id).includes(value);
      const firstNameMatch = item.first_name.toLowerCase().includes(value.toLowerCase());
      const lastNameMatch = item.last_name.toLowerCase().includes(value.toLowerCase());
      return personnelIdMatch || firstNameMatch || lastNameMatch;
    });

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
    console.log('Selected Employee for Modal:', record); // Debug: Log selected employee
    setSelectedEmployee(record);
  };

  const handleModalClose = () => {
    setSelectedEmployee(null);
  };

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Personnel ID,First Name,Last Name,Card Number,Check-in Count,Check-out Count,Break Time (min),Threshold Status,Office Time (min),Extra Time Consume (min),Message\n";

    filteredData.forEach((employee) => {
      const totalBreakTime = employee.break_times.total_break_time_minutes;
      const thresholdStatus = totalBreakTime <= threshold ? 'Within Limit' : 'Exceeded';
      csvContent += `${employee.personnel_id},"${employee.first_name}","${employee.last_name}",${employee.card_number},${employee.checkin_count},${employee.checkout_count},${totalBreakTime},"${thresholdStatus}",${employee.break_times.total_office_time_minutes},${employee.break_times.extra_time_consumer_minutes},"${employee.break_times.message}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const dateStr = dateRange.length === 2
      ? `${dateRange[0].format('YYYY-MM-DD')}_to_${dateRange[1].format('YYYY-MM-DD')}`
      : 'all';
    link.setAttribute('download', `employee_reports_${dateStr}_threshold_${threshold}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getBreakTime = (record) => record.break_times.total_break_time_minutes;
  const getOfficeTime = (record) => record.break_times.total_office_time_minutes;
  const getExtraTime = (record) => record.break_times.extra_time_consumer_minutes;
  const getMessage = (record) => record.break_times.message;

  const columns = [
    {
      title: 'Personnel ID',
      dataIndex: 'personnel_id',
      key: 'personnel_id',
      sorter: (a, b) => a.personnel_id - b.personnel_id,
      sortOrder: sortedInfo.columnKey === 'personnel_id' && sortedInfo.order,
      width: 100,
      fixed: 'left',
      render: (text) => <span className="font-medium text-gray-700">{text}</span>,
    },
    {
      title: 'First Name',
      key: 'first_name',
      width: 150,
      render: (_, record) => (
        <span className="font-medium text-gray-700">{record.first_name || '-'}</span>
      ),
    },
    {
      title: 'Last Name',
      key: 'last_name',
      width: 150,
      render: (_, record) => (
        <span className="font-medium text-gray-700">{record.last_name || '-'}</span>
      ),
    },
    {
      title: 'Card No.',
      dataIndex: 'card_number',
      key: 'card_number',
      width: 120,
      render: (text) => <span className="text-gray-600">{text || '-'}</span>,
    },
    {
      title: 'Check-in/out',
      key: 'check',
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
        return (
          <Tag
            color={breakTime <= threshold ? 'green' : 'red'}
            className="font-semibold"
          >
            {breakTime} min
          </Tag>
        );
      },
    },
    {
      title: 'Extra Time (min)',
      key: 'extra_time_consumer_minutes',
      width: 150,
      render: (_, record) => {
        const extraTime = getExtraTime(record);
        return (
          <Tag
            color={extraTime <= 0 ? 'green' : 'red'} // Extra time > 0 means exceeded
            className="font-semibold"
          >
            {extraTime} min
          </Tag>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 200,
      render: (_, record) => (
        <span className="text-gray-600">{getMessage(record)}</span>
      ),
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
          >
            <Row gutter={[16, 16]} align="bottom">
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item name="dateRange" label="Date Range">
                    <RangePicker
                      className="w-full"
                      format="YYYY-MM-DD"
                      disabledDate={(current) => current && current > moment().endOf('day')}
                    />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item label="Break Threshold (minutes)">
                  <Input
                    type="number"
                    value={threshold}
                    suffix="min"
                    disabled
                    className="bg-gray-50"
                  />
                </Form.Item>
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
                      Filter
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
                      icon={<DownloadOutlined />}
                      onClick={exportToCSV}
                      disabled={filteredData.length === 0}
                      className="border-gray-300"
                    >
                      Export
                    </Button>
                  </Space>
                  {adminThreshold !== null && (
                    <Text type="secondary" className="text-sm">
                      Admin Threshold: {adminThreshold} minutes
                    </Text>
                  )}
                </Space>
              </Col>
            </Row>
          </Form>
          <div className="mt-4">
            <Table
              columns={columns}
              dataSource={paginatedData}
              pagination={false}
              loading={loading}
              rowKey="personnel_id"
              onChange={handleTableChange}
              scroll={{ x: 1200, y: 600 }}
              size="middle"
              className="shadow-sm rounded-lg bg-white"
              rowClassName={(record) =>
                getBreakTime(record) <= threshold
                  ? 'hover:bg-green-50 transition-colors'
                  : 'hover:bg-red-50 transition-colors'
              }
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
        </Card>
      </main>

      <Modal
        title={<span className="text-lg font-semibold">Employee Details</span>}
        open={!!selectedEmployee}
        onCancel={handleModalClose}
        footer={[
          <Button key="close" onClick={handleModalClose}>
            Close
          </Button>,
        ]}
        width={800}
        className="rounded-lg"
      >
        {selectedEmployee && (
          <div>
            <Descriptions title="Basic Information" bordered column={1} size="small">
              <Descriptions.Item label="Personnel ID">{selectedEmployee.personnel_id}</Descriptions.Item>
              <Descriptions.Item label="Name">{`${selectedEmployee.first_name} ${selectedEmployee.last_name}`}</Descriptions.Item>
              <Descriptions.Item label="Card Number">{selectedEmployee.card_number || '-'}</Descriptions.Item>
              <Descriptions.Item label="Check-in Count">{selectedEmployee.checkin_count}</Descriptions.Item>
              <Descriptions.Item label="Check-out Count">{selectedEmployee.checkout_count}</Descriptions.Item>
            </Descriptions>
            <Descriptions title="Break Times" bordered column={1} style={{ marginTop: 16 }} size="small">
              <Descriptions.Item label="Daily Break Time">{selectedEmployee.daily_break_time_minutes} min</Descriptions.Item>
              <Descriptions.Item label="Weekly Break Time">{selectedEmployee.weekly_break_time_minutes} min</Descriptions.Item>
              <Descriptions.Item label="Monthly Break Time">{selectedEmployee.monthly_break_time_minutes} min</Descriptions.Item>
              <Descriptions.Item label="Total Break Time">{getBreakTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Total Office Time">{getOfficeTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Extra Time Consumed">{getExtraTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Status Message">{getMessage(selectedEmployee)}</Descriptions.Item>
            </Descriptions>
            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold">In/Out Times</h4>
              <List
                dataSource={selectedEmployee.in_out_times}
                renderItem={(time) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${time.date_time} - ${time.event_point}`}
                      description={
                        <>
                          <div>Skipped: {time.skipped ? 'Yes' : 'No'}</div>
                          <div>Skip Reason: {time.skip_reason || 'None'}</div>
                          <div>Device: {time.device_name || '-'}</div>
                          <div>Status: {time.in_out_status || '-'}</div>
                        </>
                      }
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No in/out times available' }}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold">Break Sessions</h4>
              <List
                dataSource={selectedEmployee.break_times.break_sessions}
                renderItem={(session) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`From ${session.break_from} to ${session.break_to}`}
                      description={
                        <>
                          <div>Duration: {session.break_duration} min</div>
                          <div>Status: {session.status || '-'}</div>
                          <div>Reason: {session.reason || '-'}</div>
                        </>
                      }
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No break sessions available' }}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold">Skipped Events</h4>
              <List
                dataSource={selectedEmployee.break_times.skipped_events}
                renderItem={(event) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${event.date_time} - ${event.event_point}`}
                      description={
                        <>
                          <div>Reason: {event.reason || '-'}</div>
                          <div>Device: {event.device_name || '-'}</div>
                          <div>Status: {event.status || '-'}</div>
                        </>
                      }
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No skipped events' }}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <h4 className="text-base font-semibold">Records</h4>
              <List
                dataSource={selectedEmployee.records}
                renderItem={(record) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${record.date_time} - ${record.event_point}`}
                      description={
                        <>
                          <div>Device: {record.device_name || '-'}</div>
                          <div>Status: {record.in_out_status || '-'}</div>
                          <div>Description: {record.event_description || '-'}</div>
                          <div>Skip Reason: {record.skip_reason || '-'}</div>
                        </>
                      }
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No records available' }}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}