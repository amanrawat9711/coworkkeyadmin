import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Download, Plus, Search, X, Eye, Edit, Calendar, User, FileText, FileUp, Camera, Image, Building, CreditCard, FileCheck, Users, MapPin, Layers, Grid, Clock } from 'lucide-react';
import {
  getCoworkKeysApplications,
  createCoworkKeysApplication,
  updateCoworkKeysApplication,
  downloadCoworkkeys,
  getCustomerById,
  searchCustomers,
  getProposalsByCustomer,
  // Import new APIs
  getBuildings,
  getFloorsByBuilding,
  getSpaceTypesWithAssetsByFloor
} from '../api';
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { message, Modal, DatePicker, Checkbox, Select, AutoComplete, Tag, Tooltip, Badge } from 'antd';
import moment from 'moment';

const { Option } = Select;

export default function CoworkKeysApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [viewingApplication, setViewingApplication] = useState(null);
  const [documentUploads, setDocumentUploads] = useState({
    certificate_of_incorporation: null,
    gst_certificate: null,
    pan_aadhaar: null,
    moa_first_page: null,
    authorization_letter: null,
    kyc_authorized_person: null,
    kyc_directors: null
  });
  const [customerSearchResults, setCustomerSearchResults] = useState([]);
  const [searchingCustomers, setSearchingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearchInput, setCustomerSearchInput] = useState('');
  const [customerProposals, setCustomerProposals] = useState([]);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [loadingProposals, setLoadingProposals] = useState(false);
  const [selectedSpaceTypeId, setSelectedSpaceTypeId] = useState('');
  
  // New state for building/floor/space selection
  const [buildings, setBuildings] = useState([]);
  const [loadingBuildings, setLoadingBuildings] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [floors, setFloors] = useState([]);
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [spaceTypes, setSpaceTypes] = useState([]);
  const [loadingSpaceTypes, setLoadingSpaceTypes] = useState(false);
  const [selectedSpaceType, setSelectedSpaceType] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      customer_id: '',
      proposal_id: '',
      commencement_date: null,
      end_date: null,
      space_type_id: '',
     
      client_entity_name: '',
      client_entity_type: '',
      client_cin: '',
      client_registered_address: '',
      client_correspondence_email: '',
      client_billing_email: '',
      client_contact: '',
      client_signatory: '',
      client_signatory_designation: '',
      client_signatory_contact: '',
      client_pan: '',
      client_gstin: '',
      client_nature_of_business: '',
      inventory_type: '',
      total_seats: '',
      monthly_fee_per_seat: '',
      total_monthly_fee: '',
      security_deposit: '',
      advance_amount: '',
      car_parking_fee: '',
      lock_in_period: '',
      agreement_date: null,

      // Document checkboxes
      has_certificate_of_incorporation: false,
      has_gst_certificate: false,
      has_pan_aadhaar: false,
      has_moa_first_page: false,
      has_authorization_letter: false,
      has_kyc_authorized_person: false,
      has_kyc_directors: false,
    }
  });

  const commencementDate = watch('commencement_date');
  const endDate = watch('end_date');

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Fetch buildings on component mount
  useEffect(() => {
    fetchBuildings();
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(prev => !prev);
    } else {
      setSidebarCollapsed(prev => !prev);
    }
  }, [isMobile]);

  const extractData = (res) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.body && Array.isArray(res.body)) return res.body;
    if (res.data && Array.isArray(res.data)) return res.data;
    if (res.body?.data && Array.isArray(res.body.data)) return res.body.data;
    if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
    return [];
  };

  // Fetch applications
  const fetchApplications = async () => {
    setLoading(true);
    try {
      const applicationsRes = await getCoworkKeysApplications();
      const applicationsData = extractData(applicationsRes);
      setApplications(applicationsData);
    } catch (err) {
      console.error(err);
      message.error('Failed to load applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  // Fetch buildings
  const fetchBuildings = async () => {
    setLoadingBuildings(true);
    try {
      const buildingsRes = await getBuildings();
      console.log('Buildings response:', buildingsRes);
      
      let buildingsData = [];
      
      if (buildingsRes?.data?.data && Array.isArray(buildingsRes.data.data)) {
        buildingsData = buildingsRes.data.data;
      } else if (buildingsRes?.data && Array.isArray(buildingsRes.data)) {
        buildingsData = buildingsRes.data;
      } else if (buildingsRes?.body?.data && Array.isArray(buildingsRes.body.data)) {
        buildingsData = buildingsRes.body.data;
      } else if (buildingsRes?.body && Array.isArray(buildingsRes.body)) {
        buildingsData = buildingsRes.body;
      }
      
      setBuildings(buildingsData);
    } catch (error) {
      console.error('Error fetching buildings:', error);
      message.error('Failed to load buildings');
    } finally {
      setLoadingBuildings(false);
    }
  };

  // Fetch floors for selected building
  const fetchFloors = async (buildingId) => {
    setLoadingFloors(true);
    setFloors([]);
    setSelectedFloor(null);
    setSpaceTypes([]);
    setSelectedSpaceType(null);
    setSelectedSpaceTypeId('');
    
    try {
      const floorsRes = await getFloorsByBuilding(buildingId);
      console.log('Floors response:', floorsRes);
      
      let floorsData = [];
      
      if (floorsRes?.data?.data && Array.isArray(floorsRes.data.data)) {
        floorsData = floorsRes.data.data;
      } else if (floorsRes?.data && Array.isArray(floorsRes.data)) {
        floorsData = floorsRes.data;
      } else if (floorsRes?.body?.data && Array.isArray(floorsRes.body.data)) {
        floorsData = floorsRes.body.data;
      } else if (floorsRes?.body && Array.isArray(floorsRes.body)) {
        floorsData = floorsRes.body;
      }
      
      setFloors(floorsData);
      
      if (floorsData.length === 0) {
        message.info('No floors available for this building');
      }
    } catch (error) {
      console.error('Error fetching floors:', error);
      message.error('Failed to load floors');
    } finally {
      setLoadingFloors(false);
    }
  };

  // Fetch space types for selected floor
  const fetchSpaceTypes = async (floorId) => {
    setLoadingSpaceTypes(true);
    setSpaceTypes([]);
    setSelectedSpaceType(null);
    setSelectedSpaceTypeId('');
    
    try {
      const spaceTypesRes = await getSpaceTypesWithAssetsByFloor(floorId);
      console.log('Space types response:', spaceTypesRes);
      
      let spaceTypesData = [];
      
      // Handle the nested response structure
      if (spaceTypesRes?.space_types && Array.isArray(spaceTypesRes.space_types)) {
        spaceTypesData = spaceTypesRes.space_types;
      } else if (spaceTypesRes?.data?.space_types && Array.isArray(spaceTypesRes.data.space_types)) {
        spaceTypesData = spaceTypesRes.data.space_types;
      } else if (spaceTypesRes?.body?.space_types && Array.isArray(spaceTypesRes.body.space_types)) {
        spaceTypesData = spaceTypesRes.body.space_types;
      } else if (spaceTypesRes?.data && Array.isArray(spaceTypesRes.data)) {
        spaceTypesData = spaceTypesRes.data;
      } else if (spaceTypesRes?.body && Array.isArray(spaceTypesRes.body)) {
        spaceTypesData = spaceTypesRes.body;
      }
      
      setSpaceTypes(spaceTypesData);
      
      if (spaceTypesData.length === 0) {
        message.info('No space types available for this floor');
      }
    } catch (error) {
      console.error('Error fetching space types:', error);
      message.error('Failed to load available spaces');
    } finally {
      setLoadingSpaceTypes(false);
    }
  };

  // Handle building selection
  const handleBuildingSelect = (buildingId) => {
    const building = buildings.find(b => b.id === buildingId);
    setSelectedBuilding(building);
    fetchFloors(buildingId);
  };

  // Handle floor selection
  const handleFloorSelect = (floorId) => {
    const floor = floors.find(f => f.id === floorId);
    setSelectedFloor(floor);
    fetchSpaceTypes(floorId);
  };

  // Handle space type selection
  const handleSpaceTypeSelect = (spaceType) => {
    setSelectedSpaceType(spaceType);
    setSelectedSpaceTypeId(spaceType.space_type_id);
    setValue('space_type_id', spaceType.space_type_id);
    setValue('monthly_fee_per_seat', spaceType.price_per_month || '');
    
    // Auto-fill space type name as inventory type for display
    if (spaceType.space_type_name) {
      setValue('inventory_type', spaceType.space_type_name);
    }
    
    message.success(`Selected ${spaceType.space_type_name} - ₹${spaceType.price_per_month}/month`);
  };

  // Search customers when typing in customer name field
  const handleCustomerSearch = async (searchText) => {
    setCustomerSearchInput(searchText);

    if (searchText && searchText.length >= 2) {
      setSearchingCustomers(true);
      try {
        const response = await searchCustomers(searchText);
        console.log('Search response:', response);

        let customersData = [];

        if (response?.body?.data && Array.isArray(response.body.data)) {
          customersData = response.body.data;
        } else if (response?.data?.data && Array.isArray(response.data.data)) {
          customersData = response.data.data;
        } else if (Array.isArray(response?.data)) {
          customersData = response.data;
        } else if (Array.isArray(response?.body)) {
          customersData = response.body;
        }

        setCustomerSearchResults(customersData);
      } catch (error) {
        console.error('Error searching customers:', error);
        message.error('Failed to search customers');
        setCustomerSearchResults([]);
      } finally {
        setSearchingCustomers(false);
      }
    } else {
      setCustomerSearchResults([]);
    }
  };

  // Check if proposal is expired (more than 10 days old)
  const isProposalExpired = (proposal) => {
    if (!proposal.created_at) return false;
    const createdDate = moment(proposal.created_at);
    const daysDiff = moment().diff(createdDate, 'days');
    return daysDiff > 10 && proposal.status?.toLowerCase() !== 'accepted';
  };

  // Fetch proposals for the selected customer
  const fetchCustomerProposals = async (customerId) => {
    setLoadingProposals(true);
    try {
      const proposalsRes = await getProposalsByCustomer(customerId);
      console.log('Proposals response:', proposalsRes);

      let proposalsData = [];

      if (proposalsRes?.body?.data && Array.isArray(proposalsRes.body.data)) {
        proposalsData = proposalsRes.body.data;
      } else if (proposalsRes?.data?.data && Array.isArray(proposalsRes.data.data)) {
        proposalsData = proposalsRes.data.data;
      } else if (Array.isArray(proposalsRes?.data)) {
        proposalsData = proposalsRes.data;
      } else if (Array.isArray(proposalsRes?.body)) {
        proposalsData = proposalsRes.body;
      } else if (proposalsRes?.body) {
        proposalsData = [proposalsRes.body];
      }

      // Mark expired proposals
      const proposalsWithExpiry = proposalsData.map(proposal => ({
        ...proposal,
        is_expired: isProposalExpired(proposal)
      }));

      // Filter only accepted proposals (or expired ones to show warning)
      const validProposals = proposalsWithExpiry.filter(p => 
        p.status?.toLowerCase() === 'accepted' || p.is_expired
      );

      setCustomerProposals(validProposals);

      console.log('Processed proposals:', validProposals);

      const acceptedProposals = validProposals.filter(p => p.status?.toLowerCase() === 'accepted');
      const expiredProposals = validProposals.filter(p => p.is_expired);

      if (acceptedProposals.length > 0) {
        message.info(`${acceptedProposals.length} accepted proposal(s) found for this customer`);
      }
      
      if (expiredProposals.length > 0) {
        message.warning(`${expiredProposals.length} expired proposal(s) found`);
      }
    } catch (error) {
      console.error('Error fetching proposals:', error);
      setCustomerProposals([]);
      message.warning('No valid proposals found or error fetching proposals');
    } finally {
      setLoadingProposals(false);
    }
  };

  // Handle proposal selection
  const handleProposalSelect = (proposal) => {
    // Don't allow selecting expired proposals
    if (proposal.is_expired) {
      message.error('This proposal has expired (more than 10 days old). Please create a new one.');
      return;
    }
    
    setSelectedProposal(proposal);
    setValue('proposal_id', proposal.id);
   
    // Set space_type_id from proposal if available
    if (proposal.space_type_id) {
      setSelectedSpaceTypeId(proposal.space_type_id);
      setValue('space_type_id', proposal.space_type_id);
    }
   
    // Display proposal details in form
    setValue('inventory_type', proposal.inventory_type || '');
    setValue('total_seats', proposal.total_seats || '');
    setValue('monthly_fee_per_seat', proposal.monthly_fee || '');
    setValue('total_monthly_fee', proposal.total_monthly_fee || '');
    setValue('car_parking_fee', proposal.car_parking_fee || '');
    setValue('lock_in_period', proposal.lock_in_period || '');
   
    // Set dates if available
    if (proposal.commencement_date) {
      setValue('commencement_date', moment(proposal.commencement_date));
    }
    if (proposal.end_date) {
      setValue('end_date', moment(proposal.end_date));
    }
    if (proposal.agreement_date) {
      setValue('agreement_date', moment(proposal.agreement_date));
    }
   
    // Calculate security deposit (typically 2 months advance)
    if (proposal.total_monthly_fee) {
      const securityDeposit = parseFloat(proposal.total_monthly_fee) * 2;
      setValue('security_deposit', securityDeposit.toFixed(2));
      setValue('advance_amount', proposal.total_monthly_fee);
    }
   
    message.success('Proposal data loaded successfully!');
  };

  // Handle customer selection
  const handleCustomerSelect = async (customerId) => {
    try {
      const customerRes = await getCustomerById(customerId);
      console.log('Full customer response:', customerRes);

      let customer = null;

      if (customerRes?.body?.data) {
        customer = customerRes.body.data;
      } else if (customerRes?.data?.data) {
        customer = customerRes.data.data;
      } else if (customerRes?.data) {
        customer = customerRes.data;
      } else if (customerRes?.body) {
        customer = customerRes.body;
      } else {
        customer = customerRes;
      }

      if (!customer || !customer.id) {
        message.error('Invalid customer data received');
        return;
      }

      setSelectedCustomer(customer);
      setSelectedProposal(null);
      setCustomerProposals([]);
      setSelectedSpaceTypeId('');
      setSelectedSpaceType(null);
     
      setValue('customer_id', customer.id);
     
      setValue('client_entity_name', customer.customer_name || '');
      setValue('client_entity_type', customer.customer_type || '');

      const addressParts = [
        customer.address,
        customer.company_details,
        customer.city,
        customer.state,
        customer.pincode,
        customer.country
      ].filter(Boolean);

      const fullAddress = customer.company_details && customer.company_details.includes('New Delhi')
        ? customer.company_details
        : addressParts.join(', ');

      setValue('client_registered_address', fullAddress);
      setValue('client_correspondence_email', customer.contact_email || '');
      setValue('client_billing_email', customer.contact_email || '');
      setValue('client_contact', customer.contact_phone || customer.contact_number || '');
      setValue('client_signatory', customer.contact_person_name || '');
      setValue('client_signatory_contact', customer.contact_phone || customer.contact_number || '');
      setValue('client_signatory_designation', 'Director');
      setValue('client_pan', customer.pan_number || '');
      setValue('client_gstin', customer.gst_number || '');
      setValue('client_nature_of_business', customer.business_nature || 'IT Services / Consulting');

      if (customer.cin_number) {
        setValue('client_cin', customer.cin_number);
      }

      await fetchCustomerProposals(customer.id);
     
      message.success('Customer data loaded successfully!');
    } catch (error) {
      console.error('Error loading customer data:', error);
      message.error('Failed to load customer data');
    }
  };

  // Clear customer selection
  const clearCustomerSelection = () => {
    setSelectedCustomer(null);
    setSelectedProposal(null);
    setCustomerProposals([]);
    setCustomerSearchResults([]);
    setCustomerSearchInput('');
    setSelectedSpaceTypeId('');
    setSelectedSpaceType(null);
    setSelectedBuilding(null);
    setSelectedFloor(null);
    setSpaceTypes([]);
   
    reset();
  };

  // Clear proposal selection
  const clearProposalSelection = () => {
    setSelectedProposal(null);
    setSelectedSpaceTypeId('');
    setSelectedSpaceType(null);
   
    setValue('proposal_id', '');
    setValue('space_type_id', '');
    setValue('inventory_type', '');
    setValue('total_seats', '');
    setValue('monthly_fee_per_seat', '');
    setValue('total_monthly_fee', '');
    setValue('security_deposit', '');
    setValue('advance_amount', '');
    setValue('car_parking_fee', '');
    setValue('lock_in_period', '');
    setValue('commencement_date', null);
    setValue('end_date', null);
    setValue('agreement_date', null);
  };

  // Clear building/floor/space selection
  const clearLocationSelection = () => {
    setSelectedBuilding(null);
    setSelectedFloor(null);
    setSelectedSpaceType(null);
    setSelectedSpaceTypeId('');
    setFloors([]);
    setSpaceTypes([]);
    setValue('space_type_id', '');
    setValue('monthly_fee_per_seat', '');
    setValue('inventory_type', '');
  };

  // Handle document upload
  const handleDocumentUpload = (fieldName, file) => {
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
      if (!validTypes.includes(file.type)) {
        message.error('Please upload only JPEG, PNG, or PDF files');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        message.error('File size must be less than 5MB');
        return;
      }

      setDocumentUploads(prev => ({
        ...prev,
        [fieldName]: file
      }));

      setValue(`has_${fieldName}`, true);
     
      message.success(`${fieldName.replace(/_/g, ' ')} uploaded successfully`);
    }
  };

  // Handle camera capture
  const handleCameraCapture = async (fieldName) => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        message.error('Camera not supported in this browser');
        return;
      }

      const video = document.createElement('video');
      video.style.position = 'fixed';
      video.style.top = '0';
      video.style.left = '0';
      video.style.width = '100%';
      video.style.height = '100%';
      video.style.zIndex = '1000';
      video.style.backgroundColor = 'black';

      const captureBtn = document.createElement('button');
      captureBtn.textContent = 'Capture';
      captureBtn.style.position = 'fixed';
      captureBtn.style.bottom = '20px';
      captureBtn.style.left = '50%';
      captureBtn.style.transform = 'translateX(-50%)';
      captureBtn.style.zIndex = '1001';
      captureBtn.style.padding = '10px 20px';
      captureBtn.style.backgroundColor = '#f97316';
      captureBtn.style.color = 'white';
      captureBtn.style.border = 'none';
      captureBtn.style.borderRadius = '5px';
      captureBtn.style.cursor = 'pointer';

      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = 'Cancel';
      cancelBtn.style.position = 'fixed';
      cancelBtn.style.bottom = '20px';
      cancelBtn.style.right = '20px';
      cancelBtn.style.zIndex = '1001';
      cancelBtn.style.padding = '10px 20px';
      cancelBtn.style.backgroundColor = '#6b7280';
      cancelBtn.style.color = 'white';
      cancelBtn.style.border = 'none';
      cancelBtn.style.borderRadius = '5px';
      cancelBtn.style.cursor = 'pointer';

      const overlay = document.createElement('div');
      overlay.style.position = 'fixed';
      overlay.style.top = '0';
      overlay.style.left = '0';
      overlay.style.width = '100%';
      overlay.style.height = '100%';
      overlay.style.zIndex = '999';
      overlay.style.backgroundColor = 'rgba(0,0,0,0.8)';

      document.body.appendChild(overlay);
      document.body.appendChild(video);
      document.body.appendChild(captureBtn);
      document.body.appendChild(cancelBtn);

      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      video.srcObject = stream;
      video.play();

      const capturePhoto = () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        context.drawImage(video, 0, 0);

        canvas.toBlob((blob) => {
          const file = new File([blob], `${fieldName}_capture.jpg`, { type: 'image/jpeg' });
          handleDocumentUpload(fieldName, file);
          cleanup();
        }, 'image/jpeg', 0.8);
      };

      const cleanup = () => {
        stream.getTracks().forEach(track => track.stop());
        document.body.removeChild(overlay);
        document.body.removeChild(video);
        document.body.removeChild(captureBtn);
        document.body.removeChild(cancelBtn);
      };

      captureBtn.addEventListener('click', capturePhoto);
      cancelBtn.addEventListener('click', cleanup);

    } catch (err) {
      console.error('Camera error:', err);
      message.error('Failed to access camera');
    }
  };

  // Handle gallery upload
  const handleGalleryUpload = (fieldName) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/jpg,image/png,application/pdf';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        handleDocumentUpload(fieldName, file);
      }
    };
    input.click();
  };

  // Handle download application
  const handleDownload = async (applicationId, format = 'docx') => {
    try {
      const response = await downloadCoworkkeys(applicationId, format);
      console.log(response);

      const downloadUrl = response?.body?.download_url;
      const fileName = response?.body?.file_name || `coworkkeys_application_${applicationId}.${format}`;

      if (!downloadUrl) {
        message.error("No download URL returned by server");
        return;
      }

      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = fileName;
      link.target = "_blank";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      message.success("Application downloaded successfully!");
    } catch (err) {
      console.error("Download error:", err);
      message.error("Failed to download application");
    }
  };

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const formData = new FormData();

      console.log('Form data before submission:', {
        customer_id: data.customer_id,
        proposal_id: data.proposal_id,
        space_type_id: data.space_type_id,
        commencement_date: data.commencement_date,
        end_date: data.end_date
      });

      const errors = [];
      
      if (!data.customer_id) errors.push('Customer ID is required');
      if (!data.proposal_id) errors.push('Proposal ID is required');
      if (!data.space_type_id) errors.push('Space Type ID is required');
      if (!data.commencement_date) errors.push('Commencement Date is required');
      if (!data.end_date) errors.push('End Date is required');
      
      if (errors.length > 0) {
        message.error(`Missing required fields: ${errors.join(', ')}`);
        setSubmitting(false);
        return;
      }

      formData.append('customer_id', data.customer_id);
      formData.append('proposal_id', data.proposal_id);
      formData.append('space_type_id', data.space_type_id);
      
      if (data.commencement_date) {
        const commencementDate = moment(data.commencement_date);
        formData.append('commencement_date', commencementDate.format('DD-MM-YYYY'));
        formData.append('commencement_date_alt', commencementDate.format('YYYY-MM-DD'));
      }
      
      if (data.end_date) {
        const endDate = moment(data.end_date);
        formData.append('end_date', endDate.format('DD-MM-YYYY'));
        formData.append('end_date_alt', endDate.format('YYYY-MM-DD'));
      }

      Object.keys(documentUploads).forEach(key => {
        if (documentUploads[key]) {
          formData.append(key, documentUploads[key]);
        }
      });

      console.log('FormData contents:');
      for (let pair of formData.entries()) {
        console.log(pair[0] + ': ' + pair[1]);
      }

      if (editingId) {
        await updateCoworkKeysApplication(editingId, formData);
        message.success('Application updated successfully');
      } else {
        await createCoworkKeysApplication(formData);
        message.success('Application submitted successfully');
      }

      resetForm();
      fetchApplications();
    } catch (err) {
      console.error('Submission error:', err);
      
      if (err.response) {
        console.error('Response data:', err.response.data);
        console.error('Response status:', err.response.status);
        console.error('Response headers:', err.response.headers);
      }
      
      const errorMessage = err.response?.data?.message || 'Failed to submit application';
      if (err.response?.data?.errors) {
        const fieldErrors = Object.values(err.response.data.errors).flat();
        message.error(`${errorMessage}: ${fieldErrors.join(', ')}`);
      } else {
        message.error(errorMessage);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    reset();
    setShowForm(false);
    setEditingId(null);
    setSelectedCustomer(null);
    setSelectedProposal(null);
    setCustomerProposals([]);
    setCustomerSearchResults([]);
    setCustomerSearchInput('');
    setSelectedSpaceTypeId('');
    setSelectedSpaceType(null);
    setSelectedBuilding(null);
    setSelectedFloor(null);
    setFloors([]);
    setSpaceTypes([]);
    setDocumentUploads({
      certificate_of_incorporation: null,
      gst_certificate: null,
      pan_aadhaar: null,
      moa_first_page: null,
      authorization_letter: null,
      kyc_authorized_person: null,
      kyc_directors: null
    });
  };

  const handleEdit = (application) => {
    setValue('customer_id', application.customer_id || '');
    setValue('proposal_id', application.proposal_id || '');
    setValue('space_type_id', application.space_type_id || '');
   
    if (application.commencement_date) {
      setValue('commencement_date', moment(application.commencement_date));
    }
    if (application.end_date) {
      setValue('end_date', moment(application.end_date));
    }
    if (application.agreement_date) {
      setValue('agreement_date', moment(application.agreement_date));
    }
   
    setValue('client_entity_name', application.client_entity_name || '');
    setValue('client_entity_type', application.client_entity_type || '');
    setValue('client_cin', application.client_cin || '');
    setValue('client_registered_address', application.client_registered_address || '');
    setValue('client_correspondence_email', application.client_correspondence_email || '');
    setValue('client_billing_email', application.client_billing_email || '');
    setValue('client_contact', application.client_contact || '');
    setValue('client_signatory', application.client_signatory || '');
    setValue('client_signatory_designation', application.client_signatory_designation || '');
    setValue('client_signatory_contact', application.client_signatory_contact || '');
    setValue('client_pan', application.client_pan || '');
    setValue('client_gstin', application.client_gstin || '');
    setValue('client_nature_of_business', application.client_nature_of_business || '');
    setValue('inventory_type', application.inventory_type || '');
    setValue('total_seats', application.total_seats || '');
    setValue('monthly_fee_per_seat', application.monthly_fee_per_seat || '');
    setValue('total_monthly_fee', application.total_monthly_fee || '');
    setValue('security_deposit', application.security_deposit || '');
    setValue('advance_amount', application.advance_amount || '');
    setValue('car_parking_fee', application.car_parking_fee || '');
    setValue('lock_in_period', application.lock_in_period || '');
   
    if (application.space_type_id) {
      setSelectedSpaceTypeId(application.space_type_id);
    }
   
    if (application.customer_id) {
      setSelectedCustomer({
        id: application.customer_id,
        customer_name: application.client_entity_name
      });
     
      fetchCustomerProposals(application.customer_id);
    }
   
    setEditingId(application.id);
    setShowForm(true);
  };

  const exportToCSV = () => {
    const headers = 'ID,Client Entity Name,Client Entity Type,Inventory Type,Total Seats,Monthly Fee,Total Monthly Fee,Security Deposit,Commencement Date,End Date,Status,Created Date\n';
    const rows = applications.map(app =>
      `${app.id},"${app.client_entity_name || ''}","${app.client_entity_type || ''}","${app.inventory_type || ''}",${app.total_seats || ''},${app.monthly_fee_per_seat || ''},${app.total_monthly_fee || ''},${app.security_deposit || ''},${app.commencement_date || ''},${app.end_date || ''},${app.status || 'pending'},${app.created_at || ''}`
    ).join('\n');
   
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `coworkkeys_applications_${moment().format('YYYY-MM-DD')}.csv`;
    link.click();
  };

  const filteredApplications = applications.filter(app =>
    !searchTerm ||
    String(app.id).includes(searchTerm) ||
    (app.client_entity_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (app.client_entity_type || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (app.client_cin || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const disabledDate = (current) => {
    return current && current < moment().startOf('day');
  };

  // Space Type Card Component
  const SpaceTypeCard = ({ spaceType }) => {
    const isAvailable = spaceType.available_quantity > 0;
    const isSelected = selectedSpaceType?.space_type_id === spaceType.space_type_id;
    
    return (
      <div 
        className={`p-4 border rounded-lg cursor-pointer transition-all duration-200 ${
          isSelected 
            ? 'bg-blue-50 border-blue-300 ring-1 ring-blue-300' 
            : isAvailable 
              ? 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300' 
              : 'bg-gray-100 border-gray-300 opacity-60 cursor-not-allowed'
        }`}
        onClick={() => isAvailable && handleSpaceTypeSelect(spaceType)}
      >
        <div className="flex justify-between items-start mb-2">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="font-semibold text-gray-900 text-sm">{spaceType.space_type_name}</h4>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                spaceType.badge_color === 'success' ? 'bg-green-100 text-green-800' :
                spaceType.badge_color === 'danger' ? 'bg-red-100 text-red-800' :
                'bg-yellow-100 text-yellow-800'
              }`}>
                {spaceType.badge}
              </span>
            </div>
            <p className="text-xs text-gray-600 mb-2">ID: {spaceType.space_type_id}</p>
            
            <div className="flex items-center gap-4 mb-3">
              <div className="flex items-center gap-1">
                <span className="text-lg font-bold text-green-600">₹{spaceType.price_per_month}</span>
                <span className="text-xs text-gray-500">/month</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Available:</span>
                <span className={`text-sm font-semibold ${
                  isAvailable ? 'text-green-600' : 'text-red-600'
                }`}>
                  {spaceType.available_quantity}
                </span>
              </div>
            </div>
          </div>
          
          {isSelected && (
            <div className="bg-blue-100 text-blue-600 p-1 rounded-full">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
          )}
        </div>
        
        {/* Amenities */}
        {spaceType.amenities && spaceType.amenities.length > 0 && (
          <div className="mb-3">
            <div className="text-xs text-gray-500 mb-1">Amenities:</div>
            <div className="flex flex-wrap gap-1">
              {spaceType.amenities.map((amenity, index) => (
                <span 
                  key={index} 
                  className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded"
                >
                  {amenity}
                </span>
              ))}
            </div>
          </div>
        )}
        
        <div className="flex items-center justify-between text-xs text-gray-500 border-t pt-2">
          <span>Total: {spaceType.total_quantity}</span>
          <span>Utilized: {spaceType.utilized_quantity}</span>
        </div>
        
        {!isAvailable && (
          <div className="mt-2 text-xs text-red-500 font-medium">
            Currently unavailable
          </div>
        )}
      </div>
    );
  };

  // Document upload component
  const DocumentUploadField = ({ fieldName, label, required = false }) => {
    const file = documentUploads[fieldName];

    return (
      <div className="bg-gray-50 rounded p-3">
        <label className="block text-xs font-medium text-gray-700 mb-2">
          {label} {required && <span className="text-red-500">*</span>}
        </label>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleGalleryUpload(fieldName)}
              className="flex items-center gap-1 bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded text-xs"
            >
              <Image size={12} />
              Gallery
            </button>

            <button
              type="button"
              onClick={() => handleCameraCapture(fieldName)}
              className="flex items-center gap-1 bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded text-xs"
            >
              <Camera size={12} />
              Camera
            </button>
          </div>

          {file && (
            <div className="flex items-center justify-between bg-white p-2 rounded border text-xs">
              <div className="flex items-center gap-2 truncate">
                <FileText size={14} className="text-gray-500 flex-shrink-0" />
                <span className="truncate">{file.name}</span>
                <span className="text-gray-500">
                  ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDocumentUploads(prev => ({ ...prev, [fieldName]: null }));
                  setValue(`has_${fieldName}`, false);
                }}
                className="text-red-500 hover:text-red-700"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 mt-2">
            <Checkbox
              checked={watch(`has_${fieldName}`)}
              onChange={(e) => setValue(`has_${fieldName}`, e.target.checked)}
            />
            <span className="text-xs text-gray-600">Document attached</span>
          </div>
        </div>
      </div>
    );
  };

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
            {/* Header Section */}
            <div className="mb-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-gray-900">CoworkKeys Applications</h1>
                  <p className="text-gray-600 text-sm">Manage coworking space applications and agreements</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600">Total Applications</div>
                    <div className="text-lg font-bold text-orange-600">{applications.length}</div>
                  </div>
                  <div className="bg-white px-3 py-2 rounded border shadow-sm">
                    <div className="text-gray-600">This Month</div>
                    <div className="text-lg font-bold text-blue-600">
                      {applications.filter(a =>
                        moment(a.created_at).isSame(moment(), 'month')
                      ).length}
                    </div>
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
                    {showForm ? 'Cancel' : 'New Application'}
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
                    placeholder="Search applications..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Application Form */}
            {showForm && (
              <div className="bg-white rounded-lg border p-4 mb-4">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">
                      {editingId ? 'Edit Application' : 'New CoworkKeys Application'}
                    </h2>
                    <p className="text-gray-600 text-xs">
                      {editingId ? 'Update the application details' : 'Submit a new coworking space application'}
                    </p>
                  </div>
                  <button
                    onClick={resetForm}
                    className="text-gray-400 hover:text-gray-600 p-1"
                  >
                    <X size={20} />
                  </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                  {/* Customer Search Section */}
                  <div className="border rounded-lg p-4 bg-yellow-50">
                    <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Users size={18} />
                      Customer Selection & Proposal Data
                    </h3>
                   
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Search Customer <span className="text-red-500">*</span>
                        </label>
                        <p className="text-xs text-gray-500 mb-2">
                          Search for an existing customer to auto-fill their information and load proposals
                        </p>
                       
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={14} />
                          <Select
                            showSearch
                            value={customerSearchInput}
                            placeholder="Type customer name to search..."
                            defaultActiveFirstOption={false}
                            showArrow={false}
                            filterOption={false}
                            onSearch={handleCustomerSearch}
                            onChange={handleCustomerSelect}
                            notFoundContent={searchingCustomers ? "Searching..." : "No customers found"}
                            className="w-full"
                            size="large"
                            style={{ paddingLeft: '2.5rem' }}
                          >
                            {customerSearchResults.map(customer => (
                              <Option key={customer.id} value={customer.id}>
                                <div className="flex flex-col">
                                  <span className="font-medium">{customer.customer_name}</span>
                                  <span className="text-xs text-gray-500">
                                    {customer.customer_type} • {customer.contact_email || 'No email'} • {customer.contact_phone || 'No phone'}
                                  </span>
                                </div>
                              </Option>
                            ))}
                          </Select>
                         
                          {selectedCustomer && (
                            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                              <div className="flex justify-between items-center mb-2">
                                <div>
                                  <p className="text-sm font-medium text-green-800">
                                    <strong>Selected Customer:</strong> {selectedCustomer.customer_name}
                                  </p>
                                  <p className="text-xs text-green-600 mt-1">
                                    {selectedCustomer.customer_type} • Customer ID: {selectedCustomer.id}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={clearCustomerSelection}
                                  className="text-red-500 hover:text-red-700 text-sm"
                                >
                                  Clear
                                </button>
                              </div>
                             
                              {/* Proposal Selection Section */}
                              {loadingProposals ? (
                                <div className="mt-2 flex items-center gap-2 text-xs text-blue-600">
                                  <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                  Loading proposals...
                                </div>
                              ) : customerProposals.length > 0 ? (
                                <div className="mt-3">
                                  <label className="block text-xs font-medium text-gray-700 mb-2">
                                    Select Proposal to Auto-fill Details
                                  </label>
                                  <div className="space-y-2">
                                    {customerProposals.map(proposal => {
                                      const isExpired = proposal.is_expired;
                                      const isAccepted = proposal.status?.toLowerCase() === 'accepted';
                                      
                                      return (
                                        <div
                                          key={proposal.id}
                                          className={`p-2 border rounded cursor-pointer transition-colors ${
                                            selectedProposal?.id === proposal.id
                                              ? 'bg-blue-50 border-blue-300'
                                              : isExpired
                                                ? 'bg-red-50 border-red-200 cursor-not-allowed'
                                                : isAccepted
                                                  ? 'bg-white border-gray-200 hover:bg-gray-50'
                                                  : 'bg-yellow-50 border-yellow-200'
                                          }`}
                                          onClick={() => !isExpired && handleProposalSelect(proposal)}
                                        >
                                          <div className="flex justify-between items-center">
                                            <div>
                                              <div className="flex items-center gap-2">
                                                <span className="font-medium text-sm">Proposal #{proposal.id}</span>
                                                {isExpired && (
                                                  <span className="text-xs px-2 py-0.5 bg-red-100 text-red-800 rounded-full">
                                                    Expired
                                                  </span>
                                                )}
                                                {!isExpired && !isAccepted && (
                                                  <span className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded-full">
                                                    {proposal.status || 'Pending'}
                                                  </span>
                                                )}
                                                {isAccepted && (
                                                  <span className="text-xs px-2 py-0.5 bg-green-100 text-green-800 rounded-full">
                                                    Accepted
                                                  </span>
                                                )}
                                              </div>
                                              <div className="text-xs text-gray-600 mt-1">
                                                {proposal.inventory_type} • {proposal.total_seats || '0'} seats •
                                                ₹{proposal.total_monthly_fee || '0'}/month
                                              </div>
                                              {proposal.created_at && (
                                                <div className="text-xs text-gray-500 mt-1">
                                                  Created: {moment(proposal.created_at).format('DD MMM YYYY')}
                                                  {isExpired && (
                                                    <span className="text-red-600 ml-2">
                                                      ({moment().diff(moment(proposal.created_at), 'days')} days ago)
                                                    </span>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                            {selectedProposal?.id === proposal.id && (
                                              <span className="text-green-600 text-xs font-medium">✓ Selected</span>
                                            )}
                                            {isExpired && (
                                              <Tooltip title="This proposal has expired (more than 10 days old). Please create a new one.">
                                                <Clock size={14} className="text-red-500" />
                                              </Tooltip>
                                            )}
                                          </div>
                                          {isExpired && (
                                            <div className="mt-2 text-xs text-red-600">
                                              ⚠️ This proposal is more than 10 days old and cannot be selected.
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  {selectedProposal && (
                                    <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded">
                                      <div className="flex justify-between items-center">
                                        <span className="text-sm font-medium text-blue-800">
                                          Proposal #{selectedProposal.id} data loaded
                                        </span>
                                        <button
                                          type="button"
                                          onClick={clearProposalSelection}
                                          className="text-xs text-red-500 hover:text-red-700"
                                        >
                                          Clear proposal data
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="mt-2 text-xs text-yellow-600">
                                  No proposals found for this customer. Please enter contract details manually.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Building/Floor/Space Selection Section */}
                  <div className="border rounded-lg p-4 bg-blue-50">
                    <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <MapPin size={18} />
                      Location & Space Selection
                    </h3>
                   
                    <div className="space-y-4">
                      {/* Building Selection */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Select Building <span className="text-red-500">*</span>
                        </label>
                        <div className="flex gap-2">
                          <Select
                            placeholder="Select a building"
                            value={selectedBuilding?.id}
                            onChange={handleBuildingSelect}
                            className="flex-1"
                            size="large"
                            loading={loadingBuildings}
                          >
                            {buildings.map(building => (
                              <Option key={building.id} value={building.id}>
                                <div className="flex flex-col">
                                  <span className="font-medium">{building.name}</span>
                                  <span className="text-xs text-gray-500">
                                    {building.address} • {building.city}
                                  </span>
                                </div>
                              </Option>
                            ))}
                          </Select>
                          {selectedBuilding && (
                            <button
                              type="button"
                              onClick={clearLocationSelection}
                              className="px-3 py-2 bg-red-500 hover:bg-red-600 text-white rounded text-sm"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Floor Selection */}
                      {selectedBuilding && (
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Select Floor <span className="text-red-500">*</span>
                          </label>
                          <div className="flex gap-2">
                            <Select
                              placeholder="Select a floor"
                              value={selectedFloor?.id}
                              onChange={handleFloorSelect}
                              className="flex-1"
                              size="large"
                              loading={loadingFloors}
                            >
                              {floors.map(floor => (
                                <Option key={floor.id} value={floor.id}>
                                  <div className="flex items-center gap-2">
                                    <Layers size={14} />
                                    <span>Floor {floor.floor_number}</span>
                                    {floor.name && (
                                      <span className="text-gray-500 text-xs">({floor.name})</span>
                                    )}
                                  </div>
                                </Option>
                              ))}
                            </Select>
                          </div>
                        </div>
                      )}

                      {/* Space Types Grid */}
                      {selectedFloor && (
                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <label className="block text-xs font-medium text-gray-700">
                              Available Spaces on Floor {selectedFloor.floor_number} <span className="text-red-500">*</span>
                            </label>
                            {loadingSpaceTypes && (
                              <div className="flex items-center gap-2 text-xs text-blue-600">
                                <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                Loading spaces...
                              </div>
                            )}
                          </div>
                          
                          {spaceTypes.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {spaceTypes.map(spaceType => (
                                <SpaceTypeCard key={spaceType.space_type_id} spaceType={spaceType} />
                              ))}
                            </div>
                          ) : !loadingSpaceTypes ? (
                            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-center">
                              <Grid size={24} className="text-yellow-500 mx-auto mb-2" />
                              <p className="text-sm text-yellow-700">No available spaces found on this floor.</p>
                            </div>
                          ) : null}
                          
                          {selectedSpaceType && (
                            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                              <div className="flex justify-between items-center">
                                <div>
                                  <p className="text-sm font-medium text-green-800">
                                    <strong>Selected Space:</strong> {selectedSpaceType.space_type_name}
                                  </p>
                                  <p className="text-xs text-green-600 mt-1">
                                    Space Type ID: {selectedSpaceType.space_type_id} • 
                                    Price: ₹{selectedSpaceType.price_per_month}/month • 
                                    Available: {selectedSpaceType.available_quantity} units
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSpaceType(null);
                                    setSelectedSpaceTypeId('');
                                    setValue('space_type_id', '');
                                    setValue('monthly_fee_per_seat', '');
                                    setValue('inventory_type', '');
                                  }}
                                  className="text-xs text-red-500 hover:text-red-700"
                                >
                                  Clear selection
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Contract & Pricing Section */}
                  <div className="border rounded-lg p-4">
                    <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Building size={18} />
                      Contract Details
                    </h3>
                   
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Space Type ID <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          {...register('space_type_id', { required: 'Space type ID is required' })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
                          placeholder="Auto-filled from space selection"
                          value={selectedSpaceTypeId}
                          readOnly
                        />
                        {errors.space_type_id && (
                          <p className="text-red-500 text-xs mt-1">{errors.space_type_id.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Inventory Type (Display Only)
                        </label>
                        <input
                          type="text"
                          {...register('inventory_type')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-filled from proposal or space selection"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Total Seats (Display Only)
                        </label>
                        <input
                          type="number"
                          {...register('total_seats')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-filled from proposal"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Monthly Fee Per Seat (Display Only)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          {...register('monthly_fee_per_seat')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-filled from proposal or space selection"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Total Monthly Fee (Display Only)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          {...register('total_monthly_fee')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-calculated"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Security Deposit (Display Only)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          {...register('security_deposit')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-calculated"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Car Parking Fee (Display Only)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          {...register('car_parking_fee')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-filled from proposal"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Lock-in Period (Display Only)
                        </label>
                        <input
                          type="text"
                          {...register('lock_in_period')}
                          className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100 outline-none text-sm"
                          placeholder="Auto-filled from proposal"
                          readOnly
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Commencement Date <span className="text-red-500">*</span>
                        </label>
                        <DatePicker
                          value={commencementDate}
                          onChange={d => setValue('commencement_date', d)}
                          className="w-full text-sm"
                          format="DD/MM/YYYY"
                          disabledDate={disabledDate}
                        />
                        {errors.commencement_date && (
                          <p className="text-red-500 text-xs mt-1">{errors.commencement_date.message}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          End Date <span className="text-red-500">*</span>
                        </label>
                        <DatePicker
                          value={endDate}
                          onChange={d => setValue('end_date', d)}
                          className="w-full text-sm"
                          format="DD/MM/YYYY"
                          disabledDate={current => {
                            if (commencementDate) {
                              return current && current <= moment(commencementDate).endOf('day');
                            }
                            return disabledDate(current);
                          }}
                        />
                        {errors.end_date && (
                          <p className="text-red-500 text-xs mt-1">{errors.end_date.message}</p>
                        )}
                      </div>
                    </div>
                   
                    <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
                      <p className="text-xs text-blue-700">
                        <strong>Note:</strong> Only the fields marked with <span className="text-red-500">*</span> will be sent to the server.
                        Other fields are for display only and auto-filled from the selected proposal or space.
                      </p>
                    </div>
                  </div>

                  {/* Documents Section */}
                  <div className="border rounded-lg p-4">
                    <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <FileCheck size={18} />
                      Required Documents
                    </h3>
                   
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <DocumentUploadField
                        fieldName="certificate_of_incorporation"
                        label="Certificate of Incorporation"
                        required
                      />
                     
                      <DocumentUploadField
                        fieldName="gst_certificate"
                        label="GST Certificate"
                      />
                     
                      <DocumentUploadField
                        fieldName="pan_aadhaar"
                        label="PAN Card / Aadhaar Card"
                        required
                      />
                     
                      <DocumentUploadField
                        fieldName="moa_first_page"
                        label="MOA First Page"
                      />
                     
                      <DocumentUploadField
                        fieldName="authorization_letter"
                        label="Authorization Letter"
                      />
                     
                      <DocumentUploadField
                        fieldName="kyc_authorized_person"
                        label="KYC of Authorized Person"
                      />
                     
                      <DocumentUploadField
                        fieldName="kyc_directors"
                        label="KYC of Directors"
                      />
                    </div>
                  </div>

                  {/* Submit Buttons */}
                  <div className="flex gap-2 pt-3 border-t border-gray-200">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      {submitting ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          {editingId ? 'Updating...' : 'Submitting...'}
                        </>
                      ) : editingId ? (
                        'Update Application'
                      ) : (
                        'Submit Application'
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

            {/* Applications Table */}
            <div className="bg-white rounded border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Client Entity</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Entity Type</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Inventory Type</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Seats</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Monthly Fee</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Security Deposit</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Duration</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {loading ? (
                      <tr>
                        <td colSpan="10" className="px-3 py-8 text-center">
                          <div className="flex justify-center items-center">
                            <div className="w-6 h-6 border-3 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="ml-2 text-gray-600 text-sm">Loading applications...</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredApplications.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="px-3 py-8 text-center text-gray-500 text-sm">
                          <div className="flex flex-col items-center justify-center">
                            <FileText size={32} className="text-gray-300 mb-2" />
                            <p className="font-medium text-gray-900 mb-1">
                              {applications.length === 0 ? 'No applications found' : 'No matching applications'}
                            </p>
                            {applications.length === 0 && (
                              <button
                                onClick={() => setShowForm(true)}
                                className="text-orange-500 hover:text-orange-600 font-medium text-sm"
                              >
                                Create your first application
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredApplications.map(application => (
                        <tr key={application.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2">
                            <div className="font-medium text-gray-900">#{application.id}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-medium text-gray-900">
                              {application.client_entity_name || 'N/A'}
                            </div>
                            <div className="text-gray-500 text-xs">
                              {application.client_cin || 'No CIN'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="text-gray-900">{application.client_entity_type || 'N/A'}</div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="text-gray-900">
                              {application.inventory_type === 'DD' && 'Dedicated Desk'}
                              {application.inventory_type === 'PC' && 'Private Cabin'}
                              {application.inventory_type === 'CR' && 'Conference Room'}
                              {application.inventory_type === 'FLOOR' && 'Entire Floor'}
                              {!application.inventory_type && 'N/A'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="text-gray-900 font-medium">
                              {application.total_seats || '0'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-green-600">
                              ₹{application.total_monthly_fee || '0.00'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-orange-600">
                              ₹{application.security_deposit || '0.00'}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="text-gray-900 text-xs">
                              {application.commencement_date ? moment(application.commencement_date).format('DD MMM YY') : 'N/A'} - {' '}
                              {application.end_date ? moment(application.end_date).format('DD MMM YY') : 'N/A'}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-gray-500">
                            {application.created_at ? moment(application.created_at).format('DD MMM YY') : 'N/A'}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setViewingApplication(application)}
                                className="text-gray-400 hover:text-orange-600 p-1"
                                title="View Details"
                              >
                                <Eye size={16} />
                              </button>
                              <button
                                onClick={() => handleEdit(application)}
                                className="text-gray-400 hover:text-blue-600 p-1"
                                title="Edit Application"
                              >
                                <Edit size={16} />
                              </button>
                              <button
                                onClick={() => handleDownload(application.id, 'docx')}
                                className="text-gray-400 hover:text-green-600 p-1"
                                title="Download Application (DOCX)"
                              >
                                <Download size={16} />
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

      {/* View Application Modal */}
      {viewingApplication && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-gray-200 p-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Application Details</h3>
                <p className="text-gray-600 text-sm">Complete information about this coworking application</p>
              </div>
              <button
                onClick={() => setViewingApplication(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X size={20} />
              </button>
            </div>
           
            {/* Modal Content */}
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-80px)]">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left Column - Client Details */}
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-1 text-sm">
                      <User size={16} />
                      Client Information
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Entity Name:</span>
                        <span className="font-bold text-gray-900">{viewingApplication.client_entity_name || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Entity Type:</span>
                        <span className="text-gray-900">{viewingApplication.client_entity_type || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">CIN:</span>
                        <span className="font-mono text-gray-900">{viewingApplication.client_cin || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">PAN:</span>
                        <span className="font-mono text-gray-900">{viewingApplication.client_pan || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">GSTIN:</span>
                        <span className="font-mono text-gray-900">{viewingApplication.client_gstin || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start">
                        <span className="font-medium text-gray-600">Registered Address:</span>
                        <span className="text-gray-900 text-right">{viewingApplication.client_registered_address || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Nature of Business:</span>
                        <span className="text-gray-900">{viewingApplication.client_nature_of_business || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Contact Details */}
                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 text-sm">
                      Contact Information
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Correspondence Email:</span>
                        <span className="text-blue-600">{viewingApplication.client_correspondence_email || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Billing Email:</span>
                        <span className="text-blue-600">{viewingApplication.client_billing_email || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Contact:</span>
                        <span className="text-gray-900">{viewingApplication.client_contact || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Signatory:</span>
                        <span className="text-gray-900">{viewingApplication.client_signatory || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Designation:</span>
                        <span className="text-gray-900">{viewingApplication.client_signatory_designation || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Signatory Contact:</span>
                        <span className="text-gray-900">{viewingApplication.client_signatory_contact || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column - Contract & Financial Details */}
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-1 text-sm">
                      <Building size={16} />
                      Contract Details
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Space Type ID:</span>
                        <span className="text-gray-900 font-mono">{viewingApplication.space_type_id || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Proposal ID:</span>
                        <span className="text-gray-900 font-mono">#{viewingApplication.proposal_id || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Inventory Type:</span>
                        <span className="text-gray-900">
                          {viewingApplication.inventory_type === 'DD' && 'Dedicated Desk'}
                          {viewingApplication.inventory_type === 'PC' && 'Private Cabin'}
                          {viewingApplication.inventory_type === 'CR' && 'Conference Room'}
                          {viewingApplication.inventory_type === 'FLOOR' && 'Entire Floor'}
                          {!viewingApplication.inventory_type && 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Total Seats:</span>
                        <span className="text-gray-900">{viewingApplication.total_seats || '0'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Monthly Fee Per Seat:</span>
                        <span className="text-green-600">₹{viewingApplication.monthly_fee_per_seat || '0.00'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Car Parking Fee:</span>
                        <span className="text-gray-900">₹{viewingApplication.car_parking_fee || '0.00'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Lock-in Period:</span>
                        <span className="text-gray-900">{viewingApplication.lock_in_period || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Commencement Date:</span>
                        <span className="text-gray-900">
                          {viewingApplication.commencement_date ? moment(viewingApplication.commencement_date).format('DD MMM YYYY') : 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">End Date:</span>
                        <span className="text-gray-900">
                          {viewingApplication.end_date ? moment(viewingApplication.end_date).format('DD MMM YYYY') : 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Agreement Date:</span>
                        <span className="text-gray-900">
                          {viewingApplication.agreement_date ? moment(viewingApplication.agreement_date).format('DD MMM YYYY') : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Financial Details */}
                  <div className="bg-gray-50 rounded p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-1 text-sm">
                      <CreditCard size={16} />
                      Financial Details
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Total Monthly Fee:</span>
                        <span className="font-bold text-green-600">₹{viewingApplication.total_monthly_fee || '0.00'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Advance Amount:</span>
                        <span className="font-bold text-blue-600">₹{viewingApplication.advance_amount || '0.00'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-600">Security Deposit:</span>
                        <span className="font-bold text-orange-600">₹{viewingApplication.security_deposit || '0.00'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Document Status */}
              <div className="bg-gray-50 rounded p-3 mt-4">
                <h4 className="font-semibold text-gray-900 mb-2 text-sm">Document Status</h4>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_certificate_of_incorporation ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>Certificate of Incorporation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_gst_certificate ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>GST Certificate</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_pan_aadhaar ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>PAN/Aadhaar</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_moa_first_page ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>MOA First Page</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_authorization_letter ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>Authorization Letter</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_kyc_authorized_person ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>KYC Authorized Person</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${viewingApplication.has_kyc_directors ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span>KYC Directors</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-200">
                <button
                  onClick={() => setViewingApplication(null)}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-3 py-1.5 rounded font-medium text-sm"
                >
                  Close
                </button>
                <button
                  onClick={() => handleDownload(viewingApplication.id, 'docx')}
                  className="bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded font-medium text-sm flex items-center gap-1"
                >
                  <Download size={14} />
                  Download DOCX
                </button>
                <button
                  onClick={() => {
                    handleEdit(viewingApplication);
                    setViewingApplication(null);
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded font-medium text-sm flex items-center gap-1"
                >
                  <Edit size={14} />
                  Edit Application
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}