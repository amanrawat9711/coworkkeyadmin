  import { useState, useEffect } from 'react';
  import { useNavigate } from 'react-router-dom';
  import { motion, AnimatePresence } from 'framer-motion';
  import { loginUser, sendPasswordResetOTP, verifyOTPAndResetPassword } from '../api';

  export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [forgotPassword, setForgotPassword] = useState(false);
    const [otpSent, setOtpSent] = useState(false);
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showAlert, setShowAlert] = useState(false);
    const [alertType, setAlertType] = useState('error');
    const [greeting, setGreeting] = useState('');
    const [timeOfDay, setTimeOfDay] = useState('');
    const navigate = useNavigate();

    // Set greeting based on time of day
    useEffect(() => {
      const updateGreeting = () => {
        const hour = new Date().getHours();
        let newGreeting = '';
        let newTimeOfDay = '';

        if (hour >= 5 && hour < 12) {
          newGreeting = 'Good Morning ☀️';
          newTimeOfDay = 'morning';
        } else if (hour >= 12 && hour < 17) {
          newGreeting = 'Good Afternoon 🌤️';
          newTimeOfDay = 'afternoon';
        } else if (hour >= 17 && hour < 21) {
          newGreeting = 'Good Evening 🌇';
          newTimeOfDay = 'evening';
        } else {
          newGreeting = 'Good Night 🌙';
          newTimeOfDay = 'night';
        }

        setGreeting(newGreeting);
        setTimeOfDay(newTimeOfDay);
      };

      updateGreeting();
      const interval = setInterval(updateGreeting, 60000); // Update every minute
      return () => clearInterval(interval);
    }, []);

    // Email validation regex
    const isValidEmail = (email) => {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    };

    // Check if user is already logged in
    useEffect(() => {
      const token = localStorage.getItem('token');
      const userData = localStorage.getItem('user');
      
      if (token && userData) {
        try {
          const user = JSON.parse(userData);
          if (user && user.role) {
            redirectBasedOnRole(user.role);
          }
        } catch (err) {
          console.error('Error parsing user data:', err);
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
      }
    }, [navigate]);

    const redirectBasedOnRole = (role) => {
      switch (role) {
        case 'admin':
          navigate('/dashboard', { replace: true });
          break;
        // case 'manager':
        //   navigate('/manager/dashboard', { replace: true });
        //   break;
        case 'employee':
          navigate('/userDashboard', { replace: true });
          break;
        default:
          navigate('/dashboard', { replace: true });
      }
    };

    const handleLogin = async (e) => {
      e.preventDefault();
      setLoading(true);
      setError('');
      setSuccessMessage('');
      setShowAlert(false);
      setAlertType('error');

      if (!isValidEmail(email)) {
        setError('Please enter a valid email address.');
        setShowAlert(true);
        setLoading(false);
        return;
      }

      try {
        const response = await loginUser({ email, password });
        console.log('====================================');
        console.log(response);
        console.log('====================================');
        const body = response?.body?.body || response?.body || response;

        if (!body) {
          throw new Error('No data received from server');
        }

        const token = body.token;
        const user = body.user;
        const roles = body.roles || user?.roles;

        if (!token || !user || !roles || roles.length === 0) {
          throw new Error('Invalid login response: missing token, user, or roles');
        }

        const primaryRole = Array.isArray(roles) ? roles[0] : roles;
        const userWithRole = {
          ...user,
          role: primaryRole,
          roles: roles
        };

        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(userWithRole));
        redirectBasedOnRole(primaryRole);

      } catch (err) {
        let errorMessage = 'Login failed. Please check your credentials and try again.';
        
        if (err.message?.includes('Invalid response') || err.message?.includes('missing')) {
          errorMessage = 'Server response error. Please try again or contact support.';
        } else if (err.status === 401) {
          errorMessage = 'Incorrect email or password.';
        } else if (err.status === 404) {
          errorMessage = 'Email not found.';
        } else if (err.status === 429) {
          errorMessage = 'Too many attempts. Try again later.';
        }

        setError(errorMessage);
        setShowAlert(true);
        setAlertType('error');
        setTimeout(() => setShowAlert(false), 5000);
      } finally {
        setLoading(false);
      }
    };

    const handleSendOtp = async (e) => {
      e.preventDefault();
      setLoading(true);
      setError('');
      setSuccessMessage('');
      setShowAlert(false);
      setAlertType('error');

      if (!isValidEmail(email)) {
        setError('Please enter a valid email address.');
        setShowAlert(true);
        setLoading(false);
        return;
      }

      try {
        const response = await sendPasswordResetOTP({ email });
        
        if (!response?.body?.message) {
          throw new Error('Unexpected response structure from server');
        }

        const validMessages = [
          'OTP sent successfully',
          'If the email exists, an OTP will be sent.'
        ];
        
        if (!validMessages.includes(response.body.message)) {
          throw new Error(response.body.message || 'Unexpected server response');
        }

        setOtpSent(true);
        setSuccessMessage('OTP sent to your email if it exists.');
        setShowAlert(true);
        setAlertType('success');
        setTimeout(() => setShowAlert(false), 5000);
      } catch (err) {
        let errorMessage = 'Failed to send OTP. Please check your email and try again.';
        if (err.message?.toLowerCase().includes('unauthorized')) {
          errorMessage = 'Unauthorized: Please ensure your email is registered or contact support.';
        } else if (err.status === 404) {
          errorMessage = 'Email not found. Please register or try a different email.';
        } else if (err.status === 429) {
          errorMessage = 'Too many requests. Please try again later.';
        } else if (err.message) {
          errorMessage = err.message;
        }
        setError(errorMessage);
        setShowAlert(true);
        setAlertType('error');
        setOtpSent(false);
        setTimeout(() => setShowAlert(false), 5000);
      } finally {
        setLoading(false);
      }
    };

    const handleResetPassword = async (e) => {
      e.preventDefault();
      setLoading(true);
      setError('');
      setSuccessMessage('');
      setShowAlert(false);
      setAlertType('error');

      if (!otp || otp.length < 4) {
        setError('Please enter a valid OTP.');
        setShowAlert(true);
        setLoading(false);
        return;
      }

      if (newPassword !== confirmPassword) {
        setError('Passwords do not match.');
        setShowAlert(true);
        setLoading(false);
        return;
      }

      if (newPassword.length < 8) {
        setError('Password must be at least 8 characters long.');
        setShowAlert(true);
        setLoading(false);
        return;
      }

      try {
        const response = await verifyOTPAndResetPassword({
          email,
          otp,
          new_password: newPassword,
          new_password_confirmation: confirmPassword,
        });
        
        setSuccessMessage('Password reset successfully. Please login with your new password.');
        setShowAlert(true);
        setAlertType('success');
        setTimeout(() => {
          setForgotPassword(false);
          setOtpSent(false);
          setNewPassword('');
          setConfirmPassword('');
          setOtp('');
          setError('');
          setSuccessMessage('');
          setShowAlert(false);
        }, 2000);
      } catch (err) {
        let errorMessage = 'Failed to reset password. Please check OTP and try again.';
        if (err.message?.toLowerCase().includes('unauthorized')) {
          errorMessage = 'Unauthorized: Invalid OTP or email. Please try again.';
        }
        setError(errorMessage);
        setShowAlert(true);
        setAlertType('error');
        setTimeout(() => setShowAlert(false), 5000);
      } finally {
        setLoading(false);
      }
    };

    // Get background gradient based on time of day
    const getBackgroundGradient = () => {
      switch (timeOfDay) {
        case 'morning':
          return 'from-blue-400 via-orange-200 to-yellow-100';
        case 'afternoon':
          return 'from-cyan-500 via-blue-400 to-purple-300';
        case 'evening':
          return 'from-orange-500 via-red-500 to-purple-600';
        case 'night':
          return 'from-indigo-900 via-purple-900 to-slate-900';
        default:
          return 'from-orange-500 via-red-400 to-purple-600';
      }
    };

    // Get card background based on time of day
    const getCardBackground = () => {
      switch (timeOfDay) {
        case 'morning':
          return 'bg-gradient-to-br from-white/40 to-yellow-50/30';
        case 'afternoon':
          return 'bg-gradient-to-br from-white/40 to-blue-50/30';
        case 'evening':
          return 'bg-gradient-to-br from-white/20 to-purple-50/20';
        case 'night':
          return 'bg-gradient-to-br from-white/10 to-indigo-50/10';
        default:
          return 'bg-white/20';
      }
    };

    return (
      <div className={`min-h-screen bg-gradient-to-br ${getBackgroundGradient()} flex items-center justify-center p-4 transition-all duration-1000 ease-in-out`}>
        
        {/* Animated Background Elements */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          {/* Floating Particles */}
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              className={`absolute rounded-full ${
                timeOfDay === 'night' ? 'bg-white/20' : 
                timeOfDay === 'morning' ? 'bg-yellow-400/30' :
                timeOfDay === 'afternoon' ? 'bg-blue-400/30' : 'bg-orange-400/30'
              }`}
              style={{
                width: Math.random() * 20 + 5,
                height: Math.random() * 20 + 5,
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
              animate={{
                y: [0, -30, 0],
                x: [0, Math.random() * 20 - 10, 0],
                opacity: [0.3, 0.8, 0.3],
              }}
              transition={{
                duration: Math.random() * 3 + 2,
                repeat: Infinity,
                delay: Math.random() * 2,
              }}
            />
          ))}

          {/* Animated Shapes */}
          <motion.div
            className={`absolute top-20 left-10 w-32 h-32 rounded-full ${
              timeOfDay === 'night' ? 'bg-purple-500/10' : 
              timeOfDay === 'morning' ? 'bg-orange-400/20' :
              timeOfDay === 'afternoon' ? 'bg-cyan-400/20' : 'bg-red-400/20'
            } blur-xl`}
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{ duration: 4, repeat: Infinity }}
          />
          <motion.div
            className={`absolute bottom-20 right-10 w-40 h-40 rounded-full ${
              timeOfDay === 'night' ? 'bg-blue-500/10' : 
              timeOfDay === 'morning' ? 'bg-yellow-400/20' :
              timeOfDay === 'afternoon' ? 'bg-blue-400/20' : 'bg-orange-400/20'
            } blur-xl`}
            animate={{
              scale: [1.2, 1, 1.2],
              opacity: [0.4, 0.2, 0.4],
            }}
            transition={{ duration: 5, repeat: Infinity, delay: 1 }}
          />
        </div>

        {/* Main Login Card */}
        <div className="w-full max-w-md relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, type: "spring", stiffness: 100 }}
            className={`${getCardBackground()} backdrop-blur-xl rounded-3xl border border-white/30 shadow-2xl overflow-hidden`}
          >
            
            {/* Header with Greeting */}
            <div className="p-8 pb-6 text-center">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.8, type: "spring", stiffness: 120 }}
                className={`w-20 h-20 ${
                  timeOfDay === 'night' ? 'bg-gradient-to-br from-indigo-500 to-purple-600' :
                  timeOfDay === 'morning' ? 'bg-gradient-to-br from-yellow-400 to-orange-500' :
                  timeOfDay === 'afternoon' ? 'bg-gradient-to-br from-cyan-500 to-blue-600' : 
                  'bg-gradient-to-br from-orange-500 to-red-600'
                } rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg`}
              >
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </motion.div>
              
              <motion.h2 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className={`text-2xl font-bold mb-2 ${
                  timeOfDay === 'night' ? 'text-white' : 'text-gray-800'
                }`}
              >
                {greeting}
              </motion.h2>
              
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className={`text-sm ${
                  timeOfDay === 'night' ? 'text-white/70' : 'text-gray-600'
                }`}
              >
                Welcome back! Please sign in to your account
              </motion.p>
            </div>

            {/* Login Form */}
            <div className="p-8 pt-4">
              <form onSubmit={handleLogin} className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <label className={`block text-sm font-medium mb-2 ${
                    timeOfDay === 'night' ? 'text-white/80' : 'text-gray-700'
                  }`}>
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`w-full px-4 py-3 ${
                        timeOfDay === 'night' ? 
                        'bg-white/10 border-white/20 text-white placeholder-white/50' :
                        'bg-white/60 border-gray-200 text-gray-800 placeholder-gray-500'
                      } border rounded-2xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all pr-10`}
                      placeholder="Enter your email"
                      required
                    />
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <svg className={`w-5 h-5 ${
                        timeOfDay === 'night' ? 'text-white/50' : 'text-gray-400'
                      }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                      </svg>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <label className={`block text-sm font-medium mb-2 ${
                    timeOfDay === 'night' ? 'text-white/80' : 'text-gray-700'
                  }`}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`w-full px-4 py-3 ${
                        timeOfDay === 'night' ? 
                        'bg-white/10 border-white/20 text-white placeholder-white/50' :
                        'bg-white/60 border-gray-200 text-gray-800 placeholder-gray-500'
                      } border rounded-2xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all pr-10`}
                      placeholder="Enter your password"
                      required
                    />
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <svg className={`w-5 h-5 ${
                        timeOfDay === 'night' ? 'text-white/50' : 'text-gray-400'
                      }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="flex items-center justify-between"
                >
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      className="w-4 h-4 text-orange-600 bg-white border-gray-300 rounded focus:ring-orange-500"
                    />
                    <span className={`ml-2 text-sm ${
                      timeOfDay === 'night' ? 'text-white/70' : 'text-gray-600'
                    }`}>
                      Remember me
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotPassword(true)}
                    className={`text-sm font-medium ${
                      timeOfDay === 'night' ? 
                      'text-orange-300 hover:text-orange-200' : 
                      'text-orange-600 hover:text-orange-700'
                    } transition-colors`}
                  >
                    Forgot password?
                  </button>
                </motion.div>

                <motion.button
                  type="submit"
                  disabled={loading}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 }}
                  whileHover={{ 
                    scale: 1.02,
                    boxShadow: "0 20px 40px -10px rgba(249, 115, 22, 0.3)"
                  }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-4 px-4 bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl text-white font-semibold shadow-lg hover:shadow-orange-500/30 transition-all disabled:opacity-50 relative overflow-hidden group"
                >
                  <span className="relative z-10 flex items-center justify-center">
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                        Signing In...
                      </>
                    ) : (
                      <>
                        Sign In
                        <svg className="w-5 h-5 ml-2 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                        </svg>
                      </>
                    )}
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-r from-orange-600 to-amber-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </motion.button>
              </form>

              {/* Footer */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9 }}
                className="mt-8 pt-6 border-t border-white/20"
              >
                <div className="text-center">
                  <p className={`text-sm ${
                    timeOfDay === 'night' ? 'text-white/40' : 'text-gray-500'
                  }`}>
                    Powered by <span className="font-semibold text-orange-500">Algo2bots Infotech</span>
                  </p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>

        {/* Forgot Password Modal */}
        <AnimatePresence>
          {forgotPassword && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="bg-white/95 backdrop-blur-lg rounded-3xl border border-white/30 shadow-2xl w-full max-w-md overflow-hidden"
              >
                <div className="p-6 border-b border-gray-200/50">
                  <h3 className="text-xl font-bold text-gray-800">
                    {otpSent ? 'Reset Password' : 'Forgot Password'}
                  </h3>
                </div>

                <div className="p-6">
                  {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                      <p className="text-gray-600 text-sm">
                        Enter your email address and we'll send you an OTP to reset your password.
                      </p>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                        placeholder="your@email.com"
                        required
                      />
                      
                      <div className="flex space-x-3 pt-2">
                        <motion.button
                          type="button"
                          onClick={() => setForgotPassword(false)}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all"
                        >
                          Cancel
                        </motion.button>
                        <motion.button
                          type="submit"
                          disabled={loading}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className="flex-1 px-4 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold hover:shadow-lg transition-all disabled:opacity-50"
                        >
                          {loading ? 'Sending...' : 'Send OTP'}
                        </motion.button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleResetPassword} className="space-y-4">
                      <div className="space-y-4">
                        <input
                          type="text"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                          placeholder="Enter OTP"
                          required
                        />
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                          placeholder="New Password"
                          required
                        />
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                          placeholder="Confirm Password"
                          required
                        />
                      </div>

                      <div className="flex justify-between items-center pt-2">
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          className="text-orange-600 hover:text-orange-700 text-sm font-medium transition-colors"
                          disabled={loading}
                        >
                          Resend OTP
                        </button>
                        <div className="flex space-x-3">
                          <motion.button
                            type="button"
                            onClick={() => setForgotPassword(false)}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="px-4 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all"
                          >
                            Cancel
                          </motion.button>
                          <motion.button
                            type="submit"
                            disabled={loading}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="px-4 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold hover:shadow-lg transition-all disabled:opacity-50"
                          >
                            {loading ? 'Resetting...' : 'Reset Password'}
                          </motion.button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>

                {/* Alert Messages */}
                {(error || successMessage) && showAlert && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mx-6 mb-6 p-4 rounded-xl ${
                      alertType === 'success' 
                        ? 'bg-green-500/20 border border-green-500/30 text-green-700' 
                        : 'bg-red-500/20 border border-red-500/30 text-red-700'
                    }`}
                  >
                    {successMessage || error}
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Alert Modal for Login Errors */}
        <AnimatePresence>
          {(error || successMessage) && showAlert && !forgotPassword && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white/95 backdrop-blur-lg rounded-3xl border border-white/30 shadow-2xl w-full max-w-sm p-6"
              >
                <h3 className={`text-lg font-bold mb-4 ${
                  alertType === 'success' ? 'text-green-600' : 'text-red-600'
                }`}>
                  {alertType === 'success' ? 'Success' : 'Error'}
                </h3>
                <p className="text-gray-700 mb-6">{successMessage || error}</p>
                <motion.button
                  onClick={() => setShowAlert(false)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
                >
                  OK
                </motion.button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }