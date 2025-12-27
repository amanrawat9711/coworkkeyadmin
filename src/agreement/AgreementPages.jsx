import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Download, Plus, Search, X, Eye, FileText, FileDown, ChevronDown } from 'lucide-react';
import {
  getAgreements,
  downloadAgreement,
  getCustomers,
  generateAgreementByCustomer,
  getAgreementsByCustomerId,
} from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { message, DatePicker } from 'antd';
import moment from 'moment';

export default function AgreementsPage() {
  const [agreements, setAgreements] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingProposals, setLoadingProposals] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [viewingAgreement, setViewingAgreement] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm({
    defaultValues: {
      proposal_id: '',
      execution_date: null,
      commencement_date: null,
    }
  });

  const proposalId = watch('proposal_id');
  const executionDate = watch('execution_date');
  const commencementDate = watch('commencement_date');

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) setIsMobileSidebarOpen(prev => !prev);
    else setSidebarCollapsed(prev => !prev);
  }, [isMobile]);

  // Extract data from any API format - FIXED VERSION
  const extractData = (res) => {
    if (!res) return [];
    
    console.log('Extracting data from:', res);
    
    // Check for accepted_proposals array in response
    if (res.body?.accepted_proposals && Array.isArray(res.body.accepted_proposals)) {
      console.log('Found accepted_proposals:', res.body.accepted_proposals);
      return res.body.accepted_proposals;
    }
    
    if (Array.isArray(res)) return res;
    if (res.body && Array.isArray(res.body)) return res.body;
    if (res.data && Array.isArray(res.data)) return res.data;
    if (res.body?.data && Array.isArray(res.body.data)) return res.body.data;
    if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
    
    return [];
  };

  // Fetch agreements + customers
  const fetchData = async () => {
    setLoading(true);
    try {
      const [agreementsRes, customersRes] = await Promise.all([
        getAgreements(),
        getCustomers()
      ]);

      const agreementsData = extractData(agreementsRes);
      const customersData = extractData(customersRes);

      console.log('Agreements:', agreementsData);
      console.log('Customers:', customersData);

      setAgreements(agreementsData);
      setCustomers(customersData);
      setFilteredCustomers(customersData);
    } catch (err) {
      console.error('Error fetching data:', err);
      message.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter customers based on search
  useEffect(() => {
    if (customerSearch.trim() === '') {
      setFilteredCustomers(customers);
    } else {
      const searchLower = customerSearch.toLowerCase();
      const filtered = customers.filter(customer => (
        (customer.company_name || '').toLowerCase().includes(searchLower) ||
        (customer.customer_name || '').toLowerCase().includes(searchLower) ||
        (customer.cin_number || '').toLowerCase().includes(searchLower) ||
        (customer.cin || '').toLowerCase().includes(searchLower) ||
        (customer.email || '').toLowerCase().includes(searchLower) ||
        (customer.customer_email || '').toLowerCase().includes(searchLower) ||
        (customer.contact_person_email || '').toLowerCase().includes(searchLower)
      ));
      setFilteredCustomers(filtered);
    }
  }, [customerSearch, customers]);

  // Handle customer selection - FIXED VERSION
  const handleCustomerSelect = async (customer) => {
    console.log('Selected customer:', customer);
    setSelectedCustomer(customer);
    setCustomerSearch(customer.company_name || customer.customer_name || '');
    setShowCustomerDropdown(false);
    
    // Reset proposal selection
    setSelectedProposal(null);
    setProposals([]);
    setValue('proposal_id', '');
    
    // Fetch proposals for this customer
    setLoadingProposals(true);
    try {
      const response = await generateAgreementByCustomer(customer.id);
      console.log('API Response for customer proposals:', response);
      
      // Extract proposals from response
      let proposalsData = [];
      
      if (response?.body?.accepted_proposals) {
        proposalsData = response.body.accepted_proposals;
      } else {
        proposalsData = extractData(response);
      }
      
      console.log('Extracted proposals:', proposalsData);
      
      if (proposalsData.length === 0 && response?.body?.has_proposals === true) {
        // If has_proposals is true but accepted_proposals is empty or not in expected format
        message.info(response.body.message || 'No proposals available');
      }
      
      setProposals(proposalsData);
    } catch (err) {
      console.error('Error fetching proposals:', err);
      message.error('Failed to load proposals');
      setProposals([]);
    } finally {
      setLoadingProposals(false);
    }
  };

  // Handle proposal selection - FIXED VERSION
  const handleProposalSelect = (e) => {
    const selectedId = e.target.value;
    console.log('Selected proposal ID:', selectedId);
    
    if (selectedId) {
      const proposal = proposals.find(p => String(p.proposal_id) === selectedId || String(p.id) === selectedId);
      console.log('Found proposal:', proposal);
      setSelectedProposal(proposal);
      setValue('proposal_id', selectedId);
    } else {
      setSelectedProposal(null);
      setValue('proposal_id', '');
    }
    trigger(['proposal_id']);
  };

  // Download agreement DOCX using URL returned from generation
  const handleDirectDownload = (downloadUrl, fileName = 'agreement') => {
    try {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `${fileName}_${moment().format('YYYY-MM-DD')}.docx`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      message.success('Agreement download started');
    } catch (err) {
      console.error('Direct download error:', err);
      message.error('Failed to download agreement');
    }
  };

  // Existing download-by-id fallback (kept)
  const handleDownload = async (agreementId, fileName = 'agreement') => {
    try {
      const response = await downloadAgreement(agreementId);
      const downloadUrl = response?.body?.download_url || response?.body?.download_docx;

      if (downloadUrl) {
        handleDirectDownload(downloadUrl, fileName);
        return;
      }

      // Fallback blob download
      const blob = new Blob([response], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}_${agreementId}.docx`;

      document.body.appendChild(link);
      link.click();

      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);

      message.success('Agreement downloaded successfully');
    } catch (err) {
      console.error('Download error:', err);
      message.error('Failed to download agreement');
    }
  };

  const onSubmit = async (data) => {
    setGenerating(true);

    try {
      if (!selectedCustomer) {
        message.error('Please select a customer first');
        setGenerating(false);
        return;
      }

      // Validate proposal ID
      if (!data.proposal_id || isNaN(Number(data.proposal_id))) {
        message.error('Valid Proposal ID is required');
        setGenerating(false);
        return;
      }

      // Validate dates
      if (!data.execution_date || !data.commencement_date) {
        message.error('Execution date and Commencement date are required');
        setGenerating(false);
        return;
      }

      // ✅ Payload must be ONLY these fields
      const payload = {
        proposal_id: Number(data.proposal_id),
        execution_date: data.execution_date ? moment(data.execution_date).format('DD-MM-YYYY') : null,
        commencement_date: data.commencement_date ? moment(data.commencement_date).format('DD-MM-YYYY') : null,
      };

      console.log('Sending payload:', payload);
      const response = await generateAgreementByCustomer(selectedCustomer.id, payload);
      console.log('Response:', response);
      
      // Handle response
      if (response?.body?.success) {
        message.success(response.body.message || 'Agreement generated successfully');
      } else if (response?.body?.message) {
        message.success(response.body.message);
      } else {
        message.success('Agreement generated successfully');
      }

      resetForm();
      fetchData();

      // ✅ Auto-download DOCX
      if (response?.body?.download_docx) {
        setTimeout(() => {
          handleDirectDownload(response.body.download_docx, selectedCustomer.company_name || 'agreement');
        }, 500);
      } else if (response?.body?.download_pdf) {
        // Fallback to PDF if DOCX not available
        setTimeout(() => {
          handleDirectDownload(response.body.download_pdf, selectedCustomer.company_name || 'agreement');
        }, 500);
      }
    } catch (err) {
      console.error('Generation error:', err);
      const errorMessage = err.response?.data?.message || 'Failed to generate agreement';
      
      if (err.response?.data?.errors) {
        const fieldErrors = Object.values(err.response.data.errors).flat();
        message.error(`${errorMessage}: ${fieldErrors.join(', ')}`);
      } else {
        message.error(errorMessage);
      }
    } finally {
      setGenerating(false);
    }
  };

  const resetForm = () => {
    reset();
    setSelectedCustomer(null);
    setSelectedProposal(null);
    setProposals([]);
    setCustomerSearch('');
    setShowCustomerDropdown(false);
    setShowForm(false);
  };

  const exportToCSV = () => {
    const headers = 'ID,Proposal Used,Execution Date,Commencement Date,Created Date\n';
    const rows = agreements.map(a =>
      `${a.id},${a.proposal_used || a.proposal_id || ''},${a.execution_date || ''},${a.commencement_date || ''},${a.created_at || ''}`
    ).join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `agreements_${moment().format('YYYY-MM-DD')}.csv`;
    link.click();
  };

  const filteredAgreements = agreements.filter(a =>
    !searchTerm ||
    String(a.id).includes(searchTerm) ||
    String(a.proposal_used || a.proposal_id || '').includes(searchTerm)
  );

  // Disable past dates
  const disabledDate = (current) => current && current < moment().startOf('day');

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarToggle={setIsMobileSidebarOpen}
      />

      <div className="flex-1 flex flex-col overflow-hidden transition-all duration-300" style={{
        marginLeft: isMobile ? 0 : (sidebarCollapsed ? '4rem' : '16rem')
      }}>
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={true} />

        <main className="flex-1 overflow-auto bg-gray-50 p-4 mt-14">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Agreements</h1>
                  <p className="text-gray-600 text-sm">Generate and manage agreements</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600">Total Agreements</div>
                    <div className="text-lg font-bold text-orange-600">{agreements.length}</div>
                  </div>
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600">Total Customers</div>
                    <div className="text-lg font-bold text-blue-600">{customers.length}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="bg-white rounded-lg border p-4 mb-4">
              <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowForm(!showForm)}
                    className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded flex items-center gap-1 font-medium text-sm"
                  >
                    <Plus size={16} />
                    {showForm ? 'Cancel' : 'Generate Agreement'}
                  </button>
                  <button
                    onClick={exportToCSV}
                    className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded flex items-center gap-1 font-medium text-sm"
                  >
                    <Download size={16} />
                    Export CSV
                  </button>
                </div>

                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search agreements..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            {/* ✅ Agreement Form with Proposal Selection */}
            {showForm && (
              <div className="bg-white rounded-lg border p-4 mb-4">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Generate Agreement</h2>
                    <p className="text-gray-600 text-xs">
                      Select a customer → choose proposal → enter dates → generate
                    </p>
                  </div>
                  <button onClick={resetForm} className="text-gray-400 hover:text-gray-600 p-1">
                    <X size={20} />
                  </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  {/* Customer Selection */}
                  <div className="bg-blue-50 border border-blue-200 rounded p-3">
                    <h3 className="text-md font-semibold text-gray-900 mb-2">Customer Selection</h3>

                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Search and Select Customer <span className="text-red-500">*</span>
                    </label>

                    <div className="relative">
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => {
                          setCustomerSearch(e.target.value);
                          setShowCustomerDropdown(true);
                        }}
                        onFocus={() => setShowCustomerDropdown(true)}
                        placeholder="Search customers by name, CIN, or email..."
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                      />
                      <ChevronDown
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 cursor-pointer"
                        size={16}
                        onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
                      />
                    </div>

                    {showCustomerDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-y-auto">
                        {filteredCustomers.length === 0 ? (
                          <div className="px-3 py-2 text-sm text-gray-500">No customers found</div>
                        ) : (
                          filteredCustomers.map(customer => (
                            <div
                              key={customer.id}
                              onClick={() => handleCustomerSelect(customer)}
                              className="px-3 py-2 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                            >
                              <div className="font-medium text-gray-900">
                                {customer.company_name || customer.customer_name || 'Unnamed Company'}
                              </div>
                              <div className="text-xs text-gray-500">
                                CIN: {customer.cin_number || customer.cin || 'N/A'} | Email:{' '}
                                {customer.customer_email || customer.email || customer.contact_person_email || 'N/A'}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {selectedCustomer && (
                      <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded">
                        <div className="flex justify-between items-center">
                          <div>
                            <div className="font-medium text-green-800">
                              Selected: {selectedCustomer.company_name || selectedCustomer.customer_name}
                            </div>
                            <div className="text-xs text-green-600">
                              {loadingProposals ? (
                                <span>Loading proposals...</span>
                              ) : (
                                <span>Proposals available: {proposals.length}</span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCustomer(null);
                              setSelectedProposal(null);
                              setProposals([]);
                              setCustomerSearch('');
                              setValue('proposal_id', '');
                            }}
                            className="text-xs text-red-600 hover:text-red-800"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Proposal Selection - FIXED VERSION */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Proposal <span className="text-red-500">*</span>
                    </label>
                    {selectedCustomer ? (
                      <div className="space-y-2">
                        {loadingProposals ? (
                          <div className="flex items-center justify-center py-4">
                            <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mr-2"></div>
                            <span className="text-sm text-gray-500">Loading proposals...</span>
                          </div>
                        ) : proposals.length > 0 ? (
                          <>
                            <select
                              {...register('proposal_id', { required: 'Please select a proposal' })}
                              className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                              onChange={handleProposalSelect}
                            >
                              <option value="">Select a proposal</option>
                              {proposals.map(proposal => (
                                <option 
                                  key={proposal.proposal_id || proposal.id} 
                                  value={proposal.proposal_id || proposal.id}
                                >
                                  Proposal #{proposal.proposal_id || proposal.id} - {proposal.space_name || proposal.space_type || 'Unknown'} 
                                  {proposal.seat_count ? ` (${proposal.seat_count} seats)` : ''}
                                </option>
                              ))}
                            </select>
                            
                            {selectedProposal && (
                              <div className="bg-gray-50 border border-gray-200 rounded p-3 text-xs">
                                <h4 className="font-medium mb-2">Selected Proposal Details:</h4>
                                <div className="grid grid-cols-2 gap-2">
                                  <div><span className="font-medium">Space Name:</span> {selectedProposal.space_name || 'N/A'}</div>
                                  <div><span className="font-medium">Seats:</span> {selectedProposal.seat_count || selectedProposal.no_of_seats || 'N/A'}</div>
                                  <div><span className="font-medium">Monthly Fee:</span> ₹{selectedProposal.monthly_fee || selectedProposal.monthly_membership_fee || '0.00'}</div>
                                  <div><span className="font-medium">Security Deposit:</span> ₹{selectedProposal.security_deposit || '0.00'}</div>
                                  <div><span className="font-medium">Duration:</span> {selectedProposal.duration_days || '0'} days</div>
                                  <div><span className="font-medium">Lock-in:</span> {selectedProposal.lock_in_days || selectedProposal.lock_in_months || '0'} days</div>
                                  <div className="col-span-2">
                                    <span className="font-medium">Business Centre:</span> {selectedProposal.business_centre || 'N/A'}
                                  </div>
                                  <div className="col-span-2">
                                    <span className="font-medium">Accepted At:</span> {selectedProposal.accepted_at || 'N/A'}
                                  </div>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-center py-4 text-gray-500 text-sm">
                            No proposals found for this customer.
                            <div className="mt-2">
                              <input
                                type="number"
                                {...register('proposal_id', { required: 'Proposal ID is required' })}
                                className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                                placeholder="Enter proposal ID manually"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-4 text-gray-400 text-sm">
                        Select a customer first to load proposals
                      </div>
                    )}
                    
                    {errors.proposal_id && (
                      <p className="text-red-500 text-xs mt-1">{errors.proposal_id.message}</p>
                    )}
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Execution Date <span className="text-red-500">*</span>
                      </label>
                      <DatePicker
                        value={executionDate}
                        onChange={d => {
                          setValue('execution_date', d);
                          trigger('execution_date');
                        }}
                        className="w-full text-sm"
                        format="DD/MM/YYYY"
                        disabledDate={disabledDate}
                      />
                      {errors.execution_date && (
                        <p className="text-red-500 text-xs mt-1">{errors.execution_date.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Commencement Date <span className="text-red-500">*</span>
                      </label>
                      <DatePicker
                        value={commencementDate}
                        onChange={d => {
                          setValue('commencement_date', d);
                          trigger('commencement_date');
                        }}
                        className="w-full text-sm"
                        format="DD/MM/YYYY"
                        disabledDate={disabledDate}
                      />
                      {errors.commencement_date && (
                        <p className="text-red-500 text-xs mt-1">{errors.commencement_date.message}</p>
                      )}
                    </div>
                  </div>

                  {/* ✅ Submit */}
                  <div className="flex gap-2 pt-3 border-t border-gray-200">
                    <button
                      type="submit"
                      disabled={generating || !selectedCustomer || !proposalId}
                      className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      {generating ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Generating...
                        </>
                      ) : (
                        <>
                          <FileText size={16} />
                          Generate Agreement
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded font-medium text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Agreements Table (minimal columns) */}
            <div className="bg-white rounded border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Proposal</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Execution</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Commencement</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr>
                        <td colSpan="6" className="px-3 py-8 text-center">
                          <div className="flex justify-center items-center">
                            <div className="w-6 h-6 border-3 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="ml-2 text-gray-600 text-sm">Loading agreements...</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredAgreements.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="px-3 py-8 text-center text-gray-500 text-sm">
                          No agreements found
                        </td>
                      </tr>
                    ) : (
                      filteredAgreements.map(agreement => (
                        <tr key={agreement.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium text-gray-900">#{agreement.id}</td>
                          <td className="px-3 py-2">{agreement.proposal_used || agreement.proposal_id || 'N/A'}</td>
                          <td className="px-3 py-2">{agreement.execution_date || 'N/A'}</td>
                          <td className="px-3 py-2">{agreement.commencement_date || 'N/A'}</td>
                          <td className="px-3 py-2 text-gray-500">
                            {agreement.created_at ? moment(agreement.created_at).format('DD MMM YY') : 'N/A'}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setViewingAgreement(agreement)}
                                className="text-gray-400 hover:text-orange-600 p-1"
                                title="View Details"
                              >
                                <Eye size={16} />
                              </button>
                              <button
                                onClick={() => {
                                  // Prefer direct docx url if exists
                                  if (agreement.download_docx || agreement.download_url) {
                                    handleDirectDownload(
                                      agreement.download_docx || agreement.download_url,
                                      `agreement_${agreement.id}`
                                    );
                                  } else {
                                    handleDownload(agreement.id, `agreement_${agreement.id}`);
                                  }
                                }}
                                className="text-gray-400 hover:text-blue-600 p-1"
                                title="Download DOCX"
                              >
                                <FileDown size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* View Agreement Modal (minimal) */}
      {viewingAgreement && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-xl w-full overflow-hidden">
            <div className="flex justify-between items-center border-b border-gray-200 p-4">
              <h3 className="text-lg font-bold text-gray-900">Agreement</h3>
              <button onClick={() => setViewingAgreement(null)} className="text-gray-400 hover:text-gray-600 p-1">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 space-y-2 text-sm">
              <div><b>ID:</b> #{viewingAgreement.id}</div>
              <div><b>Proposal:</b> {viewingAgreement.proposal_used || viewingAgreement.proposal_id || 'N/A'}</div>
              <div><b>Execution:</b> {viewingAgreement.execution_date || 'N/A'}</div>
              <div><b>Commencement:</b> {viewingAgreement.commencement_date || 'N/A'}</div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 mt-4">
                <button
                  onClick={() => setViewingAgreement(null)}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-3 py-1.5 rounded font-medium text-sm"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    const url = viewingAgreement.download_docx || viewingAgreement.download_url;
                    if (url) handleDirectDownload(url, `agreement_${viewingAgreement.id}`);
                    else handleDownload(viewingAgreement.id, `agreement_${viewingAgreement.id}`);
                    setViewingAgreement(null);
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded font-medium text-sm flex items-center gap-1"
                >
                  <FileDown size={14} />
                  Download DOCX
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}