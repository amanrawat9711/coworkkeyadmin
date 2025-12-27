import React, { useState, useEffect, useCallback } from 'react';
import { Download, Search, X, UserCheck, UserX, Filter, ChevronDown, ChevronUp, Users, Calendar, Edit, Check, Save } from 'lucide-react';
import { getAssignedLeadsReport, updateLeadStatus } from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

export default function LeadAssignedReport() {
  const [reportData, setReportData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    assigned: 'all',
    sortBy: 'assigned_at',
    sortOrder: 'desc'
  });
  const [showFilters, setShowFilters] = useState(false);
  const [expandedUsers, setExpandedUsers] = useState({});
  
  // Status update modal state
  const [editingLead, setEditingLead] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [message, setMessage] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);

  // Lead status enum
  const statusOptions = ['New', 'Converted', 'Qualified', 'Proposal Created', 'Proposal Send', 'Proposal Accepted', 'Proposal Rejected'];

  // Check if mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  const fetchLeadsReport = async () => {
    setLoading(true);
    try {
      const res = await getAssignedLeadsReport();
      console.log('API Response:', res); // Debug log
      
      if (res.success && res.body) {
        const reportData = res.body.report || [];
        const summaryData = res.body.summary || {};
        
        console.log('Report Data (raw):', reportData); // Debug log
        
        // Process data without forcing 'New' status - let API data dictate
        const processedReportData = reportData.map(user => ({
          ...user,
          leads: user.leads.map(lead => ({
            ...lead
          }))
        }));
        
        console.log('Processed Report Data:', processedReportData); // Debug log
        
        setReportData(processedReportData);
        setSummary(summaryData);
        
        const allLeads = processedReportData.flatMap(user => 
          user.leads.map(lead => ({
            ...lead,
            user_id: user.user_id,
            user_name: user.user_name,
            user_email: user.user_email
          }))
        );
        
        console.log('All Leads (flat):', allLeads); // Debug log
        setFilteredData(allLeads);
      } else {
        console.error('Invalid response structure:', res);
        setReportData([]);
        setFilteredData([]);
        setSummary(null);
      }
    } catch (err) {
      console.error('Failed to load leads report:', err);
      alert('Failed to load leads report');
      setReportData([]);
      setFilteredData([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeadsReport();
  }, []);

  // Apply filters and search
  useEffect(() => {
    if (!reportData.length) {
      console.log('No report data available for filtering'); // Debug log
      return;
    }

    console.log('Applying filters with reportData:', reportData); // Debug log
    console.log('Current filters:', filters); // Debug log
    
    let allLeads = reportData.flatMap(user => 
      user.leads.map(lead => ({
        ...lead,
        user_id: user.user_id,
        user_name: user.user_name,
        user_email: user.user_email
      }))
    );

    console.log('All leads before filtering:', allLeads); // Debug log

    if (searchTerm) {
      const originalCount = allLeads.length;
      allLeads = allLeads.filter(lead => {
        const matches = 
          lead.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          lead.contact_person_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          lead.contact_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          lead.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          lead.lead_id?.toString().includes(searchTerm) ||
          lead.lead_status?.toLowerCase().includes(searchTerm.toLowerCase());
        
        if (matches) {
          console.log('Search match:', lead.lead_id, lead.lead_status, lead.customer_name); // Debug log
        }
        return matches;
      });
      console.log(`Search filtered: ${originalCount} -> ${allLeads.length}`); // Debug log
    }

    // Apply assignment filter
    if (filters.assigned === 'assigned') {
      const originalCount = allLeads.length;
      allLeads = allLeads.filter(lead => lead.user_id);
      console.log(`Assigned filter: ${originalCount} -> ${allLeads.length}`); // Debug log
    } else if (filters.assigned === 'unassigned') {
      const originalCount = allLeads.length;
      allLeads = allLeads.filter(lead => !lead.user_id);
      console.log(`Unassigned filter: ${originalCount} -> ${allLeads.length}`); // Debug log
    }

    // Apply lead status filter
    if (filters.status) {
      const originalCount = allLeads.length;
      allLeads = allLeads.filter(lead => lead.lead_status === filters.status);
      console.log(`Status filter (${filters.status}): ${originalCount} -> ${allLeads.length}`); // Debug log
    }

    // Sort leads
    allLeads.sort((a, b) => {
      let aValue = a[filters.sortBy] || '';
      let bValue = b[filters.sortBy] || '';

      if (filters.sortBy === 'assigned_at' || filters.sortBy === 'created_at') {
        aValue = new Date(aValue).getTime();
        bValue = new Date(bValue).getTime();
      }

      if (filters.sortBy === 'lead_id') {
        aValue = Number(aValue);
        bValue = Number(bValue);
      }

      if (filters.sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    console.log('Final filtered data:', allLeads); // Debug log
    setFilteredData(allLeads);
  }, [reportData, searchTerm, filters]);

  // Status update handlers
  const openStatusModal = (lead) => {
    console.log('Opening status modal for lead:', lead); // Debug log
    console.log('Current lead status:', lead.lead_status); // Debug log
    setEditingLead(lead);
    setNewStatus(lead.lead_status || 'New');
    setMessage('');
    setShowStatusModal(true);
  };

  const closeStatusModal = () => {
    console.log('Closing status modal'); // Debug log
    setShowStatusModal(false);
    setEditingLead(null);
    setNewStatus('');
    setMessage('');
  };

  const handleStatusUpdate = async () => {
    if (!editingLead || !newStatus || !message.trim()) {
      alert('Please select a status and add a message');
      return;
    }

    console.log('Updating lead status:', {
      leadId: editingLead.lead_id,
      oldStatus: editingLead.lead_status,
      newStatus: newStatus,
      message: message
    }); // Debug log

    setStatusUpdating(true);
    try {
      const res = await updateLeadStatus(editingLead.lead_id, {
        lead_status: newStatus,
        message: message.trim()
      });

      console.log('Update API response:', res); // Debug log

      if (res.success) {
        // Update local state
        setReportData(prev => {
          const updated = prev.map(user => ({
            ...user,
            leads: user.leads.map(lead => 
              lead.lead_id === editingLead.lead_id 
                ? { ...lead, lead_status: newStatus }
                : lead
            )
          }));
          console.log('Updated reportData:', updated); // Debug log
          return updated;
        });

        setFilteredData(prev => {
          const updated = prev.map(lead =>
            lead.lead_id === editingLead.lead_id
              ? { ...lead, lead_status: newStatus }
              : lead
          );
          console.log('Updated filteredData:', updated); // Debug log
          return updated;
        });

        alert('Lead status updated successfully!');
        closeStatusModal();
        
        // Refresh data from server immediately after update
        console.log('Refreshing data from server...'); // Debug log
        fetchLeadsReport();
      } else {
        console.error('Update failed:', res.message); // Debug log
        alert(res.message || 'Failed to update status');
      }
    } catch (error) {
      console.error('Error updating lead status:', error);
      alert('Failed to update lead status');
    } finally {
      setStatusUpdating(false);
    }
  };

  const toggleUserExpansion = (userId) => {
    setExpandedUsers(prev => ({
      ...prev,
      [userId]: !prev[userId]
    }));
  };

  const handleFilterChange = (key, value) => {
    console.log('Filter change:', key, value); // Debug log
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSort = (field) => {
    if (filters.sortBy === field) {
      handleFilterChange('sortOrder', filters.sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      handleFilterChange('sortBy', field);
      handleFilterChange('sortOrder', 'desc');
    }
  };

  const exportToCSV = () => {
    const header = 'Lead ID,Customer Name,Contact Person,Email,Phone,Lead Source,Lead Status,Assigned To,Assigned User Email,Assigned At\n';
    const rows = filteredData.map((lead) => [
      lead.lead_id,
      `"${lead.customer_name}"`,
      lead.contact_person_name || '',
      lead.contact_email || '',
      lead.contact_phone || '',
      lead.lead_source || '',
      lead.lead_status || '',
      lead.user_name || 'Unassigned',
      lead.user_email || '',
      lead.assigned_at || '',
    ].join(',')).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lead_assignment_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const getStatusColor = (status) => {
    if (!status) {
      console.warn('No status provided to getStatusColor'); // Debug log
      return 'bg-gray-100 text-gray-800 border-gray-300';
    }
    
    switch(status) {
      case 'New': return 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]';
      case 'Converted': return 'bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]';
      case 'Qualified': return 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]';
      case 'Proposal Created': return 'bg-[#E0E7FF] text-[#3730A3] border-[#A5B4FC]';
      case 'Proposal Send': return 'bg-[#F3E8FF] text-[#5B21B6] border-[#C4B5FD]';
      case 'Proposal Accepted': return 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]';
      case 'Proposal Rejected': return 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]';
      default: 
        console.warn('Unknown status:', status); // Debug log
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const SortIcon = ({ field }) => {
    if (filters.sortBy !== field) return <ChevronDown size={12} className="inline opacity-50" />;
    return filters.sortOrder === 'asc' ? 
      <ChevronUp size={12} className="inline" /> : 
      <ChevronDown size={12} className="inline" />;
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarOpen={setIsMobileSidebarOpen}
      />

      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{ marginLeft: isMobile ? '0' : (sidebarCollapsed ? '4rem' : '16rem') }}
      >
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={isMobile || !sidebarCollapsed} />

        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 bg-gray-50 mt-14">
          <div className="max-w-7xl mx-auto text-xs">
            {/* Header */}
            <div className="flex justify-between items-center mb-4">
              <div>
                <h1 className="text-xl font-bold text-gray-800">Lead Assignment Report</h1>
                {summary?.generated_at && (
                  <p className="text-xs text-gray-500 mt-1">
                    Report generated: {summary.generated_at}
                  </p>
                )}
              </div>
              <div className="text-sm font-medium text-gray-600">
                Total Leads: <span className="font-bold text-orange-600">{summary?.total_leads || 0}</span>
              </div>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
              <div className="bg-white rounded-lg shadow-xs p-4 border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Leads</p>
                    <p className="text-2xl font-bold text-gray-800">{summary?.total_leads || 0}</p>
                  </div>
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Users className="text-blue-600" size={24} />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-xs p-4 border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Assigned Leads</p>
                    <p className="text-2xl font-bold text-green-600">{summary?.total_assigned_leads || 0}</p>
                  </div>
                  <div className="p-2 bg-green-100 rounded-lg">
                    <UserCheck className="text-green-600" size={24} />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {summary?.total_leads ? Math.round((summary.total_assigned_leads / summary.total_leads) * 100) : 0}% of total
                </p>
              </div>

              <div className="bg-white rounded-lg shadow-xs p-4 border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Unassigned Leads</p>
                    <p className="text-2xl font-bold text-red-600">{summary?.total_unassigned_leads || 0}</p>
                  </div>
                  <div className="p-2 bg-red-100 rounded-lg">
                    <UserX className="text-red-600" size={24} />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {summary?.total_leads ? Math.round((summary.total_unassigned_leads / summary.total_leads) * 100) : 0}% of total
                </p>
              </div>

              <div className="bg-white rounded-lg shadow-xs p-4 border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Users with Assignments</p>
                    <p className="text-2xl font-bold text-purple-600">{summary?.assigned_to_users_count || 0}</p>
                  </div>
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Users className="text-purple-600" size={24} />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">Active assignees</p>
              </div>

              <div className="bg-white rounded-lg shadow-xs p-4 border border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Converted Leads</p>
                    <p className="text-2xl font-bold text-teal-600">{summary?.converted_leads || 0}</p>
                  </div>
                  <div className="p-2 bg-teal-100 rounded-lg">
                    <Check className="text-teal-600" size={24} />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">Successful conversions</p>
              </div>
            </div>

            {/* User-wise Assignment View */}
            <div className="bg-white rounded-lg shadow-xs border border-gray-200 mb-6">
              <div className="p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">User-wise Assignments</h2>
                <p className="text-xs text-gray-600 mt-1">Leads assigned to each user</p>
              </div>
              
              {loading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mx-auto mb-2"></div>
                  <span className="text-gray-500">Loading report...</span>
                </div>
              ) : reportData.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <UserX size={32} className="mx-auto mb-2 opacity-50" />
                  <p>No assignment data available</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {reportData.map((userReport) => (
                    <div key={userReport.user_id} className="p-4 hover:bg-gray-50">
                      <div 
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => toggleUserExpansion(userReport.user_id)}
                      >
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mr-3">
                            <UserCheck size={20} className="text-green-600" />
                          </div>
                          <div>
                            <h3 className="font-medium text-gray-800">{userReport.user_name}</h3>
                            <p className="text-xs text-gray-600">{userReport.user_email}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <span className="text-sm font-semibold text-green-600">
                              {userReport.leads?.length || 0} leads
                            </span>
                            <p className="text-xs text-gray-500">Assigned</p>
                          </div>
                          <button className="text-gray-400 hover:text-gray-600">
                            {expandedUsers[userReport.user_id] ? (
                              <ChevronUp size={18} />
                            ) : (
                              <ChevronDown size={18} />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Expanded leads for this user */}
                      {expandedUsers[userReport.user_id] && userReport.leads && userReport.leads.length > 0 && (
                        <div className="mt-4 pl-13">
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Lead ID</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Customer Name</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Contact Person</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Email</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Phone</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Source</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Assigned At</th>
                                  <th className="px-3 py-2 text-left font-medium text-gray-700">Current Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-200">
                                {userReport.leads.map((lead) => (
                                  <tr key={lead.lead_id} className="hover:bg-gray-50">
                                    <td className="px-3 py-2 font-medium">{lead.lead_id}</td>
                                    <td className="px-3 py-2 font-medium">{lead.customer_name}</td>
                                    <td className="px-3 py-2">{lead.contact_person_name || '—'}</td>
                                    <td className="px-3 py-2 text-orange-600">{lead.contact_email}</td>
                                    <td className="px-3 py-2">{lead.contact_phone || '—'}</td>
                                    <td className="px-3 py-2">
                                      <span className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-800 rounded">
                                        {lead.lead_source}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 text-gray-500">
                                      <div className="flex items-center">
                                        <Calendar size={12} className="mr-1" />
                                        {lead.assigned_at}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2">
                                      <div className="flex items-center gap-2">
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(lead.lead_status)}`}>
                                          {lead.lead_status || 'New'}
                                        </span>
                                        <button
                                          onClick={() => openStatusModal(lead)}
                                          className="p-1 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded"
                                          title="Edit Status"
                                        >
                                          <Edit size={12} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex flex-wrap gap-2 mb-4 items-center justify-between">
              <div className="flex gap-2">
                <button 
                  onClick={() => setShowFilters(!showFilters)}
                  className="bg-gray-600 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-gray-700"
                >
                  <Filter size={14} /> Filters
                </button>
                <button 
                  onClick={exportToCSV}
                  className="bg-orange-600 text-white px-3 py-1.5 rounded flex items-center gap-1 text-xs hover:bg-orange-700"
                >
                  <Download size={14} /> Export CSV
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-2 top-1.5 text-gray-400" size={14} />
                <input 
                  type="text" 
                  placeholder="Search leads..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-1.5 border border-gray-300 rounded text-xs w-48 focus:outline-none focus:ring-1 focus:ring-orange-500" 
                />
              </div>
            </div>

            {/* Filters Panel */}
            {showFilters && (
              <div className="bg-white border border-gray-200 rounded-lg shadow-xs p-4 mb-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-semibold text-gray-800">Filters</h3>
                  <button 
                    onClick={() => setShowFilters(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Assignment Status
                    </label>
                    <select
                      value={filters.assigned}
                      onChange={(e) => handleFilterChange('assigned', e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="all">All Leads</option>
                      <option value="assigned">Assigned Only</option>
                      <option value="unassigned">Unassigned Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Lead Status
                    </label>
                    <select
                      value={filters.status || ''}
                      onChange={(e) => handleFilterChange('status', e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="">All Statuses</option>
                      {statusOptions.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Sort By
                    </label>
                    <select
                      value={filters.sortBy}
                      onChange={(e) => handleSort(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="assigned_at">Assigned Date</option>
                      <option value="customer_name">Customer Name</option>
                      <option value="lead_id">Lead ID</option>
                      <option value="lead_status">Lead Status</option>
                      <option value="lead_source">Lead Source</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Sort Order
                    </label>
                    <select
                      value={filters.sortOrder}
                      onChange={(e) => handleFilterChange('sortOrder', e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="desc">Newest First</option>
                      <option value="asc">Oldest First</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* All Leads Table */}
            <div className="bg-white rounded-lg shadow-xs border border-gray-200 overflow-hidden mb-6">
              <div className="p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">All Assigned Leads</h2>
                <p className="text-xs text-gray-600 mt-1">Complete list of assigned leads with details</p>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th 
                        className="px-3 py-2 text-left font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort('lead_id')}
                      >
                        Lead ID <SortIcon field="lead_id" />
                      </th>
                      <th 
                        className="px-3 py-2 text-left font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort('customer_name')}
                      >
                        Customer Name <SortIcon field="customer_name" />
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Contact Person</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Email</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Phone</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Source</th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Assigned To</th>
                      <th 
                        className="px-3 py-2 text-left font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort('assigned_at')}
                      >
                        Assigned At <SortIcon field="assigned_at" />
                      </th>
                      <th className="px-3 py-2 text-left font-medium text-gray-700">Current Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr>
                        <td colSpan="9" className="text-center py-8">
                          <div className="flex flex-col items-center justify-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mb-2"></div>
                            <span className="text-gray-500">Loading leads...</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredData.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="text-center py-8 text-gray-500">
                          <div className="flex flex-col items-center justify-center">
                            <UserX size={32} className="text-gray-400 mb-2" />
                            <span>No leads found</span>
                            {searchTerm ? (
                              <span className="text-xs mt-1">Try changing your search criteria</span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredData.map((lead) => (
                        <tr key={`${lead.lead_id}-${lead.user_id}`} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium">{lead.lead_id}</td>
                          <td className="px-3 py-2 font-medium">{lead.customer_name}</td>
                          <td className="px-3 py-2">{lead.contact_person_name || '—'}</td>
                          <td className="px-3 py-2 text-orange-600">{lead.contact_email}</td>
                          <td className="px-3 py-2">{lead.contact_phone || '—'}</td>
                          <td className="px-3 py-2">
                            <span className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-800 rounded">
                              {lead.lead_source || '—'}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <div>
                              <div className="font-medium text-gray-800">{lead.user_name || 'Unassigned'}</div>
                              {lead.user_email && (
                                <div className="text-xs text-gray-500">{lead.user_email}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-gray-500">
                            <div className="flex items-center">
                              <Calendar size={12} className="mr-1 text-gray-400" />
                              {lead.assigned_at || '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(lead.lead_status)}`}>
                                {lead.lead_status || 'New'}
                              </span>
                              <button
                                onClick={() => openStatusModal(lead)}
                                className="p-1 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded"
                                title="Edit Status"
                              >
                                <Edit size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Summary */}
              <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 flex justify-between items-center">
                <div className="text-xs text-gray-600">
                  Showing <span className="font-medium">{filteredData.length}</span> of{' '}
                  <span className="font-medium">{summary?.total_leads || 0}</span> leads
                </div>
                <div className="text-xs text-gray-600">
                  Report generated: {summary?.generated_at || 'N/A'}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Status Update Modal */}
      {showStatusModal && editingLead && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800">Update Lead Status</h3>
              <p className="text-xs text-gray-600 mt-1">Lead ID: {editingLead.lead_id}</p>
              <p className="text-xs text-gray-500">Current Status: {editingLead.lead_status || 'New'}</p>
            </div>
            
            <div className="p-4">
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700 mb-2">Status Change</p>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1.5 rounded-full text-sm font-medium border ${getStatusColor(editingLead.lead_status)}`}>
                    {editingLead.lead_status || 'New'}
                  </span>
                  <span className="text-gray-400">→</span>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="px-3 py-1.5 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  >
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700 mb-2">Lead Information</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-600">Customer:</span>
                    <span className="ml-2 font-medium">{editingLead.customer_name}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Contact:</span>
                    <span className="ml-2 font-medium">{editingLead.contact_person_name || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Email:</span>
                    <span className="ml-2 font-medium text-orange-600">{editingLead.contact_email}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Assigned to:</span>
                    <span className="ml-2 font-medium">{editingLead.user_name || 'Unassigned'}</span>
                  </div>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Message <span className="text-red-500">*</span>
                  <span className="text-xs text-gray-500 ml-2">(Required for status change)</span>
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Enter the message for status change..."
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  rows="4"
                  required
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={closeStatusModal}
                  className="px-4 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 text-gray-700"
                  disabled={statusUpdating}
                >
                  Cancel
                </button>
                <button
                  onClick={handleStatusUpdate}
                  disabled={statusUpdating || !message.trim()}
                  className="px-4 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {statusUpdating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Update Status
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}