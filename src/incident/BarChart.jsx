import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';
// import ApiURl from '../../controllers/Api';
import dayjs from 'dayjs';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const BarChart = ({ apiUrl }) => {
  const [incidents, setIncidents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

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

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch(`${ApiURl}/barchart.php`);
      if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
      const data = await response.json();

      if (
        Array.isArray(data) &&
        data.every(item => typeof item.date === 'string' && typeof item.count === 'number')
      ) {
        setIncidents(data);
      } else {
        throw new Error('Invalid format received');
      }
    } catch (err) {
      console.error('Error fetching bar chart:', err);
      setError('Failed to fetch bar chart data.');
      setIncidents(generateEmptyData());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 300000);
    return () => clearInterval(interval);
  }, [apiUrl]);

  const chartData = {
    labels: incidents.map(item => dayjs(item.date).format('MMM D')),
    datasets: [
      {
        label: 'Incidents',
        data: incidents.map(item => item.count),
        backgroundColor: 'rgba(59, 130, 246, 0.6)', // Light blue with transparency
        borderColor: 'rgba(59, 130, 246, 1)', // Solid light blue
        borderWidth: 1,
        barThickness: 20, // Thinner bars for a sleek look
        borderRadius: 8, // Slightly more rounded corners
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
          font: { size: 14, family: 'Inter, sans-serif', weight: '500' },
          color: '#1F2937', // Dark gray for text
          padding: 20,
          boxWidth: 20,
        },
      },
      title: {
        display: true,
        text: 'Incidents Over Last 7 Days',
        font: { size: 18, family: 'Inter, sans-serif', weight: '600' },
        color: '#1F2937',
        padding: { top: 10, bottom: 20 },
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleFont: { family: 'Inter, sans-serif', size: 12, weight: '600' },
        bodyFont: { family: 'Inter, sans-serif', size: 11 },
        padding: 10,
        cornerRadius: 6,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Number of Incidents',
          font: { size: 14, family: 'Inter, sans-serif', weight: '500' },
          color: '#1F2937',
        },
        ticks: {
          font: { family: 'Inter, sans-serif', size: 12 },
          color: '#6B7280', // Lighter gray for ticks
          stepSize: 1,
        },
        grid: {
          color: 'rgba(209, 213, 219, 0.3)', // Light grid lines
        },
      },
      x: {
        title: {
          display: true,
          text: 'Date',
          font: { size: 14, family: 'Inter, sans-serif', weight: '500' },
          color: '#1F2937',
        },
        ticks: {
          font: { family: 'Inter, sans-serif', size: 12 },
          color: '#6B7280',
        },
        grid: {
          display: false, // Remove vertical grid lines for cleaner look
        },
      },
    },
    animation: {
      duration: 1000,
      easing: 'easeOutQuart', // Smoother animation
    },
  };

  return (
    <motion.div
      className="chart-container bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg max-w-3xl mx-auto"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
        Last 7 Days Incidents
      </h3>
      {error && (
        <motion.div
          className="bg-red-50 border border-red-200 text-red-600 px-4 py-2 rounded-lg mb-4 flex items-center justify-between"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <span>{error}</span>
          <button
            onClick={fetchData}
            className="text-blue-500 hover:text-blue-700 font-medium text-sm"
          >
            Retry
          </button>
        </motion.div>
      )}
      <div className="relative h-80">
        {isLoading ? (
          <div className="animate-pulse bg-gray-200 dark:bg-gray-700 h-full w-full rounded-lg" />
        ) : incidents.every(item => item.count === 0) ? (
          <div className="flex justify-center items-center h-full text-gray-500 dark:text-gray-400 text-lg">
            No incidents in the last 7 days
          </div>
        ) : (
          <Bar data={chartData} options={chartOptions} />
        )}
      </div>
    </motion.div>
  );
};

export default BarChart;   