import { useEffect, useState } from 'react';
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';
import { fetchByPersonnelId, getIncidentTypes, createIncident, fetchSeverities } from '../api';

export default function Assets() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userId, setUserId] = useState(null);
  const [token, setToken] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [severities, setSeverities] = useState([]); // Store severities as objects
  const [selectedAssetId, setSelectedAssetId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    incident_type_id: '',
    severity: 'medium', // Default, updated after fetching severities
  });

  // Get userId and token from localStorage on component mount
  useEffect(() => {
    const userData = localStorage.getItem('user');
    console.log('Raw user data from localStorage:', userData);
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        console.log('Parsed user data:', parsedUser);
        const id = parsedUser.personnel_id;
        const userToken = parsedUser.token || localStorage.getItem('token');
        console.log('Extracted userId (personnel_id):', id);
        console.log('Extracted token:', userToken);
        setUserId(id);
        setToken(userToken);
      } catch (err) {
        console.error('Error parsing user data from localStorage:', err);
        setError('Failed to parse user data');
        setLoading(false);
      }
    } else {
      console.log('No user data found in localStorage');
      setError('No user data found');
      setLoading(false);
    }
  }, []);

  // Fetch incident types, severities, and assets
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Fetch incident types and severities
        console.log('Fetching incident types and severities');
        const [incidentTypesResponse, severitiesResponse] = await Promise.all([
          getIncidentTypes(),
          fetchSeverities(),
        ]);
        console.log('Raw API Response (getIncidentTypes):', incidentTypesResponse);
        console.log('Raw API Response (fetchSeverities):', severitiesResponse);

        // Process incident types
        let rawIncidentData = incidentTypesResponse?.body?.data;
        let incidentDataArray = Array.isArray(rawIncidentData)
          ? rawIncidentData
          : typeof rawIncidentData === 'object' && rawIncidentData !== null
          ? Object.values(rawIncidentData).filter(item => typeof item === 'object' && 'incident_type_id' in item)
          : [];
        const incidentTypesData = incidentDataArray.map((type) => ({
          incident_type_id: type.incident_type_id,
          name: type.name || 'Unnamed Type',
        }));
        console.log('Processed Incident Types Data:', incidentTypesData);
        setIncidentTypes(incidentTypesData);

        // Process severities
        let rawSeverityData = severitiesResponse?.body?.data;
        let severityDataArray = Array.isArray(rawSeverityData)
          ? rawSeverityData
          : typeof rawSeverityData === 'object' && rawSeverityData !== null
          ? Object.values(rawSeverityData).filter(item => typeof item === 'object' && 'type' in item)
          : [];
        const severitiesData = severityDataArray
          .filter(severity => severity && typeof severity.type === 'string' && severity.type.trim() !== '')
          .map(severity => ({
            id: severity.id,
            type: severity.type,
          }));
        console.log('Processed Severities Data:', severitiesData);
        setSeverities(severitiesData);

        // Set default severity
        setFormData(prev => ({
          ...prev,
          severity: severitiesData[0]?.type || 'medium',
        }));

        // Fetch assets only if userId is available
        if (userId) {
          console.log('Fetching assets for userId:', userId);
          const assetsResponse = await fetchByPersonnelId({ personnel_id: userId });
          console.log('Raw API Response (fetchByPersonnelId):', assetsResponse);
          const assetsData = Array.isArray(assetsResponse?.body?.assets) ? assetsResponse.body.assets : [];
          console.log('Processed Assets Data:', assetsData);
          setAssets(assetsData);
        } else {
          console.log('No userId available, skipping asset fetch');
        }
      } catch (err) {
        console.error('API Error:', err);
        console.error('Error Details:', {
          message: err.message,
          stack: err.stack,
          response: err.response ? err.response.data : null,
        });
        setError('Failed to fetch data: ' + err.message);
        setIncidentTypes([]);
        setSeverities([]);
        setFormData(prev => ({ ...prev, severity: 'medium' }));
      } finally {
        setLoading(false);
      }
    };

    console.log('Initiating fetchData');
    fetchData();
  }, [userId]);

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    try {
      if (!userId) {
        alert('User not authenticated');
        return;
      }
      if (!selectedAssetId) {
        alert('No asset selected');
        return;
      }
      if (!formData.title.trim()) {
        alert('Title is required');
        return;
      }
      if (!formData.incident_type_id || !incidentTypes.some(type => String(type.incident_type_id) === String(formData.incident_type_id))) {
        alert('Please select a valid incident type');
        return;
      }
      if (!formData.severity || !severities.some(s => s.type === formData.severity)) {
        alert('Please select a valid severity');
        return;
      }

      console.log('Creating incident for assetId:', selectedAssetId, 'and userId:', userId);
      const incidentData = {
        asset_id: selectedAssetId,
        userId,
        title: formData.title,
        description: formData.description,
        incident_type_id: parseInt(formData.incident_type_id),
        severity: formData.severity,
        createdAt: new Date().toISOString(),
        status: 'open',
      };
      console.log('Incident Data to be sent:', incidentData);
      const response = await createIncident(incidentData);
      console.log('API Response (createIncident):', response);
      alert(`Incident created for asset ID: ${selectedAssetId}`);
      setSelectedAssetId(null);
      setFormData({
        title: '',
        description: '',
        incident_type_id: '',
        severity: severities[0]?.type || 'medium',
      });
    } catch (err) {
      console.error('API Error (createIncident):', err);
      console.error('Incident Creation Error Details:', {
        message: err.message,
        stack: err.stack,
        response: err.response ? err.response.data : null,
      });
      alert('Failed to create incident: ' + err.message);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const openIncidentForm = (assetId) => {
    setSelectedAssetId(assetId);
    setFormData(prev => ({
      ...prev,
      severity: severities[0]?.type || 'medium', // Set default severity when opening form
    }));
  };

  const closeIncidentForm = () => {
    setSelectedAssetId(null);
    setFormData({
      title: '',
      description: '',
      incident_type_id: '',
      severity: severities[0]?.type || 'medium',
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-teal-50">
        <div className="text-teal-600 text-lg">Loading assets...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-screen bg-teal-50">
        <div className="text-red-600 text-lg">{error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-teal-50">
      <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 p-6 transition-all duration-300`}>
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">My Assets</h1>
          {assets.length === 0 ? (
            <p className="text-gray-600">No assets found for this user.</p>
          ) : (
            <div className="bg-white shadow-lg rounded-lg overflow-hidden mb-6">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-teal-100">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">S.No.</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Asset ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Product</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {assets.map((asset, index) => (
                    <tr key={asset.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{index + 1}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{asset.id}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{asset.name || 'N/A'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{asset.product_name || 'N/A'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <button
                          onClick={() => openIncidentForm(asset.id)}
                          className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors"
                        >
                          Create Incident
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {selectedAssetId && (
            <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex justify-center items-center">
              <div className="bg-white p-6 rounded-lg shadow-lg max-w-md w-full">
                <h2 className="text-xl font-bold mb-4">Create Incident for Asset ID: {selectedAssetId}</h2>
                <form onSubmit={handleCreateIncident}>
                  <div className="mb-4">
                    <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="title">
                      Title
                    </label>
                    <input
                      type="text"
                      id="title"
                      name="title"
                      value={formData.title}
                      onChange={handleFormChange}
                      className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                      required
                    />
                  </div>
                  <div className="mb-4">
                    <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="description">
                      Description
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleFormChange}
                      className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                      rows="4"
                      required
                    ></textarea>
                  </div>
                  <div className="mb-4">
                    <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="incident_type_id">
                      Incident Type
                    </label>
                    <select
                      id="incident_type_id"
                      name="incident_type_id"
                      value={formData.incident_type_id}
                      onChange={handleFormChange}
                      className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                      required
                    >
                      <option value="">Select Incident Type</option>
                      {incidentTypes.map((type) => (
                        <option key={type.incident_type_id} value={type.incident_type_id}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-4">
                    <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="severity">
                      Severity
                    </label>
                    <select
                      id="severity"
                      name="severity"
                      value={formData.severity}
                      onChange={handleFormChange}
                      className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                      required
                    >
                      <option value="">Select Severity</option>
                      {severities.length > 0 ? (
                        severities.map(severity => (
                          <option key={severity.id || severity.type} value={severity.type}>
                            {severity.type.charAt(0).toUpperCase() + severity.type.slice(1)}
                          </option>
                        ))
                      ) : (
                        <option value="medium">Medium</option>
                      )}
                    </select>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={closeIncidentForm}
                      className="bg-gray-500 text-white px-4 py-2 rounded-lg mr-2 hover:bg-gray-600 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors"
                    >
                      Submit
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}