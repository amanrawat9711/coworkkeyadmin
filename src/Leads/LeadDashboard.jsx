import { useState, useEffect } from 'react';
import { 
  getQuantityByInventory, 
  getLeadsDashboardSummary, 
  getInventories 
} from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const LeadsDashboard = () => {
  const [inventories, setInventories] = useState([]);
  const [selectedInventory, setSelectedInventory] = useState(null);
  const [inventoryDetails, setInventoryDetails] = useState(null);
  const [leadsSummary, setLeadsSummary] = useState(null);
  const [loading, setLoading] = useState({
    inventories: true,
    leads: true,
    inventoryDetails: false
  });
  const [error, setError] = useState(null);

  // Fetch inventories and leads summary on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [inventoriesRes, leadsRes] = await Promise.all([
          getInventories(),
          getLeadsDashboardSummary()
        ]);
        
        console.log('Inventories Response:', inventoriesRes);
        console.log('Leads Response:', leadsRes);
        
        // Handle inventories response
        if (inventoriesRes.success && inventoriesRes.body) {
          setInventories(inventoriesRes.body || []);
        } else if (inventoriesRes.success && inventoriesRes.data) {
          setInventories(inventoriesRes.data || []);
        } else {
          setInventories(inventoriesRes || []);
        }
        
        // Handle leads response
        if (leadsRes.success && leadsRes.body) {
          setLeadsSummary(leadsRes.body);
        } else if (leadsRes.success) {
          setLeadsSummary(leadsRes);
        } else {
          setLeadsSummary(leadsRes);
        }
        
        setLoading({ inventories: false, leads: false });
      } catch (err) {
        console.error('Fetch error:', err);
        setError('Failed to fetch dashboard data');
        setLoading({ inventories: false, leads: false });
      }
    };

    fetchData();
  }, []);

  // Handle inventory selection
  const handleInventoryChange = async (inventoryId) => {
    if (!inventoryId) {
      setSelectedInventory(null);
      setInventoryDetails(null);
      return;
    }

    setSelectedInventory(inventoryId);
    setLoading(prev => ({ ...prev, inventoryDetails: true }));
    setInventoryDetails(null); // Clear previous details
    
    try {
      const response = await getQuantityByInventory(inventoryId);
      console.log('Inventory details response:', response);
      
      // Handle the response structure: response.body.data is an array
      if (response.success && response.body?.data && response.body.data.length > 0) {
        // Get the first item from the array
        const inventoryData = response.body.data[0];
        setInventoryDetails({
          building_name: inventoryData.building?.name || 'N/A',
          floor: inventoryData.floor?.name || inventoryData.floor?.id || 'N/A',
          available_quantity: inventoryData.total_quantity || 0,
          inventory_name: inventoryData.inventory_name,
          unit_name: inventoryData.unit_name,
          unit_code: inventoryData.unit_code
        });
      } else {
        setError('No inventory details found');
      }
    } catch (err) {
      console.error('Inventory details error:', err);
      setError('Failed to fetch inventory details');
    } finally {
      setLoading(prev => ({ ...prev, inventoryDetails: false }));
    }
  };

  // Format numbers with commas
  const formatNumber = (num) => {
    return num?.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") || '0';
  };

  // Export to CSV function
  const exportToCSV = () => {
    if (!leadsSummary) return;

    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Add headers
    csvContent += "LEADS DASHBOARD REPORT\n";
    csvContent += `Generated at:,${leadsSummary.generated_at || new Date().toLocaleString()}\n\n`;
    
    // Add main summary
    csvContent += "SUMMARY\nMetric,Value\n";
    if (leadsSummary.summary) {
      Object.entries(leadsSummary.summary).forEach(([key, value]) => {
        csvContent += `${key.replace(/_/g, ' ').toUpperCase()},${value}\n`;
      });
    }
    
    // Add inventory details
    if (inventoryDetails) {
      csvContent += "\nINVENTORY DETAILS\n";
      csvContent += `Building Name,${inventoryDetails.building_name}\n`;
      csvContent += `Floor,${inventoryDetails.floor}\n`;
      csvContent += `Inventory Name,${inventoryDetails.inventory_name}\n`;
      csvContent += `Unit Name,${inventoryDetails.unit_name}\n`;
      csvContent += `Unit Code,${inventoryDetails.unit_code}\n`;
      csvContent += `Available Quantity,${inventoryDetails.available_quantity}\n`;
    }
    
    // Add leads by status
    csvContent += "\nLEADS BY STATUS\nStatus,Count\n";
    if (leadsSummary.by_status) {
      Object.entries(leadsSummary.by_status).forEach(([status, count]) => {
        csvContent += `${status.toUpperCase()},${count}\n`;
      });
    }
    
    // Add proposals
    csvContent += "\nPROPOSALS\nType,Count\n";
    if (leadsSummary.proposals) {
      Object.entries(leadsSummary.proposals).forEach(([type, count]) => {
        csvContent += `${type.toUpperCase()},${count}\n`;
      });
    }
    
    // Add quick stats
    csvContent += "\nQUICK STATS\nStat,Count\n";
    if (leadsSummary.quick_stats) {
      Object.entries(leadsSummary.quick_stats).forEach(([stat, count]) => {
        csvContent += `${stat.replace(/_/g, ' ').toUpperCase()},${count}\n`;
      });
    }
    
    // Create download link
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `leads_dashboard_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar />
        
        {/* Main content - adjusted for sidebar width */}
        <div className="flex-1 ml-0 md:ml-64 lg:ml-64">
          <Navbar />
          
          <main className="p-3 md:p-4 lg:p-5">
            {/* Dashboard Header with Export Button - Compact */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2 mt-12">
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-orange-800">Leads Dashboard</h1>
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
                Export
              </button>
            </div>

            {/* Inventory Selection - Compact */}
            <div className="mb-4 p-3 md:p-4 bg-white rounded-lg shadow-sm border border-orange-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
                <h2 className="text-base md:text-lg font-semibold text-gray-800">Select Space</h2>
                {selectedInventory && (
                  <span className="text-xs text-orange-600">
                    Selected: {inventories.find(i => i.id === selectedInventory)?.name || `Inventory ${selectedInventory}`}
                  </span>
                )}
              </div>
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="flex-1 w-full">
                  <select
                    className="w-full p-2 text-sm border border-orange-300 rounded-lg focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-white"
                    onChange={(e) => handleInventoryChange(e.target.value ? parseInt(e.target.value) : null)}
                    value={selectedInventory || ''}
                  >
                    <option value="">All Spaces</option>
                    {loading.inventories ? (
                      <option disabled>Loading...</option>
                    ) : (
                      inventories.map((inventory) => (
                        <option key={inventory.id} value={inventory.id}>
                          {inventory.name || `Inventory ${inventory.id}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Inventory Details - Compact */}
              {loading.inventoryDetails ? (
                <div className="mt-3 p-3 flex justify-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-orange-500"></div>
                </div>
              ) : inventoryDetails && (
                <div className="mt-4 p-3 bg-orange-50 rounded-lg border border-orange-200">
                  <h3 className="font-semibold text-orange-800 text-sm mb-2">Space Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-2 bg-white rounded">
                      <p className="text-xs text-gray-600 mb-1">Building</p>
                      <p className="font-semibold text-base text-orange-700 truncate">
                        {inventoryDetails.building_name}
                      </p>
                    </div>
                    <div className="p-2 bg-white rounded">
                      <p className="text-xs text-gray-600 mb-1">Floor</p>
                      <p className="font-semibold text-base text-orange-700 truncate">
                        {inventoryDetails.floor}
                      </p>
                    </div>
                    <div className="p-2 bg-white rounded">
                      <p className="text-xs text-gray-600 mb-1">Space</p>
                      <p className="font-semibold text-base text-orange-700 truncate">
                        {inventoryDetails.inventory_name}
                      </p>
                    </div>
                    <div className="p-2 bg-white rounded">
                      <p className="text-xs text-gray-600 mb-1">Available Seat</p>
                      <p className="font-semibold text-base text-orange-700">
                        {formatNumber(inventoryDetails.available_quantity)}
                      </p>
                    </div>
                  </div>
                  {inventoryDetails.unit_name && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-2 bg-white rounded">
                        <p className="text-xs text-gray-600 mb-1">Unit Name</p>
                        <p className="font-semibold text-sm text-gray-800 truncate">
                          {inventoryDetails.unit_name}
                        </p>
                      </div>
                      <div className="p-2 bg-white rounded">
                        <p className="text-xs text-gray-600 mb-1">Unit Code</p>
                        <p className="font-semibold text-sm text-gray-800 truncate">
                          {inventoryDetails.unit_code}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Error Message - Compact */}
            {error && (
              <div className="mb-4 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-600">
                {error}
              </div>
            )}

            {/* Loading State */}
            {loading.leads ? (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>
                <p className="mt-3 text-sm text-gray-600">Loading dashboard data...</p>
              </div>
            ) : leadsSummary && (
              <>
                {/* Summary Cards - Compact */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
                  {[
                    { key: 'total_leads', label: 'Total Leads', value: leadsSummary.summary?.total_leads, icon: '👥' },
                    { key: 'assigned_leads', label: 'Assigned', value: leadsSummary.summary?.assigned_leads, icon: '✅' },
                    { key: 'unassigned_leads', label: 'Unassigned', value: leadsSummary.summary?.unassigned_leads, icon: '⏳' },
                    { key: 'conversion_rate', label: 'Conv. Rate', value: leadsSummary.summary?.conversion_rate, icon: '📈' },
                    { key: 'proposal_win_rate', label: 'Win Rate', value: leadsSummary.summary?.proposal_win_rate, icon: '🏆' }
                  ].map((item) => (
                    <div 
                      key={item.key} 
                      className="bg-white p-3 rounded-lg shadow-sm border-l-4 border-orange-500"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs text-gray-500 mb-1">{item.label}</p>
                          <p className="text-xl md:text-2xl font-bold text-orange-700">
                            {item.value || '0'}
                          </p>
                        </div>
                        <span className="text-lg">{item.icon}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Detailed Stats Grid - Compact */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4">
                  {/* Leads by Status - Compact */}
                  <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                    <h3 className="text-base font-semibold text-gray-800 mb-3">Leads by Status</h3>
                    <div className="space-y-2">
                      {leadsSummary.by_status && Object.entries(leadsSummary.by_status).map(([status, count]) => (
                        <div key={status} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                          <div className="flex items-center">
                            <div className={`w-2 h-2 rounded-full mr-2 ${
                              status === 'converted' ? 'bg-green-500' :
                              status === 'lost' ? 'bg-red-500' :
                              status === 'new' ? 'bg-blue-500' :
                              status === 'contacted' ? 'bg-purple-500' :
                              status === 'qualified' ? 'bg-orange-500' :
                              status === 'proposal' ? 'bg-amber-500' :
                              status === 'negotiation' ? 'bg-yellow-500' :
                              'bg-gray-400'
                            }`}></div>
                            <span className="text-sm capitalize text-gray-700">{status}</span>
                          </div>
                          <div className="flex items-center">
                            <span className="font-semibold text-sm text-orange-700 mr-2">{count}</span>
                            <span className="text-xs text-gray-400">
                              ({Math.round((count / leadsSummary.summary?.total_leads) * 100) || 0}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Proposals Breakdown - Compact */}
                  <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                    <h3 className="text-base font-semibold text-gray-800 mb-3">Proposals</h3>
                    <div className="space-y-2">
                      {leadsSummary.proposals && Object.entries(leadsSummary.proposals).map(([type, count]) => (
                        <div key={type} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                          <div className="flex items-center">
                            <div className={`w-2 h-2 rounded-full mr-2 ${
                              type === 'accepted' ? 'bg-green-500' :
                              type === 'rejected' ? 'bg-red-500' :
                              type === 'draft' ? 'bg-gray-400' :
                              type === 'sent' ? 'bg-blue-500' :
                              type === 'total' ? 'bg-orange-500' :
                              'bg-gray-400'
                            }`}></div>
                            <span className="text-sm capitalize text-gray-700">{type}</span>
                          </div>
                          <div className="flex items-center">
                            <span className="font-semibold text-sm text-orange-700 mr-2">{count}</span>
                            {type === 'total' && leadsSummary.proposals.total > 0 && (
                              <span className="text-xs text-gray-400">
                                ({Math.round((leadsSummary.proposals.accepted / leadsSummary.proposals.total) * 100) || 0}% accepted)
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick Stats - Compact */}
                  <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                    <h3 className="text-base font-semibold text-gray-800 mb-3">Quick Stats</h3>
                    <div className="space-y-3">
                      {leadsSummary.quick_stats && Object.entries(leadsSummary.quick_stats).map(([stat, count]) => (
                        <div key={stat} className="bg-gradient-to-r from-orange-50 to-amber-50 p-3 rounded">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs md:text-sm font-medium text-gray-700 capitalize">
                              {stat.replace(/_/g, ' ')}
                            </span>
                            <span className={`font-bold text-base ${
                              stat.includes('hot') ? 'text-red-600' :
                              stat.includes('pending') ? 'text-orange-600' :
                              stat.includes('followup') ? 'text-amber-600' :
                              'text-orange-700'
                            }`}>
                              {count}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-1.5">
                            <div 
                              className={`h-1.5 rounded-full ${
                                stat.includes('hot') ? 'bg-red-500' :
                                stat.includes('pending') ? 'bg-orange-500' :
                                stat.includes('followup') ? 'bg-amber-500' :
                                'bg-orange-400'
                              }`}
                              style={{ width: `${Math.min(count * 20, 100)}%` }}
                            ></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Performance Metrics - Compact */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                  {/* Performance Overview */}
                  <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                    <h3 className="text-base font-semibold text-gray-800 mb-3">Performance Overview</h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Lead Conversion</span>
                        <span className="font-semibold text-orange-700">{leadsSummary.summary?.conversion_rate}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Proposal Success</span>
                        <span className="font-semibold text-orange-700">{leadsSummary.summary?.proposal_win_rate}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Assignment Rate</span>
                        <span className="font-semibold text-orange-700">
                          {leadsSummary.summary?.total_leads ? 
                            `${Math.round((leadsSummary.summary.assigned_leads / leadsSummary.summary.total_leads) * 100)}%` : 
                            '0%'
                          }
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Activity Summary */}
                  <div className="bg-white p-3 md:p-4 rounded-lg shadow-sm">
                    <h3 className="text-base font-semibold text-gray-800 mb-3">Activity Summary</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600">New Leads Today</span>
                        <span className="font-semibold text-orange-700">-</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600">Follow-ups Today</span>
                        <span className="font-semibold text-orange-700">{leadsSummary.quick_stats?.needs_followup || 0}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600">Hot Leads</span>
                        <span className="font-semibold text-red-600">{leadsSummary.quick_stats?.hot_leads || 0}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Note - Compact */}
                <div className="mt-4 pt-3 border-t border-gray-200 text-center text-xs text-gray-500">
                  <p>Data generated at: {leadsSummary.generated_at}</p>
                  <p className="mt-1">Total Records: {leadsSummary.summary?.total_leads || 0} leads</p>
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default LeadsDashboard;