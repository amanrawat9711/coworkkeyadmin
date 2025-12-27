import React, { useState, useEffect } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js';
import { getEmployeeBreakReport } from '../../api';

// Register ChartJS components
ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
);

const EmployeeBreakDashboard = () => {
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [reportData, setReportData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [personnelId, setPersonnelId] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                let fromDate = startDate || new Date().toISOString().split('T')[0];
                let toDate = endDate || new Date().toISOString().split('T')[0];

                const data = await getEmployeeBreakReport(personnelId || null, fromDate, toDate);
                console.log('Raw API Response:', JSON.stringify(data, null, 2));
                setReportData(data);
            } catch (error) {
                console.error('Error fetching data:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [startDate, endDate, personnelId]);

    const barChartData = {
        labels: reportData?.days || [],
        datasets: [
            {
                label: 'Break Time (minutes)',
                data: reportData?.breakTimes || [],
                backgroundColor: 'rgba(54, 162, 235, 0.5)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1,
            },
            {
                label: 'Extra Break Time (minutes)',
                data: reportData?.extraBreakTimes || [],
                backgroundColor: 'rgba(255, 99, 132, 0.5)',
                borderColor: 'rgba(255, 99, 132, 1)',
                borderWidth: 1,
            },
        ],
    };

    const pieChartData = {
        labels: ['Break Time', 'Extra Break Time', 'Working Time'],
        datasets: [
            {
                data: reportData
                    ? [reportData.totalBreakTime || 0, reportData.totalExtraBreakTime || 0, reportData.totalWorkingTime || 0]
                    : [],
                backgroundColor: [
                    'rgba(54, 162, 235, 0.5)',
                    'rgba(255, 99, 132, 0.5)',
                    'rgba(75, 192, 192, 0.5)',
                ],
                borderColor: [
                    'rgba(54, 162, 235, 1)',
                    'rgba(255, 99, 132, 1)',
                    'rgba(75, 192, 192, 1)',
                ],
                borderWidth: 1,
            },
        ],
    };

    const chartOptions = {
        responsive: true,
        plugins: {
            legend: {
                position: 'top',
            },
            title: {
                display: true,
                text: 'Break Time Analysis',
            },
        },
        animation: {
            duration: 1000,
            easing: 'easeOutQuart'
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-3xl font-bold text-gray-800">Employee Break Time Dashboard</h1>
                    <div className="flex items-center space-x-4">
                        <label className="text-sm font-medium text-gray-700">Employee ID:</label>
                        <input
                            type="text"
                            value={personnelId}
                            onChange={(e) => setPersonnelId(e.target.value)}
                            className="px-3 py-2 border border-gray-300 rounded-md shadow SM focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            placeholder="Enter Employee ID"
                        />
                    </div>
                </div>

                <div className="bg-white rounded-lg shadow p-6 mb-8">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">Select Date Range</h2>
                    <div className="flex gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>
                    </div>
                </div>

                {reportData && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <div className="bg-white rounded-lg shadow p-6">
                            <h3 className="text-lg font-semibold text-gray-800 mb-2">Total Break Time</h3>
                            <p className="text-3xl font-bold text-blue-600">{reportData.totalBreakTime || 0} min</p>
                            <p className="text-sm text-gray-500 mt-1">Average: {reportData.avgBreakTime || 0} min/day</p>
                        </div>
                        <div className="bg-white rounded-lg shadow p-6">
                            <h3 className="text-lg font-semibold text-gray-800 mb-2">Total Extra Break Time</h3>
                            <p className="text-3xl font-bold text-red-600">{reportData.totalExtraBreakTime || 0} min</p>
                            <p className="text-sm text-gray-500 mt-1">Average: {reportData.avgExtraBreakTime || 0} min/day</p>
                        </div>
                        <div className="bg-white rounded-lg shadow p-6">
                            <h3 className="text-lg font-semibold text-gray-800 mb-2">Working Time</h3>
                            <p className="text-3xl font-bold text-green-600">{reportData.totalWorkingTime || 0} min</p>
                            <p className="text-sm text-gray-500 mt-1">Efficiency: {reportData.efficiency || 0}%</p>
                        </div>
                    </div>
                )}

                {loading ? (
                    <div className="flex justify-center items-center h-96 bg-white rounded-lg shadow">
                        <div className="animate-pulse text-gray-700">Loading data...</div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="bg-white rounded-lg shadow p-6">
                            <h2 className="text-xl font-semibold text-gray-800 mb-4">Break Time Trends</h2>
                            <div className="h-96">
                                <Bar data={barChartData} options={chartOptions} />
                            </div>
                        </div>
                        <div className="bg-white rounded-lg shadow p-6">
                            <h2 className="text-xl font-semibold text-gray-800 mb-4">Time Distribution</h2>
                            <div className="h-96">
                                <Pie data={pieChartData} options={chartOptions} />
                            </div>
                        </div>
                    </div>
                )}

                {reportData && reportData.details && (
                    <div className="bg-white rounded-lg shadow p-6 mt-8">
                        <h2 className="text-xl font-semibold text-gray-800 mb-4">Detailed Breakdown</h2>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Date
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Break Time (min)
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Extra Break (min)
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Working Time (min)
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {reportData.details.map((detail, index) => (
                                        <tr key={index}>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {detail.date}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {detail.breakTime}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {detail.extraBreakTime}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {detail.workingTime}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EmployeeBreakDashboard;