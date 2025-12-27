import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { Bar, Pie } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
// import ApiURl from '../../controllers/Api';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const IncidentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [incident, setIncident] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchIncidentDetails = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`${ApiURl}admin_api.php?action=getIncidentDetails&id=${id}`);
        if (!response.ok) {
          throw new Error(`HTTP error! Status: ${response.status}`);
        }
        const data = await response.json();
        if (data.success) {
          setIncident(data.incident);
          setError('');
        } else {
          setError(data.message || 'Failed to fetch incident details');
        }
      } catch (error) {
        console.error('API Error:', error);
        setError(`Network error: ${error.message}`);
      } finally {
        setIsLoading(false);
      }
    };

    fetchIncidentDetails();
  }, [id]);

  const getTimeSinceCreated = (createdAt) => {
    if (!createdAt) return 'N/A';
    const createdDate = new Date(createdAt);
    const now = new Date();
    const diffMs = now - createdDate;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `${diffDays} days, ${diffHours} hours`;
  };

  const getExpectedResolution = (severity) => {
    const rules = {
      Critical: 24, // hours
      High: 48,
      Medium: 120,
      Low: 240,
    };
    return rules[severity] || 240;
  };

  const isOverdue = (createdAt, severity) => {
    if (!createdAt) return false;
    const createdDate = new Date(createdAt);
    const now = new Date();
    const diffMs = now - createdDate;
    const diffHours = diffMs / (1000 * 60 * 60);
    const expectedHours = getExpectedResolution(severity);
    return diffHours > expectedHours;
  };

  const barChartData = {
    labels: ['Time Since Created (Days)'],
    datasets: [
      {
        label: 'Days',
        data: [incident ? Math.floor((new Date() - new Date(incident.createdAt)) / (1000 * 60 * 60 * 24)) : 0],
        backgroundColor: 'rgba(75, 192, 192, 0.6)',
        borderColor: 'rgba(75, 192, 192, 1)',
        borderWidth: 1,
      },
    ],
  };

  const pieChartData = {
    labels: ['Critical', 'High', 'Medium', 'Low'],
    datasets: [
      {
        data: [
          incident?.severity === 'Critical' ? 1 : 0,
          incident?.severity === 'High' ? 1 : 0,
          incident?.severity === 'Medium' ? 1 : 0,
          incident?.severity === 'Low' ? 1 : 0,
        ],
        backgroundColor: [
          'rgba(255, 99, 132, 0.6)',
          'rgba(255, 159, 64, 0.6)',
          'rgba(255, 205, 86, 0.6)',
          'rgba(75, 192, 192, 0.6)',
        ],
        borderColor: [
          'rgba(255, 99, 132, 1)',
          'rgba(255, 159, 64, 1)',
          'rgba(255, 205, 86, 1)',
          'rgba(75, 192, 192, 1)',
        ],
        borderWidth: 1,
      },
    ],
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-blue-500 border-solid mb-4"></div>
          <p className="text-gray-500 text-lg">Loading incident details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100">
        <div className="text-center text-red-600 text-lg">{error}</div>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100">
        <div className="text-center text-red-600 text-lg">Incident not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 to-blue-100 font-sans p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-4xl mx-auto"
      >
        <h1 className="text-2xl sm:text-4xl font-bold text-center bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-blue-500 mb-6">
          Incident Details - ID: {incident.id}
        </h1>

        {/* Incident Details Table */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">Incident Information</h2>
          <table className="w-full text-sm text-left text-gray-700 dark:text-gray-300">
            <tbody>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Incident ID</td>
                <td className="px-4 py-2">{incident.id || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Company Name</td>
                <td className="px-4 py-2">{incident.companyName || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Incident Type</td>
                <td className="px-4 py-2">{incident.incidentType || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Priority</td>
                <td className="px-4 py-2">{incident.priority || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Status</td>
                <td className="px-4 py-2">{incident.status || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Severity</td>
                <td className="px-4 py-2">{incident.severity || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Created By</td>
                <td className="px-4 py-2">{incident.createdBy || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Created Date</td>
                <td className="px-4 py-2">{incident.createdDate || 'N/A'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Time Since Created</td>
                <td className="px-4 py-2">{getTimeSinceCreated(incident.createdAt)}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Expected Resolution Time</td>
                <td className="px-4 py-2">
                  {getExpectedResolution(incident.severity)} hours
                  {isOverdue(incident.createdAt, incident.severity) && (
                    <span className="text-red-600 ml-2">(Overdue)</span>
                  )}
                </td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Assigned To</td>
                <td className="px-4 py-2">{incident.assignedTo || 'Unassigned'}</td>
              </tr>
              <tr className="border-b">
                <td className="px-4 py-2 font-semibold">Issue Details</td>
                <td className="px-4 py-2 whitespace-pre-wrap">{incident.issueDetails || 'N/A'}</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-semibold">Group</td>
                <td className="px-4 py-2">{incident.group || 'None'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Charts Section */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">Incident Analysis</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Time Since Created</h3>
              <Bar
                data={barChartData}
                options={{
                  responsive: true,
                  scales: { y: { beginAtZero: true } },
                  plugins: { legend: { display: false } },
                }}
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Severity Distribution</h3>
              <Pie
                data={pieChartData}
                options={{
                  responsive: true,
                  plugins: { legend: { position: 'bottom' } },
                }}
              />
            </div>
          </div>
        </div>

        {/* Back Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={() => navigate(-1)}
            className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors duration-200"
          >
            Back to Report
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default IncidentDetails;