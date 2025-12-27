import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { createGroup, getAllGroups } from '../api'; // adjust path as needed
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Validation schema
const schema = yup.object().shape({
  name: yup.string().required('Group name is required'),
  description: yup.string().required('Description is required'),
});

const GroupManager = () => {
  const [groups, setGroups] = useState([]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(schema),
  });

  // Fetch groups on load
  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const response = await getAllGroups();
      if (Array.isArray(response.data)) {
        setGroups(response.data);
      }
    } catch (error) {
      toast.error('Failed to fetch groups');
    }
  };

  const onSubmit = async (formData) => {
    try {
      const response = await createGroup(formData);
      toast.success(response.message || 'Group created successfully');
      reset();
      fetchGroups();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to create group');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Create Group</h2>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 border p-4 rounded shadow">
        <div>
          <label className="block font-semibold">Name:</label>
          <input
            {...register('name')}
            className="w-full border rounded px-3 py-2"
            placeholder="Group name"
          />
          {errors.name && <p className="text-red-500">{errors.name.message}</p>}
        </div>

        <div>
          <label className="block font-semibold">Description:</label>
          <textarea
            {...register('description')}
            className="w-full border rounded px-3 py-2"
            placeholder="Group description"
          />
          {errors.description && <p className="text-red-500">{errors.description.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          {isSubmitting ? 'Creating...' : 'Create Group'}
        </button>
      </form>

      <h3 className="text-xl font-bold mt-8 mb-3">All Groups</h3>
      <div className="overflow-x-auto">
        <table className="w-full border mt-2">
          <thead>
            <tr className="bg-gray-100">
              <th className="border px-3 py-2">ID</th>
              <th className="border px-3 py-2">Name</th>
              <th className="border px-3 py-2">Description</th>
              <th className="border px-3 py-2">Status</th>
              <th className="border px-3 py-2">Users</th>
              <th className="border px-3 py-2">Created At</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.id}>
                <td className="border px-3 py-2">{group.id}</td>
                <td className="border px-3 py-2">{group.name}</td>
                <td className="border px-3 py-2">{group.description}</td>
                <td className="border px-3 py-2 capitalize">{group.status}</td>
                <td className="border px-3 py-2">{group.user_count}</td>
                <td className="border px-3 py-2">{new Date(group.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {groups.length === 0 && (
              <tr>
                <td colSpan="6" className="text-center py-4 text-gray-500">No groups found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default GroupManager;
