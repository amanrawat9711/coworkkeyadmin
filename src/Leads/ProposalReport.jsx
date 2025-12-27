import React, { useState, useEffect } from "react";
import { getProposalReport, sendProposal, acceptProposal, rejectProposal } from "../api";
import toast from "react-hot-toast";
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import {
  FileText,
  Send,
  CheckCircle,
  XCircle,
  IndianRupeeIcon,
  Mail,
  Calendar,
  User,
  RefreshCw,
  Search,
  Download,
  ChevronDown,
  AlertCircle,
  FileCheck,
  Clock,
  TrendingUp,
  TrendingDown,
  MoreVertical,
  Check,
  X,
  Loader2,
  FileDown,
} from "lucide-react";

const ProposalsReport = () => {
  // State
  const [reportData, setReportData] = useState(null);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedRows, setExpandedRows] = useState({});
  
  // Filter states
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [timeFilter, setTimeFilter] = useState("newest");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  
  // New state for tracking actions with cooldown
  const [actionInProgress, setActionInProgress] = useState(null);
  const [sentProposals, setSentProposals] = useState(() => {
    const saved = localStorage.getItem('sentProposalsCooldown');
    return saved ? JSON.parse(saved) : {};
  });
  const [openDropdown, setOpenDropdown] = useState(null);
  
  // State for rejection modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [rejectionMessage, setRejectionMessage] = useState("");

  // --------------------------------------------------
  // Utility functions for CSV export
  // --------------------------------------------------
  const convertToCSV = (dataArray) => {
    if (!dataArray || dataArray.length === 0) return '';
    
    const headers = Object.keys(dataArray[0]);
    const csvRows = [];
    
    // Add headers
    csvRows.push(headers.join(','));
    
    // Add rows
    for (const row of dataArray) {
      const values = headers.map(header => {
        const value = row[header];
        // Handle special characters and wrap in quotes if contains comma
        const escaped = ('' + value).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }
    
    return csvRows.join('\n');
  };

  const downloadCSV = (csvContent, filename) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToCSV = () => {
    if (!filteredData.length) {
      toast.error("No data available to export");
      return;
    }

    const csvData = convertToCSV(filteredData);
    
    if (!csvData) {
      toast.error("Failed to generate CSV data");
      return;
    }
    
    const filename = `proposals-report-${new Date().toISOString().split('T')[0]}.csv`;
    downloadCSV(csvData, filename);
    toast.success("CSV exported successfully!");
  };

  // --------------------------------------------------
  // Mobile detection and sidebar handling
  // --------------------------------------------------
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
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

  // --------------------------------------------------
  // Effect to save sent proposals to localStorage
  // --------------------------------------------------
  useEffect(() => {
    localStorage.setItem('sentProposalsCooldown', JSON.stringify(sentProposals));
  }, [sentProposals]);

  // --------------------------------------------------
  // Check and clean expired cooldowns periodically
  // --------------------------------------------------
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const updatedSentProposals = { ...sentProposals };
      let changed = false;

      Object.keys(updatedSentProposals).forEach(proposalId => {
        if (now - updatedSentProposals[proposalId] > 3600000) {
          delete updatedSentProposals[proposalId];
          changed = true;
        }
      });

      if (changed) {
        setSentProposals(updatedSentProposals);
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [sentProposals]);

  // --------------------------------------------------
  // Check if a proposal can be sent (not in cooldown)
  // --------------------------------------------------
  const canSendProposal = (proposalId) => {
    if (!sentProposals[proposalId]) return true;
    
    const now = Date.now();
    const sentTime = sentProposals[proposalId];
    const oneHour = 3600000;
    
    return now - sentTime > oneHour;
  };

  // --------------------------------------------------
  // Get remaining cooldown time for a proposal
  // --------------------------------------------------
  const getRemainingCooldownTime = (proposalId) => {
    if (!sentProposals[proposalId]) return 0;
    
    const now = Date.now();
    const sentTime = sentProposals[proposalId];
    const oneHour = 3600000;
    const remaining = oneHour - (now - sentTime);
    
    return Math.max(0, remaining);
  };

  // --------------------------------------------------
  // Format cooldown time to readable format
  // --------------------------------------------------
  const formatCooldownTime = (milliseconds) => {
    const minutes = Math.floor(milliseconds / 60000);
    const seconds = Math.floor((milliseconds % 60000) / 1000);
    
    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  };

  // --------------------------------------------------
  // Toggle dropdown
  // --------------------------------------------------
  const toggleDropdown = (proposalId) => {
    setOpenDropdown(openDropdown === proposalId ? null : proposalId);
  };

  // --------------------------------------------------
  // Function to send a proposal
  // --------------------------------------------------
  const handleSendProposal = async (proposalId) => {
    if (!canSendProposal(proposalId)) {
      const remaining = getRemainingCooldownTime(proposalId);
      toast.error(`Please wait ${formatCooldownTime(remaining)} before sending again`);
      setOpenDropdown(null);
      return;
    }

    setActionInProgress({ proposalId, action: 'send' });
    setOpenDropdown(null);

    try {
      const response = await sendProposal(proposalId);
      
      if (response?.success) {
        setSentProposals(prev => ({
          ...prev,
          [proposalId]: Date.now()
        }));
        
        // Update local state immediately
        updateProposalStatus(proposalId, 'sent');
        toast.success("Proposal sent successfully!");
      } else {
        toast.error(response?.message || "Failed to send proposal");
      }
    } catch (error) {
      console.error("Error sending proposal:", error);
      toast.error("Failed to send proposal. Please try again.");
    } finally {
      setActionInProgress(null);
    }
  };

  // --------------------------------------------------
  // Function to accept a proposal
  // --------------------------------------------------
  const handleAcceptProposal = async (proposalId) => {
    setActionInProgress({ proposalId, action: 'accept' });
    setOpenDropdown(null);

    try {
      const response = await acceptProposal(proposalId);
      
      if (response?.success) {
        // Update local state immediately
        updateProposalStatus(proposalId, 'accepted');
        toast.success("Proposal accepted successfully!");
      } else {
        toast.error(response?.message || "Failed to accept proposal");
      }
    } catch (error) {
      console.error("Error accepting proposal:", error);
      toast.error("Failed to accept proposal. Please try again.");
    } finally {
      setActionInProgress(null);
    }
  };

  // --------------------------------------------------
  // Function to reject a proposal (with modal)
  // --------------------------------------------------
  const openRejectModal = (proposalId) => {
    setSelectedProposal(proposalId);
    setRejectionMessage("");
    setRejectModalOpen(true);
    setOpenDropdown(null);
  };

  const handleRejectProposal = async () => {
    if (!selectedProposal) return;
    
    if (!rejectionMessage.trim()) {
      toast.error("Please enter a rejection reason");
      return;
    }

    setActionInProgress({ proposalId: selectedProposal, action: 'reject' });

    try {
      const response = await rejectProposal(selectedProposal, { 
        rejection_message: rejectionMessage.trim() 
      });
      
      if (response?.success) {
        // Update local state immediately
        updateProposalStatus(selectedProposal, 'rejected', rejectionMessage);
        toast.success("Proposal rejected successfully!");
        setRejectModalOpen(false);
        setSelectedProposal(null);
        setRejectionMessage("");
      } else {
        toast.error(response?.message || "Failed to reject proposal");
      }
    } catch (error) {
      console.error("Error rejecting proposal:", error);
      
      // More detailed error handling
      if (error.response?.status === 422) {
        const errorData = error.response.data;
        if (errorData?.errors?.rejection_message) {
          toast.error(`Rejection failed: ${errorData.errors.rejection_message[0]}`);
        } else if (errorData?.message) {
          toast.error(errorData.message);
        } else {
          toast.error("Validation error: Rejection message is required");
        }
      } else if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error(error.message || "Failed to reject proposal. Please try again.");
      }
    } finally {
      setActionInProgress(null);
    }
  };

  // --------------------------------------------------
  // Update proposal status in local state
  // --------------------------------------------------
  const updateProposalStatus = (proposalId, newStatus, rejectionMsg = null) => {
    if (!reportData?.data) return;

    const now = new Date().toLocaleString();
    
    // Update reportData
    const updatedData = reportData.data.map(item => {
      if (item.proposal_id === proposalId) {
        const updatedItem = { ...item, status: newStatus };
        
        // Update timestamps based on status change
        if (newStatus === 'sent') {
          updatedItem.sent_at = now;
        } else if (newStatus === 'accepted') {
          updatedItem.accepted_at = now;
          updatedItem.rejected_at = "-";
          updatedItem.rejection_message = "-";
        } else if (newStatus === 'rejected') {
          updatedItem.rejected_at = now;
          updatedItem.accepted_at = "-";
          if (rejectionMsg) {
            updatedItem.rejection_message = rejectionMsg;
          }
        }
        
        return updatedItem;
      }
      return item;
    });

    // Update report summary
    const summary = calculateUpdatedSummary(updatedData, reportData.summary, proposalId);
    
    setReportData({
      ...reportData,
      data: updatedData,
      summary
    });

    // Apply filters to the updated data
    applyFiltersToData(updatedData);
  };

  // --------------------------------------------------
  // Calculate updated summary
  // --------------------------------------------------
  const calculateUpdatedSummary = (data, oldSummary) => {
    // Recalculate counts from scratch to ensure accuracy
    const total = data.length;
    const draft = data.filter(item => item.status?.toLowerCase() === 'draft').length;
    const sent = data.filter(item => item.status?.toLowerCase() === 'sent').length;
    const accepted = data.filter(item => item.status?.toLowerCase() === 'accepted').length;
    const rejected = data.filter(item => item.status?.toLowerCase() === 'rejected').length;
    const invoiced = data.filter(item => item.status?.toLowerCase() === 'invoiced').length;
    
    return {
      total,
      draft,
      sent,
      accepted,
      rejected,
      invoiced: invoiced || oldSummary?.invoiced || 0
    };
  };

  // --------------------------------------------------
  // Apply filters to data
  // --------------------------------------------------
  const applyFiltersToData = (data) => {
    let filtered = [...data];

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(item => 
        item.status?.toLowerCase() === statusFilter.toLowerCase()
      );
    }

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.customer_name?.toLowerCase().includes(term) ||
        item.contact_email?.toLowerCase().includes(term) ||
        item.space_name?.toLowerCase().includes(term) ||
        item.status?.toLowerCase().includes(term) ||
        item.proposal_id?.toString().includes(term)
      );
    }

    // Apply time filter
    filtered = sortDataByTime(filtered, timeFilter);
    setFilteredData(filtered);
  };

  // --------------------------------------------------
  // Determine available actions based on proposal status
  // --------------------------------------------------
  const getAvailableActions = (proposal) => {
    const status = proposal?.status?.toLowerCase() || '';
    const actions = [];

    // Send Proposal - only for draft status
    if (status === 'draft') {
      actions.push({
        label: 'Send Proposal',
        icon: <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />,
        action: () => handleSendProposal(proposal.proposal_id),
        disabled: !canSendProposal(proposal.proposal_id),
        disabledMessage: `Please wait ${formatCooldownTime(getRemainingCooldownTime(proposal.proposal_id))} before sending again`
      });
    }

    // Accept Proposal - only for sent status
    if (status === 'sent') {
      actions.push({
        label: 'Accept',
        icon: <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />,
        action: () => handleAcceptProposal(proposal.proposal_id),
        disabled: false
      });
    }

    // Reject Proposal - only for sent status
    if (status === 'sent') {
      actions.push({
        label: 'Reject',
        icon: <X className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />,
        action: () => openRejectModal(proposal.proposal_id),
        disabled: false
      });
    }

    return actions;
  };

  // --------------------------------------------------
  // Fetch report data
  // --------------------------------------------------
  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await getProposalReport();

      if (res?.success && res?.body) {
        setReportData(res.body);
        const sortedData = sortDataByTime(res.body.data || [], timeFilter);
        setFilteredData(sortedData);
      } else {
        toast.error("Failed to load proposal report");
      }
    } catch (err) {
      console.error("Error fetching proposal report:", err);
      toast.error("Failed to load proposal report");
      setReportData(null);
      setFilteredData([]);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchReport();
  }, []);

  // --------------------------------------------------
  // Helper function to sort data by time
  // --------------------------------------------------
  const sortDataByTime = (data, sortOrder) => {
    if (!data || !Array.isArray(data)) return [];
    
    const sortedData = [...data];
    
    return sortedData.sort((a, b) => {
      const getDate = (item) => {
        const dates = [
          item.sent_at !== "-" ? new Date(item.sent_at) : null,
          item.accepted_at !== "-" ? new Date(item.accepted_at) : null,
          item.rejected_at !== "-" ? new Date(item.rejected_at) : null
        ].filter(date => date instanceof Date && !isNaN(date));
        
        return dates.length > 0 ? dates[0] : new Date(0);
      };
      
      const dateA = getDate(a);
      const dateB = getDate(b);
      
      if (sortOrder === "newest") {
        return dateB - dateA;
      } else {
        return dateA - dateB;
      }
    });
  };

  // --------------------------------------------------
  // Filter data when filters change
  // --------------------------------------------------
  useEffect(() => {
    if (!reportData?.data) return;
    applyFiltersToData(reportData.data);
  }, [reportData, statusFilter, searchTerm, timeFilter]);

  // --------------------------------------------------
  // Helper functions
  // --------------------------------------------------
  const getStatusColor = (status) => {
    const statusLower = status?.toLowerCase() || '';
    switch (statusLower) {
      case 'draft':
        return 'bg-yellow-50 text-yellow-800 border border-yellow-200';
      case 'sent':
        return 'bg-blue-50 text-blue-800 border border-blue-200';
      case 'accepted':
        return 'bg-green-50 text-green-800 border border-green-200';
      case 'rejected':
        return 'bg-red-50 text-red-800 border border-red-200';
      case 'invoiced':
        return 'bg-purple-50 text-purple-800 border border-purple-200';
      default:
        return 'bg-gray-50 text-gray-800 border border-gray-200';
    }
  };

  const getRowBgColor = (status) => {
    const statusLower = status?.toLowerCase() || '';
    switch (statusLower) {
      case 'accepted':
        return 'bg-green-50';
      case 'draft':
        return 'bg-yellow-50';
      case 'rejected':
        return 'bg-red-50';
      default:
        return '';
    }
  };

  const getStatusIcon = (status) => {
    const statusLower = status?.toLowerCase() || '';
    switch (statusLower) {
      case 'draft':
        return <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
      case 'sent':
        return <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
      case 'accepted':
        return <CheckCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
      case 'rejected':
        return <XCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
      case 'invoiced':
        return <FileCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
      default:
        return <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />;
    }
  };

  const formatCurrency = (amount) => {
    if (!amount || amount === "-") return "₹0";
    return `₹${parseFloat(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };

  const toggleRowExpansion = (proposalId) => {
    setExpandedRows(prev => ({
      ...prev,
      [proposalId]: !prev[proposalId]
    }));
  };

  // --------------------------------------------------
  // Render Rejection Modal
  // --------------------------------------------------
  const renderRejectionModal = () => {
    if (!rejectModalOpen) return null;

    const isRejecting = actionInProgress?.action === 'reject';
    const selectedProposalData = reportData?.data?.find(p => p.proposal_id === selectedProposal);

    return (
      <div className="fixed inset-0 z-50 overflow-y-auto">
        <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:p-0">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
            onClick={() => {
              if (!isRejecting) {
                setRejectModalOpen(false);
                setSelectedProposal(null);
                setRejectionMessage("");
              }
            }}
          />
          
          {/* Modal */}
          <div className="relative inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
            <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
              <div className="sm:flex sm:items-start">
                <div className="mx-auto flex-shrink-0 flex items-center justify-center h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-red-100 sm:mx-0">
                  <XCircle className="h-5 w-5 sm:h-6 sm:w-6 text-red-600" />
                </div>
                <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                  <h3 className="text-base sm:text-lg leading-6 font-medium text-gray-900">
                    Reject Proposal
                  </h3>
                  {selectedProposalData && (
                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                      Proposal #{selectedProposalData.proposal_id} - {selectedProposalData.customer_name}
                    </p>
                  )}
                  <div className="mt-3 sm:mt-4">
                    <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                      Rejection Reason *
                    </label>
                    <textarea
                      value={rejectionMessage}
                      onChange={(e) => setRejectionMessage(e.target.value)}
                      placeholder="Please provide a reason for rejecting this proposal..."
                      className="w-full px-3 py-2 text-sm sm:text-base border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-orange-500 focus:border-orange-500"
                      rows={3}
                      disabled={isRejecting}
                    />
                    <p className="mt-1 text-xs sm:text-sm text-gray-500">
                      This message will be sent to the customer.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
              <button
                type="button"
                onClick={handleRejectProposal}
                disabled={!rejectionMessage.trim() || isRejecting}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:bg-red-300 disabled:cursor-not-allowed sm:ml-3 sm:w-auto"
              >
                {isRejecting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  'Reject Proposal'
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isRejecting) {
                    setRejectModalOpen(false);
                    setSelectedProposal(null);
                    setRejectionMessage("");
                  }
                }}
                disabled={isRejecting}
                className="mt-2 sm:mt-0 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:bg-gray-100 disabled:cursor-not-allowed sm:ml-3 sm:w-auto"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // --------------------------------------------------
  // Render Actions Dropdown
  // --------------------------------------------------
  const renderActionsDropdown = (item) => {
    const availableActions = getAvailableActions(item);
    
    if (availableActions.length === 0) {
      return null;
    }

    const isDropdownOpen = openDropdown === item.proposal_id;
    const isActionInProgress = actionInProgress?.proposalId === item.proposal_id;

    return (
      <div className="relative">
        <button
          onClick={() => toggleDropdown(item.proposal_id)}
          disabled={isActionInProgress}
          className="p-1.5 sm:p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          {isActionInProgress ? (
            <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 animate-spin" />
          ) : (
            <MoreVertical className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
          )}
        </button>

        {isDropdownOpen && !isActionInProgress && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-40"
              onClick={() => setOpenDropdown(null)}
            />
            
            {/* Dropdown Menu */}
            <div className="absolute right-0 mt-1 w-48 sm:w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
              <div className="py-1">
                {availableActions.map((action, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      if (!action.disabled) {
                        action.action();
                      }
                    }}
                    disabled={action.disabled}
                    className={`
                      w-full px-3 sm:px-4 py-2.5 text-left flex items-center text-xs sm:text-sm
                      ${action.disabled 
                        ? 'text-gray-400 cursor-not-allowed' 
                        : 'text-gray-700 hover:bg-gray-50'
                      }
                      ${index !== 0 ? 'border-t border-gray-100' : ''}
                    `}
                    title={action.disabled ? action.disabledMessage : ''}
                  >
                    <span className="flex items-center flex-1">
                      {action.icon}
                      <span className="truncate">{action.label}</span>
                    </span>
                    {action.disabled && action.disabledMessage && (
                      <span className="ml-1.5 text-xs text-gray-500 whitespace-nowrap">
                        {formatCooldownTime(getRemainingCooldownTime(item.proposal_id))}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  // --------------------------------------------------
  // Render Summary Cards
  // --------------------------------------------------
  const renderSummaryCards = () => {
    if (!reportData?.summary) return null;

    const summary = reportData.summary;
    const cards = [
      {
        title: "Total Proposals",
        value: summary.total || 0,
        color: "border-orange-500",
        bgColor: "bg-orange-50",
        textColor: "text-orange-700",
        icon: <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
      },
      {
        title: "Draft",
        value: summary.draft || 0,
        color: "border-yellow-400",
        bgColor: "bg-yellow-50",
        textColor: "text-yellow-700",
        icon: <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
      },
      {
        title: "Sent",
        value: summary.sent || 0,
        color: "border-blue-400",
        bgColor: "bg-blue-50",
        textColor: "text-blue-700",
        icon: <Send className="w-4 h-4 sm:w-5 sm:h-5" />
      },
      {
        title: "Accepted",
        value: summary.accepted || 0,
        color: "border-green-400",
        bgColor: "bg-green-50",
        textColor: "text-green-700",
        icon: <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5" />
      },
      {
        title: "Rejected",
        value: summary.rejected || 0,
        color: "border-red-400",
        bgColor: "bg-red-50",
        textColor: "text-red-700",
        icon: <XCircle className="w-4 h-4 sm:w-5 sm:h-5" />
      }
    ];

    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3 mb-4 sm:mb-6">
        {cards.map((card, index) => (
          <div 
            key={index}
            className={`${card.bgColor} rounded-lg shadow-sm p-3 sm:p-4 border-l-4 ${card.color} transition-all hover:shadow-md`}
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-medium text-gray-600">{card.title}</h3>
              <span className={card.textColor}>{card.icon}</span>
            </div>
            <p className={`text-lg sm:text-xl font-bold ${card.textColor}`}>{card.value}</p>
          </div>
        ))}
      </div>
    );
  };

  // --------------------------------------------------
  // Render Table Row
  // --------------------------------------------------
  const renderTableRow = (item) => {
    if (!item) return null;
    
    const isExpanded = expandedRows[item.proposal_id];
    const currentIsMobile = window.innerWidth < 768;
    const rowBgColor = getRowBgColor(item.status);

    return (
      <React.Fragment key={item.proposal_id}>
        {/* Main Row */}
        <tr className={`border-b border-gray-200 hover:opacity-90 transition-all duration-150 ${rowBgColor} ${isExpanded ? 'opacity-90' : ''}`}>
          {/* Proposal ID */}
          <td className="py-2.5 sm:py-3 px-3 sm:px-4">
            <div className="flex items-center">
              <span className="font-semibold text-gray-800 text-sm sm:text-base">#{item.proposal_id}</span>
              {currentIsMobile && (
                <button 
                  onClick={() => toggleRowExpansion(item.proposal_id)}
                  className="ml-1.5 p-1 hover:bg-white/50 rounded"
                >
                  <ChevronDown className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>
          </td>

          {/* Customer Name */}
          <td className="py-2.5 sm:py-3 px-3 sm:px-4 hidden md:table-cell">
            <div className="flex items-center">
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 text-gray-400" />
              <span className="font-medium text-gray-700 truncate text-sm sm:text-base">{item.customer_name || "N/A"}</span>
            </div>
          </td>

          {/* Email */}
          <td className="py-2.5 sm:py-3 px-3 sm:px-4 hidden lg:table-cell">
            <div className="flex items-center">
              <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 text-gray-400" />
              <span className="text-gray-600 text-xs sm:text-sm truncate">{item.contact_email || "N/A"}</span>
            </div>
          </td>

          {/* Space Name */}
          <td className="py-2.5 sm:py-3 px-3 sm:px-4">
            <div className="flex items-center">
              <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2 text-gray-400" />
              <span className="text-gray-700 truncate max-w-[150px] sm:max-w-[200px] text-sm sm:text-base">{item.space_name || "N/A"}</span>
            </div>
          </td>

          {/* Pricing - Desktop View */}
          <td className="py-2.5 sm:py-3 px-3 sm:px-4 hidden lg:table-cell">
            <div className="space-y-1">
              <div className="flex items-center text-xs sm:text-sm">
                <span className="text-gray-500">Original:</span>
                <span className="ml-1.5 sm:ml-2 font-medium text-gray-700">{formatCurrency(item.original_price)}</span>
              </div>
              <div className="flex items-center text-xs sm:text-sm">
                <IndianRupeeIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 mr-1 text-orange-500" />
                <span className="text-gray-500">Negotiated:</span>
                <span className="ml-1.5 sm:ml-2 font-bold text-orange-600">{formatCurrency(item.negotiated_price)}</span>
              </div>
            </div>
          </td>

          {/* Status & Actions */}
          <td className="py-2.5 sm:py-3 px-3 sm:px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                {getStatusIcon(item.status)}
                <span className={`ml-1.5 sm:ml-2 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                  {item.status || "N/A"}
                </span>
              </div>
              
              <div className="flex items-center gap-1.5 sm:gap-2">
                {renderActionsDropdown(item)}
                {!currentIsMobile && (
                  <button 
                    onClick={() => toggleRowExpansion(item.proposal_id)}
                    className="p-1 hover:bg-white/50 rounded"
                  >
                    <ChevronDown className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>
            </div>
          </td>
        </tr>

        {/* Expanded Row Details */}
        {isExpanded && (
          <tr className={`${rowBgColor} border-b border-gray-200`}>
            <td colSpan={currentIsMobile ? 3 : 6} className="p-3 sm:p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {/* Customer Details */}
                <div className="space-y-1.5 sm:space-y-2">
                  <h4 className="font-medium text-gray-700 flex items-center text-sm sm:text-base">
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                    Customer Details
                  </h4>
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div><span className="text-gray-500">Name:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.customer_name || "N/A"}</span></div>
                    <div><span className="text-gray-500">Email:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.contact_email || "N/A"}</span></div>
                    <div><span className="text-gray-500">Lead ID:</span> <span className="font-medium ml-1.5 sm:ml-2">#{item.lead_id || "N/A"}</span></div>
                  </div>
                </div>

                {/* Pricing Details */}
                <div className="space-y-1.5 sm:space-y-2">
                  <h4 className="font-medium text-gray-700 flex items-center text-sm sm:text-base">
                    <IndianRupeeIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                    Pricing Details
                  </h4>
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div><span className="text-gray-500">Original Price:</span> <span className="font-medium ml-1.5 sm:ml-2">{formatCurrency(item.original_price)}</span></div>
                    <div><span className="text-gray-500">Negotiated Price:</span> <span className="font-bold text-orange-600 ml-1.5 sm:ml-2">{formatCurrency(item.negotiated_price)}</span></div>
                    <div><span className="text-gray-500">Space Package:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.space_name || "N/A"}</span></div>
                  </div>
                </div>

                {/* Timeline & Actions */}
                <div className="space-y-3 sm:space-y-4">
                  {/* Timeline Details */}
                  <div className="space-y-1.5 sm:space-y-2">
                    <h4 className="font-medium text-gray-700 flex items-center text-sm sm:text-base">
                      <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                      Timeline
                    </h4>
                    <div className="space-y-1 text-xs sm:text-sm">
                      <div><span className="text-gray-500">Sent:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.sent_at || "-"}</span></div>
                      <div><span className="text-gray-500">Accepted:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.accepted_at || "-"}</span></div>
                      <div><span className="text-gray-500">Rejected:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.rejected_at || "-"}</span></div>
                      {item.rejection_message && item.rejection_message !== "-" && (
                        <div><span className="text-gray-500">Rejection Reason:</span> <span className="font-medium text-red-600 ml-1.5 sm:ml-2 text-xs sm:text-sm">{item.rejection_message}</span></div>
                      )}
                    </div>
                  </div>

                  {/* Actions for expanded view */}
                  <div className="pt-1.5 sm:pt-2">
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {getAvailableActions(item).map((action, index) => (
                        <button
                          key={index}
                          onClick={() => {
                            if (!action.disabled) {
                              action.action();
                            }
                          }}
                          disabled={action.disabled || actionInProgress?.proposalId === item.proposal_id}
                          className={`
                            flex items-center px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium
                            ${action.disabled || actionInProgress?.proposalId === item.proposal_id
                              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                              : 'bg-orange-600 hover:bg-orange-700 text-white shadow-sm hover:shadow'
                            }
                            transition-all duration-200
                          `}
                          title={action.disabled ? action.disabledMessage : ''}
                        >
                          {actionInProgress?.proposalId === item.proposal_id && 
                           actionInProgress?.action === action.label.toLowerCase().split(' ')[0] ? (
                            <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2 animate-spin" />
                          ) : (
                            action.icon
                          )}
                          <span className="whitespace-nowrap">{action.label}</span>
                          {action.disabled && action.disabledMessage && (
                            <span className="ml-1 text-xs">
                              ({formatCooldownTime(getRemainingCooldownTime(item.proposal_id))})
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        )}
      </React.Fragment>
    );
  };

  // --------------------------------------------------
  // Render Mobile Card View
  // --------------------------------------------------
  const renderMobileCard = (item) => {
    if (!item) return null;
    
    const isExpanded = expandedRows[item.proposal_id];
    const cardBgColor = getRowBgColor(item.status);
    const availableActions = getAvailableActions(item);

    return (
      <div 
        key={item.proposal_id} 
        className={`${cardBgColor} rounded-lg shadow-sm border border-gray-200 mb-2 sm:mb-3 overflow-hidden transition-all hover:shadow-md`}
      >
        {/* Card Header */}
        <div className="p-3 sm:p-4 border-b border-gray-200">
          <div className="flex justify-between items-start mb-2">
            <div>
              <h3 className="font-bold text-gray-800 text-sm sm:text-base">Proposal #{item.proposal_id}</h3>
              <p className="text-xs sm:text-sm text-gray-600">{item.customer_name || "N/A"}</p>
            </div>
            <div className="flex items-center">
              <span className={`px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                {item.status || "N/A"}
              </span>
              <button 
                onClick={() => toggleRowExpansion(item.proposal_id)}
                className="ml-1.5 p-1 hover:bg-white/50 rounded"
              >
                <ChevronDown className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>
          
          <div className="flex items-center text-xs sm:text-sm text-gray-600">
            <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
            <span className="truncate">{item.contact_email || "N/A"}</span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-3 sm:p-4">
          <div className="mb-3">
            <div className="flex items-center text-xs sm:text-sm text-gray-700 mb-1">
              <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
              <span className="font-medium">Space Package</span>
            </div>
            <p className="text-xs sm:text-sm text-gray-600">{item.space_name || "N/A"}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-3 sm:mb-4">
            <div>
              <p className="text-xs text-gray-500 mb-0.5 sm:mb-1">Original Price</p>
              <p className="font-medium text-gray-700 text-sm sm:text-base">{formatCurrency(item.original_price)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-0.5 sm:mb-1">Negotiated Price</p>
              <p className="font-bold text-orange-600 text-sm sm:text-base">{formatCurrency(item.negotiated_price)}</p>
            </div>
          </div>

          {/* Actions for mobile */}
          {availableActions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-4">
              {availableActions.map((action, index) => (
                <button
                  key={index}
                  onClick={() => {
                    if (!action.disabled) {
                      action.action();
                    }
                  }}
                  disabled={action.disabled || actionInProgress?.proposalId === item.proposal_id}
                  className={`
                    flex-1 min-w-[calc(50%-0.375rem)] sm:min-w-0 flex items-center justify-center px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium
                    ${action.disabled || actionInProgress?.proposalId === item.proposal_id
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-orange-600 hover:bg-orange-700 text-white shadow-sm hover:shadow'
                    }
                    transition-all duration-200
                  `}
                  title={action.disabled ? action.disabledMessage : ''}
                >
                  {actionInProgress?.proposalId === item.proposal_id && 
                   actionInProgress?.action === action.label.toLowerCase().split(' ')[0] ? (
                    <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2 animate-spin" />
                  ) : (
                    action.icon
                  )}
                  <span className="truncate">{action.label}</span>
                  {action.disabled && action.disabledMessage && (
                    <span className="ml-0.5 sm:ml-1 text-xs">
                      ({formatCooldownTime(getRemainingCooldownTime(item.proposal_id))})
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Expanded Details */}
        {isExpanded && (
          <div className="border-t border-gray-200 p-3 sm:p-4 bg-white/50">
            <div className="space-y-3 sm:space-y-4">
              <div>
                <h4 className="font-medium text-gray-700 mb-1.5 sm:mb-2 flex items-center text-sm sm:text-base">
                  <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                  Timeline
                </h4>
                <div className="space-y-1 text-xs sm:text-sm">
                  <div><span className="text-gray-500">Sent:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.sent_at || "-"}</span></div>
                  <div><span className="text-gray-500">Accepted:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.accepted_at || "-"}</span></div>
                  <div><span className="text-gray-500">Rejected:</span> <span className="font-medium ml-1.5 sm:ml-2">{item.rejected_at || "-"}</span></div>
                  {item.rejection_message && item.rejection_message !== "-" && (
                    <div><span className="text-gray-500">Rejection Reason:</span> <span className="font-medium text-red-600 ml-1.5 sm:ml-2 text-xs sm:text-sm">{item.rejection_message}</span></div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // --------------------------------------------------
  // Main Render
  // --------------------------------------------------
  return (
    <div className="flex h-screen bg-gray-50">
      {/* Rejection Modal */}
      {renderRejectionModal()}
      
      {/* Sidebar */}
      {isMobile && sidebarOpen && (
        <div
          onClick={closeSidebar}
          className="fixed inset-0 bg-black/40 z-40"
        />
      )}

      <Sidebar
        collapsed={!isMobile && sidebarCollapsed}
        isMobile={isMobile}
        open={isMobile ? sidebarOpen : true}
        onToggle={handleSidebarToggle}
        onClose={closeSidebar}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{ 
          marginLeft: isMobile ? '0' : (sidebarCollapsed ? '4rem' : '16rem') 
        }}
      >
        {/* Navbar */}
        <Navbar 
          onMenuClick={handleSidebarToggle}
          title="Proposal Reports"
          subtitle="Comprehensive overview of all proposals and their status"
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-4 bg-gray-50 mt-14">
          <div className="max-w-7xl mx-auto">
            {/* Summary Cards */}
            {renderSummaryCards()}

            {/* Filters and Actions */}
            <div className="bg-white rounded-xl shadow-sm p-3 sm:p-4 mb-4 sm:mb-6 border border-orange-100">
              <div className="flex flex-col gap-3 sm:gap-4">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5" />
                  <input
                    type="text"
                    placeholder="Search proposals by name, email, space name, or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 sm:pl-10 pr-3 sm:pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm shadow-sm"
                  />
                </div>

                {/* Filters Row */}
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 items-end">
                  {/* Status Filter */}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm shadow-sm"
                  >
                    <option value="all">All Status</option>
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                    <option value="invoiced">Invoiced</option>
                  </select>

                  {/* Time Filter */}
                  <select
                    value={timeFilter}
                    onChange={(e) => setTimeFilter(e.target.value)}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm shadow-sm"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                  </select>

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    <button
                      onClick={fetchReport}
                      disabled={loading}
                      className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-2 rounded-lg flex items-center justify-center text-sm shadow-sm hover:shadow transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">Refresh</span>
                      <span className="sm:hidden">Refresh</span>
                    </button>
                    <button
                      onClick={exportToCSV}
                      disabled={!filteredData.length}
                      className="bg-gray-800 hover:bg-gray-900 text-white px-3 py-2 rounded-lg flex items-center justify-center text-sm shadow-sm hover:shadow transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <FileDown className="w-3.5 h-3.5 mr-1.5" />
                      <span className="hidden sm:inline">Export CSV</span>
                      <span className="sm:hidden">Export</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            {loading ? (
              <div className="flex justify-center items-center h-48 sm:h-64">
                <div className="text-center">
                  <RefreshCw className="animate-spin w-10 h-10 sm:w-12 sm:h-12 text-orange-600 mx-auto mb-2 sm:mb-3" />
                  <p className="text-gray-600 text-sm sm:text-base">Loading proposal report...</p>
                </div>
              </div>
            ) : filteredData.length > 0 ? (
              <div className="bg-white rounded-xl shadow-sm border border-orange-100 overflow-hidden">
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-orange-50">
                      <tr>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Proposal ID</th>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Customer</th>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider hidden lg:table-cell">Email</th>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Space Package</th>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider hidden lg:table-cell">Pricing</th>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status & Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredData.map(renderTableRow)}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden p-3 sm:p-4">
                  {filteredData.map(renderMobileCard)}
                </div>

                {/* Results Info */}
                {filteredData.length > 0 && (
                  <div className="border-t border-gray-200 px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs sm:text-sm text-gray-600">
                      <div className="mb-1.5 sm:mb-0">
                        Showing <span className="font-semibold">{filteredData.length}</span> of{" "}
                        <span className="font-semibold">{reportData?.summary?.total || 0}</span> proposals
                        <span className="ml-1.5 sm:ml-2 text-gray-500">
                          ({timeFilter === "newest" ? "Newest First" : "Oldest First"})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {searchTerm && <span className="px-2 py-1 bg-orange-100 text-orange-800 rounded text-xs">Search: "{searchTerm}"</span>}
                        {statusFilter !== 'all' && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">Status: {statusFilter}</span>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 sm:py-12 bg-white rounded-lg shadow">
                <FileText className="w-12 h-12 sm:w-16 sm:h-16 text-gray-300 mx-auto mb-3 sm:mb-4" />
                <h3 className="text-base sm:text-lg font-medium text-gray-700 mb-1.5 sm:mb-2">No proposals found</h3>
                <p className="text-gray-500 mb-4 sm:mb-6 max-w-md mx-auto px-3 sm:px-4 text-sm sm:text-base">
                  {searchTerm || statusFilter !== 'all' 
                    ? "No proposals match your current filters. Try adjusting your search criteria." 
                    : "No proposal data available. Please refresh or check your connection."}
                </p>
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-center">
                  <button
                    onClick={fetchReport}
                    className="bg-orange-600 hover:bg-orange-700 text-white px-4 sm:px-6 py-2 rounded-lg font-medium text-sm sm:text-base shadow-sm hover:shadow transition-all duration-200"
                  >
                    Refresh Report
                  </button>
                  <button
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("all");
                      setTimeFilter("newest");
                    }}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 sm:px-6 py-2 rounded-lg font-medium text-sm sm:text-base shadow-sm hover:shadow transition-all duration-200"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default ProposalsReport;