import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { useNavigate } from "react-router-dom";
import jsPDF from 'jspdf';
import domtoimage from 'dom-to-image';
import dayjs from 'dayjs';
import {
  getAllIncidents,
  getIncidentTypes,
  getRemarkReport,
} from '../api';
import StatsCards from './StatsCards';
import ActivityFeed from './ActivityFeed';
import ResourceAllocation from './ResourceAllocation';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend, ChartDataLabels);

const DynamicDashboard = () => {
   const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalIncidents: 0,
    openIncidents: 0,
    inProgressIncidents: 0,
    completedIncidents: 0,
    criticalIncidents: 0,
    highPriorityIncidents: 0,
    mediumPriorityIncidents: 0,
    lowPriorityIncidents: 0,
  });
  const [incidents, setIncidents] = useState([]);
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [activities, setActivities] = useState([]);
  const [resources, setResources] = useState([]);
  const [last7DaysIncidents, setLast7DaysIncidents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth < 768) {
        setSidebarCollapsed(true);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [incidentResponse, typeResponse, remarkResponse] = await Promise.all([
          safeFetch(getAllIncidents, 'getAllIncidents'),
          safeFetch(getIncidentTypes, 'getIncidentTypes'),
          safeFetch(getRemarkReport, 'getRemarkReport'),
        ]);

        const incidentsData = incidentResponse?.body?.data || [];
        const validIncidents = incidentsData.map(incident => ({
          ...incident,
          incident_type_id: incident.incident_type?.id || incident.incident_type_id || 0,
          group: incident.incident_type?.group?.name || incident.group || 'Unassigned',
          assigned_to: incident.assigned_to || 'Unassigned',
          title: incident.title || 'Untitled Incident',
          created_at: incident.created_at || new Date().toISOString(),
          updated_at: incident.updated_at || incident.created_at || new Date().toISOString(),
        })).filter(incident => {
          if (!incident.incident_id || isNaN(parseInt(incident.incident_id))) {
            console.warn(`Invalid ID for incident: ${JSON.stringify(incident)}`);
            return false;
          }
          return true;
        });

        const statusCounts = {
          open: validIncidents.filter(i => i.status === 'open').length,
          in_progress: validIncidents.filter(i => i.status === 'progress').length,
          completed: validIncidents.filter(i => i.status === 'completed').length,
        };
        const priorityCounts = {
          critical: validIncidents.filter(i => i.severity === 'critical').length,
          high: validIncidents.filter(i => i.severity === 'high').length,
          medium: validIncidents.filter(i => i.severity === 'medium').length,
          low: validIncidents.filter(i => i.severity === 'low').length,
        };

        const today = dayjs();
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
          const date = today.subtract(i, 'day').format('YYYY-MM-DD');
          const count = validIncidents.filter(incident =>
            dayjs(incident.created_at).format('YYYY-MM-DD') === date
          ).length;
          last7Days.push({ date, count });
        }

        const groups = [...new Set(validIncidents.map(i => i.group))];
        const resourcesData = groups.map(group => {
          const groupIncidents = validIncidents.filter(i => i.group === group);
          const totalIncidents = validIncidents.length;
          const allocated = totalIncidents > 0 ? Math.round((groupIncidents.length / totalIncidents) * 100) : 0;
          return {
            name: group,
            allocated,
            incidents: groupIncidents.length,
          };
        }).filter(r => r.incidents > 0);

        const remarks = remarkResponse?.body?.data || [];
        const remarkActivities = remarks.map(remark => ({
          id: remark.id || `remark-${Math.random().toString(36).substr(2, 9)}`,
          user: remark.user || 'Unknown',
          action: remark.remark?.toLowerCase().includes('assigned to')
            ? remark.remark
            : `Commented on "${validIncidents.find(i => i.incident_id === remark.incident_id)?.title || 'Incident'}"`,
          timestamp: remark.created_at || new Date().toISOString(),
          incidentId: remark.incident_id,
        }));

        const assignmentActivities = validIncidents
          .filter(incident => incident.assigned_to !== 'Unassigned' && incident.updated_at)
          .map(incident => ({
            id: `assign-${incident.incident_id}`,
            user: incident.created_by || 'System',
            action: `Assigned "${incident.title}" to ${incident.assigned_to}`,
            timestamp: incident.updated_at || incident.created_at,
            incidentId: incident.incident_id,
          }));

        const allActivities = [...remarkActivities, ...assignmentActivities]
          .filter(activity => dayjs(activity.timestamp).isAfter(today.subtract(7, 'day')))
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
          .slice(0, 10);

        setStats({
          totalIncidents: validIncidents.length,
          openIncidents: statusCounts.open,
          inProgressIncidents: statusCounts.in_progress,
          completedIncidents: statusCounts.completed,
          criticalIncidents: priorityCounts.critical,
          highPriorityIncidents: priorityCounts.high,
          mediumPriorityIncidents: priorityCounts.medium,
          lowPriorityIncidents: priorityCounts.low,
        });
        setIncidents(validIncidents);
        setIncidentTypes(typeResponse?.body?.data || []);
        setActivities(allActivities);
        setResources(resourcesData.length > 0 ? resourcesData : [
          { name: 'Support Team', allocated: 0, incidents: 0 },
          { name: 'Dev Team', allocated: 0, incidents: 0 },
          { name: 'Network Team', allocated: 0, incidents: 0 },
          { name: 'Security Team', allocated: 0, incidents: 0 },
        ]);
        setLast7DaysIncidents(last7Days);
        setError(null);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(`Failed to load dashboard data: ${err.message}`);
        setIncidents([]);
        setIncidentTypes([]);
        setActivities([]);
        setResources([
          { name: 'Support Team', allocated: 0, incidents: 0 },
          { name: 'Dev Team', allocated: 0, incidents: 0 },
          { name: 'Network Team', allocated: 0, incidents: 0 },
          { name: 'Security Team', allocated: 0, incidents: 0 },
        ]);
        setLast7DaysIncidents(generateEmptyData());
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 300000); // Refresh every 5 minutes
    return () => clearInterval(interval);
  }, []);

  const safeFetch = async (apiCall, apiName) => {
    try {
      const response = await apiCall();
      if (!response || !response.success) {
        throw new Error(`API call failed: ${response?.error || 'Unknown error'}`);
      }
      return response;
    } catch (err) {
      console.error(`API error in ${apiName}:`, err);
      return { success: false, body: [], error: err.message };
    }
  };

  const generateEmptyData = () => {
    const result = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      result.push({ date: date.toISOString().split('T')[0], count: 0 });
    }
    return result;
  };

  const createGradient = (ctx, color1, color2) => {
    const gradient = ctx.createLinearGradient(0, 0, 200, 200);
    gradient.addColorStop(0, color1);
    gradient.addColorStop(1, color2);
    return gradient;
  };

  const statusChartData = {
    labels: ['Open', 'In Progress', 'Completed'],
    datasets: [
      {
        data: [
          stats.openIncidents || 0,
          stats.inProgressIncidents || 0,
          stats.completedIncidents || 0,
        ],
        backgroundColor: (ctx) => [
          createGradient(ctx.chart.ctx, '#EF4444', '#FCA5A5'),
          createGradient(ctx.chart.ctx, '#FBBF24', '#FDE68A'),
          createGradient(ctx.chart.ctx, '#22C55E', '#86EFAC'),
        ],
        borderColor: '#ffffff',
        borderWidth: 2,
        borderRadius: 10,
        hoverOffset: 20,
      },
    ],
  };

  const priorityChartData = {
    labels: ['Critical', 'High', 'Medium', 'Low'],
    datasets: [
      {
        data: [
          stats.criticalIncidents || 0,
          stats.highPriorityIncidents || 0,
          stats.mediumPriorityIncidents || 0,
          stats.lowPriorityIncidents || 0,
        ],
        backgroundColor: (ctx) => [
          createGradient(ctx.chart.ctx, '#B91C1C', '#F87171'),
          createGradient(ctx.chart.ctx, '#D97706', '#FBBF24'),
          createGradient(ctx.chart.ctx, '#2563EB', '#60A5FA'),
          createGradient(ctx.chart.ctx, '#15803D', '#4ADE80'),
        ],
        borderColor: '#ffffff',
        borderWidth: 2,
        borderRadius: 10,
        hoverOffset: 20,
      },
    ],
  };

  const barChartData = {
    labels: last7DaysIncidents.map(item => dayjs(item.date).format('MMM D')),
    datasets: [
      {
        label: 'Incidents',
        data: last7DaysIncidents.map(item => item.count),
        backgroundColor: 'rgba(59, 130, 246, 0.6)',
        borderColor: 'rgba(59, 130, 246, 1)',
        borderWidth: 1,
        barThickness: isMobile ? 12 : 20,
        borderRadius: 8,
        hoverBackgroundColor: 'rgba(59, 130, 246, 0.8)',
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          font: { 
            size: isMobile ? 12 : 14, 
            family: 'Inter, sans-serif', 
            weight: '500' 
          },
          color: '#1F2937',
          padding: isMobile ? 10 : 20,
          boxWidth: isMobile ? 16 : 20,
        },
      },
      datalabels: {
        color: '#ffffff',
        textShadow: '0 0 4px rgba(0,0,0,0.5)',
        formatter: (value, ctx) => {
          const total = ctx.dataset.data.reduce((sum, val) => sum + val, 0);
          return value > 0 && total > 0 ? `${((value / total) * 100).toFixed(1)}%` : '';
        },
        font: { 
          size: isMobile ? 10 : 12, 
          weight: 'bold', 
          family: 'Inter, sans-serif' 
        },
        anchor: 'center',
        align: 'center',
      },
      title: {
        display: true,
        font: { 
          size: isMobile ? 16 : 18, 
          family: 'Inter, sans-serif', 
          weight: '600' 
        },
        color: '#1F2937',
      },
      tooltip: {
        backgroundColor: 'rgba(0,0,0,0.9)',
        titleFont: { 
          family: 'Inter, sans-serif', 
          size: isMobile ? 12 : 14 
        },
        bodyFont: { 
          family: 'Inter, sans-serif', 
          size: isMobile ? 11 : 12 
        },
        padding: isMobile ? 8 : 12,
        cornerRadius: 8,
      },
    },
    animation: {
      duration: 1200,
      easing: 'easeOutQuart',
      animateScale: true,
      animateRotate: true,
    },
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          font: { 
            size: isMobile ? 12 : 14, 
            family: 'Inter, sans-serif', 
            weight: '500' 
          },
          color: '#1F2937',
          padding: isMobile ? 10 : 20,
          boxWidth: isMobile ? 16 : 20,
        },
      },
      title: {
        display: true,
        text: 'Incidents Over Last 7 Days',
        font: { 
          size: isMobile ? 16 : 18, 
          family: 'Inter, sans-serif', 
          weight: '600' 
        },
        color: '#1F2937',
        padding: { top: isMobile ? 5 : 10, bottom: isMobile ? 10 : 20 },
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleFont: { 
          family: 'Inter, sans-serif', 
          size: isMobile ? 11 : 12, 
          weight: '600' 
        },
        bodyFont: { 
          family: 'Inter, sans-serif', 
          size: isMobile ? 10 : 11 
        },
        padding: isMobile ? 8 : 10,
        cornerRadius: 6,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Number of Incidents',
          font: { 
            size: isMobile ? 12 : 14, 
            family: 'Inter, sans-serif', 
            weight: '500' 
          },
          color: '#1F2937',
        },
        ticks: {
          font: { 
            family: 'Inter, sans-serif', 
            size: isMobile ? 11 : 12 
          },
          color: '#6B7280',
          stepSize: 1,
        },
        grid: {
          color: 'rgba(209, 213, 219, 0.3)',
        },
      },
      x: {
        title: {
          display: true,
          text: 'Date',
          font: { 
            size: isMobile ? 12 : 14, 
            family: 'Inter, sans-serif', 
            weight: '500' 
          },
          color: '#1F2937',
        },
        ticks: {
          font: { 
            family: 'Inter, sans-serif', 
            size: isMobile ? 11 : 12 
          },
          color: '#6B7280',
        },
        grid: {
          display: false,
        },
      },
    },
    animation: {
      duration: 1000,
      easing: 'easeOutQuart',
    },
  };

  const generateReport = async () => {
    try {
      const node = document.querySelector('.dashboard-content');
      if (!node) {
        throw new Error('Dashboard content not found');
      }
      const dataUrl = await domtoimage.toPng(node);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(dataUrl);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save('Dynamic_Dashboard_Report.pdf');
      Swal.fire({
        title: 'Success',
        text: 'Report generated successfully!',
        icon: 'success',
        timer: 1000,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error('Error generating report:', error);
      setError('Failed to generate report. Please try again.');
      Swal.fire({
        title: 'Error',
        text: 'Failed to generate report.',
        icon: 'error',
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div 
        className={`transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? 
            (isMobile ? 'ml-0' : 'ml-20') : 
            (isMobile ? 'ml-0' : 'ml-64')
        } pt-16`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl shadow-md sm:shadow-xl p-4 sm:p-6"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-0 mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center">
                <svg className="w-6 h-6 sm:w-8 sm:h-8 mr-2 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2V9a2 2 0 00-2-2h-2a2 2 0 00-2 2v10"></path>
                </svg>
                Incident Dashboard
              </h2>
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 w-full sm:w-auto">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="inline-flex items-center justify-center px-3 py-2 sm:px-4 sm:py-2 bg-indigo-600 text-white text-sm font-medium rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                 onClick={() => navigate('/Incidents')}

                >
                  <span className="hidden sm:inline">Manage Incidents</span>
                  <span className="sm:hidden">Incidents</span>
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="inline-flex items-center justify-center px-3 py-2 sm:px-4 sm:py-2 bg-green-600 text-white text-sm font-medium rounded-md shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                  onClick={generateReport}
                >
                  <span className="hidden sm:inline">Generate Report</span>
                  <span className="sm:hidden">Report</span>
                </motion.button>
              </div>
            </div>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-red-50 dark:bg-red-900/50 text-red-700 dark:text-red-200 p-3 sm:p-4 rounded-lg mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2"
              >
                <span className="text-sm sm:text-base">{error}</span>
                <button
                  onClick={() => fetchData()}
                  className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 font-medium text-sm sm:text-base"
                >
                  Retry
                </button>
              </motion.div>
            )}
            {!isLoading && incidents.length === 0 && !error && (
              <div className="text-center py-4 text-gray-600 dark:text-gray-400 text-sm sm:text-base">
                No incidents found. Please check back later or manage incidents.
              </div>
            )}
            <div className="dashboard-content">
              <StatsCards stats={stats} isLoading={isLoading} isMobile={isMobile} />
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mt-4 sm:mt-6">
                <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                    <motion.div
                      className="bg-white dark:bg-gray-800 rounded-lg shadow-sm sm:shadow-md p-4 sm:p-6"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4">Status Distribution</h3>
                      <div className="h-48 sm:h-64">
                        {isLoading ? (
                          <div className="bg-gray-200 dark:bg-gray-700 h-full rounded-lg animate-pulse" />
                        ) : (
                          <Pie
                            data={statusChartData}
                            options={{
                              ...chartOptions,
                              plugins: { ...chartOptions.plugins, title: { ...chartOptions.plugins.title, text: 'Status Distribution' } },
                            }}
                            id="statusChart"
                          />
                        )}
                      </div>
                    </motion.div>
                    <motion.div
                      className="bg-white dark:bg-gray-800 rounded-lg shadow-sm sm:shadow-md p-4 sm:p-6"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                    >
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4">Priority Distribution</h3>
                      <div className="h-48 sm:h-64">
                        {isLoading ? (
                          <div className="bg-gray-200 dark:bg-gray-700 h-full rounded-lg animate-pulse" />
                        ) : (
                          <Pie
                            data={priorityChartData}
                            options={{
                              ...chartOptions,
                              plugins: { ...chartOptions.plugins, title: { ...chartOptions.plugins.title, text: 'Priority Distribution' } },
                            }}
                            id="priorityChart"
                          />
                        )}
                      </div>
                    </motion.div>
                  </div>
                  <motion.div
                    className="bg-white dark:bg-gray-800 rounded-lg shadow-sm sm:shadow-md p-4 sm:p-6"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                  >
                    <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4">Last 7 Days</h3>
                    <div className="h-60 sm:h-80">
                      {isLoading ? (
                        <div className="bg-gray-200 dark:bg-gray-700 h-full rounded-lg animate-pulse" />
                      ) : last7DaysIncidents.every(item => item.count === 0) ? (
                        <div className="flex justify-center items-center h-full text-gray-500 dark:text-gray-400 text-sm sm:text-base">
                          No incidents in the last 7 days
                        </div>
                      ) : (
                        <Bar data={barChartData} options={barChartOptions} />
                      )}
                    </div>
                  </motion.div>
                </div>
                <div className="space-y-4 sm:space-y-6">
                  <ActivityFeed activities={activities} isLoading={isLoading} isMobile={isMobile} />
                  <ResourceAllocation resources={resources} isLoading={isLoading} isMobile={isMobile} />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default DynamicDashboard;