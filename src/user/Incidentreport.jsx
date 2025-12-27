import React, { useEffect, useState } from "react";
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';
import { getIncidentReportByUserId } from "../api";

const IncidentReport = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userId, setUserId] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All");

  // Get userId from localStorage on component mount
  useEffect(() => {
    const userString = localStorage.getItem("user");
    console.log('Raw user data from localStorage:', userString);
    if (!userString) {
      console.error('No user data found in localStorage');
      setError("User not found in local storage. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      const user = JSON.parse(userString);
      console.log('Parsed user data:', user);
      if (!user.id) {
        throw new Error("User ID is missing from user data.");
      }
      console.log("User ID to send:", user.id);
      setUserId(user.id);
    } catch (error) {
      console.error("Error parsing user data from localStorage:", error);
      setError("Failed to parse user data.");
      setLoading(false);
    }
  }, []);

  // Fetch incident report
  const fetchReport = async () => {
    if (!userId) {
      console.log('No userId available, skipping report fetch');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await getIncidentReportByUserId(userId);
      console.log("Data", data);

      // Check if response contains proper structure
      if (!data.body || !data.body.data) {
        throw new Error("No report data received from the server.");
      }
      setReport(data.body.data);
    } catch (error) {
      console.error("Failed to fetch incident report:", error);
      setError(error.message || "Failed to fetch incident report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Call fetch when userId is ready
  useEffect(() => {
    if (userId) {
      fetchReport();
    }
  }, [userId]);

  // Handle filter change
  const handleFilterChange = (status) => {
    setFilterStatus(status);
  };

  // Filter incidents based on status
  const filteredIncidents = report?.incidents?.filter((incident) => 
    filterStatus === "All" || incident.status === filterStatus
  ) || [];

  // Export to CSV
  const exportToCSV = () => {
    const headers = [
      "Incident ID",
      "Title",
      "Description",
      "Severity",
      "Status",
      "Type",
      "Created By",
      "Assignees"
    ];

    const rows = filteredIncidents.map((incident) => [
      incident.incident_id || 'N/A',
      `"${incident.title?.replace(/"/g, '""') || 'N/A'}"`,
      `"${incident.description?.replace(/"/g, '""') || 'N/A'}"`,
      incident.severity || 'N/A',
      incident.status || 'N/A',
      `${incident.incident_type?.name || 'N/A'} (${incident.incident_type?.group?.name || 'N/A'})`,
      incident.created_by?.name || 'Unknown',
      incident.assignees?.length > 0 
        ? `"${incident.assignees.map(a => `${a.name || 'Unknown'} (${a.email || 'N/A'})`).join(', ').replace(/"/g, '""')}"`
        : 'No assignees'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `incident_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Render loading state
  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gradient-to-br from-teal-50 to-teal-100">
        <div className="flex items-center space-x-2 text-teal-700">
          <svg className="animate-spin h-8 w-8 text-teal-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-lg font-medium">Loading report...</span>
        </div>
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-gradient-to-br from-teal-50 to-teal-100">
        <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full text-center">
          <svg className="mx-auto h-12 w-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m19-4h-7m7 4v4m-7-4H5"></path>
          </svg>
          <p className="text-red-600 text-lg font-medium mt-4 mb-6">{error}</p>
          <button
            className="px-6 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors duration-200"
            onClick={fetchReport}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Render no report data state
  if (!report || !report.incidents) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-teal-100">
        <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 p-6 transition-all duration-300`}>
          <div className="max-w-7xl mx-auto">
            <h1 className="text-3xl font-extrabold text-teal-900 mb-6">Incident Report</h1>
            <div className="bg-white rounded-lg shadow-lg p-6 text-center">
              <p className="text-gray-600 text-lg">No report data available</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-teal-100">
      <style jsx global>{`
        .fixed-header {
          position: sticky;
          top: 0;
          z-index: 10;
          background-color: #e6fffa;
          color: #1f2937;
        }
        .table-container {
          max-height: 600px;
          overflow-y: auto;
          overflow-x: auto;
          white-space: nowrap;
        }
        .table-container table {
          min-width: 1000px;
        }
        .table-container th,
        .table-container td {
          min-width: 120px;
        }
        .filter-button {
          transition: background-color 0.2s ease, transform 0.2s ease;
        }
        .filter-button:hover {
          transform: scale(1.05);
        }
        .filter-button.active {
          background-color: #0d9488;
          color: white;
        }
      `}</style>
      <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 p-6 transition-all duration-300`}>
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-extrabold text-teal-900 mb-6">Incident Report</h1>

          {/* Filter Buttons and Export CSV */}
          <div className="mb-6 flex flex-wrap items-center space-x-4">
            {["All", "open", "progress", "completed"].map((status) => (
              <button
                key={status}
                className={`px-4 py-2 rounded-lg text-sm font-medium filter-button ${
                  filterStatus === status ? 'active bg-teal-600 text-white' : 'bg-teal-100 text-teal-700 hover:bg-teal-200'
                }`}
                onClick={() => handleFilterChange(status)}
              >
                {status}
              </button>
            ))}
            <button
              className="px-4 py-2 rounded-lg text-sm font-medium bg-teal-600 text-white hover:bg-teal-700 filter-button"
              onClick={exportToCSV}
            >
              Export to CSV
            </button>
          </div>

          {/* Incident Table */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden table-container">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="fixed-header">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Incident ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Description</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Severity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Created By</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Assignees</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredIncidents.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-4 text-center text-gray-600">No incidents found for selected filter.</td>
                  </tr>
                ) : (
                  filteredIncidents.map((incident) => (
                    <tr key={incident.incident_id} className="hover:bg-teal-50 transition-colors duration-150">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{incident.incident_id}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{incident.title || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">{incident.description || 'N/A'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                          incident.severity === 'High' ? 'bg-red-100 text-red-800' :
                          incident.severity === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                          incident.severity === 'Low' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {incident.severity || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                          incident.status === 'Open' ? 'bg-blue-100 text-blue-800' :
                          incident.status === 'In Progress' ? 'bg-yellow-100 text-yellow-800' :
                          incident.status === 'Completed' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {incident.status || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {incident.incident_type?.name || 'N/A'} ({incident.incident_type?.group?.name || 'N/A'})
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{incident.created_by?.name || 'Unknown'}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {incident.assignees?.length > 0 ? (
                          <ul className="list-disc pl-5 space-y-1">
                            {incident.assignees.map((a) => (
                              <li key={a.id} className="text-sm">{a.name || 'Unknown'} ({a.email || 'N/A'})</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-gray-600">No assignees</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};

export default IncidentReport;