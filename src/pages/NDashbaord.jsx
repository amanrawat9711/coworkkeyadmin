import React from 'react';

const DashboardCard = ({ title, value }) => (
  <div className="bg-white p-6 rounded-lg shadow-md w-full sm:w-1/3">
    <h3 className="text-lg font-semibold text-gray-700">{title}</h3>
    <p className="text-2xl font-bold text-blue-600 mt-2">{value}</p>
  </div>
);

function NDashbaord() {
  return (
    <div className="min-h-screen bg-gray-100 p-6 font-sans">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">Hey, Dashboard is here!</h1>
      <div className="flex flex-col sm:flex-row gap-6">
        <DashboardCard title="Users" value="1,204" />
        <DashboardCard title="Sales" value="$9,340" />
        <DashboardCard title="Visits" value="23,405" />
      </div>
    </div>
  );
}

export default NDashbaord;
