import React, { useEffect } from 'react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// Define colors with gradients for 3D effect
const COLORS = [
  'url(#gradient1)', // Gradient for Checked In / Office Minutes
  'url(#gradient2)', // Gradient for Not Checked In / Break Minutes
  'url(#gradient3)', // Gradient for Extra Break Minutes
];

// CSS for 3D effect and animations
const chartAnimationStyles = `
  @keyframes pie3DFadeIn {
    from {
      opacity: 0;
      transform: scale(0.9) rotateX(20deg);
    }
    to {
      opacity: 1;
      transform: scale(1) rotateX(0deg);
    }
  }

  @keyframes pulseShadow {
    0% { box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2); }
    50% { box-shadow: 0 6px 12px rgba(0, 0, 0, 0.3); }
    100% { box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2); }
  }

  .pie-chart-container {
    perspective: 1000px;
    animation: pie3DFadeIn 1.2s ease-out forwards;
    background: linear-gradient(145deg, #f3f4f6, #e5e7eb);
    border-radius: 12px;
    padding: 10px;
  }

  .pie-segment {
    transition: transform 0.4s ease, filter 0.3s ease;
    filter: drop-shadow(2px 4px 6px rgba(0, 0, 0, 0.2));
  }

  .pie-segment:hover {
    transform: scale(1.15) translateZ(10px);
    filter: drop-shadow(4px 6px 8px rgba(0, 0, 0, 0.3));
  }

  .pie-chart-container:hover {
    animation: pulseShadow 1.5s infinite;
  }
`;

const PieCharts = ({ checkinData, checkoutData, breakStatusData, timeDistribution, onChartClick }) => {
  // Inject styles for 3D effect and animations
  useEffect(() => {
    const styleSheet = document.createElement('style');
    styleSheet.textContent = chartAnimationStyles;
    document.head.appendChild(styleSheet);
    return () => document.head.removeChild(styleSheet);
  }, []);

  const checkinChartData = [
    { name: 'Checked In', value: checkinData[0] },
    { name: 'Not Checked In', value: checkinData[1] },
  ];

  const checkoutChartData = [
    { name: 'Checked Out', value: checkoutData[0] },
    { name: 'Not Checked Out', value: checkoutData[1] },
  ];

  const breakChartData = [
    { name: 'On Break', value: breakStatusData[0] },
    { name: 'Not on Break', value: breakStatusData[1] },
  ];

  // Convert hours to minutes for time distribution
  const timeDistributionData = [
    { name: 'Office Minutes', value: (timeDistribution?.officeHours || 0) * 60 },
    { name: 'Break Minutes', value: (timeDistribution?.breakHours || 0) * 60 },
    { name: 'Extra Break Minutes', value: (timeDistribution?.extraBreakHours || 0) * 60 },
  ].filter(item => item.value > 0);

  // Custom tooltip with enhanced styling
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-semibold text-gray-800">{payload[0].name}</p>
          <p className="text-gray-600">{`${payload[0].value.toFixed(2)} ${payload[0].name.includes('Minutes') ? 'minutes' : 'count'}`}</p>
        </div>
      );
    }
    return null;
  };

  // Reusable PieChart component
  const renderPieChart = (data, title, type) => (
    <div className="pie-chart-container">
      <h3 className="text-lg font-bold text-gray-800 mb-4 text-center">{title}</h3>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <defs>
            <linearGradient id="gradient1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#309898" stopOpacity={0.8} />
              <stop offset="100%" stopColor="#1e6b6b" stopOpacity={1} />
            </linearGradient>
            <linearGradient id="gradient2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#CB0404" stopOpacity={0.8} />
              <stop offset="100%" stopColor="#8b0303" stopOpacity={1} />
            </linearGradient>
            <linearGradient id="gradient3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#27548A" stopOpacity={0.8} />
              <stop offset="100%" stopColor="#1a3760" stopOpacity={1} />
            </linearGradient>
          </defs>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={70}
            innerRadius={20} // Slight donut effect for depth
            paddingAngle={3} // Add separation between segments
            onClick={(data, index) => onChartClick(type, data.name, data)}
            label={({ name, value }) => `${name}: ${value}`}
            labelLine={true}
            animationDuration={1200}
            animationBegin={0}
            isAnimationActive={true}
          >
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={COLORS[index % COLORS.length]}
                className="pie-segment"
                cursor="pointer"
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} align="center" />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4">
      {renderPieChart(checkinChartData, 'Check-ins', 'checkin')}
      {renderPieChart(checkoutChartData, 'Check-outs', 'checkout')}
      {renderPieChart(breakChartData, 'Break Status', 'break')}
      {renderPieChart(timeDistributionData, 'Time Distribution (Minutes)', 'time_distribution')}
    </div>
  );
};

export default PieCharts;