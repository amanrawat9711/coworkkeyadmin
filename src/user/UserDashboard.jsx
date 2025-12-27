import { useState, useEffect } from 'react';
import { 
  getMyLeads 
} from '../api';
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';

const LeadsDashboard = () => {
  const [myLeads, setMyLeads] = useState([]);
  const [loading, setLoading] = useState({
    myLeads: true
  });
  const [error, setError] = useState(null);

  // Calculate summary statistics from myLeads data
  const calculateSummary = (leads) => {
    if (!leads || leads.length === 0) {
      return {
        summary: {
          total_leads: 0,
          assigned_leads: 0,
          unassigned_leads: 0,
          conversion_rate: '0%',
          proposal_win_rate: '0%'
        },
        by_status: {},
        proposals: {},
        quick_stats: {
          hot_leads: 0,
          pending_leads: 0,
          needs_followup: 0
        },
        generated_at: new Date().toLocaleString()
      };
    }

    // Count leads by status
    const by_status = leads.reduce((acc, lead) => {
      const status = lead.lead_status || 'unknown';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    // Calculate proposal statistics
    const proposals = {
      total: leads.filter(lead => lead.lead_status === 'Proposal' || lead.lead_status === 'proposal').length,
      accepted: leads.filter(lead => lead.lead_status === 'Converted' || lead.lead_status === 'converted').length,
      rejected: leads.filter(lead => lead.lead_status === 'Lost' || lead.lead_status === 'lost').length,
      draft: leads.filter(lead => lead.lead_status === 'Draft' || lead.lead_status === 'draft').length,
      sent: leads.filter(lead => lead.lead_status === 'Sent' || lead.lead_status === 'sent').length
    };

    // Calculate quick stats
    const quick_stats = {
      hot_leads: leads.filter(lead => 
        lead.lead_status === 'Hot' || 
        lead.lead_status === 'hot' ||
        lead.lead_status === 'Qualified' ||
        lead.lead_status === 'qualified'
      ).length,
      pending_leads: leads.filter(lead => 
        lead.lead_status === 'New' ||
        lead.lead_status === 'new' ||
        lead.lead_status === 'Contacted' ||
        lead.lead_status === 'contacted'
      ).length,
      needs_followup: leads.filter(lead => 
        lead.lead_status === 'Follow-up' ||
        lead.lead_status === 'follow-up' ||
        lead.lead_status === 'Contacted' ||
        lead.lead_status === 'contacted'
      ).length
    };

    const total_leads = leads.length;
    const assigned_leads = leads.filter(lead => lead.assigned_to).length;
    const unassigned_leads = total_leads - assigned_leads;
    
    const converted_leads = leads.filter(lead => 
      lead.lead_status === 'Converted' || lead.lead_status === 'converted'
    ).length;
    
    const conversion_rate = total_leads > 0 
      ? `${((converted_leads / total_leads) * 100).toFixed(1)}%` 
      : '0%';
    
    const proposal_win_rate = proposals.total > 0
      ? `${((proposals.accepted / proposals.total) * 100).toFixed(1)}%`
      : '0%';

    return {
      summary: {
        total_leads,
        assigned_leads,
        unassigned_leads,
        conversion_rate,
        proposal_win_rate
      },
      by_status,
      proposals,
      quick_stats,
      generated_at: new Date().toLocaleString()
    };
  };

  const leadsSummary = calculateSummary(myLeads);

  // Fetch all data on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const myLeadsRes = await getMyLeads();
        
        console.log('My Leads Response:', myLeadsRes);

        // -------------------------
        // FIXED DATA EXTRACTION
        // -------------------------
        const leadsData = 
          myLeadsRes.data?.data || 
          myLeadsRes.body?.data || 
          myLeadsRes.body || 
          myLeadsRes.data || 
          myLeadsRes;

        if (myLeadsRes.success) {
          setMyLeads(Array.isArray(leadsData) ? leadsData : []);
        } else {
          setMyLeads([]);
          setError('Failed to fetch leads data');
        }
        
        setLoading({ 
          myLeads: false 
        });
      } catch (err) {
        console.error('Fetch error:', err);
        setError('Failed to fetch dashboard data');
        setLoading({ 
          myLeads: false 
        });
      }
    };

    fetchData();
  }, []);

  // Format numbers with commas
  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };

  // Export to CSV function
  const exportToCSV = () => {
    if (myLeads.length === 0) {
      alert('No leads data to export');
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Dashboard Title
    csvContent += "MY LEADS REPORT\n";
    csvContent += `Report Type:,My Assigned Leads\n`;
    csvContent += `Generated at:,${new Date().toLocaleString()}\n`;
    csvContent += `Total Leads:,${myLeads.length}\n\n`;
    
    // User's Assigned Leads Section
    csvContent += "MY ASSIGNED LEADS\n";
    csvContent += "ID,Customer Name,Status,Source,Contact Person,Contact Email,Contact Phone,Company Type,City,State,Created Date\n";
    myLeads.forEach(lead => {
      csvContent += `${lead.id || ''},`;
      csvContent += `${lead.customer_name || lead.customer?.customer_name || 'N/A'},`;
      csvContent += `${lead.lead_status || 'N/A'},`;
      csvContent += `${lead.lead_source || 'N/A'},`;
      csvContent += `${lead.contact_person_name || 'N/A'},`;
      csvContent += `${lead.contact_email || lead.customer_email || 'N/A'},`;
      csvContent += `${lead.contact_phone || lead.contact_number || 'N/A'},`;
      csvContent += `${lead.customer_type || 'N/A'},`;
      csvContent += `${lead.city || 'N/A'},`;
      csvContent += `${lead.state || 'N/A'},`;
      csvContent += `${lead.created_at ? new Date(lead.created_at).toLocaleDateString() : 'N/A'}\n`;
    });
    
    // Summary Section
    csvContent += "\n\nLEAD STATISTICS\n";
    csvContent += "Metric,Value\n";
    csvContent += `Total Leads,${leadsSummary.summary.total_leads}\n`;
    csvContent += `Assigned Leads,${leadsSummary.summary.assigned_leads}\n`;
    csvContent += `Unassigned Leads,${leadsSummary.summary.unassigned_leads}\n`;
    csvContent += `Conversion Rate,${leadsSummary.summary.conversion_rate}\n`;
    csvContent += `Proposal Win Rate,${leadsSummary.summary.proposal_win_rate}\n`;
    
    // Leads by Status
    csvContent += "\nLEADS BY STATUS\nStatus,Count\n";
    Object.entries(leadsSummary.by_status).forEach(([status, count]) => {
      csvContent += `${status},${count}\n`;
    });
    
    // Create download link
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `my_leads_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Get status color
  const getStatusColor = (status) => {
    const statusLower = (status || '').toLowerCase();
    if (statusLower === 'converted') return 'bg-green-100 text-green-800';
    if (statusLower === 'lost') return 'bg-red-100 text-red-800';
    if (statusLower === 'new') return 'bg-blue-100 text-blue-800';
    if (statusLower === 'contacted') return 'bg-purple-100 text-purple-800';
    if (statusLower === 'qualified') return 'bg-orange-100 text-orange-800';
    if (statusLower === 'proposal') return 'bg-amber-100 text-amber-800';
    if (statusLower === 'negotiation') return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <UserSidebar/>
        
        <div className="flex-1 ml-0 md:ml-64 lg:ml-64">
          <UserNavbar/>
          <main className="p-3 md:p-4 lg:p-5">

            {/* Dashboard Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2 mt-12">
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-orange-800">My Leads Dashboard</h1>
                <p className="text-orange-600 text-xs md:text-sm mt-0.5">
                  {leadsSummary?.generated_at && `Updated: ${leadsSummary.generated_at}`}
                </p>
              </div>
              
              <button
                onClick={exportToCSV}
                className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg flex items-center text-sm shadow-sm"
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export CSV
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-600">
                {error}
                <button 
                  onClick={() => setError(null)}
                  className="float-right text-red-800 hover:text-red-900"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
              {[
                { 
                  key: 'total_leads', 
                  label: 'Total Leads', 
                  value: leadsSummary.summary.total_leads, 
                  icon: '👥',
                  color: 'text-orange-700',
                  bgColor: 'bg-orange-50'
                },
                { 
                  key: 'assigned_leads', 
                  label: 'Assigned', 
                  value: leadsSummary.summary.assigned_leads, 
                  icon: '✅',
                  color: 'text-green-700',
                  bgColor: 'bg-green-50'
                },
                { 
                  key: 'unassigned_leads', 
                  label: 'Unassigned', 
                  value: leadsSummary.summary.unassigned_leads, 
                  icon: '⏳',
                  color: 'text-yellow-700',
                  bgColor: 'bg-yellow-50'
                },
                { 
                  key: 'conversion_rate', 
                  label: 'Conv. Rate', 
                  value: leadsSummary.summary.conversion_rate, 
                  icon: '📈',
                  color: 'text-blue-700',
                  bgColor: 'bg-blue-50'
                },
                { 
                  key: 'proposal_win_rate', 
                  label: 'Win Rate', 
                  value: leadsSummary.summary.proposal_win_rate, 
                  icon: '🏆',
                  color: 'text-purple-700',
                  bgColor: 'bg-purple-50'
                }
              ].map((item) => (
                <div 
                  key={item.key} 
                  className={`${item.bgColor} p-3 rounded-lg shadow-sm border-l-4 border-orange-500`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">{item.label}</p>
                      <p className={`text-xl md:text-2xl font-bold ${item.color}`}>
                        {item.value}
                      </p>
                    </div>
                    <span className="text-lg">{item.icon}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* My Leads Section */}
            <div className="mb-4 bg-white rounded-lg shadow-sm border border-orange-100">
              <div className="p-4 border-b border-gray-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-800">My Assigned Leads</h2>
                    <p className="text-sm text-gray-600 mt-1">Leads assigned specifically to you</p>
                  </div>
                  <div className="mt-2 sm:mt-0 flex items-center gap-2">
                    <span className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-sm">
                      {myLeads.length} lead{myLeads.length !== 1 ? 's' : ''}
                    </span>
                    {loading.myLeads && (
                      <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-orange-500"></div>
                    )}
                  </div>
                </div>
              </div>
              
              {loading.myLeads ? (
                <div className="p-8 flex justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>
                </div>
              ) : myLeads.length === 0 ? (
                <div className="p-8 text-center">
                  <svg className="w-12 h-12 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <p className="text-gray-500 mt-2">No leads assigned to you yet.</p>
                  <p className="text-gray-400 text-sm mt-1">New leads will appear here when assigned to you.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact Person</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact Info</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {myLeads.map((lead) => (
                        <tr key={lead.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-8 w-8 bg-orange-100 rounded-full flex items-center justify-center">
                                <span className="text-orange-800 font-semibold">#{lead.id}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {lead.customer_name || lead.customer?.customer_name || 'N/A'}
                              </div>
                              <div className="text-xs text-gray-500">
                                {lead.customer_type || 'Individual'}
                                {lead.company_details && ` • ${lead.company_details}`}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(lead.lead_status)}`}>
                              {lead.lead_status || 'Pending'}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {lead.lead_source || 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{lead.contact_person_name || 'N/A'}</div>
                            <div className="text-xs text-gray-500">
                              Company: {lead.customer_name || lead.customer?.customer_name || 'N/A'}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{lead.contact_email || lead.customer_email || 'No email'}</div>
                            <div className="text-xs text-gray-500">
                              {lead.contact_phone || lead.contact_number || 'No phone'}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {lead.created_at ? new Date(lead.created_at).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric'
                            }) : 'N/A'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Statistics Summary */}
            {myLeads.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4 mb-4">
                {/* Leads by Status */}
                <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                  <h3 className="text-base font-semibold text-gray-800 mb-3">Leads by Status</h3>
                  <div className="space-y-2">
                    {Object.entries(leadsSummary.by_status).map(([status, count]) => (
                      <div key={status} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                        <div className="flex items-center">
                          <div className={`w-2 h-2 rounded-full mr-2 ${
                            status.toLowerCase() === 'converted' ? 'bg-green-500' :
                            status.toLowerCase() === 'lost' ? 'bg-red-500' :
                            status.toLowerCase() === 'new' ? 'bg-blue-500' :
                            status.toLowerCase() === 'contacted' ? 'bg-purple-500' :
                            status.toLowerCase() === 'qualified' ? 'bg-orange-500' :
                            status.toLowerCase() === 'proposal' ? 'bg-amber-500' :
                            status.toLowerCase() === 'negotiation' ? 'bg-yellow-500' :
                            'bg-gray-400'
                          }`}></div>
                          <span className="text-sm capitalize text-gray-700">{status}</span>
                        </div>
                        <div className="flex items-center">
                          <span className="font-semibold text-sm text-orange-700 mr-2">{count}</span>
                          <span className="text-xs text-gray-400">
                            ({Math.round((count / (leadsSummary.summary.total_leads || 1)) * 100) || 0}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Performance Overview */}
                <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                  <h3 className="text-base font-semibold text-gray-800 mb-3">Performance Overview</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Total Leads Assigned</span>
                      <span className="font-semibold text-orange-700">{leadsSummary.summary.total_leads}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Lead Conversion Rate</span>
                      <span className="font-semibold text-orange-700">{leadsSummary.summary.conversion_rate}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Proposal Win Rate</span>
                      <span className="font-semibold text-orange-700">{leadsSummary.summary.proposal_win_rate}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Active Leads</span>
                      <span className="font-semibold text-green-700">
                        {leadsSummary.summary.total_leads - (leadsSummary.by_status['Converted'] || leadsSummary.by_status['converted'] || 0) - (leadsSummary.by_status['Lost'] || leadsSummary.by_status['lost'] || 0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Activity Summary */}
                <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                  <h3 className="text-base font-semibold text-gray-800 mb-3">Activity Summary</h3>
                  <div className="space-y-3">
                    <div className="bg-gradient-to-r from-orange-50 to-amber-50 p-3 rounded">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs md:text-sm font-medium text-gray-700">Hot Leads</span>
                        <span className="font-bold text-base text-red-600">
                          {leadsSummary.quick_stats.hot_leads}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div 
                          className="h-1.5 rounded-full bg-red-500"
                          style={{ width: `${Math.min((leadsSummary.quick_stats.hot_leads / leadsSummary.summary.total_leads) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                    
                    <div className="bg-gradient-to-r from-blue-50 to-cyan-50 p-3 rounded">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs md:text-sm font-medium text-gray-700">Pending Leads</span>
                        <span className="font-bold text-base text-blue-600">
                          {leadsSummary.quick_stats.pending_leads}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div 
                          className="h-1.5 rounded-full bg-blue-500"
                          style={{ width: `${Math.min((leadsSummary.quick_stats.pending_leads / leadsSummary.summary.total_leads) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                    
                    <div className="bg-gradient-to-r from-amber-50 to-yellow-50 p-3 rounded">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs md:text-sm font-medium text-gray-700">Needs Follow-up</span>
                        <span className="font-bold text-base text-amber-600">
                          {leadsSummary.quick_stats.needs_followup}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div 
                          className="h-1.5 rounded-full bg-amber-500"
                          style={{ width: `${Math.min((leadsSummary.quick_stats.needs_followup / leadsSummary.summary.total_leads) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Note */}
            <div className="mt-4 pt-3 border-t border-gray-200 text-center text-xs text-gray-500">
              <p>Data generated at: {leadsSummary.generated_at}</p>
              <p className="mt-1">
                Total Records: {leadsSummary.summary.total_leads} leads • 
                Last Updated: {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default LeadsDashboard;
