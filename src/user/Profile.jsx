import { useState, useEffect } from 'react';
import UserNavbar from './UserNavbar';
import UserSidebar from './UserSidebar';
import { updateUser, updatePassword } from '../api';

export default function Profile() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user, setUser] = useState({
    name: '',
    username: '',
    email: '',
    personnel_id: '',
    role: '',
    is_active: '',
    created_at: '',
    updated_at: '',
  });
  const [updateForm, setUpdateForm] = useState({ username: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  // Fetch user data from local storage
  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem('user'));
    if (userData) {
      setUser({
        name: userData.name || '',
        username: userData.username || '',
        email: userData.email || '',
        personnel_id: userData.personnel_id || '',
        role: userData.role || '',
        is_active: userData.is_active || '',
        created_at: userData.created_at || '',
        updated_at: userData.updated_at || '',
      });
      setUpdateForm({
        username: userData.username || '',
        email: userData.email || '',
      });
    }
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    setLoading(true);

    try {
      await updateUser(user.personnel_id, updateForm);
      setUser((prev) => ({ ...prev, ...updateForm }));
      localStorage.setItem('user', JSON.stringify({ ...user, ...updateForm }));
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    setLoading(true);

    // Client-side validation
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError('New password and confirm password do not match.');
      setLoading(false);
      return;
    }

    try {
      await updatePassword(user.personnel_id, {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
        new_password_confirmation: passwordForm.confirm_password, // Include confirmation
      });
      setPasswordSuccess('Password updated successfully.');
      setPasswordForm({
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
    } catch (err) {
      // Handle API validation errors
      if (err.response && err.response.data && err.response.data.message) {
        const apiErrors = err.response.data.message;
        if (typeof apiErrors === 'string') {
          setPasswordError(apiErrors);
        } else if (typeof apiErrors === 'object') {
          const errorMessages = Object.values(apiErrors).flat();
          setPasswordError(errorMessages.join(' '));
        }
      } else {
        setPasswordError(err.message || 'Failed to update password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cyan-50">
      <UserNavbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <UserSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />

      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} pt-20 p-6 transition-all duration-300`}>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-teal-900">My Profile</h1>
          <p className="text-teal-700 mb-4">View and update your profile details</p>

          {/* Profile Details */}
          <div className="bg-cyan-50 p-6 rounded-lg shadow mb-6">
            <h3 className="text-lg font-semibold text-teal-800 mb-4">Profile Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-teal-700">Name</label>
                <p className="mt-1 text-teal-900">{user.name}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Personnel ID</label>
                <p className="mt-1 text-teal-900">{user.personnel_id}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Username</label>
                <p className="mt-1 text-teal-900">{user.username}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Email</label>
                <p className="mt-1 text-teal-900">{user.email}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Role</label>
                <p className="mt-1 text-teal-900">{user.role}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Status</label>
                <p className="mt-1 text-teal-900">{user.is_active ? 'Active' : 'Inactive'}</p>
              </div>
              {/* <div>
                <label className="block text-sm font-medium text-teal-700">Created At</label>
                <p className="mt-1 text-teal-900">{new Date(user.created_at).toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Updated At</label>
                <p className="mt-1 text-teal-900">{new Date(user.updated_at).toLocaleString()}</p>
              </div> */}
            </div>
          </div>

          {/* Update Profile Form */}
          <div className="bg-cyan-50 p-6 rounded-lg shadow mb-6">
            <h3 className="text-lg font-semibold text-teal-800 mb-4">Update Profile</h3>
            <form onSubmit={handleUpdateProfile} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-teal-700">Username</label>
                <input
                  type="text"
                  value={updateForm.username}
                  onChange={(e) => setUpdateForm({ ...updateForm, username: e.target.value })}
                  className="mt-1 w-full border border-teal-300 rounded-md px-3 py-2 text-teal-900 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Enter username"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Email</label>
                <input
                  type="email"
                  value={updateForm.email}
                  onChange={(e) => setUpdateForm({ ...updateForm, email: e.target.value })}
                  className="mt-1 w-full border border-teal-300 rounded-md px-3 py-2 text-teal-900 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Enter email"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-md disabled:bg-teal-400 transition-colors duration-200"
                >
                  {loading ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </form>
            {profileError && (
              <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-md">
                {profileError}
              </div>
            )}
            {profileSuccess && (
              <div className="mt-4 p-3 bg-teal-50 text-teal-800 rounded-md">
                {profileSuccess}
              </div>
            )}
          </div>

          {/* Update Password Form */}
          <div className="bg-cyan-50 p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold text-teal-800 mb-4">Change Password</h3>
            <form onSubmit={handleUpdatePassword} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-teal-700">Current Password</label>
                <input
                  type="password"
                  value={passwordForm.current_password}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      current_password: e.target.value,
                    })
                  }
                  className="mt-1 w-full border border-teal-300 rounded-md px-3 py-2 text-teal-900 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Enter current password"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">New Password</label>
                <input
                  type="password"
                  value={passwordForm.new_password}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      new_password: e.target.value,
                    })
                  }
                  className="mt-1 w-full border border-teal-300 rounded-md px-3 py-2 text-teal-900 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Enter new password"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-teal-700">Confirm New Password</label>
                <input
                  type="password"
                  value={passwordForm.confirm_password}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirm_password: e.target.value,
                    })
                  }
                  className="mt-1 w-full border border-teal-300 rounded-md px-3 py-2 text-teal-900 focus:ring-teal-500 focus:border-teal-500"
                  placeholder="Confirm new password"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-md disabled:bg-teal-400 transition-colors duration-200"
                >
                  {loading ? 'Updating...' : 'Change Password'}
                </button>
              </div>
            </form>
            {passwordError && (
              <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-md">
                {passwordError}
              </div>
            )}
            {passwordSuccess && (
              <div className="mt-4 p-3 bg-teal-50 text-teal-800 rounded-md">
                {passwordSuccess}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}