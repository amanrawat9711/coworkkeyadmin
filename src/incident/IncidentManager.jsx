import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { createIncident, getIncidentTypes, listUsers, updateIncidentStatus, fetchSeverities } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import IncidentForm from './IncidentForm';

const IncidentManager = () => {
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [users, setUsers] = useState([]);
  const [severities, setSeverities] = useState([]); // Store severities as objects
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    incident_type_id: '',
    severity: 'low', // Default value, updated after fetching severities
    status: 'open',
    remark: '',
    user_id: ''
  });
  const [editingId, setEditingId] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navigate = useNavigate();

  // Fetch incident types, users, and severities on load
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [typeResponse, usersResponse, severitiesResponse] = await Promise.all([
          getIncidentTypes(),
          listUsers(),
          fetchSeverities()
        ]);
        console.log('All incident types data:', JSON.stringify(typeResponse, null, 2));
        console.log('Users response:', JSON.stringify(usersResponse, null, 2));
        console.log('Severities response:', JSON.stringify(severitiesResponse, null, 2));
        setIncidentTypes(typeResponse?.body?.data || []);
        setUsers(usersResponse?.body?.data || []);
        // Filter severities to ensure only valid objects with 'type' property
        const severitiesData = (severitiesResponse?.body?.data || []).filter(
          severity => severity && typeof severity.type === 'string' && severity.type.trim() !== ''
        );
        setSeverities(severitiesData);
        // Update default severity to first valid severity's type or fallback to 'low'
        setFormData(prev => ({
          ...prev,
          severity: severitiesData[0]?.type || 'low'
        }));
        setError(null);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to load incident types, users, or severities.');
        setIncidentTypes([]);
        setUsers([]);
        setSeverities([]);
        setFormData(prev => ({ ...prev, severity: 'low' })); // Fallback to 'low'
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // Handle form submission (create or update)
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError('Title is required');
      Swal.fire({
        title: 'Error',
        text: 'Title is required',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
      return;
    }
    if (!formData.incident_type_id || !incidentTypes.some(type => String(type.incident_type_id) === formData.incident_type_id)) {
      setError('Please select a valid incident type');
      Swal.fire({
        title: 'Error',
        text: 'Please select a valid incident type',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
      return;
    }
    if (!formData.severity || !severities.some(s => s.type === formData.severity)) {
      setError('Please select a valid severity');
      Swal.fire({
        title: 'Error',
        text: 'Please select a valid severity',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
      return;
    }

    setIsLoading(true);
    try {
      let result;
      const payload = {
        title: formData.title,
        description: formData.description,
        incident_type_id: parseInt(formData.incident_type_id),
        severity: formData.severity,
        user_id: formData.user_id ? parseInt(formData.user_id) : null
      };
      console.log('Submitting payload:', JSON.stringify(payload, null, 2));
      if (editingId) {
        // Update incident
        if (isNaN(parseInt(editingId))) {
          throw new Error(`Invalid incident ID for update: ${editingId}`);
        }
        console.log('Update incident payload:', JSON.stringify({
          ...payload,
          status: formData.status,
          remark: formData.remark
        }, null, 2));
        result = await updateIncidentStatus(editingId, {
          ...payload,
          status: formData.status,
          remark: formData.remark
        });
        console.log('Update incident result:', JSON.stringify(result, null, 2));
        if (result.success) {
          Swal.fire({
            title: 'Success',
            text: 'Incident updated successfully!',
            icon: 'success',
            timer: 1000,
            showConfirmButton: false
          });
        } else {
          throw new Error(result.message || 'Failed to update incident');
        }
      } else {
        // Create new incident
        console.log('Create incident payload:', JSON.stringify(payload, null, 2));
        result = await createIncident(payload);
        console.log('Create incident result:', JSON.stringify(result, null, 2));
        if (result.success) {
          const incidentData = result.body?.data || result.data;
          if (!incidentData || !incidentData.incident_id || isNaN(parseInt(incidentData.incident_id))) {
            throw new Error(`Invalid response from createIncident: ${JSON.stringify(result)}`);
          }
          Swal.fire({
            title: 'Success',
            text: 'Incident created successfully!',
            icon: 'success',
            timer: 1000,
            showConfirmButton: false
          });
        } else {
          throw new Error(result.message || 'Failed to create incident');
        }
      }

      setFormData({
        title: '',
        description: '',
        incident_type_id: '',
        severity: severities[0]?.type || 'low',
        status: 'open',
        remark: '',
        user_id: ''
      });
      setEditingId(null);
      setError(null);
    } catch (err) {
      console.error('Error during operation:', err);
      const errorMessage = err.message.includes('API Error')
        ? err.message
        : `Failed to ${editingId ? 'update' : 'create'} incident: ${err.message}`;
      setError(errorMessage);
      Swal.fire({
        title: 'Error',
        text: errorMessage,
        icon: 'error',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle cancel button click
  const handleCancel = () => {
    setFormData({
      title: '',
      description: '',
      incident_type_id: '',
      severity: severities[0]?.type || 'low',
      status: 'open',
      remark: '',
      user_id: ''
    });
    setEditingId(null);
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 px-4 sm:px-6 lg:px-8`}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6"
        >
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
              <svg className="w-8 h-8 mr-3 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2V9a2 2 0 00-2-2h-2a2 2 0 00-2 2v10"></path>
              </svg>
              Incident Management
            </h2>
          </div>

          {/* Form */}
          <div className="mb-6 bg-white dark:bg-gray-800 shadow-md sm:rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              {editingId ? 'Edit Incident' : 'Create New Incident'}
            </h3>
            <IncidentForm
              incidentTypes={incidentTypes}
              severities={severities}
              formData={formData}
              setFormData={setFormData}
              editingId={editingId}
              handleSubmit={handleSubmit}
              handleCancel={handleCancel}
              isLoading={isLoading}
              listUsers={listUsers}
            />
          </div>

          {/* Error Message */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mb-6 bg-red-50 dark:bg-red-900/50 border-l-4 border-red-400 p-4 rounded-lg flex items-center"
            >
              <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <p className="ml-3 text-sm text-red-700 dark:text-red-200">{error}</p>
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default IncidentManager;