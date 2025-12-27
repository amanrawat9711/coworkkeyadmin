import React, { useState, useEffect } from 'react';
import { createIncident, getAllIncidents } from '../api'; // Adjust path if needed
import Swal from 'sweetalert2';

const IncidentManager = () => {
  const [incidents, setIncidents] = useState([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    attribute: 'wifi_problem',
    severity: 'low',
  });

  const fetchIncidents = async () => {
    try {
      const response = await getAllIncidents();
      setIncidents(response.data || []);
    } catch (error) {
      console.error('Failed to fetch incidents:', error);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createIncident(form);
      Swal.fire('Success', 'Incident created successfully!', 'success');
      setForm({ title: '', description: '', attribute: 'wifi_problem', severity: 'low' });
      fetchIncidents();
    } catch (err) {
      Swal.fire('Error', 'Failed to create incident.', 'error');
      console.error(err);
    }
  };

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-4">Create Incident</h2>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 bg-gray-100 p-4 rounded">
        <input
          type="text"
          name="title"
          value={form.title}
          onChange={handleChange}
          placeholder="Title"
          required
          className="p-2 border border-gray-300 rounded"
        />
        <textarea
          name="description"
          value={form.description}
          onChange={handleChange}
          placeholder="Description"
          required
          className="p-2 border border-gray-300 rounded"
        />
        <select
          name="attribute"
          value={form.attribute}
          onChange={handleChange}
          required
          className="p-2 border border-gray-300 rounded"
        >
          <option value="wifi_problem">WiFi Problem</option>
          <option value="hardware_issue">Hardware Issue</option>
          <option value="software_issue">Software Issue</option>
          <option value="other">Other</option>
        </select>
        <select
          name="severity"
          value={form.severity}
          onChange={handleChange}
          required
          className="p-2 border border-gray-300 rounded"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          Submit
        </button>
      </form>

      <h2 className="text-xl font-bold mt-8 mb-4">All Incidents</h2>
      <ul className="space-y-3">
        {incidents.map((incident) => (
          <li key={incident.id} className="border p-3 rounded shadow-sm bg-white">
            <h3 className="font-semibold">{incident.title}</h3>
            <p>{incident.description}</p>
            <p className="text-sm text-gray-600">Attribute: {incident.attribute}</p>
            <p className="text-sm text-gray-600">Severity: {incident.severity}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default IncidentManager;
