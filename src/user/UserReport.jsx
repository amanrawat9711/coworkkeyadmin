import React, { useEffect, useState, useMemo } from "react";
import { getMyLeads, updateLeadStatus } from "../api";
import {
  Modal,
  Button,
  Select,
  Input,
  message,
  Spin,
  Table,
  Tag,
  Typography,
  Card,
  Row,
  Col,
  Form,
  DatePicker,
  Statistic,
  Space,
  Tooltip,
  Badge,
  Progress
} from "antd";
import {
  DownloadOutlined,
  FilterOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  SearchOutlined,
  UserOutlined,
  PhoneOutlined,
  MailOutlined,
  CalendarOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FireOutlined,
  RiseOutlined
} from "@ant-design/icons";
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const statusOptions = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];

const statusColors = {
  New: "blue",
  Contacted: "cyan",
  Qualified: "purple",
  Proposal: "orange",
  Negotiation: "gold",
  Won: "green",
  Lost: "red",
};

const statusIcons = {
  New: <ClockCircleOutlined />,
  Contacted: <PhoneOutlined />,
  Qualified: <RiseOutlined />,
  Proposal: <FileTextOutlined />,
  Negotiation: <ToolOutlined />,
  Won: <CheckCircleOutlined />,
  Lost: <CloseCircleOutlined />,
};

// Import missing icons
import {
  FileTextOutlined,
  ToolOutlined,
  CloseCircleOutlined,
  ApartmentOutlined,
  GlobalOutlined,
  EnvironmentOutlined
} from "@ant-design/icons";

const UserLeadReport = () => {
  const [leads, setLeads] = useState([]);
  const [filteredLeads, setFilteredLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);
  const [newStatus, setNewStatus] = useState("");
  const [remark, setRemark] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    status: [],
    search: "",
    dateRange: null,
    customerType: "",
    source: ""
  });
  const [updatingLeadId, setUpdatingLeadId] = useState(null);
  const [form] = Form.useForm();

  // Stats calculation
  const stats = useMemo(() => {
    const total = leads.length;
    const byStatus = leads.reduce((acc, lead) => {
      const status = lead.lead_status || "Unknown";
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    const conversionRate = total > 0 
      ? ((byStatus["Won"] || 0) / total * 100).toFixed(1) 
      : 0;

    const activeLeads = total - (byStatus["Won"] || 0) - (byStatus["Lost"] || 0);
    const hotLeads = leads.filter(lead => 
      ["Qualified", "Proposal", "Negotiation"].includes(lead.lead_status)
    ).length;

    const wonLeads = byStatus["Won"] || 0;
    const lostLeads = byStatus["Lost"] || 0;

    return {
      total,
      byStatus,
      conversionRate,
      activeLeads,
      hotLeads,
      wonLeads,
      lostLeads,
      winRate: total > 0 ? ((wonLeads / total) * 100).toFixed(1) : 0
    };
  }, [leads]);

  // Fetch Leads
  const fetchLeads = async () => {
    try {
      setLoading(true);
      const res = await getMyLeads();
      const leadsData = res?.body?.data || res?.data || res?.body || [];
      setLeads(leadsData);
      setFilteredLeads(leadsData);
    } catch (err) {
      console.error(err);
      message.error("Failed to load leads");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  // Apply filters
  useEffect(() => {
    let result = [...leads];

    // Status filter
    if (filters.status.length > 0) {
      result = result.filter(lead => filters.status.includes(lead.lead_status));
    }

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(lead => 
        (lead.customer_name || '').toLowerCase().includes(searchLower) ||
        (lead.contact_person_name || '').toLowerCase().includes(searchLower) ||
        (lead.contact_email || lead.customer_email || '').toLowerCase().includes(searchLower) ||
        (lead.contact_phone || lead.contact_number || '').toLowerCase().includes(searchLower) ||
        (lead.lead_source || '').toLowerCase().includes(searchLower) ||
        (lead.city || '').toLowerCase().includes(searchLower) ||
        (lead.state || '').toLowerCase().includes(searchLower)
      );
    }

    // Date range filter
    if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
      const [start, end] = filters.dateRange;
      result = result.filter(lead => {
        if (!lead.created_at) return false;
        const leadDate = dayjs(lead.created_at);
        return leadDate.isAfter(start) && leadDate.isBefore(end);
      });
    }

    // Customer type filter
    if (filters.customerType) {
      result = result.filter(lead => lead.customer_type === filters.customerType);
    }

    // Source filter
    if (filters.source) {
      result = result.filter(lead => lead.lead_source === filters.source);
    }

    setFilteredLeads(result);
  }, [filters, leads]);

  // Handle Update Status with optimistic update
  const handleUpdateStatus = async () => {
    if (!newStatus) {
      message.warning("Please select a status");
      return;
    }
    if (!remark) {
      message.warning("Please enter a remark");
      return;
    }
    
    const originalLeads = [...leads];
    const originalFilteredLeads = [...filteredLeads];
    
    // Optimistic update - update UI immediately
    const updatedLeads = leads.map(lead => 
      lead.id === selectedLead.id 
        ? { ...lead, lead_status: newStatus } 
        : lead
    );
    
    const updatedFilteredLeads = filteredLeads.map(lead => 
      lead.id === selectedLead.id 
        ? { ...lead, lead_status: newStatus } 
        : lead
    );
    
    setLeads(updatedLeads);
    setFilteredLeads(updatedFilteredLeads);
    setUpdatingLeadId(selectedLead.id);
    
    try {
      await updateLeadStatus(selectedLead.id, {
        lead_status: newStatus,
        message: remark,
      });
      
      message.success({
        content: `Lead #${selectedLead.id} status updated to ${newStatus}`,
        className: 'custom-toast-success',
        duration: 3,
        icon: <CheckCircleOutlined style={{ color: '#52c41a' }} />
      });
      
      setIsModalOpen(false);
      setSelectedLead(null);
      setNewStatus("");
      setRemark("");
      
      // Optionally refresh data from server to ensure consistency
      setTimeout(() => fetchLeads(), 1000);
      
    } catch (err) {
      console.error(err);
      
      // Revert optimistic update on error
      setLeads(originalLeads);
      setFilteredLeads(originalFilteredLeads);
      
      message.error({
        content: "Failed to update lead status",
        className: 'custom-toast-error',
        duration: 3,
        icon: <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
      });
    } finally {
      setUpdatingLeadId(null);
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    if (filteredLeads.length === 0) {
      message.warning({
        content: "No data to export",
        duration: 2,
      });
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Headers
    csvContent += "Lead ID,Customer Name,Contact Person,Contact Email,Contact Phone,Status,Source,Customer Type,Created Date,Address,City,State,Notes\n";
    
    // Data rows
    filteredLeads.forEach(lead => {
      const row = [
        lead.id || '',
        lead.customer_name || '',
        lead.contact_person_name || '',
        lead.contact_email || lead.customer_email || '',
        lead.contact_phone || lead.contact_number || '',
        lead.lead_status || '',
        lead.lead_source || '',
        lead.customer_type || '',
        lead.created_at ? dayjs(lead.created_at).format('DD/MM/YYYY') : '',
        lead.address || '',
        lead.city || '',
        lead.state || '',
        lead.notes || ''
      ];
      csvContent += row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',') + '\n';
    });
    
    // Create download link
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `leads_${dayjs().format('YYYY-MM-DD_HH-mm')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    message.success({
      content: `Exported ${filteredLeads.length} leads to CSV`,
      duration: 2,
    });
  };

  // Reset filters
  const resetFilters = () => {
    setFilters({
      status: [],
      search: "",
      dateRange: null,
      customerType: "",
      source: ""
    });
    form.resetFields();
    message.info({
      content: "Filters reset successfully",
      duration: 2,
    });
  };

  // Table Columns
  const columns = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 70,
      sorter: (a, b) => a.id - b.id,
      render: (id) => (
        <div className="font-mono font-bold text-xs text-gray-700">
          #{id}
        </div>
      ),
    },
    {
      title: "Customer",
      dataIndex: "customer_name",
      key: "customer_name",
      width: 140,
      render: (text, record) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-sm truncate">
            {text || record.customer?.customer_name || 'N/A'}
          </div>
          <div className="text-xs text-gray-500 flex items-center">
            <ApartmentOutlined className="mr-1" style={{ fontSize: '10px' }} />
            {record.customer_type || "Individual"}
          </div>
        </div>
      ),
    },
    {
      title: "Contact",
      key: "contact",
      width: 180,
      render: (record) => (
        <div className="space-y-0.5">
          <div className="flex items-center text-xs">
            <UserOutlined className="mr-1 text-gray-400" style={{ fontSize: '10px' }} />
            <span className="truncate">{record.contact_person_name || 'N/A'}</span>
          </div>
          <div className="flex items-center text-xs">
            <MailOutlined className="mr-1 text-gray-400" style={{ fontSize: '10px' }} />
            <span className="truncate">{record.contact_email || record.customer_email || 'No email'}</span>
          </div>
          <div className="flex items-center text-xs">
            <PhoneOutlined className="mr-1 text-gray-400" style={{ fontSize: '10px' }} />
            <span className="truncate">{record.contact_phone || record.contact_number || 'No phone'}</span>
          </div>
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "lead_status",
      key: "lead_status",
      width: 110,
      filters: statusOptions.map(status => ({ text: status, value: status })),
      onFilter: (value, record) => record.lead_status === value,
      render: (status) => (
        <Badge 
          color={statusColors[status] || "blue"}
          text={
            <span className="text-xs font-medium">
              {status}
            </span>
          }
        />
      ),
    },
    {
      title: "Source",
      dataIndex: "lead_source",
      key: "lead_source",
      width: 100,
      render: (source) => (
        <div className="flex items-center text-xs">
          <GlobalOutlined className="mr-1 text-gray-400" style={{ fontSize: '10px' }} />
          {source || "N/A"}
        </div>
      ),
    },
    {
      title: "Location",
      key: "location",
      width: 120,
      render: (record) => (
        <div className="flex items-center text-xs">
          <EnvironmentOutlined className="mr-1 text-gray-400" style={{ fontSize: '10px' }} />
          <span className="truncate">
            {record.city || 'N/A'}, {record.state || 'N/A'}
          </span>
        </div>
      ),
    },
    {
      title: "Created",
      dataIndex: "created_at",
      key: "created_at",
      width: 100,
      sorter: (a, b) => new Date(a.created_at) - new Date(b.created_at),
      render: (date) => (
        <div className="text-xs">
          {date ? dayjs(date).format("DD/MM/YY") : 'N/A'}
        </div>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      width: 120,
      fixed: 'right',
      render: (record) => (
        <Space size={4}>
          <Tooltip title="View Details">
            <Button 
              size="small"
              type="text" 
              icon={<EyeOutlined style={{ fontSize: '14px' }} />} 
              className="text-blue-500 hover:text-blue-700"
              onClick={() => handleViewDetails(record)}
            />
          </Tooltip>
          <Tooltip title="Update Status">
            <Button 
              size="small"
              type="link"
              loading={updatingLeadId === record.id}
              icon={<EditOutlined style={{ fontSize: '14px' }} />}
              onClick={() => openUpdateModal(record)}
              className="text-orange-500 hover:text-orange-700"
            >
              <span className="text-xs">Update</span>
            </Button>
          </Tooltip>
        </Space>
      ),
    },
  ];

  // Open Update Modal
  const openUpdateModal = (lead) => {
    setSelectedLead(lead);
    setNewStatus(lead.lead_status || "");
    setRemark("");
    setIsModalOpen(true);
  };

  // View Details
  const handleViewDetails = (lead) => {
    Modal.info({
      title: (
        <div className="flex items-center">
          <UserOutlined className="mr-2 text-blue-500" />
          <span className="text-sm font-semibold">Lead Details - #{lead.id}</span>
        </div>
      ),
      width: 500,
      className: 'compact-modal',
      content: (
        <div className="mt-4 space-y-3">
          <Row gutter={[12, 8]}>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Customer</div>
              <div className="text-sm">{lead.customer_name || lead.customer?.customer_name}</div>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Status</div>
              <Tag color={statusColors[lead.lead_status]} className="text-xs">
                {lead.lead_status}
              </Tag>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Contact Person</div>
              <div className="text-sm">{lead.contact_person_name}</div>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Source</div>
              <div className="text-sm">{lead.lead_source}</div>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Email</div>
              <div className="text-sm truncate">{lead.contact_email || lead.customer_email}</div>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Phone</div>
              <div className="text-sm">{lead.contact_phone || lead.contact_number}</div>
            </Col>
            <Col span={24}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Address</div>
              <div className="text-sm">
                {lead.address && <span>{lead.address}, </span>}
                {lead.city && <span>{lead.city}, </span>}
                {lead.state && <span>{lead.state}</span>}
              </div>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Customer Type</div>
              <div className="text-sm">{lead.customer_type}</div>
            </Col>
            <Col span={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Created Date</div>
              <div className="text-sm">
                {lead.created_at ? dayjs(lead.created_at).format("DD MMM YYYY") : 'N/A'}
              </div>
            </Col>
            {lead.notes && (
              <Col span={24}>
                <div className="text-xs font-semibold text-gray-500 mb-1">Notes</div>
                <div className="text-sm p-2 bg-gray-50 rounded border border-gray-200">
                  {lead.notes}
                </div>
              </Col>
            )}
          </Row>
        </div>
      ),
    });
  };

  // Get unique customer types and sources
  const uniqueCustomerTypes = [...new Set(leads.map(lead => lead.customer_type).filter(Boolean))];
  const uniqueSources = [...new Set(leads.map(lead => lead.lead_source).filter(Boolean))];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <style jsx>{`
        .gradient-border {
          background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
          padding: 2px;
          border-radius: 10px;
        }
        .stats-card {
          background: white;
          border-radius: 8px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          transition: all 0.3s ease;
        }
        .stats-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }
        .compact-table .ant-table-thead > tr > th {
          padding: 8px 12px !important;
          font-size: 12px !important;
        }
        .compact-table .ant-table-tbody > tr > td {
          padding: 8px 12px !important;
          font-size: 12px !important;
        }
        .custom-toast-success {
          border-left: 4px solid #52c41a;
        }
        .custom-toast-error {
          border-left: 4px solid #ff4d4f;
        }
        .compact-modal .ant-modal-body {
          padding: 16px 20px !important;
        }
        .textured-bg {
          background-image: radial-gradient(circle at 1px 1px, rgba(0, 0, 0, 0.1) 1px, transparent 0);
          background-size: 20px 20px;
        }
      `}</style>

      <div className="flex">
        <UserSidebar />
        
        <div className="flex-1 ml-0 md:ml-64 lg:ml-64">
          <UserNavbar />
          
          <main className="p-2 md:p-4 mt-14">
            {/* Stats Cards */}
            <Row gutter={[8, 8]} className="mb-4">
              <Col xs={24} sm={12} md={6}>
                <div className="gradient-border">
                  <Card 
                    className="stats-card h-full"
                    size="small"
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-gray-500 mb-1">TOTAL LEADS</div>
                        <div className="text-xl font-bold text-gray-800">{stats.total}</div>
                        <Progress 
                          percent={100} 
                          size="small" 
                          showInfo={false}
                          strokeColor="#3f51b5"
                          trailColor="#e8eaf6"
                        />
                      </div>
                      <BarChartOutlined className="text-2xl text-blue-500" />
                    </div>
                  </Card>
                </div>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div className="gradient-border">
                  <Card 
                    className="stats-card h-full"
                    size="small"
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-gray-500 mb-1">ACTIVE LEADS</div>
                        <div className="text-xl font-bold text-green-600">{stats.activeLeads}</div>
                        <Progress 
                          percent={stats.total > 0 ? (stats.activeLeads / stats.total * 100) : 0} 
                          size="small" 
                          showInfo={false}
                          strokeColor="#4caf50"
                          trailColor="#e8f5e9"
                        />
                      </div>
                      <CheckCircleOutlined className="text-2xl text-green-500" />
                    </div>
                  </Card>
                </div>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div className="gradient-border">
                  <Card 
                    className="stats-card h-full"
                    size="small"
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-gray-500 mb-1">CONVERSION RATE</div>
                        <div className="text-xl font-bold text-orange-600">{stats.conversionRate}%</div>
                        <Progress 
                          percent={parseFloat(stats.conversionRate)} 
                          size="small" 
                          showInfo={false}
                          strokeColor="#ff9800"
                          trailColor="#fff3e0"
                        />
                      </div>
                      <RiseOutlined className="text-2xl text-orange-500" />
                    </div>
                  </Card>
                </div>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <div className="gradient-border">
                  <Card 
                    className="stats-card h-full"
                    size="small"
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-gray-500 mb-1">HOT LEADS</div>
                        <div className="text-xl font-bold text-red-600">{stats.hotLeads}</div>
                        <Progress 
                          percent={stats.total > 0 ? (stats.hotLeads / stats.total * 100) : 0} 
                          size="small" 
                          showInfo={false}
                          strokeColor="#f44336"
                          trailColor="#ffebee"
                        />
                      </div>
                      <FireOutlined className="text-2xl text-red-500" />
                    </div>
                  </Card>
                </div>
              </Col>
            </Row>

            {/* Main Content Card */}
            <div className="gradient-border textured-bg">
              <Card 
                className="shadow-xl rounded-lg border-0"
                bodyStyle={{ padding: '12px' }}
                title={
                  <div className="flex flex-col md:flex-row md:items-center justify-between py-1">
                    <div className="flex items-center">
                      <BarChartOutlined className="mr-2 text-blue-500" />
                      <Title level={5} className="mb-0 font-semibold text-gray-800">
                        My Leads Report
                      </Title>
                      <Badge 
                        count={filteredLeads.length} 
                        style={{ 
                          backgroundColor: '#1890ff',
                          marginLeft: '8px'
                        }}
                      />
                    </div>
                    <div className="flex space-x-1 mt-1 md:mt-0">
                      <Button
                        size="small"
                        icon={<FilterOutlined />}
                        onClick={() => setShowFilters(!showFilters)}
                        type={showFilters ? "primary" : "default"}
                        className="text-xs"
                      >
                        Filters
                      </Button>
                      <Button
                        size="small"
                        icon={<ReloadOutlined />}
                        onClick={resetFilters}
                        disabled={!filters.status.length && !filters.search && !filters.dateRange}
                        className="text-xs"
                      >
                        Reset
                      </Button>
                      <Button
                        size="small"
                        type="primary"
                        icon={<DownloadOutlined />}
                        onClick={exportToCSV}
                        className="text-xs bg-gradient-to-r from-blue-500 to-purple-500 border-0"
                      >
                        Export CSV
                      </Button>
                    </div>
                  </div>
                }
              >
                {/* Filters Section */}
                {showFilters && (
                  <div className="mb-3 p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-100">
                    <Form form={form} layout="vertical" size="small">
                      <Row gutter={[8, 8]}>
                        <Col xs={24} sm={12} md={6}>
                          <Form.Item label={<span className="text-xs font-semibold">Status</span>}>
                            <Select
                              mode="multiple"
                              placeholder="Select status"
                              value={filters.status}
                              onChange={(value) => setFilters(prev => ({ ...prev, status: value }))}
                              allowClear
                              size="small"
                            >
                              {statusOptions.map(status => (
                                <Option key={status} value={status}>
                                  <Tag color={statusColors[status]} className="text-xs px-1">
                                    {status}
                                  </Tag>
                                </Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        
                        <Col xs={24} sm={12} md={6}>
                          <Form.Item label={<span className="text-xs font-semibold">Customer Type</span>}>
                            <Select
                              placeholder="Select customer type"
                              value={filters.customerType}
                              onChange={(value) => setFilters(prev => ({ ...prev, customerType: value }))}
                              allowClear
                              size="small"
                            >
                              {uniqueCustomerTypes.map(type => (
                                <Option key={type} value={type} className="text-xs">{type}</Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        
                        <Col xs={24} sm={12} md={6}>
                          <Form.Item label={<span className="text-xs font-semibold">Source</span>}>
                            <Select
                              placeholder="Select source"
                              value={filters.source}
                              onChange={(value) => setFilters(prev => ({ ...prev, source: value }))}
                              allowClear
                              size="small"
                            >
                              {uniqueSources.map(source => (
                                <Option key={source} value={source} className="text-xs">{source}</Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        
                        <Col xs={24} sm={12} md={6}>
                          <Form.Item label={<span className="text-xs font-semibold">Date Range</span>}>
                            <RangePicker
                              className="w-full"
                              value={filters.dateRange}
                              onChange={(dates) => setFilters(prev => ({ ...prev, dateRange: dates }))}
                              format="DD/MM/YYYY"
                              size="small"
                            />
                          </Form.Item>
                        </Col>
                        
                        <Col xs={24}>
                          <Form.Item label={<span className="text-xs font-semibold">Search</span>}>
                            <Input
                              placeholder="Search across all fields..."
                              prefix={<SearchOutlined className="text-gray-400" />}
                              value={filters.search}
                              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                              allowClear
                              size="small"
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Form>
                  </div>
                )}

                {/* Leads Table */}
                <Table
                  columns={columns}
                  dataSource={filteredLeads}
                  rowKey="id"
                  loading={loading}
                  scroll={{ x: 1000 }}
                  pagination={{
                    pageSize: 50,
                    showSizeChanger: true,
                    showQuickJumper: true,
                    showTotal: (total, range) => (
                      <span className="text-xs text-gray-600">
                        Showing {range[0]}-{range[1]} of {total} leads
                      </span>
                    ),
                    pageSizeOptions: ['10', '25', '50', '100'],
                    size: 'small'
                  }}
                  className="compact-table"
                  size="small"
                  rowClassName="hover:bg-blue-50 transition-colors duration-150"
                />
              </Card>
            </div>
          </main>
        </div>
      </div>

      {/* Update Status Modal */}
      <Modal
        title={
          <div className="flex items-center">
            <EditOutlined className="mr-2 text-orange-500" />
            <span className="text-sm font-semibold">Update Lead Status - #{selectedLead?.id}</span>
          </div>
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setIsModalOpen(false)} size="small">
            Cancel
          </Button>,
          <Button 
            key="submit" 
            type="primary" 
            onClick={handleUpdateStatus}
            loading={updatingLeadId === selectedLead?.id}
            icon={<EditOutlined />}
            size="small"
            className="bg-gradient-to-r from-orange-500 to-red-500 border-0"
          >
            Update Status
          </Button>,
        ]}
        width={400}
        className="compact-modal"
      >
        <div className="mb-3 space-y-2">
          <div className="flex items-center">
            <UserOutlined className="mr-2 text-gray-400 text-xs" />
            <span className="text-xs font-semibold">Customer:</span>
            <span className="text-xs ml-1">{selectedLead?.customer_name}</span>
          </div>
          <div className="flex items-center">
            <Tag color={statusColors[selectedLead?.lead_status]} className="text-xs px-2">
              Current: {selectedLead?.lead_status}
            </Tag>
          </div>
        </div>

        <Form layout="vertical" size="small">
          <Form.Item
            label={<span className="text-xs font-semibold">New Status</span>}
            required
          >
            <Select
              value={newStatus}
              placeholder="Select new status"
              onChange={setNewStatus}
              className="w-full"
              size="small"
            >
              {statusOptions.map(status => (
                <Select.Option key={status} value={status}>
                  <div className="flex items-center">
                    <div 
                      className="w-2 h-2 rounded-full mr-2"
                      style={{ backgroundColor: statusColors[status] }}
                    />
                    <span className="text-xs">{status}</span>
                  </div>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label={<span className="text-xs font-semibold">Remarks / Notes</span>}
            required
          >
            <Input.TextArea
              rows={3}
              placeholder="Enter details about this status change..."
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              size="small"
              className="text-xs"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UserLeadReport;