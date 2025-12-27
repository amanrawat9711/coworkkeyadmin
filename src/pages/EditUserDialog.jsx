import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  MenuItem,
  Alert,
  CircularProgress,
  Box,
} from '@mui/material';
import { updateUser } from '../api';

const EditUserDialog = ({ open, onClose, user, onUserUpdated }) => {
  const [formData, setFormData] = useState({
    personnel_id: '',
    username: '',
    name: '',
    email: '',
    role: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  // Initialize form with user data when dialog opens
  useEffect(() => {
    if (user) {
      setFormData({
        personnel_id: user.personnel_id || '',
        username: user.username || '',
        name: user.name || '',
        email: user.email || '',
        role: user.role || '',
      });
      setErrors({});
      setApiError(null);
    }
  }, [user]);

  // Handle form field changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error for the field being edited
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError(null);
  };

  // Validate form fields
  const validateForm = () => {
    const newErrors = {};
    if (!formData.personnel_id.trim()) {
      newErrors.personnel_id = 'Personnel ID is required';
    }
    if (!formData.username.trim()) {
      newErrors.username = 'Username is required';
    }
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (!formData.role) {
      newErrors.role = 'Role is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    setApiError(null);

    try {
      const { personnel_id, ...updateData } = formData; // Exclude personnel_id from payload
      const response = await updateUser(personnel_id, updateData);
      if (response.success) {
        onUserUpdated();
        onClose();
      } else {
        setApiError(response.message || 'Failed to update user');
      }
    } catch (err) {
      setApiError('An error occurred while updating the user',err);
    } finally {
      setLoading(false);
    }
  };

  // Available roles for the dropdown
  const roles = [
    { value: 'admin', label: 'Admin' },
    { value: 'user', label: 'User' },
    // Add more roles as needed
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Edit User</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          {apiError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {apiError}
            </Alert>
          )}

          <TextField
            label="Personnel ID"
            name="personnel_id"
            value={formData.personnel_id}
            onChange={handleChange}
            error={!!errors.personnel_id}
            helperText={errors.personnel_id}
            fullWidth
            size="small"
            disabled // Personnel ID is immutable
          />

          <TextField
            label="Username"
            name="username"
            value={formData.username}
            onChange={handleChange}
            error={!!errors.username}
            helperText={errors.username}
            fullWidth
            size="small"
          />

          <TextField
            label="Name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            error={!!errors.name}
            helperText={errors.name}
            fullWidth
            size="small"
          />

          <TextField
            label="Email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            error={!!errors.email}
            helperText={errors.email}
            fullWidth
            size="small"
            type="email"
          />

          <TextField
            select
            label="Role"
            name="role"
            value={formData.role}
            onChange={handleChange}
            error={!!errors.role}
            helperText={errors.role}
            fullWidth
            size="small"
          >
            {roles.map((role) => (
              <MenuItem key={role.value} value={role.value}>
                {role.label}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={loading}
          startIcon={loading && <CircularProgress size={20} />}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EditUserDialog;