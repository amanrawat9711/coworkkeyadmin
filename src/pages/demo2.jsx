import { useEffect, useState } from 'react';
import { Table, Pagination, Input, Button, DatePicker, Card, Row, Col, Form, Space, Tag, Typography, Modal, Descriptions, List } from 'antd';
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

  const fetchAdminThreshold = async (date) => {
    try {
      const response = await getAdminThreshold(date);
      console.log('Admin Threshold Response:', response);
      const fetchedThreshold = response?.body?.admin_threshold || 50;
      setAdminThreshold(fetchedThreshold);
      setThreshold(fetchedThreshold);
    } catch (err) {
      console.error('Error fetching admin threshold:', err);
      setAdminThreshold(50);
      setThreshold(50);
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
      const total = dateRange.length === 2 ? employees.length : Number(res?.body?.total) || 0;

      setData(employees);
      setFilteredData(employees);
      setPagination((prev) => ({
        ...prev,
        current: page,
        total,
      }));
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (values) => {
    setDateRange(values.dateRange || []);
    const dateToFetch = values.dateRange?.[0] 
      ? values.dateRange[0].format('YYYY-MM-DD')
      : moment().format('YYYY-MM-DD');
    fetchAdminThreshold(dateToFetch);
    fetchData(1, values);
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
      const firstNameMatch = item.first_name?.toLowerCase().includes(value.toLowerCase());
      const lastNameMatch = item.last_name?.toLowerCase().includes(value.toLowerCase());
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

  const handleThresholdChange = (e) => {
    setThreshold(Number(e.target.value));
  };

  const handleViewMore = (record) => {
    setSelectedEmployee(record);
  };

  const handleModalClose = () => {
    setSelectedEmployee(null);
  };

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Personnel ID,First Name,Last Name,Card Number,Check-in Count,Check-out Count,Break Time (min),Threshold Status,Office Time (min),Working Time (min),Message\n";

    filteredData.forEach((employee) => {
      const breakTimes = employee.break_times || employee;
      const totalBreakTime = breakTimes.total_break_time_minutes || 0;
      const thresholdStatus = totalBreakTime <= threshold ? 'Within Limit' : 'Exceeded';
      csvContent += `${employee.personnel_id},"${employee.first_name || ''}","${employee.last_name || ''}",${employee.card_number || ''},${employee.checkin_count || 0},${employee.checkout_count || 0},${totalBreakTime},"${thresholdStatus}",${breakTimes.total_office_time_minutes || 0},${breakTimes.total_working_time_minutes || 0},"${breakTimes.message || ''}"\n`;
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

  const getBreakTime = (record) => record.break_times?.total_break_time_minutes ?? record.total_break_time_minutes ?? 0;
  const getOfficeTime = (record) => record.break_times?.total_office_time_minutes ?? record.total_office_time_minutes ?? 0;
  const getWorkingTime = (record) => record.break_times?.total_working_time_minutes ?? record.total_working_time_minutes ?? 0;
  const getMessage = (record) => record.break_times?.message ?? record.message ?? 'No status available';

  const columns = [
    {
      title: 'ID',
      dataIndex: 'personnel_id',
      key: 'personnel_id',
      sorter: (a, b) => a.personnel_id - b.personnel_id,
      sortOrder: sortedInfo.columnKey === 'personnel_id' && sortedInfo.order,
      width: 70,
      render: (text) => <span className="text-xs">{text}</span>,
    },
    {
      title: 'Name',
      key: 'name',
      width: 150,
      render: (_, record) => (
        <span className="text-xs">
          {record.first_name || ''} {record.last_name || ''}
        </span>
      ),
    },
    {
      title: 'Card No.',
      dataIndex: 'card_number',
      key: 'card_number',
      width: 80,
      render: (text) => <span className="text-xs">{text || '-'}</span>,
    },
    {
      title: 'Check-in/out',
      key: 'check',
      width: 100,
      render: (_, record) => (
        <span className="text-xs">
          {record.checkin_count || 0}/{record.checkout_count || 0}
        </span>
      ),
    },
    {
      title: 'Break',
      key: 'total_break_time_minutes',
      sorter: (a, b) => getBreakTime(a) - getBreakTime(b),
      sortOrder: sortedInfo.columnKey === 'total_break_time_minutes' && sortedInfo.order,
      width: 90,
      render: (_, record) => {
        const breakTime = getBreakTime(record);
        return (
          <Tag 
            color={breakTime <= threshold ? 'green' : 'red'}
            className="text-xs"
          >
            {breakTime} min
          </Tag>
        );
      },
    },
    {
      title: 'Office',
      key: 'total_office_time_minutes',
      width: 80,
      render: (_, record) => <span className="text-xs">{getOfficeTime(record)} min</span>,
    },
    {
      title: 'Work',
      key: 'total_working_time_minutes',
      width: 80,
      render: (_, record) => <span className="text-xs">{getWorkingTime(record)} min</span>,
    },
    {
      title: 'Status',
      key: 'status',
      width: 150,
      render: (_, record) => (
        <span className="text-xs">
          {getMessage(record)}
        </span>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => handleViewMore(record)}
          className="text-xs"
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
    <div className="min-h-screen bg-gray-50">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`pt-16 p-4 transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'}`}
      >
        <Card
          title="Employee Break Time Reports"
          bordered={false}
          className="shadow-sm"
        >
          <Form
            form={form}
            onFinish={handleSearch}
            layout="vertical"
          >
            <Row gutter={16} align="bottom">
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
                    onChange={handleThresholdChange}
                    suffix="min"
                    disabled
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
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8} lg={6}>
                <Space direction="vertical">
                  <Space>
                    <Button 
                      type="primary" 
                      htmlType="submit" 
                      icon={<FilterOutlined />}
                    >
                      Filter
                    </Button>
                    <Button
                      type="default"
                      icon={<DownloadOutlined />}
                      onClick={exportToCSV}
                      disabled={filteredData.length === 0}
                    >
                      Export
                    </Button>
                  </Space>
                  {adminThreshold !== null && (
                    <Text type="secondary" className="text-xs">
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
              scroll={{ x: 'max-content', y: 500 }}
              size="small"
              className="text-xs compact-table"
              rowClassName={(record) =>
                getBreakTime(record) <= threshold
                  ? 'bg-green-50 hover:bg-green-100'
                  : 'bg-red-50 hover:bg-red-100'
              }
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
              className="text-xs"
            />
          </div>
        </Card>
      </main>

      <Modal
        title="Employee Details"
        open={!!selectedEmployee}
        onCancel={handleModalClose}
        footer={null}
        width={800}
      >
        {selectedEmployee && (
          <div>
            <Descriptions title="Basic Information" bordered column={1}>
              <Descriptions.Item label="Personnel ID">{selectedEmployee.personnel_id}</Descriptions.Item>
              <Descriptions.Item label="Name">{`${selectedEmployee.first_name || ''} ${selectedEmployee.last_name || ''}`}</Descriptions.Item>
              <Descriptions.Item label="Card Number">{selectedEmployee.card_number || '-'}</Descriptions.Item>
              <Descriptions.Item label="Check-in Count">{selectedEmployee.checkin_count || 0}</Descriptions.Item>
              <Descriptions.Item label="Check-out Count">{selectedEmployee.checkout_count || 0}</Descriptions.Item>
            </Descriptions>
            <Descriptions title="Break Times" bordered column={1} style={{ marginTop: 16 }}>
              <Descriptions.Item label="Daily Break Time">{selectedEmployee.daily_break_time_minutes ?? 0} min</Descriptions.Item>
              <Descriptions.Item label="Weekly Break Time">{selectedEmployee.weekly_break_time_minutes ?? 0} min</Descriptions.Item>
              <Descriptions.Item label="Monthly Break Time">{selectedEmployee.monthly_break_time_minutes ?? getBreakTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Total Break Time">{getBreakTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Total Office Time">{getOfficeTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Total Working Time">{getWorkingTime(selectedEmployee)} min</Descriptions.Item>
              <Descriptions.Item label="Status Message">{getMessage(selectedEmployee)}</Descriptions.Item>
            </Descriptions>
            <div style={{ marginTop: 16 }}>
              <h4>In/Out Times</h4>
              <List
                dataSource={selectedEmployee.in_out_times || []}
                renderItem={(time) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${time.date_time} - ${time.event_point}`}
                      description={`Skipped: ${time.skipped ? 'Yes' : 'No'}, Reason: ${time.skip_reason || 'None'}`}
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No in/out times available' }}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <h4>Break Sessions</h4>
              <List
                dataSource={selectedEmployee.break_sessions || selectedEmployee.break_times?.break_sessions || []}
                renderItem={(session) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`From ${session.break_from} to ${session.break_to}`}
                      description={`Duration: ${session.break_duration} min, Status: ${session.status || '-'}`}
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No break sessions available' }}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <h4>Skipped Events</h4>
              <List
                dataSource={selectedEmployee.skipped_events || selectedEmployee.break_times?.skipped_events || []}
                renderItem={(event) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${event.date_time} - ${event.event_point}`}
                      description={`Reason: ${event.reason || '-'}`}
                    />
                  </List.Item>
                )}
                locale={{ emptyText: 'No skipped events' }}
              />
            </div>
            <div style={{ marginTop: 16 }}>
              <h4>Records</h4>
              <List
                dataSource={selectedEmployee.records || []}
                renderItem={(record) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${record.date_time} - ${record.event_point}`}
                      description={`Device: ${record.device_name || '-'}, Status: ${record.in_out_status || '-'}, Description: ${record.event_description || '-'}`}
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