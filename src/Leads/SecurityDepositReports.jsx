import React, { useState, useEffect, useMemo } from 'react';
import { getSecurityDepositSummary, recordSecurityDepositPayment } from '../api';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';

const SecurityDepositReport = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [amountPaid, setAmountPaid] = useState('');
  const [toast, setToast] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Toast notification
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await getSecurityDepositSummary();
      if (response && response.success) {
        setData(response.body);
      } else {
        throw new Error(response?.body?.message || 'Failed to fetch data');
      }
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to fetch data');
      showToast(err.message || 'Failed to fetch data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Mobile detection and sidebar handling
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (isMobile) setSidebarOpen(false);
  }, [isMobile]);

  const handleSidebarToggle = () => {
    if (isMobile) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const closeSidebar = () => setSidebarOpen(false);

  // Normalize status for filtering (handles case-insensitive matching)
  const normalizeStatus = (status) => {
    if (!status) return '';
    const lowerStatus = status.toLowerCase();
    if (lowerStatus.includes('paid')) {
      if (lowerStatus.includes('partial')) return 'partial_paid';
      return 'paid';
    }
    return 'pending';
  };

  // Helper: recompute summaries from proposals for instant UI accuracy
  const computeSummaries = (proposals) => {
    const total_security_deposit = proposals.reduce(
      (sum, p) => sum + (parseFloat(p.total_deposit) || 0),
      0
    );
    const received_amount = proposals.reduce(
      (sum, p) => sum + (parseFloat(p.paid_amount) || 0),
      0
    );
    const pending_amount = proposals.reduce(
      (sum, p) => sum + (parseFloat(p.pending_amount) || 0),
      0
    );

    const status_summary = {
      paid: { count: 0, amount: 0 },
      partial_paid: { count: 0, paid: 0, pending: 0 },
      pending: { count: 0, amount: 0 },
    };

    proposals.forEach((p) => {
      const st = normalizeStatus(p.payment_status);
      const paid = parseFloat(p.paid_amount) || 0;
      const pending = parseFloat(p.pending_amount) || 0;

      if (st === 'paid') {
        status_summary.paid.count += 1;
        status_summary.paid.amount += paid;
      } else if (st === 'partial_paid') {
        status_summary.partial_paid.count += 1;
        status_summary.partial_paid.paid += paid;
        status_summary.partial_paid.pending += pending;
      } else {
        status_summary.pending.count += 1;
        status_summary.pending.amount += pending;
      }
    });

    return {
      total_summary: { total_security_deposit, received_amount, pending_amount },
      status_summary,
    };
  };

  const handleUpdatePayment = async (proposalId) => {
    if (!amountPaid || parseFloat(amountPaid) <= 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    const payNow = parseFloat(amountPaid);

    try {
      setUpdating(true);

      const response = await recordSecurityDepositPayment(proposalId, {
        amount_paid: payNow,
      });

      if (response && response.success) {
        // ✅ Update UI instantly (no refresh needed)
        setData((prev) => {
          if (!prev?.data) return prev;

          const updatedProposals = prev.data.map((p) => {
            if (p.proposal_id !== proposalId) return p;

            const oldPaid = parseFloat(p.paid_amount) || 0;
            const oldPending = parseFloat(p.pending_amount) || 0;

            const newPaid = oldPaid + payNow;
            const newPending = Math.max(0, oldPending - payNow);

            let newStatus = p.payment_status || 'Pending';
            if (newPending <= 0) newStatus = 'Paid';
            else newStatus = 'Partial Paid';

            return {
              ...p,
              paid_amount: newPaid,
              pending_amount: newPending,
              payment_status: newStatus,
            };
          });

          const summaries = computeSummaries(updatedProposals);

          return {
            ...prev,
            data: updatedProposals,
            total_summary: summaries.total_summary,
            status_summary: summaries.status_summary,
          };
        });

        // (Optional) still refetch for server-truth if you want:
        // await fetchData();

        setShowModal(false);
        setAmountPaid('');
        setSelectedProposal(null);
        showToast('Payment recorded successfully', 'success');
      } else {
        throw new Error(response?.body?.message || 'Failed to record payment');
      }
    } catch (err) {
      showToast(err.message || 'Failed to record payment', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const openModal = (proposal) => {
    setSelectedProposal(proposal);
    setAmountPaid('');
    setShowModal(true);
  };

  // Filter proposals based on selected status and search query
  const filteredProposals = useMemo(() => {
    return (
      data?.data?.filter((proposal) => {
        const statusMatch =
          filterStatus === 'all' ||
          normalizeStatus(proposal.payment_status) === filterStatus;

        const q = searchQuery.toLowerCase();
        const searchMatch =
          !searchQuery ||
          proposal.proposal_id?.toString().toLowerCase().includes(q) ||
          proposal.customer_name?.toLowerCase().includes(q) ||
          proposal.customer_id?.toString().toLowerCase().includes(q) ||
          proposal.business_centre?.toLowerCase().includes(q);

        return statusMatch && searchMatch;
      }) || []
    );
  }, [data, filterStatus, searchQuery]);

  // Get status counts for filter options
  const statusCounts = useMemo(() => {
    const counts = {
      all: data?.data?.length || 0,
      paid: 0,
      partial_paid: 0,
      pending: 0,
    };

    data?.data?.forEach((proposal) => {
      const status = normalizeStatus(proposal.payment_status);
      if (counts.hasOwnProperty(status)) counts[status]++;
    });

    return counts;
  }, [data]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-red-600">{error}</div>
      </div>
    );
  }

  if (!data || !data.total_summary) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-gray-600">No data available</div>
      </div>
    );
  }

  const { total_summary, status_summary } = data;

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-md shadow-lg ${
            toast.type === 'success'
              ? 'bg-green-100 text-green-800 border border-green-300'
              : 'bg-red-100 text-red-800 border border-red-300'
          }`}
        >
          <div className="flex items-center">
            {toast.type === 'success' ? (
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            ) : (
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Sidebar */}
      {isMobile && sidebarOpen && (
        <div onClick={closeSidebar} className="fixed inset-0 bg-black/40 z-40" />
      )}

      <Sidebar
        collapsed={!isMobile && sidebarCollapsed}
        isMobile={isMobile}
        open={isMobile ? sidebarOpen : true}
        onToggle={handleSidebarToggle}
        onClose={closeSidebar}
      />

      {/* Main Content */}
      <div
        className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{
          marginLeft: isMobile ? '0' : sidebarCollapsed ? '4rem' : '16rem',
        }}
      >
        {/* Navbar */}
        <Navbar
          onMenuClick={handleSidebarToggle}
          title="Security Deposit"
          subtitle="Summary of security deposits and payments"
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 mt-14">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4">
            {/* Header */}
            <div className="mb-4 sm:mb-6">
              <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 tracking-tight">
                Security Deposit Report
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                Overview of all security deposits and payments
              </p>
            </div>

            {/* Total Summary Cards */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:gap-4 mb-4 sm:mb-6">
              <div className="bg-white p-2 sm:p-3 lg:p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="space-y-1 sm:space-y-2">
                  <h3 className="text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                    Total Deposit
                  </h3>
                  <p className="text-base sm:text-lg lg:text-xl font-bold text-gray-900 leading-tight">
                    ₹{total_summary.total_security_deposit?.toLocaleString('en-IN') || '0'}
                  </p>
                </div>
              </div>

              <div className="bg-white p-2 sm:p-3 lg:p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="space-y-1 sm:space-y-2">
                  <h3 className="text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                    Received
                  </h3>
                  <p className="text-base sm:text-lg lg:text-xl font-bold text-green-600 leading-tight">
                    ₹{total_summary.received_amount?.toLocaleString('en-IN') || '0'}
                  </p>
                </div>
              </div>

              <div className="bg-white p-2 sm:p-3 lg:p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="space-y-1 sm:space-y-2">
                  <h3 className="text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider truncate">
                    Pending
                  </h3>
                  <p className="text-base sm:text-lg lg:text-xl font-bold text-orange-600 leading-tight">
                    ₹{total_summary.pending_amount?.toLocaleString('en-IN') || '0'}
                  </p>
                </div>
              </div>
            </div>

            {/* ✅ Status Summary Cards - NOT sticky anymore */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:gap-4 mb-4 sm:mb-6">
              <div className="bg-white p-2 sm:p-3 lg:p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="mb-1 sm:mb-2">
                  <span className="inline-flex px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-green-100 text-green-800">
                    Paid
                  </span>
                </div>
                <div className="space-y-0.5 sm:space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Count</span>
                    <span className="text-xs sm:text-sm font-bold text-gray-900">
                      {status_summary.paid?.count || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Amount</span>
                    <span className="text-xs sm:text-sm font-bold text-green-600">
                      ₹{(status_summary.paid?.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-2 sm:p-3 lg:p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="mb-1 sm:mb-2">
                  <span className="inline-flex px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-yellow-100 text-yellow-800">
                    Partial Paid
                  </span>
                </div>
                <div className="space-y-0.5 sm:space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Count</span>
                    <span className="text-xs sm:text-sm font-bold text-gray-900">
                      {status_summary.partial_paid?.count || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Paid</span>
                    <span className="text-xs sm:text-sm font-bold text-yellow-600">
                      ₹{(status_summary.partial_paid?.paid || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Pending</span>
                    <span className="text-xs sm:text-sm font-bold text-orange-600">
                      ₹{(status_summary.partial_paid?.pending || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-2 sm:p-3 lg:p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="mb-1 sm:mb-2">
                  <span className="inline-flex px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-red-100 text-red-800">
                    Pending
                  </span>
                </div>
                <div className="space-y-0.5 sm:space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Count</span>
                    <span className="text-xs sm:text-sm font-bold text-gray-900">
                      {status_summary.pending?.count || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] sm:text-xs text-gray-600">Amount</span>
                    <span className="text-xs sm:text-sm font-bold text-red-600">
                      ₹{(status_summary.pending?.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Filter and Table Section */}
            <div className="bg-white shadow-sm rounded-lg overflow-hidden border border-gray-200">
              <div className="px-3 sm:px-6 py-3 border-b border-gray-200 bg-gray-50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-gray-900">Proposals</h2>
                    <p className="text-xs text-gray-600 mt-0.5">List of all proposals with deposit details</p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    {/* Search Input */}
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                          />
                        </svg>
                      </div>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search proposals..."
                        className="pl-10 pr-3 py-2 w-full sm:w-48 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                      />
                    </div>

                    {/* Status Filter */}
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-2 bg-gray-100 rounded-md p-1">
                        <button
                          onClick={() => setFilterStatus('all')}
                          className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                            filterStatus === 'all' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          All ({statusCounts.all})
                        </button>
                        <button
                          onClick={() => setFilterStatus('paid')}
                          className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                            filterStatus === 'paid'
                              ? 'bg-green-50 text-green-700 shadow-sm'
                              : 'text-gray-600 hover:text-green-700'
                          }`}
                        >
                          Paid ({statusCounts.paid})
                        </button>
                        <button
                          onClick={() => setFilterStatus('partial_paid')}
                          className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                            filterStatus === 'partial_paid'
                              ? 'bg-yellow-50 text-yellow-700 shadow-sm'
                              : 'text-gray-600 hover:text-yellow-700'
                          }`}
                        >
                          Partial ({statusCounts.partial_paid})
                        </button>
                        <button
                          onClick={() => setFilterStatus('pending')}
                          className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                            filterStatus === 'pending'
                              ? 'bg-red-50 text-red-700 shadow-sm'
                              : 'text-gray-600 hover:text-red-700'
                          }`}
                        >
                          Pending ({statusCounts.pending})
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Active Filters Info */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-gray-500">
                    Showing {filteredProposals.length} of {data.data?.length || 0} proposals
                  </span>

                  {(filterStatus !== 'all' || searchQuery) && (
                    <div className="flex flex-wrap gap-1">
                      {filterStatus !== 'all' && (
                        <span className="inline-flex items-center px-2 py-1 text-xs bg-orange-100 text-orange-800 rounded-full">
                          Status: {filterStatus.replace('_', ' ')}
                          <button onClick={() => setFilterStatus('all')} className="ml-1 text-orange-600 hover:text-orange-800">
                            ×
                          </button>
                        </span>
                      )}
                      {searchQuery && (
                        <span className="inline-flex items-center px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded-full">
                          Search: "{searchQuery}"
                          <button onClick={() => setSearchQuery('')} className="ml-1 text-gray-600 hover:text-gray-800">
                            ×
                          </button>
                        </span>
                      )}
                      <button
                        onClick={() => {
                          setFilterStatus('all');
                          setSearchQuery('');
                        }}
                        className="text-xs text-orange-600 hover:text-orange-800"
                      >
                        Clear all
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Proposals Table */}
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 sm:px-6 py-2 text-left text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider">
                        ID
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-left text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Customer
                      </th>
                      <th className="hidden sm:table-cell px-6 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Business Centre
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-left text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Amounts
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-left text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-left text-[10px] sm:text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredProposals.length > 0 ? (
                      filteredProposals.map((proposal) => (
                        <tr key={proposal.proposal_id} className="hover:bg-gray-50">
                          <td className="px-3 sm:px-6 py-3 whitespace-nowrap">
                            <div className="text-xs sm:text-sm font-medium text-gray-900">#{proposal.proposal_id}</div>
                          </td>

                          <td className="px-3 sm:px-6 py-3">
                            <div className="text-xs sm:text-sm font-medium text-gray-900">{proposal.customer_name}</div>
                            <div className="text-[10px] sm:text-xs text-gray-500">ID: {proposal.customer_id}</div>
                          </td>

                          <td className="hidden sm:table-cell px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                            {proposal.business_centre}
                          </td>

                          <td className="px-3 sm:px-6 py-3">
                            <div className="text-xs space-y-0.5 sm:space-y-1">
                              <div className="flex justify-between">
                                <span className="text-gray-600">Total:</span>
                                <span className="font-medium text-gray-900">
                                  ₹{parseFloat(proposal.total_deposit || 0).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Paid:</span>
                                <span className="font-medium text-green-600">
                                  ₹{parseFloat(proposal.paid_amount || 0).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Pending:</span>
                                <span className="font-medium text-red-600">
                                  ₹{(proposal.pending_amount || 0).toLocaleString('en-IN')}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 sm:px-6 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold ${
                                proposal.payment_status?.toLowerCase().includes('paid')
                                  ? proposal.payment_status?.toLowerCase().includes('partial')
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {proposal.payment_status || 'Pending'}
                            </span>
                          </td>

                          <td className="px-3 sm:px-6 py-3 whitespace-nowrap text-xs sm:text-sm font-medium">
                            <button
                              onClick={() => openModal(proposal)}
                              disabled={proposal.payment_status?.toLowerCase() === 'paid'}
                              className={`inline-flex items-center px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[10px] sm:text-xs font-medium transition-colors ${
                                proposal.payment_status?.toLowerCase() === 'paid'
                                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                  : 'bg-orange-600 hover:bg-orange-700 text-white focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-orange-500'
                              }`}
                            >
                              <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                              </svg>
                              Update
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="px-6 py-8 text-center">
                          <div className="text-gray-500">
                            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                            <p className="mt-2 text-sm font-medium">No proposals found</p>
                            <p className="text-xs mt-1">
                              {searchQuery || filterStatus !== 'all'
                                ? 'Try adjusting your search or filter criteria'
                                : 'No proposals available'}
                            </p>
                            {(searchQuery || filterStatus !== 'all') && (
                              <button
                                onClick={() => {
                                  setSearchQuery('');
                                  setFilterStatus('all');
                                }}
                                className="mt-2 text-xs text-orange-600 hover:text-orange-800"
                              >
                                Clear filters
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Modal for Payment Update */}
          {showModal && selectedProposal && (
            <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
              <div className="relative top-4 sm:top-20 mx-auto p-5 border w-11/12 sm:w-96 shadow-lg rounded-md bg-white">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Record Payment</h3>
                  <button
                    onClick={() => {
                      setShowModal(false);
                      setSelectedProposal(null);
                      setAmountPaid('');
                    }}
                    className="text-gray-400 hover:text-gray-500"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Customer</label>
                      <div className="text-sm font-medium text-gray-900">{selectedProposal.customer_name}</div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Proposal ID</label>
                      <div className="text-sm font-medium text-gray-900">#{selectedProposal.proposal_id}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Total Deposit</label>
                      <div className="text-lg font-bold text-gray-900">
                        ₹{parseFloat(selectedProposal.total_deposit || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">Already Paid</label>
                      <div className="text-lg font-bold text-green-600">
                        ₹{parseFloat(selectedProposal.paid_amount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-sm font-medium text-gray-600 mb-1">Remaining</label>
                    <div className="text-lg font-bold text-red-600">
                      ₹{(selectedProposal.pending_amount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amount to Pay (₹)</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <span className="text-gray-500">₹</span>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={selectedProposal.pending_amount || 0}
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-orange-500 focus:border-orange-500"
                      placeholder="Enter amount"
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Maximum: ₹{(selectedProposal.pending_amount || 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => {
                      setShowModal(false);
                      setSelectedProposal(null);
                      setAmountPaid('');
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={() => handleUpdatePayment(selectedProposal.proposal_id)}
                    disabled={updating}
                    className="px-4 py-2 text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  >
                    {updating ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Processing...
                      </>
                    ) : (
                      'Record Payment'
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default SecurityDepositReport;
