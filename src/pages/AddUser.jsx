import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import {
  Paper,
  Typography,
  TextField,
  Button,
  MenuItem,
  Select,
  InputLabel,
  FormControl,
  Box,
  CircularProgress,
  Autocomplete,
  Avatar,
  Chip,
  Divider,
  Container,
} from '@mui/material';
import { PersonSearch, PersonAdd, CheckCircle } from '@mui/icons-material';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import { createUser} from '../api';

const AddUser = () => {
  const { register, handleSubmit, setValue, watch } = useForm({
    defaultValues: {
      personnel_id: '',
      username: '',
      name: '',
      email: '',
      password: '',
      role: 'user',
    },
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null); // Track selected employee
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (searchTerm.length >= 2) {
        setSearchLoading(true);
        searchEmployees(searchTerm)
          .then((response) => {
            if (response?.success) {
              setSearchResults(response.body?.employees || []);
              setError(null);
            } else {
              setError(response?.message || 'No employees found');
              setSearchResults([]);
            }
          })
          .catch((err) => {
            setError(err.message || 'Failed to search employees');
            setSearchResults([]);
          })
          .finally(() => setSearchLoading(false));
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(debounceTimer);
  }, [searchTerm]);

  const handleEmployeeSelect = (event, value) => {
    setSelectedEmployee(value); // Update selected employee
    if (value) {
      const cleanName = `${value.first_name} ${value.last_name}`;
      setValue('personnel_id', value.personnel_id, { shouldValidate: true });
      setValue('name', cleanName, { shouldValidate: true });
      setValue('email', value.email || '', { shouldValidate: true });
      setSearchTerm(cleanName); // Update search term to show selected name
    } else {
      // Clear form fields if no employee is selected
      setValue('personnel_id', '');
      setValue('name', '');
      setValue('email', '');
      setSearchTerm('');
    }
  };

  const onSubmit = async (data) => {
    setLoading(true);
    setError(null);

    try {
      const response = await createUser(data);
      if (response?.success) {
        setSuccess(true);
        Object.keys(data).forEach((key) => setValue(key, ''));
        setValue('role', 'user');
        setSearchTerm('');
        setSelectedEmployee(null); // Clear selected employee
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(response?.message || 'Failed to create user');
      }
    } catch (err) {
      setError(err.message || 'Failed to create user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex' }}>
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <Container maxWidth="md" sx={{ py: 4, mt: 8 }}>
        <Paper elevation={3} sx={{ p: 4, borderRadius: 3 }}>
          <Box display="flex" alignItems="center" mb={3}>
            <PersonAdd color="primary" sx={{ fontSize: 32, mr: 2 }} />
            <Typography variant="h5" component="h1" fontWeight="bold">
              Create New User Account
            </Typography>
          </Box>

          <Divider sx={{ mb: 4 }} />

          <form onSubmit={handleSubmit(onSubmit)}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Autocomplete
                freeSolo
                options={searchResults}
                getOptionLabel={(option) =>
                  typeof option === 'string'
                    ? option
                    : `${option.first_name} ${option.last_name} (ID: ${option.personnel_id})`
                }
                isOptionEqualToValue={(option, value) =>
                  option.personnel_id === value?.personnel_id
                }
                loading={searchLoading}
                value={selectedEmployee} // Use selectedEmployee as value
                onInputChange={(event, newValue) => setSearchTerm(newValue)}
                onChange={handleEmployeeSelect}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Search Employee"
                    placeholder="Type employee name to search"
                    InputProps={{
                      ...params.InputProps,
                      startAdornment: <PersonSearch color="action" sx={{ mr: 1 }} />,
                      endAdornment: (
                        <>
                          {searchLoading ? <CircularProgress color="inherit" size={20} /> : null}
                          {params.InputProps.endAdornment}
                        </>
                      ),
                    }}
                    fullWidth
                  />
                )}
                renderOption={(props, option) => (
                  <li {...props} key={option.personnel_id}>
                    <Box display="flex" alignItems="center">
                      <Avatar
                        sx={{
                          bgcolor: 'primary.main',
                          width: 32,
                          height: 32,
                          mr: 2,
                          fontSize: '0.875rem',
                        }}
                      >
                        {option.first_name.charAt(0)}
                        {option.last_name.charAt(0)}
                      </Avatar>
                      <Box>
                        <Typography variant="subtitle1">
                          {option.first_name} {option.last_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          ID: {option.personnel_id} | Department: {option.last_name.split('/')[0]}
                        </Typography>
                      </Box>
                    </Box>
                  </li>
                )}
                noOptionsText={
                  searchTerm.length >= 2
                    ? 'No employees found'
                    : 'Type at least 2 characters to search'
                }
              />

              <TextField
                fullWidth
                label="Personnel ID"
                {...register('personnel_id')}
                value={watch('personnel_id')} // Controlled by react-hook-form
                InputProps={{
                  readOnly: true, // Make read-only to prevent manual edits
                }}
                variant="filled"
              />

              <TextField
                fullWidth
                label="Full Name"
                {...register('name', { required: true })}
                value={watch('name')} // Controlled by react-hook-form
                InputProps={{
                  readOnly: true, // Make read-only to prevent manual edits
                }}
                variant="filled"
              />

              <TextField
                fullWidth
                label="Username"
                {...register('username', { required: true })}
                placeholder="Enter username"
              />

              <TextField
                fullWidth
                label="Email"
                type="email"
                {...register('email', { required: true })}
                placeholder="Enter email address"
              />

              <TextField
                fullWidth
                label="Password"
                type="password"
                {...register('password', { required: true })}
                placeholder="Enter password"
              />

              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select label="Role" {...register('role', { required: true })}>
                  <MenuItem value="user">Standard User</MenuItem>
                  <MenuItem value="admin">Administrator</MenuItem>
                </Select>
              </FormControl>

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 2 }}>
                {error && (
                  <Typography color="error" sx={{ alignSelf: 'center' }}>
                    {error}
                  </Typography>
                )}

                {success && (
                  <Chip
                    icon={<CheckCircle />}
                    label="User created successfully!"
                    color="success"
                    variant="outlined"
                    sx={{ alignSelf: 'center' }}
                  />
                )}

                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  disabled={loading}
                  size="large"
                  startIcon={loading ? <CircularProgress size={20} color="inherit" /> : null}
                  sx={{ minWidth: 150 }}
                >
                  {loading ? 'Creating...' : 'Create User'}
                </Button>
              </Box>
            </Box>
          </form>
        </Paper>
      </Container>
    </Box>
  );
};

export default AddUser;