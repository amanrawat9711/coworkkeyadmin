import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import {
  getAllIncidents,
  reassignIncidentToGroup,
  getIncidentReport,
  getRemarkReport,
  getAverageResolutionTime,
  getIncidentResolutionTime,
  getIncidentTaskReport,
  getIncidentTypes,
  listUsers,
  viewGroupDetails
} from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const IncidentReportManager = () => {
  const [incidents, setIncidents] = useState([]);
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [selectedReport, setSelectedReport] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const incidentsPerPage = 10;

  // Helper function to format total time taken from total_time_taken.seconds
  const formatTotalTimeTaken = (totalTimeTaken) => {
    if (!totalTimeTaken || !totalTimeTaken.seconds) {
      return 'N/A';
    }

    const totalSeconds = parseInt(totalTimeTaken.seconds, 10);
    if (isNaN(totalSeconds)) {
      return 'N/A';
    }

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    
    if (minutes === 0 && seconds === 0) {
      return '0 minutes';
    }
    
    return `${minutes} minute${minutes === 1 ? '' : 's'}${seconds > 0 ? ` ${seconds} second${seconds === 1 ? '' : 's'}` : ''}`;
  };

  // Fetch data
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [incidentResponse, typeResponse, usersResponse] = await Promise.all([
          getAllIncidents(),
          getIncidentTypes(),
          listUsers()
        ]);
        console.log(incidentResponse);
        

        const incidentsData = incidentResponse?.body?.data || [];
        const validIncidents = incidentsData.map(incident => ({
          ...incident,
          incident_id: parseInt(incident.incident_id) || null,
          incident_type_id: incident.incident_type?.id || null,
          user_id: incident.created_by?.id || null,
          assign_time: incident.created_at || new Date().toISOString(),
          last_status_update: incident.updated_at || new Date().toISOString(),
          status: incident.status || 'open',
          time_exceeded: incident.time_exceeded || false,
          total_time_taken: incident.total_time_taken || { seconds: 0, formatted: 'N/A' }
        })).filter(incident => incident.incident_id && !isNaN(incident.incident_id));

        setIncidents(validIncidents);
        setIncidentTypes(typeResponse?.body?.data || []);
        setUsers(usersResponse?.body?.data || []);
        setError(null);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to load data. Please try again later.');
        setIncidents([]);
        setIncidentTypes([]);
        setUsers([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // Handle reassign incident popup
  const handleReassignType = async (incidentId) => {
    if (!incidentId) {
      Swal.fire({
        title: 'Error',
        text: 'Invalid incident ID',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        customClass: { popup: 'text-sm' }
      });
      return;
    }

    const groups = [...new Set(incidentTypes.map(type => type.group?.name).filter(Boolean))];

    const { value: formValues } = await Swal.fire({
      title: 'Reassign Incident',
      html: `
        <div class="text-left">
          <label class="block mb-2 text-sm font-medium">Select Group</label>
          <select id="group" class="w-full p-2 mb-4 border rounded-md bg-white dark:bg-gray-700 text-sm">
            <option value="">Select Group</option>
            ${groups.map(group => `<option value="${group}">${group}</option>`).join('')}
          </select>
          <label class="block mb-2 text-sm font-medium">Select Assignee</label>
          <select id="assignee" class="w-full p-2 border rounded-md bg-white dark:bg-gray-700 text-sm">
            <option value="">Select Assignee</option>
          </select>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Assign',
      cancelButtonText: 'Cancel',
      customClass: {
        popup: 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-200 shadow-md text-sm',
        confirmButton: 'bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-md text-sm',
        cancelButton: 'bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-md text-sm'
      },
      didOpen: () => {
        const groupSelect = document.getElementById('group');
        const assigneeSelect = document.getElementById('assignee');
        
        groupSelect.addEventListener('change', async () => {
          const selectedGroup = groupSelect.value;
          assigneeSelect.innerHTML = '<option value="">Select Assignee</option>';
          if (selectedGroup) {
            try {
              const group = incidentTypes.find(type => type.group?.name === selectedGroup)?.group;
              if (!group?.id) {
                Swal.showValidationMessage('Invalid group selected');
                return;
              }
              const groupDetails = await viewGroupDetails(group.id);
              const members = groupDetails?.body?.data?.users || [];
              if (!Array.isArray(members) || members.length === 0) {
                Swal.showValidationMessage('No users found for this group');
                return;
              }
              members.forEach(member => {
                if (member.personnel_id && member.name && member.email) {
                  const option = document.createElement('option');
                  option.value = member.personnel_id;
                  option.textContent = `${member.name} (${member.email})`;
                  assigneeSelect.appendChild(option);
                }
              });
            } catch (err) {
              console.error('Error fetching group members:', err);
              Swal.showValidationMessage('Failed to load group members');
            }
          }
        });
      },
      preConfirm: () => {
        const group = document.getElementById('group').value;
        const personnelId = document.getElementById('assignee').value;
        if (!group || !personnelId) {
          Swal.showValidationMessage('Please select both a group and an assignee');
          return false;
        }
        const groupId = incidentTypes.find(type => type.group?.name === group)?.group?.id;
        if (!groupId) {
          Swal.showValidationMessage('Invalid group selected');
          return false;
        }
        return { groupId, personnelId };
      }
    });

    if (formValues) {
      setIsLoading(true);
      try {
        const { groupId, personnelId } = formValues;
        const result = await reassignIncidentToGroup(incidentId, groupId, personnelId);
        if (result.success) {
          Swal.fire({
            title: 'Success',
            text: 'Incident reassigned successfully!',
            icon: 'success',
            timer: 800,
            showConfirmButton: false,
            customClass: { popup: 'text-sm' }
          }).then(() => {
            window.location.reload();
          });
        } else {
          throw new Error(result.message || 'Reassignment failed');
        }
      } catch (err) {
        console.error('Error reassigning incident:', err);
        Swal.fire({
          title: 'Error',
          text: err.message || 'Failed to reassign incident',
          icon: 'error',
          timer: 1500,
          showConfirmButton: false,
          customClass: { popup: 'text-sm' }
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Handle view reports
  const handleViewReports = async (incidentId = null, type = 'incident') => {
    setIsLoading(true);
    try {
      let result;
      if (type === 'incident') {
        result = await getIncidentReport(incidentId ? incidentId : null);
        const data = incidentId ? incidents.find(inc => inc.incident_id === incidentId) : incidents;
        if (!data || (Array.isArray(data) && data.length === 0)) {
          throw new Error('No incident data found.');
        }
        setSelectedReport({ type: 'incident', incidentId, data });
      } else if (type === 'remark') {
        result = await getRemarkReport(incidentId, null);
        const remarks = result.body?.data?.remarks || [];
        if (result.success) {
          Swal.fire({
            title: `Remark Report for Incident #${incidentId}`,
            html: `
              <div class="text-left text-sm">
                ${remarks.length > 0 ? remarks.map((remark, index) => `
                  <div class="mb-2 p-2 bg-gray-100 dark:bg-gray-700 rounded-md shadow-md">
                    <p><strong>Remark ${index + 1}:</strong> ${remark.remark || 'No text'}</p>
                    <p><strong>Status:</strong> ${remark.status || 'N/A'}</p>
                    <p><strong>Created At:</strong> ${new Date(remark.created_at).toLocaleString()}</p>
                  </div>
                `).join('') : '<p>No remarks found.</p>'}
              </div>
            `,
            icon: 'info',
            confirmButtonText: 'Close',
            width: '90%',
            customClass: { popup: 'max-w-[600px] text-sm' }
          });
        } else {
          throw new Error(result.message || 'Failed to fetch remark report');
        }
      } else if (type === 'resolution') {
        result = incidentId ? await getIncidentResolutionTime(incidentId) : await getAverageResolutionTime();
        const data = result.body?.data || result.data;
        if (result.success) {
          Swal.fire({
            title: incidentId ? `Resolution Time for Incident #${incidentId}` : 'Average Resolution Time',
            html: `
              <div class="text-left text-sm">
                <p><strong>Time:</strong> ${data.resolution_time ? `${data.resolution_time} minutes` : 'N/A'}</p>
              </div>
            `,
            icon: 'info',
            confirmButtonText: 'Close',
            width: '90%',
            customClass: { popup: 'max-w-[600px] text-sm' }
          });
        } else {
          throw new Error(result.message || 'Failed to fetch resolution time');
        }
      } else if (type === 'task') {
        result = await getIncidentTaskReport(incidentId ? incidentId : null);
        const tasks = result.body?.data || result.data || [];
        if (result.success) {
          Swal.fire({
            title: `Task Report ${incidentId ? `for Incident #${incidentId}` : ''}`,
            html: `
              <div class="text-left text-sm">
                ${tasks.length > 0 ? tasks.map((task, index) => `
                  <div class="mb-2 p-2 bg-gray-100 dark:bg-gray-700 rounded-md shadow-md">
                    <p><strong>Task ${index + 1}:</strong> ${task.description || 'No description'}</p>
                    <p><strong>Status:</strong> ${task.status || 'N/A'}</p>
                    <p><strong>Assigned To:</strong> ${task.assigned_to ? users.find(u => u.id === task.assigned_to)?.name || 'Unknown' : 'Unassigned'}</p>
                  </div>
                `).join('') : '<p>No tasks found.</p>'}
              </div>
            `,
            icon: 'info',
            confirmButtonText: 'Close',
            width: '90%',
            customClass: { popup: 'max-w-[600px] text-sm' }
          });
        } else {
          throw new Error(result.message || 'Failed to fetch task report');
        }
      }
    } catch (err) {
      console.error('Error fetching report:', err);
      Swal.fire({
        title: 'Error',
        text: `Failed to fetch report: ${err.message}`,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
        width: '90%',
        customClass: { popup: 'max-w-[600px] text-sm' }
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Filter incidents
  const filteredIncidents = incidents.filter(incident =>
    incident.title?.toLowerCase().includes(searchTerm.toLowerCase()) || false
  );

  // Pagination
  const indexOfLastIncident = currentPage * incidentsPerPage;
  const indexOfFirstIncident = indexOfLastIncident - incidentsPerPage;
  const currentIncidents = filteredIncidents.slice(indexOfFirstIncident, indexOfLastIncident);
  const totalPages = Math.ceil(filteredIncidents.length / incidentsPerPage);

  const paginate = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  // Color coding for status and time exceeded
  const getRowColor = (incident) => {
    if (incident.time_exceeded) {
      return 'bg-red-200 dark:bg-red-800/50 text-red-900 dark:text-red-100';
    }
    switch (incident.status?.toLowerCase()) {
      case 'open':
        return 'bg-blue-200 dark:bg-blue-800/50 text-blue-900 dark:text-blue-100';
      case 'progress':
        return 'bg-yellow-200 dark:bg-yellow-800/50 text-yellow-900 dark:text-yellow-100';
      case 'on hold':
        return 'bg-green-200 dark:bg-green-800/50 text-green-900 dark:text-green-100';
      case 'pending':
        return 'bg-gray-200 dark:bg-gray-600 text-gray-900 dark:text-gray-100';
      case 'completed':
        return 'bg-teal-200 dark:bg-teal-800/50 text-teal-900 dark:text-teal-100';
      default:
        return 'bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-300';
    }
  };

  // Render report
  const renderReport = () => {
    if (!selectedReport || selectedReport.type !== 'incident') return null;
    const { data, incidentId } = selectedReport;

    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            {incidentId ? `Incident Report #${incidentId}` : 'All Incidents Report'}
          </h3>
          <button
            onClick={() => setSelectedReport(null)}
            className="px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-md shadow-md hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 w-full sm:w-auto"
          >
            Back to List
          </button>
        </div>
        {Array.isArray(data) ? (
          data.map((inc) => (
            <div
              key={inc.incident_id}
              className={`p-4 bg-white dark:bg-gray-800 rounded-md shadow-md ${inc !== data[data.length - 1] ? 'border-b border-gray-200 dark:border-gray-600' : ''}`}
            >
              <p className="text-sm font-semibold">Incident ID: {inc.incident_id || 'N/A'}</p>
              <p className="text-sm"><strong>Title:</strong> {inc.title || 'N/A'}</p>
              <p className="text-sm"><strong>Description:</strong> {inc.description || 'No description'}</p>
              <p className="text-sm"><strong>Type:</strong> {inc.incident_type?.name || 'Unknown'}</p>
              <p className="text-sm"><strong>Group:</strong> {inc.incident_type?.group?.name || 'Unknown'}</p>
              <p className="text-sm"><strong>Severity:</strong> {inc.severity || 'N/A'}</p>
              <p className="text-sm"><strong>Allocated Time:</strong> {inc.allocated_time ? `${inc.allocated_time} minutes` : 'N/A'}</p>
              <p className="text-sm"><strong>Remaining Time:</strong> {inc.remaining_time ? `${inc.remaining_time} minutes` : 'N/A'}</p>
              <p className="text-sm"><strong>Total Time Taken:</strong> {formatTotalTimeTaken(inc.total_time_taken)}</p>
              <p className={`text-sm ${getRowColor(inc)} rounded px-2 py-1`}><strong>Status:</strong> {inc.status || 'N/A'}</p>
              <p className="text-sm"><strong>Created By:</strong> {inc.created_by?.name || 'Unknown'} ({inc.created_by?.email || 'N/A'}, Personnel ID: {inc.created_by?.personnel_id || 'N/A'})</p>
              <p className="text-sm"><strong>Asset:</strong> {inc.asset ? `${inc.asset.name || 'N/A'} (${inc.asset.product_name || 'N/A'}, ${inc.asset.item_code || 'N/A'})` : 'None'}</p>
              <div className="text-sm">
                <strong>Assignees:</strong>
                {inc.assignees?.length > 0 ? (
                  <ul className="list-disc ml-4">
                    {inc.assignees.map(assignee => (
                      <li key={assignee.id}>{assignee.name || 'Unknown'} ({assignee.email || 'N/A'}, Personnel ID: {assignee.personnel_id || 'N/A'})</li>
                    ))}
                  </ul>
                ) : (
                  <span> None</span>
                )}
              </div>
              <div className="text-sm">
                <strong>Assignment History:</strong>
                {inc.assignment_history?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full mt-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-md">
                      <thead>
                        <tr className="bg-gray-100 dark:bg-gray-700">
                          <th className="px-2 py-1 text-sm text-left">User</th>
                          <th className="px-2 py-1 text-sm text-left">Assigned By</th>
                          <th className="px-2 py-1 text-sm text-left">Assigned At</th>
                          <th className="px-2 py-1 text-sm text-left">Unassigned At</th>
                          <th className="px-2 py-1 text-sm text-left">Time Taken</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inc.assignment_history.map((history, idx) => (
                          <tr key={idx} className="border-t border-gray-200 dark:border-gray-600">
                            <td className="px-2 py-1 text-sm">{history.user?.name || 'Unknown'} ({history.user?.email || 'N/A'}, Personnel ID: {history.user?.personnel_id || 'N/A'})</td>
                            <td className="px-2 py-1 text-sm">{history.assigned_by?.name || 'Unknown'} ({history.assigned_by?.email || 'N/A'}, Personnel ID: {history.assigned_by?.personnel_id || 'N/A'})</td>
                            <td className="px-2 py-1 text-sm">{history.assigned_at ? new Date(history.assigned_at).toLocaleString() : 'N/A'}</td>
                            <td className="px-2 py-1 text-sm">{history.unassigned_at ? new Date(history.unassigned_at).toLocaleString() : 'N/A'}</td>
                            <td className="px-2 py-1 text-sm">{history.time_taken_seconds != null ? `${Math.floor(history.time_taken_seconds / 60)} minutes` : 'N/A'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <span> None</span>
                )}
              </div>
              <div className="text-sm">
                <strong>Remarks:</strong>
                {inc.remarks?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full mt-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-md">
                      <thead>
                        <tr className="bg-gray-100 dark:bg-gray-700">
                          <th className="px-2 py-1 text-sm text-left">Remark</th>
                          <th className="px-2 py-1 text-sm text-left">Status</th>
                          <th className="px-2 py-1 text-sm text-left">User</th>
                          <th className="px-2 py-1 text-sm text-left">Created At</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inc.remarks.map((remark, idx) => (
                          <tr key={remark.id || idx} className="border-t border-gray-200 dark:border-gray-600">
                            <td className="px-2 py-1 text-sm">{remark.remark || 'No text'}</td>
                            <td className="px-2 py-1 text-sm">{remark.status || 'N/A'}</td>
                            <td className="px-2 py-1 text-sm">{remark.user?.name || 'Unknown'} ({remark.user?.email || 'N/A'}, Personnel ID: {remark.user?.personnel_id || 'N/A'})</td>
                            <td className="px-2 py-1 text-sm">{remark.created_at ? new Date(remark.created_at).toLocaleString() : 'N/A'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <span> None</span>
                )}
              </div>
              <p className="text-sm"><strong>Created At:</strong> {inc.created_at ? new Date(inc.created_at).toLocaleString() : 'N/A'}</p>
              <p className="text-sm"><strong>Updated At:</strong> {inc.updated_at ? new Date(inc.updated_at).toLocaleString() : 'N/A'}</p>
            </div>
          ))
        ) : (
          <div className="p-4 bg-white dark:bg-gray-800 rounded-md shadow-md">
            <p className="text-sm font-semibold">Incident ID: {data.incident_id || 'N/A'}</p>
            <p className="text-sm"><strong>Title:</strong> {data.title || 'N/A'}</p>
            <p className="text-sm"><strong>Description:</strong> {data.description || 'No description'}</p>
            <p className="text-sm"><strong>Type:</strong> {data.incident_type?.name || 'Unknown'}</p>
            <p className="text-sm"><strong>Group:</strong> {data.incident_type?.group?.name || 'Unknown'}</p>
            <p className="text-sm"><strong>Severity:</strong> {data.severity || 'N/A'}</p>
            <p className="text-sm"><strong>Allocated Time:</strong> {data.allocated_time ? `${data.allocated_time} minutes` : 'N/A'}</p>
            <p className="text-sm"><strong>Remaining Time:</strong> {data.remaining_time ? `${data.remaining_time} minutes` : 'N/A'}</p>
            <p className="text-sm"><strong>Total Time Taken:</strong> {formatTotalTimeTaken(data.total_time_taken)}</p>
            <p className={`text-sm ${getRowColor(data)} rounded px-2 py-1`}><strong>Status:</strong> {data.status || 'N/A'}</p>
            <p className="text-sm"><strong>Created By:</strong> {data.created_by?.name || 'Unknown'} ({data.created_by?.email || 'N/A'}, Personnel ID: {data.created_by?.personnel_id || 'N/A'})</p>
            <p className="text-sm"><strong>Asset:</strong> {data.asset ? `${data.asset.name || 'N/A'} (${data.asset.product_name || 'N/A'}, ${data.asset.item_code || 'N/A'})` : 'None'}</p>
            <div className="text-sm">
              <strong>Assignees:</strong>
              {data.assignees?.length > 0 ? (
                <ul className="list-disc ml-4">
                  {data.assignees.map(assignee => (
                    <li key={assignee.id}>{assignee.name || 'Unknown'} ({assignee.email || 'N/A'}, Personnel ID: {assignee.personnel_id || 'N/A'})</li>
                  ))}
                </ul>
              ) : (
                <span> None</span>
              )}
            </div>
            <div className="text-sm">
              <strong>Assignment History:</strong>
              {data.assignment_history?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full mt-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-md">
                    <thead>
                      <tr className="bg-gray-100 dark:bg-gray-700">
                        <th className="px-2 py-1 text-sm text-left">User</th>
                        <th className="px-2 py-1 text-sm text-left">Assigned By</th>
                        <th className="px-2 py-1 text-sm text-left">Assigned At</th>
                        <th className="px-2 py-1 text-sm text-left">Unassigned At</th>
                        <th className="px-2 py-1 text-sm text-left">Time Taken</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.assignment_history.map((history, idx) => (
                        <tr key={idx} className="border-t border-gray-200 dark:border-gray-600">
                          <td className="px-2 py-1 text-sm">{history.user?.name || 'Unknown'} ({history.user?.email || 'N/A'}, Personnel ID: {history.user?.personnel_id || 'N/A'})</td>
                          <td className="px-2 py-1 text-sm">{history.assigned_by?.name || 'Unknown'} ({history.assigned_by?.email || 'N/A'}, Personnel ID: {history.assigned_by?.personnel_id || 'N/A'})</td>
                          <td className="px-2 py-1 text-sm">{history.assigned_at ? new Date(history.assigned_at).toLocaleString() : 'N/A'}</td>
                          <td className="px-2 py-1 text-sm">{history.unassigned_at ? new Date(history.unassigned_at).toLocaleString() : 'N/A'}</td>
                          <td className="px-2 py-1 text-sm">{history.time_taken_seconds != null ? `${Math.floor(history.time_taken_seconds / 60)} minutes` : 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <span> None</span>
              )}
            </div>
            <div className="text-sm">
              <strong>Remarks:</strong>
              {data.remarks?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full mt-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-md">
                    <thead>
                      <tr className="bg-gray-100 dark:bg-gray-700">
                        <th className="px-2 py-1 text-sm text-left">Remark</th>
                        <th className="px-2 py-1 text-sm text-left">Status</th>
                        <th className="px-2 py-1 text-sm text-left">User</th>
                        <th className="px-2 py-1 text-sm text-left">Created At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.remarks.map((remark, idx) => (
                        <tr key={remark.id || idx} className="border-t border-gray-200 dark:border-gray-600">
                          <td className="px-2 py-1 text-sm">{remark.remark || 'No text'}</td>
                          <td className="px-2 py-1 text-sm">{remark.status || 'N/A'}</td>
                          <td className="px-2 py-1 text-sm">{remark.user?.name || 'Unknown'} ({remark.user?.email || 'N/A'}, Personnel ID: {remark.user?.personnel_id || 'N/A'})</td>
                          <td className="px-2 py-1 text-sm">{remark.created_at ? new Date(remark.created_at).toLocaleString() : 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <span> None</span>
              )}
            </div>
            <p className="text-sm"><strong>Created At:</strong> {data.created_at ? new Date(data.created_at).toLocaleString() : 'N/A'}</p>
            <p className="text-sm"><strong>Updated At:</strong> {data.updated_at ? new Date(data.updated_at).toLocaleString() : 'N/A'}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-100 to-gray-300 dark:from-gray-900 dark:to-gray-700">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-0 sm:ml-20' : 'ml-0 sm:ml-64'} pt-16 px-4 sm:px-6 lg:px-8`}>
        <div className="bg-white dark:bg-gray-800 rounded-md shadow-md p-4 sm:p-6">
          <div className="mb-4 flex items-center">
            <svg className="w-6 h-6 mr-2 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2V9a2 2 0 00-2-2h-2a2 2 0 00-2 2v10"></path>
            </svg>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">Incident Reports</h2>
          </div>

          {/* Search and Stats */}
          <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="relative w-full sm:w-72">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="text"
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm dark:text-gray-200 shadow-md"
                placeholder="Search incidents..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="bg-white dark:bg-gray-800 px-4 py-2 rounded-md shadow-md w-full sm:w-auto">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                Total Incidents: <span className="text-orange-600">{incidents.length}</span>
              </p>
            </div>
            {!selectedReport && (
              <button
                onClick={() => handleViewReports(null, 'incident')}
                className="px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-md shadow-md hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 w-full sm:w-auto"
              >
                All Incidents Report
              </button>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 bg-red-100 dark:bg-red-900/50 border-l-4 border-red-400 p-4 rounded-md shadow-md flex items-center">
              <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <p className="ml-3 text-sm text-red-700 dark:text-red-200">{error}</p>
            </div>
          )}

          {/* Loading State */}
          {isLoading && !incidents.length && !selectedReport && (
            <div className="flex justify-center items-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>
            </div>
          )}

          {/* Fallback UI */}
          {!isLoading && incidents.length === 0 && !error && !selectedReport && (
            <div className="text-center py-4 text-gray-600 dark:text-gray-400 text-sm bg-white dark:bg-gray-800 rounded-md shadow-md">
              No incidents found. Please create a new incident.
            </div>
          )}

          {/* Incident Report */}
          {selectedReport && renderReport()}

          {/* Incidents Table */}
          {!isLoading && currentIncidents.length > 0 && !selectedReport && (
            <>
              <div className="w-full overflow-x-auto">
                <table className="w-full divide-y divide-gray-200 dark:divide-gray-700 table-auto">
                  <thead className="bg-gray-100 dark:bg-gray-700">
                    <tr>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">ID</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Title</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Type</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Group</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Severity</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Status</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Reported By</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Total Time Taken</th>
                      <th className="px-2 py-1 text-left text-sm font-medium text-gray-500 dark:text-gray-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {currentIncidents.map((incident) => (
                      <tr
                        key={incident.incident_id}
                        className={`${getRowColor(incident)}`}
                      >
                        <td className="px-2 py-1 text-sm">{incident.incident_id}</td>
                        <td className="px-2 py-1 text-sm truncate max-w-[150px]">{incident.title}</td>
                        <td className="px-2 py-1 text-sm">{incident.incident_type?.name || 'Unknown'}</td>
                        <td className="px-2 py-1 text-sm">{incident.incident_type?.group?.name || 'Unknown'}</td>
                        <td className="px-2 py-1 text-sm">{incident.severity || 'N/A'}</td>
                        <td className={`px-2 py-1 text-sm ${getRowColor(incident)} rounded`}>{incident.status || 'N/A'}</td>
                        <td className="px-2 py-1 text-sm truncate max-w-[120px]">{incident.created_by?.name || 'Unknown'}</td>
                        <td className="px-2 py-1 text-sm">{formatTotalTimeTaken(incident.total_time_taken)}</td>
                        <td className="px-2 py-1 text-sm">
                          <div className="flex flex-row gap-2">
                            {incident.status?.toLowerCase() !== 'completed' && (
                              <button
                                onClick={() => handleReassignType(incident.incident_id)}
                                className="px-3 py-1.5 bg-orange-600 text-white rounded-md shadow-md hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50 text-sm"
                                disabled={isLoading}
                              >
                                Reassign
                              </button>
                            )}
                            <button
                              onClick={() => handleViewReports(incident.incident_id, 'incident')}
                              className="px-3 py-1.5 bg-green-600 text-white rounded-md shadow-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50 text-sm"
                              disabled={isLoading}
                            >
                              Report
                            </button>
                            <button
                              onClick={() => handleViewReports(incident.incident_id, 'remark')}
                              className="px-3 py-1.5 bg-teal-600 text-white rounded-md shadow-md hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-50 text-sm"
                              disabled={isLoading}
                            >
                              Remarks
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Pagination Controls */}
              <div className="mt-4 flex flex-col sm:flex-row justify-center items-center gap-4">
                <button
                  onClick={() => paginate(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-4 py-2 bg-orange-600 text-white rounded-md shadow-md hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm w-full sm:w-auto"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-700 dark:text-gray-200">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => paginate(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 bg-orange-600 text-white rounded-md shadow-md hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm w-full sm:w-auto"
                >
                  Next
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default IncidentReportManager;