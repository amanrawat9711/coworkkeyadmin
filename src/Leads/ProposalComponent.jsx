import React, { useEffect, useState, useCallback } from "react";
import {
  createProposal,
  updateProposal,
  sendProposal,
  acceptProposal,
  rejectProposal,
  getSpacesByBuilding,
  getBuildings,
  getCustomers,
  getLeadById,
  getFloorsByBuilding,
  getSpaceTypesWithAssetsByFloor
} from "../api";
import toast from "react-hot-toast";
import {
  Building,
  Users,
  Phone,
  Mail,
  FileText,
  ChevronRight,
  ChevronLeft,
  Home,
  Layers,
  Package,
  Loader,
  IndianRupee,
  CheckCircle,
  AlertCircle,
  Calendar,
  User,
  CreditCard,
  Percent,
  Shield,
  Star,
  Check,
  Calculator,
  DollarSign,
  Clock,
  FileCheck,
  Plus,
  Edit,
  Send,
  ThumbsUp,
  X,
  TrendingUp,
  Target,
  Briefcase,
  CheckSquare,
  FileBarChart
} from "lucide-react";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const ProposalComponent = ({ leadId, editProposalId = null }) => {
  // State for dropdowns
  const [leads, setLeads] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [spaceTypesWithAssets, setSpaceTypesWithAssets] = useState([]);
  
  // State for selected data
  const [selectedLead, setSelectedLead] = useState(null);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedSpace, setSelectedSpace] = useState(null);
  
  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [createdProposalId, setCreatedProposalId] = useState(null);
  
  // Form data
  const [formData, setFormData] = useState({
    lead_id: leadId || "",
    pricing_mode: "",
    building_id: "",
    floor_id: "",
    space_type_id: "",
    negotiated_price: "",
    notes: "",
    description: "",
    discount_percent: 0,
    duration_days: "",
    lock_in_days: "",
    security_deposit: "",
    requested_seats: "",
    price_per_seat: "",
  });

  // --------------------------------------------------
  // Mobile detection and sidebar handling
  // --------------------------------------------------
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  // --------------------------------------------------
  // Calculate Total Values
  // --------------------------------------------------
  const calculateTotalOverview = () => {
    const isFloorBased = formData.pricing_mode === 'floor_based';
    const isSeatBased = formData.pricing_mode === 'seat_based';
   
    // Base values
    const negotiatedPrice = parseFloat(formData.negotiated_price) || 0;
    const requestedSeats = parseInt(formData.requested_seats) || 0;
    const pricePerSeat = parseFloat(formData.price_per_seat) || 0;
    const discountPercent = parseFloat(formData.discount_percent) || 0;
    const durationDays = parseInt(formData.duration_days) || 0;
    const securityDeposit = parseFloat(formData.security_deposit) || 0;
   
    let calculations = {
      originalMonthly: 0,
      discountAmount: 0,
      negotiatedMonthly: 0,
      durationMonths: 0,
      totalValue: 0,
      securityDepositDue: 0,
      totalPayable: 0,
      monthlyBreakdown: []
    };
   
    if (isFloorBased) {
      // Floor-based calculations
      calculations.originalMonthly = negotiatedPrice;
      calculations.discountAmount = calculations.originalMonthly * (discountPercent / 100);
      calculations.negotiatedMonthly = calculations.originalMonthly - calculations.discountAmount;
    } else if (isSeatBased) {
      // Seat-based calculations
      calculations.originalMonthly = requestedSeats * pricePerSeat;
      calculations.discountAmount = calculations.originalMonthly * (discountPercent / 100);
      calculations.negotiatedMonthly = calculations.originalMonthly - calculations.discountAmount;
    }
   
    // Common calculations
    calculations.durationMonths = durationDays / 30;
    calculations.totalValue = calculations.negotiatedMonthly * calculations.durationMonths;
    calculations.securityDepositDue = securityDeposit;
    calculations.totalPayable = calculations.totalValue;
   
    // Calculate monthly breakdown
    const totalMonths = Math.ceil(calculations.durationMonths);
    for (let i = 1; i <= totalMonths; i++) {
      let monthValue = calculations.negotiatedMonthly;
      if (i === totalMonths && calculations.durationMonths % 1 !== 0) {
        // Last month might be partial
        const remainingDays = durationDays % 30;
        monthValue = (remainingDays / 30) * calculations.negotiatedMonthly;
      }
      calculations.monthlyBreakdown.push({
        month: i,
        amount: monthValue,
        description: i === totalMonths && calculations.durationMonths % 1 !== 0
          ? `Month ${i} (Partial: ${durationDays % 30} days)`
          : `Month ${i}`
      });
    }
   
    return calculations;
  };

  // --------------------------------------------------
  // Load initial data
  // --------------------------------------------------
  useEffect(() => {
    const initializeData = async () => {
      try {
        setLoading(true);
        await fetchBuildings();
        if (leadId) {
          await fetchLeadDetails(leadId);
        } else {
          await fetchLeads();
        }
      } catch (error) {
        console.error("Initialization error:", error);
        toast.error("Failed to initialize data");
      } finally {
        setLoading(false);
      }
    };
  
    initializeData();
  }, [leadId]);

  // Fetch all leads for dropdown
  const fetchLeads = async () => {
    try {
      setLeadsLoading(true);
      const res = await getCustomers();
      console.log("Leads API Response:", res);
    
      let leadsData = [];
    
      if (Array.isArray(res)) {
        leadsData = res;
      } else if (res?.data) {
        leadsData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        leadsData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        leadsData = Array.isArray(res.body) ? res.body : [];
      }
    
      setLeads(leadsData);
    
      if (leadsData.length === 0) {
        toast.error("No leads found");
      }
    } catch (err) {
      console.error("Error fetching leads:", err);
      toast.error("Failed to load leads");
      setLeads([]);
    } finally {
      setLeadsLoading(false);
    }
  };

  // Fetch lead details
  const fetchLeadDetails = async (leadId) => {
    try {
      setLoading(true);
      const res = await getLeadById(leadId);
      console.log("Lead details API Response:", res);
    
      let leadData = null;
    
      if (Array.isArray(res)) {
        leadData = res[0];
      } else if (res?.data) {
        leadData = res.data;
      } else if (res?.body?.data) {
        leadData = res.body.data;
      } else if (res?.body) {
        leadData = res.body;
      } else {
        leadData = res;
      }
    
      if (leadData) {
        setSelectedLead(leadData);
        setFormData(prev => ({ ...prev, lead_id: leadId }));
      
        const customerName = leadData.customer?.customer_name || leadData.customer_name;
        toast.success(`Loaded lead: ${customerName}`);
      } else {
        toast.error("Could not load lead details");
      }
    } catch (err) {
      console.error("Error fetching lead details:", err);
      toast.error("Failed to load lead details");
    } finally {
      setLoading(false);
    }
  };

  // Fetch buildings
  const fetchBuildings = async () => {
    try {
      const res = await getBuildings();
      console.log("Buildings API Response:", res);
    
      let buildingsData = [];
    
      if (Array.isArray(res)) {
        buildingsData = res;
      } else if (res?.data) {
        buildingsData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        buildingsData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        buildingsData = Array.isArray(res.body) ? res.body : [];
      }
    
      setBuildings(buildingsData);
    
      if (buildingsData.length === 0) {
        toast.error("No buildings found");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load buildings");
      setBuildings([]);
    }
  };

  // When building is selected, fetch its floors
  const handleBuildingChange = async (e) => {
    const buildingId = e.target.value;
    const building = buildings.find(b => b.id == buildingId);
  
    setSelectedBuilding(building);
    setFormData(prev => ({
      ...prev,
      building_id: buildingId,
      floor_id: "",
      space_type_id: "",
      negotiated_price: "",
      requested_seats: "",
      price_per_seat: ""
    }));
    setSelectedFloor(null);
    setSelectedSpace(null);
    setFloors([]);
    setSpaces([]);
    setSpaceTypesWithAssets([]);
    
    if (!buildingId) return;
    
    try {
      setLoading(true);
      const res = await getFloorsByBuilding(buildingId);
      console.log("Floors API Response:", res);
    
      let floorsData = [];
    
      if (Array.isArray(res)) {
        floorsData = res;
      } else if (res?.data) {
        floorsData = Array.isArray(res.data) ? res.data : [];
      } else if (res?.body?.data) {
        floorsData = Array.isArray(res.body.data) ? res.body.data : [];
      } else if (res?.body) {
        floorsData = Array.isArray(res.body) ? res.body : [];
      }
    
      console.log("Processed floors data:", floorsData);
      setFloors(floorsData);
    
      if (floorsData.length === 0) {
        toast.error("No floors found for this building");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load floors");
    } finally {
      setLoading(false);
    }
  };

  // When floor is selected, fetch its spaces and space types with assets
  const handleFloorChange = async (e) => {
    const floorId = e.target.value;
    const floor = floors.find(f => f.id == floorId);
  
    setSelectedFloor(floor);
    setFormData(prev => ({
      ...prev,
      floor_id: floorId,
      space_type_id: "",
      negotiated_price: "",
      requested_seats: "",
      price_per_seat: ""
    }));
    setSelectedSpace(null);
    setSpaces([]);
    setSpaceTypesWithAssets([]);
    
    if (!floorId) return;
    
    try {
      setLoading(true);
      
      // Fetch regular spaces
      const res = await getSpacesByBuilding(formData.building_id, floorId);
      console.log("Spaces API Response:", res);
    
      let spacesData = [];
    
      // FIX: Handle the new response structure
      if (res?.body?.floors && Array.isArray(res.body.floors)) {
        console.log("Found floors array in response:", res.body.floors);
        // Find the floor that matches our floorId
        const floorData = res.body.floors.find(f => f.floor_id == floorId || f.id == floorId);
        console.log("Found floor data:", floorData);
        if (floorData?.spaces) {
          spacesData = floorData.spaces;
        }
      } else if (res?.body?.data && Array.isArray(res.body.data)) {
        console.log("Found data array in response");
        const floorData = res.body.data.find(f => f.floor_id == floorId || f.id == floorId);
        if (floorData?.spaces) {
          spacesData = floorData.spaces;
        }
      } else if (Array.isArray(res?.body)) {
        console.log("Response body is array");
        const floorData = res.body.find(f => f.floor_id == floorId || f.id == floorId);
        if (floorData?.spaces) {
          spacesData = floorData.spaces;
        }
      } else if (Array.isArray(res?.data)) {
        console.log("Response data is array");
        const floorData = res.data.find(f => f.floor_id == floorId || f.id == floorId);
        if (floorData?.spaces) {
          spacesData = floorData.spaces;
        }
      } else if (Array.isArray(res)) {
        console.log("Response is array");
        if (res[0]?.spaces) {
          const floorData = res.find(f => f.floor_id == floorId || f.id == floorId);
          spacesData = floorData?.spaces || [];
        } else {
          spacesData = res;
        }
      }
    
      console.log("Processed spaces data:", spacesData);
      setSpaces(spacesData);
    
      if (spacesData.length === 0 && formData.pricing_mode === 'floor_based') {
        toast.error("No spaces available on this floor");
      }
      
      // Fetch space types with assets
      if (formData.pricing_mode === 'floor_based') {
        await fetchSpaceTypesWithAssets(floorId);
      }
      
    } catch (err) {
      console.error(err);
      toast.error("Failed to load spaces");
    } finally {
      setLoading(false);
    }
  };

  // Fetch space types with assets for the selected floor
  const fetchSpaceTypesWithAssets = async (floorId) => {
    try {
      setLoading(true);
      const res = await getSpaceTypesWithAssetsByFloor(floorId);
      console.log("Space Types with Assets API Response:", res);
      
      if (res?.success && res?.body?.space_types) {
        setSpaceTypesWithAssets(res.body.space_types);
        
        // Auto-select the first available space type
        const availableSpaceType = res.body.space_types.find(st => st.available_quantity > 0);
        if (availableSpaceType && !formData.space_type_id) {
          setFormData(prev => ({ 
            ...prev, 
            space_type_id: availableSpaceType.space_type_id.toString(),
            negotiated_price: availableSpaceType.price_per_month || ""
          }));
          toast.success(`Auto-selected ${availableSpaceType.space_type_name}`);
        }
      }
    } catch (err) {
      console.error("Error fetching space types with assets:", err);
      toast.error("Failed to load space availability");
    } finally {
      setLoading(false);
    }
  };

  // Handle space type selection from space types with assets
  const handleSpaceTypeChange = (spaceType) => {
    setFormData(prev => ({ 
      ...prev, 
      space_type_id: spaceType.space_type_id.toString(),
      negotiated_price: spaceType.price_per_month || ""
    }));
    toast.success(`Selected ${spaceType.space_type_name}`);
  };

  // Handle pricing mode change
  const handlePricingModeChange = (mode) => {
    setFormData(prev => ({
      ...prev,
      pricing_mode: mode,
      space_type_id: "",
      negotiated_price: "",
      requested_seats: "",
      price_per_seat: ""
    }));
    setSelectedSpace(null);
    setSpaceTypesWithAssets([]);
    setErrors(prev => ({...prev, pricing_mode: undefined}));
  };

  // --------------------------------------------------
  // Navigation between steps
  // --------------------------------------------------
  const nextStep = () => {
    const validationErrors = validateCurrentStep();
    if (Object.keys(validationErrors).length === 0) {
      setErrors({});
      if (step < 5) {
        setStep(step + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      setErrors(validationErrors);
      Object.values(validationErrors).forEach(error => {
        toast.error(error);
      });
    }
  };

  const prevStep = () => {
    if (step > 1) {
      setStep(step - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Validate current step
  const validateCurrentStep = () => {
    const newErrors = {};
  
    switch (step) {
      case 1:
        if (!formData.lead_id) {
          newErrors.lead_id = "Please select a lead";
        }
        break;
      
      case 2:
        if (!formData.pricing_mode) {
          newErrors.pricing_mode = "Please select pricing mode";
        }
        break;
      
      case 3:
        if (!formData.building_id) {
          newErrors.building_id = "Please select a building";
        }
        break;
      
      case 4:
        if (!formData.floor_id) {
          newErrors.floor_id = "Please select a floor";
        }
      
        if (formData.pricing_mode === 'floor_based') {
          if (!formData.space_type_id) {
            newErrors.space_type_id = "Please select a space type";
          }
          if (!formData.negotiated_price) {
            newErrors.negotiated_price = "Please enter price";
          }
        } else if (formData.pricing_mode === 'seat_based') {
          if (!formData.requested_seats) {
            newErrors.requested_seats = "Please enter number of seats";
          }
          if (!formData.price_per_seat) {
            newErrors.price_per_seat = "Please enter price per seat";
          }
        }
        if (!formData.duration_days) {
          newErrors.duration_days = "Please enter duration in days";
        }
        break;
      
      default:
        break;
    }
  
    return newErrors;
  };

  // Validate all required fields before submission
  const validateAll = () => {
    const newErrors = {};
  
    if (!formData.pricing_mode) {
      newErrors.pricing_mode = "Pricing mode is required";
    }
    if (!formData.building_id) {
      newErrors.building_id = "Building is required";
    }
    if (!formData.floor_id) {
      newErrors.floor_id = "Floor is required";
    }
    if (!formData.duration_days) {
      newErrors.duration_days = "Duration is required";
    }
  
    return newErrors;
  };

  // --------------------------------------------------
  // Form Submit (Create / Update)
  // --------------------------------------------------
  const handleSubmit = async (e) => {
    e.preventDefault();
  
    const validationErrors = validateAll();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      Object.values(validationErrors).forEach(error => {
        toast.error(error);
      });
      return;
    }
    setSubmitting(true);
    setErrors({});
  
    try {
      // Prepare data for API - exactly matching your JSON structure
      const submitData = {
        lead_id: parseInt(formData.lead_id),
        pricing_mode: formData.pricing_mode,
        building_id: parseInt(formData.building_id),
        floor_id: parseInt(formData.floor_id),
        duration_days: parseInt(formData.duration_days),
        lock_in_days: parseInt(formData.lock_in_days) || 0,
        security_deposit: parseFloat(formData.security_deposit) || 0,
        discount_percent: parseFloat(formData.discount_percent) || 0,
        description: formData.description || "",
        notes: formData.notes || ""
      };
      // Add pricing mode specific fields
      if (formData.pricing_mode === 'floor_based') {
        submitData.space_type_id = parseInt(formData.space_type_id);
        submitData.negotiated_price = parseFloat(formData.negotiated_price) || 0;
      } else if (formData.pricing_mode === 'seat_based') {
        submitData.requested_seats = parseInt(formData.requested_seats) || 0;
        submitData.price_per_seat = parseFloat(formData.price_per_seat) || 0;
      }
      console.log("Submitting proposal data:", submitData);
      let response;
      if (editProposalId) {
        // For update: updateProposal(proposalId, data)
        response = await updateProposal(editProposalId, submitData);
        toast.success("Proposal updated successfully!", {
          duration: 4000,
          position: 'top-right',
          icon: '✅',
          style: {
            background: '#f59e0b',
            color: '#fff',
            fontWeight: '500',
            borderRadius: '10px',
            padding: '14px 18px',
            borderLeft: '4px solid #d97706',
          }
        });
      } else {
        // For create: createProposal(leadId, data)
        response = await createProposal(formData.lead_id, submitData);
       
        // Store the created proposal ID
        const proposalId = response?.data?.id || response?.id;
        setCreatedProposalId(proposalId);
       
        // Show enhanced success toast notification
        toast.custom((t) => (
          <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-6 py-4 rounded-xl shadow-lg max-w-md border-l-4 border-orange-400">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                  <CheckCircle size={22} className="text-white" />
                </div>
              </div>
              <div className="ml-4 flex-1">
                <div className="font-bold text-lg mb-1">Proposal Created Successfully! 🎉</div>
                <p className="text-orange-100 text-sm mb-2">Your proposal has been saved and is ready to be sent to the customer.</p>
                <div className="bg-white/10 rounded-lg p-2 mb-2">
                  <p className="text-orange-50 text-sm font-medium">Proposal ID: <span className="font-bold">#{proposalId || 'N/A'}</span></p>
                </div>
                <p className="text-orange-100 text-xs">You can now send this proposal to the customer or create another one.</p>
              </div>
              <button
                onClick={() => toast.dismiss(t.id)}
                className="ml-4 text-orange-100 hover:text-white flex-shrink-0"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        ), {
          duration: 5000,
          position: 'top-right',
        });
        // Show success modal
        setShowSuccessModal(true);
      
        // Reset form if creating new
        if (!leadId) {
          setFormData({
            lead_id: "",
            pricing_mode: "",
            building_id: "",
            floor_id: "",
            space_type_id: "",
            negotiated_price: "",
            notes: "",
            description: "",
            discount_percent: 0,
            duration_days: "",
            lock_in_days: "",
            security_deposit: "",
            requested_seats: "",
            price_per_seat: "",
          });
          setSelectedBuilding(null);
          setSelectedFloor(null);
          setSelectedSpace(null);
          setSelectedLead(null);
          setSpaces([]);
          setFloors([]);
          setSpaceTypesWithAssets([]);
          setStep(1);
        }
      }
    
    } catch (err) {
      console.error("Submit error:", err);
      const errorMessage = err.response?.data?.message ||
                          err.message ||
                          "Error saving proposal";
     
      toast.error(errorMessage, {
        duration: 4000,
        position: 'top-right',
        style: {
          background: '#ef4444',
          color: '#fff',
          fontWeight: '500',
          borderRadius: '10px',
          padding: '14px 18px',
          borderLeft: '4px solid #dc2626',
        }
      });
    
      if (err.response?.data?.errors) {
        setErrors(err.response.data.errors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSend = async () => {
    try {
      await sendProposal(editProposalId);
      toast.success("Proposal sent to customer!", {
        duration: 4000,
        position: 'top-right',
        style: {
          background: '#f59e0b',
          color: '#fff',
          fontWeight: '500',
          borderRadius: '10px',
          padding: '14px 18px',
          borderLeft: '4px solid #d97706',
        }
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send proposal");
    }
  };

  const handleAccept = async () => {
    try {
      await acceptProposal(editProposalId);
      toast.success("Proposal accepted!", {
        duration: 4000,
        position: 'top-right',
        style: {
          background: '#f59e0b',
          color: '#fff',
          fontWeight: '500',
          borderRadius: '10px',
          padding: '14px 18px',
          borderLeft: '4px solid #d97706',
        }
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to accept proposal");
    }
  };

  const handleReject = async () => {
    try {
      await rejectProposal(editProposalId);
      toast.success("Proposal rejected!", {
        duration: 4000,
        position: 'top-right',
        style: {
          background: '#ef4444',
          color: '#fff',
          fontWeight: '500',
          borderRadius: '10px',
          padding: '14px 18px',
          borderLeft: '4px solid #dc2626',
        }
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to reject proposal");
    }
  };

  // --------------------------------------------------
  // Success Modal Component
  // --------------------------------------------------
  const SuccessModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden animate-scale-in">
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-6 text-center">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="text-white" size={32} />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Proposal Created!</h3>
          <p className="text-orange-100">Your proposal has been successfully saved</p>
        </div>
       
        <div className="p-6">
          <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 mb-6 border border-orange-200">
            <div className="flex items-center justify-center mb-3">
              <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mr-3">
                <FileText className="text-orange-600" size={20} />
              </div>
              <div className="text-left">
                <p className="font-bold text-gray-800">Proposal #{createdProposalId || '000'}</p>
                <p className="text-sm text-gray-600">Ready for next steps</p>
              </div>
            </div>
          </div>
         
          <div className="space-y-3">
            <button
              onClick={() => setShowSuccessModal(false)}
              className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-semibold rounded-lg hover:from-orange-600 hover:to-amber-600 transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
            >
              Continue Creating Proposals
            </button>
            <button
              onClick={() => {
                setShowSuccessModal(false);
                // You can add navigation to proposals list here
              }}
              className="w-full py-3 border border-orange-200 text-orange-700 font-semibold rounded-lg hover:bg-orange-50 transition-all"
            >
              View All Proposals
            </button>
          </div>
         
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500 text-center">
              Want to send this proposal now? Go to the proposals list and click "Send"
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  // --------------------------------------------------
  // Render Total Overview Component
  // --------------------------------------------------
  const renderTotalOverview = () => {
    const calculations = calculateTotalOverview();
    const formatCurrency = (amount) => {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(amount);
    };
    return (
      <div className="bg-gradient-to-br from-gray-50 to-white rounded-xl border border-orange-200 p-5 shadow-sm mt-4">
        <h4 className="font-semibold text-gray-800 text-sm mb-3 flex items-center">
          <Calculator className="mr-2 text-orange-600" size={16} />
          Financial Summary
        </h4>
       
        <div className="space-y-3">
          {/* Original Monthly */}
          <div className="flex justify-between items-center py-2 px-3 bg-white rounded-lg border border-gray-100">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                <DollarSign className="text-orange-600" size={14} />
              </div>
              <span className="text-gray-600 font-medium">Original Monthly</span>
            </div>
            <span className="font-bold text-gray-800">{formatCurrency(calculations.originalMonthly)}</span>
          </div>
         
          {/* Discount */}
          {calculations.discountAmount > 0 && (
            <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-amber-50 to-amber-100 rounded-lg border border-amber-200">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center mr-2">
                  <Percent className="text-amber-600" size={14} />
                </div>
                <span className="text-gray-600 font-medium">Discount ({formData.discount_percent}%)</span>
              </div>
              <span className="font-bold text-red-600">-{formatCurrency(calculations.discountAmount)}</span>
            </div>
          )}
         
          {/* Negotiated Monthly */}
          <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                <CreditCard className="text-orange-600" size={14} />
              </div>
              <span className="text-gray-600 font-medium">Negotiated Monthly</span>
            </div>
            <span className="font-bold text-orange-600">{formatCurrency(calculations.negotiatedMonthly)}</span>
          </div>
         
          {/* Duration */}
          <div className="flex justify-between items-center py-2 px-3 bg-white rounded-lg border border-gray-100">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                <Calendar className="text-orange-600" size={14} />
              </div>
              <span className="text-gray-600 font-medium">Duration</span>
            </div>
            <div className="text-right">
              <div className="font-bold text-gray-800">{formData.duration_days} days</div>
              <div className="text-xs text-gray-500">({calculations.durationMonths.toFixed(1)} months)</div>
            </div>
          </div>
         
          {/* Total Value */}
          <div className="flex justify-between items-center py-3 px-3 bg-gradient-to-r from-amber-50 to-orange-100 rounded-lg border border-orange-200">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center mr-2">
                <FileCheck className="text-amber-600" size={16} />
              </div>
              <span className="text-gray-700 font-bold">Total Rental Value</span>
            </div>
            <span className="font-bold text-orange-700 text-lg">{formatCurrency(calculations.totalValue)}</span>
          </div>
         
          {/* Security Deposit */}
          <div className="space-y-2">
            <div className="flex justify-between items-center py-2 px-3 bg-white rounded-lg border border-gray-100">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                  <Shield className="text-orange-600" size={14} />
                </div>
                <span className="text-gray-600 font-medium">Security Deposit</span>
              </div>
              <span className="font-bold text-gray-800">{formatCurrency(parseFloat(formData.security_deposit) || 0)}</span>
            </div>
          </div>
         
          {/* Total Payable */}
          <div className="flex justify-between items-center py-3 px-3 bg-gradient-to-r from-orange-50 to-amber-100 rounded-xl border border-orange-200 mt-2 shadow-sm">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center mr-2">
                <CreditCard className="text-amber-600" size={16} />
              </div>
              <span className="text-gray-800 font-bold">Total Payable</span>
            </div>
            <span className="font-bold text-amber-700 text-lg">{formatCurrency(calculations.totalPayable)}</span>
          </div>
        </div>
      </div>
    );
  };

  // --------------------------------------------------
  // Render Components
  // --------------------------------------------------
  const renderStepIndicator = () => (
    <div className="relative mb-8">
      <div className="absolute top-4 left-0 right-0 h-0.5 bg-gray-200 -z-10"></div>
      <div className="flex items-center justify-between">
        {[1, 2, 3, 4, 5].map((stepNum) => (
          <div key={stepNum} className="flex flex-col items-center relative">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 border-2 transition-all duration-300 shadow-sm ${
              stepNum < step
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 border-orange-500 text-white shadow-orange-200'
                : stepNum === step
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 border-amber-500 text-white shadow-amber-200 animate-pulse'
                : 'bg-white border-gray-300 text-gray-400'
            }`}>
              {stepNum < step ? (
                <CheckCircle size={18} />
              ) : (
                <span className="font-bold text-sm">{stepNum}</span>
              )}
            </div>
            <span className={`text-xs font-semibold transition-all duration-300 whitespace-nowrap ${
              stepNum <= step ? 'text-gray-800' : 'text-gray-400'
            }`}>
              {stepNum === 1 && "Lead Selection"}
              {stepNum === 2 && "Pricing Mode"}
              {stepNum === 3 && "Property"}
              {stepNum === 4 && "Details"}
              {stepNum === 5 && "Review"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  const renderLeadDetails = () => {
    if (!selectedLead) return null;
    const customerName = selectedLead.customer?.customer_name || selectedLead.customer_name;
    return (
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 mb-4 border border-orange-200 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-800 text-sm flex items-center">
            <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
              <Users className="text-orange-600" size={16} />
            </div>
            Lead Information
          </h3>
          <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
            Active
          </span>
        </div>
      
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-gray-500 text-xs font-medium mb-1 uppercase tracking-wide">Customer Name</p>
            <p className="font-semibold text-gray-800 truncate flex items-center">
              <User className="mr-2 text-gray-400" size={14} />
              {customerName}
            </p>
          </div>
        
          <div>
            <p className="text-gray-500 text-xs font-medium mb-1 uppercase tracking-wide">Contact Person</p>
            <p className="font-semibold text-gray-800">{selectedLead.contact_person_name || customerName}</p>
          </div>
        
          <div className="col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
            <div className="flex items-center bg-white p-2 rounded-lg border border-gray-100">
              <Mail className="text-gray-400 mr-2" size={14} />
              <span className="text-gray-700 truncate">{selectedLead.contact_person_email || selectedLead.customer_email || "N/A"}</span>
            </div>
            <div className="flex items-center bg-white p-2 rounded-lg border border-gray-100">
              <Phone className="text-gray-400 mr-2" size={14} />
              <span className="text-gray-700">{selectedLead.contact_person_phone || selectedLead.contact_number || "N/A"}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderStep1 = () => {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
          <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center mr-3 shadow-sm">
              <User className="text-orange-600" size={20} />
            </div>
            Select Lead
          </h3>
          <p className="text-gray-600">Choose a lead to create a proposal for</p>
        </div>
      
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          {!leadId ? (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center">
                <Users className="mr-2" size={18} />
                Choose a Lead
              </label>
              {leadsLoading ? (
                <div className="flex flex-col items-center justify-center p-8">
                  <Loader className="animate-spin mr-2 text-orange-500 mb-3" size={24} />
                  <span className="text-gray-600">Loading leads...</span>
                  <span className="text-gray-400 text-sm mt-1">Please wait</span>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <select
                      className={`w-full p-3 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all appearance-none ${
                        errors.lead_id ? 'border-red-500' : 'border-gray-300'
                      }`}
                      value={formData.lead_id}
                      onChange={(e) => {
                        const selectedLeadId = e.target.value;
                        setFormData({...formData, lead_id: selectedLeadId});
                        setErrors(prev => ({...prev, lead_id: undefined}));
                        if (selectedLeadId) {
                          fetchLeadDetails(selectedLeadId);
                        } else {
                          setSelectedLead(null);
                        }
                      }}
                      required
                    >
                      <option value="">-- Select a Lead --</option>
                      {leads.map((lead) => {
                        const customerName = lead.customer?.customer_name || lead.customer_name;
                        const email = lead.contact_person_email || lead.customer_email;
                        return (
                          <option key={lead.id} value={lead.id}>
                            {customerName || `Lead #${lead.id}`} - {email || 'No email'}
                          </option>
                        );
                      })}
                    </select>
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
                      <ChevronRight className="text-gray-400" size={16} />
                    </div>
                  </div>
                  {errors.lead_id && (
                    <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                      <p className="text-red-600 text-sm flex items-center">
                        <AlertCircle size={14} className="mr-2" />
                        {errors.lead_id}
                      </p>
                    </div>
                  )}
                  <div className="flex justify-between items-center mt-3">
                    <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                      {leads.length} leads available
                    </span>
                    <button
                      onClick={fetchLeads}
                      className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center"
                    >
                      <RefreshCw size={12} className="mr-1" />
                      Refresh
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
              <div className="flex items-center">
                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mr-3">
                  <CheckCircle className="text-orange-600" size={20} />
                </div>
                <div>
                  <p className="text-gray-700 font-medium">
                    Creating proposal for <span className="font-bold">Lead ID: {leadId}</span>
                  </p>
                  <p className="text-gray-600 text-sm mt-1">Lead details loaded successfully</p>
                </div>
              </div>
            </div>
          )}
        </div>
      
        {selectedLead && renderLeadDetails()}
      
        <div className="flex justify-end pt-4">
          <button
            type="button"
            onClick={nextStep}
            disabled={!formData.lead_id}
            className={`px-5 py-3 rounded-xl text-sm font-medium flex items-center transition-all transform hover:scale-[1.02] ${
              !formData.lead_id
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-md hover:shadow-lg'
            }`}
          >
            Continue to Pricing Mode
            <ChevronRight className="ml-2" size={18} />
          </button>
        </div>
      </div>
    );
  };

  const renderStep2 = () => (
    <div className="space-y-4 animate-fade-in">
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
        <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center">
          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center mr-3 shadow-sm">
            <CreditCard className="text-orange-600" size={20} />
          </div>
          Pricing Mode
        </h3>
        <p className="text-gray-600">Select how you want to price this proposal</p>
      </div>
    
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          className={`cursor-pointer rounded-xl border-2 p-5 transition-all duration-300 hover:shadow-lg transform hover:-translate-y-1 ${
            formData.pricing_mode === 'floor_based'
              ? 'border-orange-500 bg-gradient-to-r from-orange-50 to-orange-100 shadow-md'
              : 'border-gray-200 hover:border-orange-300 hover:bg-orange-50'
          } ${errors.pricing_mode ? 'border-red-500' : ''}`}
          onClick={() => handlePricingModeChange('floor_based')}
        >
          <div className="flex items-center mb-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center mr-4 ${
              formData.pricing_mode === 'floor_based' ? 'bg-orange-100' : 'bg-gray-100'
            }`}>
              <Home className={`${formData.pricing_mode === 'floor_based' ? 'text-orange-600' : 'text-gray-600'}`} size={22} />
            </div>
            <div>
              <h4 className="font-bold text-gray-800 text-lg">Floor Based</h4>
              <p className="text-gray-600 text-sm mt-1">Rent entire floor or specific space</p>
            </div>
          </div>
          <ul className="space-y-2 text-sm text-gray-700">
            <li className="flex items-center">
              <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center mr-2">
                <Check size={12} className="text-orange-600" />
              </div>
              Fixed monthly pricing
            </li>
            <li className="flex items-center">
              <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center mr-2">
                <Check size={12} className="text-orange-600" />
              </div>
              Specific space selection
            </li>
            <li className="flex items-center">
              <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center mr-2">
                <Check size={12} className="text-orange-600" />
              </div>
              Best for established businesses
            </li>
          </ul>
          {formData.pricing_mode === 'floor_based' && (
            <div className="mt-4 pt-3 border-t border-orange-200">
              <span className="inline-flex items-center px-3 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                <Star size={12} className="mr-1" />
                Selected
              </span>
            </div>
          )}
        </div>
      
        <div
          className={`cursor-pointer rounded-xl border-2 p-5 transition-all duration-300 hover:shadow-lg transform hover:-translate-y-1 ${
            formData.pricing_mode === 'seat_based'
              ? 'border-orange-500 bg-gradient-to-r from-orange-50 to-orange-100 shadow-md'
              : 'border-gray-200 hover:border-orange-300 hover:bg-orange-50'
          } ${errors.pricing_mode ? 'border-red-500' : ''}`}
          onClick={() => handlePricingModeChange('seat_based')}
        >
          <div className="flex items-center mb-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center mr-4 ${
              formData.pricing_mode === 'seat_based' ? 'bg-orange-100' : 'bg-gray-100'
            }`}>
              <Users className={`${formData.pricing_mode === 'seat_based' ? 'text-orange-600' : 'text-gray-600'}`} size={22} />
            </div>
            <div>
              <h4 className="font-bold text-gray-800 text-lg">Seat Based</h4>
              <p className="text-gray-600 text-sm mt-1">Pricing based on number of seats</p>
            </div>
          </div>
          <ul className="space-y-2 text-sm text-gray-700">
            <li className="flex items-center">
              <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center mr-2">
                <Check size={12} className="text-orange-600" />
              </div>
              Pay per seat
            </li>
            <li className="flex items-center">
              <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center mr-2">
                <Check size={12} className="text-orange-600" />
              </div>
              Flexible scaling
            </li>
            <li className="flex items-center">
              <div className="w-5 h-5 bg-orange-100 rounded-full flex items-center justify-center mr-2">
                <Check size={12} className="text-orange-600" />
              </div>
              Best for growing teams
            </li>
          </ul>
          {formData.pricing_mode === 'seat_based' && (
            <div className="mt-4 pt-3 border-t border-orange-200">
              <span className="inline-flex items-center px-3 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                <Star size={12} className="mr-1" />
                Selected
              </span>
            </div>
          )}
        </div>
      </div>
    
      {errors.pricing_mode && (
        <div className="bg-gradient-to-r from-red-50 to-red-100 border border-red-200 rounded-xl p-4">
          <div className="flex items-center">
            <AlertCircle size={18} className="text-red-600 mr-3 flex-shrink-0" />
            <p className="text-red-700 font-medium">{errors.pricing_mode}</p>
          </div>
        </div>
      )}
    
      <div className="flex justify-between pt-4">
        <button
          type="button"
          onClick={prevStep}
          className="px-5 py-3 border border-gray-300 rounded-xl text-gray-700 text-sm font-medium hover:bg-gray-50 transition-all flex items-center hover:shadow-sm"
        >
          <ChevronLeft className="mr-2" size={18} />
          Back to Leads
        </button>
        <button
          type="button"
          onClick={nextStep}
          className={`px-5 py-3 rounded-xl text-sm font-medium flex items-center transition-all transform hover:scale-[1.02] ${
            !formData.pricing_mode
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-md hover:shadow-lg'
          }`}
        >
          Continue to Property
          <ChevronRight className="ml-2" size={18} />
        </button>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-4 animate-fade-in">
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
        <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center">
          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center mr-3 shadow-sm">
            <Building className="text-orange-600" size={20} />
          </div>
          Select Property
        </h3>
        <p className="text-gray-600">Choose the building for your proposal</p>
      </div>
    
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center">
          <Building className="mr-2" size={18} />
          Select Building
        </label>
        {loading && !buildings.length ? (
          <div className="flex flex-col items-center justify-center p-6">
            <Loader className="animate-spin mr-2 text-orange-500 mb-3" size={24} />
            <span className="text-gray-600">Loading buildings...</span>
            <span className="text-gray-400 text-sm mt-1">Fetching available properties</span>
          </div>
        ) : (
          <>
            <div className="relative">
              <select
                className={`w-full p-3 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all appearance-none ${
                  errors.building_id ? 'border-red-500' : 'border-gray-300'
                }`}
                value={formData.building_id}
                onChange={(e) => {
                  handleBuildingChange(e);
                  setErrors(prev => ({...prev, building_id: undefined}));
                }}
                required
              >
                <option value="">-- Select a Building --</option>
                {buildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name} • {building.address || building.location || 'No address'}
                  </option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
                <ChevronRight className="text-gray-400" size={16} />
              </div>
            </div>
            {errors.building_id && (
              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-600 text-sm flex items-center">
                  <AlertCircle size={14} className="mr-2" />
                  {errors.building_id}
                </p>
              </div>
            )}
            <div className="mt-3">
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                {buildings.length} buildings available
              </span>
            </div>
          </>
        )}
      </div>
    
      {selectedBuilding && (
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200 shadow-sm animate-slide-up">
          <div className="flex items-start mb-3">
            <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mr-3 flex-shrink-0">
              <Building className="text-orange-600" size={20} />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-gray-800 text-lg">{selectedBuilding.name}</h4>
                <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                  Selected
                </span>
              </div>
              <p className="text-gray-600 text-sm mt-1">{selectedBuilding.address}</p>
              <div className="grid grid-cols-2 gap-3 mt-3">
                {selectedBuilding.total_floors && (
                  <div className="bg-white rounded-lg p-3 border border-gray-100">
                    <p className="text-xs text-gray-500 font-medium mb-1">Total Floors</p>
                    <p className="font-bold text-gray-800 text-lg">{selectedBuilding.total_floors}</p>
                  </div>
                )}
                {selectedBuilding.total_spaces && (
                  <div className="bg-white rounded-lg p-3 border border-gray-100">
                    <p className="text-xs text-gray-500 font-medium mb-1">Total Spaces</p>
                    <p className="font-bold text-gray-800 text-lg">{selectedBuilding.total_spaces}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    
      <div className="flex justify-between pt-4">
        <button
          type="button"
          onClick={prevStep}
          className="px-5 py-3 border border-gray-300 rounded-xl text-gray-700 text-sm font-medium hover:bg-gray-50 transition-all flex items-center hover:shadow-sm"
        >
          <ChevronLeft className="mr-2" size={18} />
          Back to Pricing
        </button>
        <button
          type="button"
          onClick={nextStep}
          disabled={!formData.building_id}
          className={`px-5 py-3 rounded-xl text-sm font-medium flex items-center transition-all transform hover:scale-[1.02] ${
            !formData.building_id
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-md hover:shadow-lg'
          }`}
        >
          Continue to Details
          <ChevronRight className="ml-2" size={18} />
        </button>
      </div>
    </div>
  );

  const renderStep4 = () => {
    const isFloorBased = formData.pricing_mode === 'floor_based';
    const isSeatBased = formData.pricing_mode === 'seat_based';
  
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
          <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center mr-3 shadow-sm">
              <Layers className="text-orange-600" size={20} />
            </div>
            Proposal Details
          </h3>
          <p className="text-gray-600">Configure the specifics of your proposal</p>
        </div>
      
        {/* Floor Selection */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center">
            <Layers className="mr-2" size={18} />
            Select Floor
          </label>
          <div className="relative">
            <select
              className={`w-full p-3 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all appearance-none ${
                errors.floor_id ? 'border-red-500' : 'border-gray-300'
              }`}
              value={formData.floor_id}
              onChange={(e) => {
                handleFloorChange(e);
                setErrors(prev => ({...prev, floor_id: undefined}));
              }}
              required
              disabled={!floors.length || loading}
            >
              <option value="">-- Select Floor --</option>
              {floors.map((floor) => (
                <option key={floor.id} value={floor.id}>
                  Floor {floor.floor_number || floor.floor_id} • {floor.floor_name || 'No name'}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
              <ChevronRight className="text-gray-400" size={16} />
            </div>
          </div>
          {errors.floor_id && (
            <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-600 text-sm flex items-center">
                <AlertCircle size={14} className="mr-2" />
                {errors.floor_id}
              </p>
            </div>
          )}
          {loading && floors.length === 0 && (
            <div className="mt-2 p-2 bg-orange-50 border border-orange-200 rounded-lg">
              <p className="text-orange-600 text-sm flex items-center">
                <Loader className="animate-spin mr-2" size={14} />
                Loading floors...
              </p>
            </div>
          )}
        </div>
      
        {selectedFloor && (
          <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200 shadow-sm animate-slide-up">
            <div className="flex items-center mb-2">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mr-3">
                <Layers className="text-orange-600" size={20} />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-gray-800 text-lg">
                  Floor {selectedFloor.floor_number || selectedFloor.floor_id}
                  {selectedFloor.floor_name && ` • ${selectedFloor.floor_name}`}
                </h4>
                {selectedFloor.total_spaces && (
                  <p className="text-gray-600 text-sm mt-1">
                    {selectedFloor.total_spaces} spaces available
                  </p>
                )}
              </div>
              <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full">
                Selected
              </span>
            </div>
          </div>
        )}
      
        {/* Conditional Fields based on Pricing Mode */}
        {isFloorBased && formData.floor_id && (
          <div className="space-y-4">
            {/* Space Types with Availability */}
            {spaceTypesWithAssets.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                <h4 className="font-bold text-gray-800 text-lg mb-4 flex items-center">
                  <Package className="mr-2 text-orange-600" size={20} />
                  Available Space Types
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {spaceTypesWithAssets.map((spaceType) => (
                    <div 
                      key={spaceType.space_type_id}
                      className={`border rounded-lg p-4 cursor-pointer transition-all duration-200 hover:shadow-md ${
                        formData.space_type_id === spaceType.space_type_id.toString()
                          ? 'border-orange-500 bg-orange-50'
                          : 'border-gray-200 hover:border-orange-300'
                      }`}
                      onClick={() => handleSpaceTypeChange(spaceType)}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <h5 className="font-semibold text-gray-800">{spaceType.space_type_name}</h5>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          spaceType.badge_color === 'danger'
                            ? 'bg-red-100 text-red-800'
                            : spaceType.badge_color === 'success'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {spaceType.badge}
                        </span>
                      </div>
                      
                      <div className="space-y-3">
                        {/* Pricing */}
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Price/Month:</span>
                          <span className="font-bold text-orange-600">
                            ₹{parseFloat(spaceType.price_per_month || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        
                        {/* Availability */}
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="bg-gray-50 p-2 rounded">
                            <div className="text-gray-500">Total</div>
                            <div className="font-bold text-gray-800">{spaceType.total_quantity}</div>
                          </div>
                          <div className="bg-green-50 p-2 rounded">
                            <div className="text-green-600">Available</div>
                            <div className="font-bold text-green-700">{spaceType.available_quantity}</div>
                          </div>
                        </div>
                        
                        {/* Amenities */}
                        {spaceType.amenities && spaceType.amenities.length > 0 && (
                          <div className="mt-2">
                            <div className="text-xs text-gray-500 mb-1">Amenities:</div>
                            <div className="flex flex-wrap gap-1">
                              {spaceType.amenities.slice(0, 3).map((amenity, index) => (
                                <span key={index} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                                  {amenity}
                                </span>
                              ))}
                              {spaceType.amenities.length > 3 && (
                                <span className="px-2 py-1 bg-gray-100 text-gray-500 text-xs rounded">
                                  +{spaceType.amenities.length - 3} more
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {formData.space_type_id === spaceType.space_type_id.toString() && (
                        <div className="mt-3 pt-3 border-t border-orange-200 flex items-center justify-center">
                          <CheckCircle className="text-orange-600 mr-1" size={16} />
                          <span className="text-sm text-orange-600 font-medium">Selected</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          
            {/* Floor Based Pricing Fields */}
            {formData.space_type_id && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                      <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                        <IndianRupee className="text-orange-600" size={14} />
                      </div>
                      Monthly Price (₹)
                    </label>
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">
                        ₹
                      </div>
                      <input
                        type="number"
                        className={`w-full p-3 pl-10 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all ${
                          errors.negotiated_price ? 'border-red-500' : 'border-gray-300'
                        }`}
                        value={formData.negotiated_price}
                        onChange={(e) => {
                          setFormData({ ...formData, negotiated_price: e.target.value });
                          setErrors(prev => ({...prev, negotiatediated_price: undefined}));
                        }}
                        placeholder="e.g., 150000"
                        required
                        min="0"
                        step="1000"
                      />
                    </div>
                    {errors.negotiated_price && (
                      <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-red-600 text-sm flex items-center">
                          <AlertCircle size={14} className="mr-2" />
                          {errors.negotiated_price}
                        </p>
                      </div>
                    )}
                  </div>
                
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                      <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                        <Calendar className="text-orange-600" size={14} />
                      </div>
                      Duration (days)
                    </label>
                    <input
                      type="number"
                      className={`w-full p-3 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all ${
                        errors.duration_days ? 'border-red-500' : 'border-gray-300'
                      }`}
                      value={formData.duration_days}
                      onChange={(e) => {
                        setFormData({ ...formData, duration_days: e.target.value });
                        setErrors(prev => ({...prev, duration_days: undefined}));
                      }}
                      placeholder="e.g., 180"
                      required
                      min="30"
                    />
                    {errors.duration_days && (
                      <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-red-600 text-sm flex items-center">
                          <AlertCircle size={14} className="mr-2" />
                          {errors.duration_days}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Lock-in Period (days)
                    </label>
                    <input
                      type="number"
                      className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                      value={formData.lock_in_days}
                      onChange={(e) => setFormData({ ...formData, lock_in_days: e.target.value })}
                      placeholder="e.g., 90"
                      min="0"
                    />
                  </div>
                
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                      <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                        <Percent className="text-orange-600" size={14} />
                      </div>
                      Discount (%)
                    </label>
                    <input
                      type="number"
                      className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                      value={formData.discount_percent}
                      onChange={(e) => setFormData({ ...formData, discount_percent: e.target.value })}
                      placeholder="e.g., 5"
                      min="0"
                      max="100"
                    />
                  </div>
                
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                      <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                        <Shield className="text-orange-600" size={14} />
                      </div>
                      Security Deposit (₹)
                    </label>
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">
                        ₹
                      </div>
                      <input
                        type="number"
                        className="w-full p-3 pl-10 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                        value={formData.security_deposit}
                        onChange={(e) => setFormData({ ...formData, security_deposit: e.target.value })}
                        placeholder="e.g., 150000"
                        min="0"
                        step="1000"
                      />
                    </div>
                  </div>
                </div>
         
              
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                    <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                      <FileText className="text-orange-600" size={14} />
                    </div>
                    Description
                  </label>
                  <textarea
                    className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe the proposal terms, conditions, or special requirements..."
                    rows="3"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      
        {isSeatBased && formData.floor_id && (
          <div className="space-y-4">
            {/* Seat Based Pricing Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <Users className="text-orange-600" size={14} />
                  </div>
                  Requested Seats
                </label>
                <input
                  type="number"
                  className={`w-full p-3 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all ${
                    errors.requested_seats ? 'border-red-500' : 'border-gray-300'
                  }`}
                  value={formData.requested_seats}
                  onChange={(e) => {
                    setFormData({ ...formData, requested_seats: e.target.value });
                    setErrors(prev => ({...prev, requested_seats: undefined}));
                  }}
                  placeholder="e.g., 15"
                  required
                  min="1"
                />
                {errors.requested_seats && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-600 text-sm flex items-center">
                      <AlertCircle size={14} className="mr-2" />
                      {errors.requested_seats}
                    </p>
                  </div>
                )}
              </div>
            
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <IndianRupee className="text-orange-600" size={14} />
                  </div>
                  Price per Seat (₹/month)
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">
                    ₹
                  </div>
                  <input
                    type="number"
                    className={`w-full p-3 pl-10 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all ${
                      errors.price_per_seat ? 'border-red-500' : 'border-gray-300'
                    }`}
                    value={formData.price_per_seat}
                    onChange={(e) => {
                      setFormData({ ...formData, price_per_seat: e.target.value });
                      setErrors(prev => ({...prev, price_per_seat: undefined}));
                    }}
                    placeholder="e.g., 500"
                    required
                    min="0"
                    step="10"
                  />
                </div>
                {errors.price_per_seat && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-600 text-sm flex items-center">
                      <AlertCircle size={14} className="mr-2" />
                      {errors.price_per_seat}
                    </p>
                  </div>
                )}
              </div>
            </div>
          
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <Calendar className="text-orange-600" size={14} />
                  </div>
                  Duration (days)
                </label>
                <input
                  type="number"
                  className={`w-full p-3 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all ${
                    errors.duration_days ? 'border-red-500' : 'border-gray-300'
                  }`}
                  value={formData.duration_days}
                  onChange={(e) => {
                    setFormData({ ...formData, duration_days: e.target.value });
                    setErrors(prev => ({...prev, duration_days: undefined}));
                  }}
                  placeholder="e.g., 90"
                  required
                  min="30"
                />
                {errors.duration_days && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-600 text-sm flex items-center">
                      <AlertCircle size={14} className="mr-2" />
                      {errors.duration_days}
                    </p>
                  </div>
                )}
              </div>
            
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <Percent className="text-orange-600" size={14} />
                  </div>
                  Discount (%)
                </label>
                <input
                  type="number"
                  className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                  value={formData.discount_percent}
                  onChange={(e) => setFormData({ ...formData, discount_percent: e.target.value })}
                  placeholder="e.g., 10"
                  min="0"
                  max="100"
                />
              </div>
            
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Lock-in Period (days)
                </label>
                <input
                  type="number"
                  className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                  value={formData.lock_in_days}
                  onChange={(e) => setFormData({ ...formData, lock_in_days: e.target.value })}
                  placeholder="e.g., 30"
                  min="0"
                />
              </div>
            </div>
          
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <Shield className="text-orange-600" size={14} />
                  </div>
                  Security Deposit (₹)
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">
                    ₹
                  </div>
                  <input
                    type="number"
                    className="w-full p-3 pl-10 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                    value={formData.security_deposit}
                    onChange={(e) => setFormData({ ...formData, security_deposit: e.target.value })}
                    placeholder="e.g., 50000"
                    min="0"
                    step="1000"
                  />
                </div>
              </div>
            </div>
          
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                  <FileText className="text-orange-600" size={14} />
                </div>
                Description
              </label>
              <textarea
                className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe the proposal terms, conditions, or special requirements..."
                rows="3"
              />
            </div>
          </div>
        )}
      
        {/* Total Overview */}
        {(isFloorBased && formData.negotiated_price && formData.duration_days) ||
         (isSeatBased && formData.requested_seats && formData.price_per_seat && formData.duration_days) ?
          renderTotalOverview() : null}
      
        <div className="flex justify-between pt-4">
          <button
            type="button"
            onClick={prevStep}
            className="px-5 py-3 border border-gray-300 rounded-xl text-gray-700 text-sm font-medium hover:bg-gray-50 transition-all flex items-center hover:shadow-sm"
          >
            <ChevronLeft className="mr-2" size={18} />
            Back to Property
          </button>
          <button
            type="button"
            onClick={nextStep}
            disabled={
              !formData.floor_id ||
              (isFloorBased && (!formData.space_type_id || !formData.negotiated_price || !formData.duration_days)) ||
              (isSeatBased && (!formData.requested_seats || !formData.price_per_seat || !formData.duration_days))
            }
            className={`px-5 py-3 rounded-xl text-sm font-medium flex items-center transition-all transform hover:scale-[1.02] ${
              !formData.floor_id ||
              (isFloorBased && (!formData.space_type_id || !formData.negotiated_price || !formData.duration_days)) ||
              (isSeatBased && (!formData.requested_seats || !formData.price_per_seat || !formData.duration_days))
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-md hover:shadow-lg'
            }`}
          >
            Review Proposal
            <ChevronRight className="ml-2" size={18} />
          </button>
        </div>
      </div>
    );
  };

  const renderStep5 = () => {
    const isFloorBased = formData.pricing_mode === 'floor_based';
    const isSeatBased = formData.pricing_mode === 'seat_based';
    const calculations = calculateTotalOverview();
   
    const formatCurrency = (amount) => {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(amount);
    };
  
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-200">
          <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center mr-3 shadow-sm">
              <CheckCircle className="text-orange-600" size={20} />
            </div>
            Review & Submit
          </h3>
          <p className="text-gray-600">Review your proposal before submission</p>
        </div>
      
        {/* Main Summary Card */}
        <div className="bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Lead & Property */}
            <div className="space-y-4">
              {/* Lead Info */}
              <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                <h4 className="font-semibold text-gray-800 text-sm mb-3 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <User className="text-orange-600" size={14} />
                  </div>
                  Lead Information
                </h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-600 font-medium">Customer:</span>
                    <span className="font-semibold text-gray-800 truncate">{selectedLead?.customer?.customer_name || selectedLead?.customer_name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-600 font-medium">Contact:</span>
                    <span className="font-medium text-gray-700 truncate">{selectedLead?.contact_person_name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-600 font-medium">Email:</span>
                    <span className="font-medium text-gray-700 truncate">{selectedLead?.contact_person_email || selectedLead?.customer_email || 'N/A'}</span>
                  </div>
                </div>
              </div>
            
              {/* Property Info */}
              <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                <h4 className="font-semibold text-gray-800 text-sm mb-3 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <Building className="text-orange-600" size={14} />
                  </div>
                  Property Details
                </h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="text-gray-600 font-medium">Building:</span>
                    <span className="font-semibold text-gray-800">{selectedBuilding?.name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-600 font-medium">Floor:</span>
                    <span className="font-medium text-gray-700">Floor {selectedFloor?.floor_number || selectedFloor?.floor_id || 'N/A'}</span>
                  </div>
                  {isFloorBased && (
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-600 font-medium">Space Type:</span>
                      <span className="font-medium text-gray-700">
                        {spaceTypesWithAssets.find(st => st.space_type_id.toString() === formData.space_type_id)?.space_type_name || 'N/A'}
                      </span>
                    </div>
                  )}
                  {isSeatBased && (
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-600 font-medium">Seats:</span>
                      <span className="font-medium text-gray-700">{formData.requested_seats || 0} seats</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          
            {/* Middle Column - Pricing Summary */}
            <div className="space-y-4">
              {/* Pricing Summary */}
              <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                <h4 className="font-semibold text-gray-800 text-sm mb-3 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <CreditCard className="text-orange-600" size={14} />
                  </div>
                  Pricing Summary
                </h4>
                <div className="space-y-3 text-sm">
                  {isFloorBased ? (
                    <>
                      <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
                        <span className="text-gray-700 font-semibold">Monthly Price:</span>
                        <span className="font-bold text-orange-600">{formatCurrency(parseFloat(formData.negotiated_price) || 0)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600">Duration:</span>
                        <span className="font-medium">{formData.duration_days || 0} days</span>
                      </div>
                      {formData.discount_percent > 0 && (
                        <div className="flex justify-between items-center py-2">
                          <span className="text-gray-600">Discount:</span>
                          <span className="font-medium text-orange-500">{formData.discount_percent}%</span>
                        </div>
                      )}
                      {formData.security_deposit > 0 && (
                        <div className="flex justify-between items-center py-2">
                          <span className="text-gray-600">Security Deposit:</span>
                          <span className="font-medium">{formatCurrency(parseFloat(formData.security_deposit) || 0)}</span>
                        </div>
                      )}
                    
                      {formData.lock_in_days > 0 && (
                        <div className="flex justify-between items-center py-2">
                          <span className="text-gray-600">Lock-in Period:</span>
                          <span className="font-medium">{formData.lock_in_days} days</span>
                        </div>
                      )}
                    </>
                  ) : isSeatBased ? (
                    <>
                      <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
                        <span className="text-gray-700 font-semibold">Original Monthly:</span>
                        <span className="font-bold text-gray-800">{formatCurrency(calculations.originalMonthly)}</span>
                      </div>
                      {calculations.discountAmount > 0 && (
                        <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-amber-50 to-amber-100 rounded-lg border border-amber-200">
                          <span className="text-gray-600">Discount ({formData.discount_percent}%):</span>
                          <span className="font-medium text-red-500">-{formatCurrency(calculations.discountAmount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
                        <span className="text-gray-700 font-semibold">Negotiated Monthly:</span>
                        <span className="font-bold text-orange-600">{formatCurrency(calculations.negotiatedMonthly)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-amber-50 to-amber-100 rounded-lg border border-amber-200">
                        <span className="text-gray-700 font-semibold">Total Rental Value:</span>
                        <span className="font-bold text-orange-700">{formatCurrency(calculations.totalValue)}</span>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          
            {/* Right Column - Total Overview */}
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-orange-50 to-white rounded-xl border border-orange-200 p-4 shadow-sm">
                <h4 className="font-semibold text-gray-800 text-sm mb-4 flex items-center">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                    <Calculator className="text-orange-600" size={16} />
                  </div>
                  Total Overview
                </h4>
                <div className="space-y-3">
                  {/* Total Rental Value */}
                  <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
                    <span className="text-gray-700 font-bold">Total Rental Value:</span>
                    <span className="font-bold text-orange-700 text-base">{formatCurrency(calculations.totalValue)}</span>
                  </div>
                 
                  {/* Security Deposit */}
                  <div className="flex justify-between items-center py-2 px-3 bg-white rounded-lg border border-gray-100">
                    <span className="text-gray-600 font-medium">Security Deposit:</span>
                    <span className="font-bold text-gray-800">{formatCurrency(parseFloat(formData.security_deposit) || 0)}</span>
                  </div>
                 
                  {calculations.securityDepositDue > 0 && (
                    <div className="flex justify-between items-center py-2 px-3 bg-gradient-to-r from-amber-50 to-amber-100 rounded-lg border border-amber-200">
                      <span className="text-gray-600 font-medium">Deposit Due:</span>
                      <span className="font-bold text-amber-700">{formatCurrency(calculations.securityDepositDue)}</span>
                    </div>
                  )}
                 
                  {/* Total Payable */}
                  <div className="flex justify-between items-center py-3 px-3 bg-gradient-to-r from-orange-50 to-amber-100 rounded-lg border border-orange-200 mt-2 shadow-sm">
                    <span className="text-gray-800 font-bold">Total Payable:</span>
                    <span className="font-bold text-amber-700 text-lg">{formatCurrency(calculations.totalPayable)}</span>
                  </div>
                 
                  {/* Duration Summary */}
                  <div className="text-xs text-gray-500 text-center mt-2 pt-2 border-t border-gray-200">
                    {calculations.durationMonths.toFixed(1)} months ({formData.duration_days} days)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      
        {/* Description */}
        {formData.description && (
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <h4 className="font-semibold text-gray-800 text-sm mb-3 flex items-center">
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
                <FileText className="text-orange-600" size={14} />
              </div>
              Description
            </h4>
            <p className="text-gray-600 text-sm bg-gray-50 p-3 rounded-lg border border-gray-100">
              {formData.description}
            </p>
          </div>
        )}
      
        {/* Notes Section */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center">
            <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-2">
              <AlertCircle className="text-orange-600" size={16} />
            </div>
            Additional Notes (Optional)
          </label>
          <textarea
            className="w-full p-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Add any special terms, conditions, or notes for internal use..."
            rows="2"
          />
          <p className="text-xs text-gray-500 mt-2">
            These notes are for internal use only and won't be shown to the customer.
          </p>
        </div>
      
        <div className="flex justify-between pt-4">
          <button
            type="button"
            onClick={prevStep}
            className="px-5 py-3 border border-gray-300 rounded-xl text-gray-700 text-sm font-medium hover:bg-gray-50 transition-all flex items-center hover:shadow-sm"
          >
            <ChevronLeft className="mr-2" size={18} />
            Back to Details
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`px-5 py-3 rounded-xl text-sm font-medium flex items-center transition-all transform hover:scale-[1.02] ${
              submitting
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 opacity-75 cursor-wait'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-md hover:shadow-lg'
            }`}
            onClick={handleSubmit}
          >
            {submitting ? (
              <>
                <Loader className="animate-spin mr-2" size={18} />
                {editProposalId ? 'Updating...' : 'Creating...'}
              </>
            ) : (
              <>
                <CheckSquare className="mr-2" size={18} />
                {editProposalId ? 'Update Proposal' : 'Create Proposal'}
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  // --------------------------------------------------
  // Main Render
  // --------------------------------------------------
  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-orange-50">
      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarOpen={setIsMobileSidebarOpen}
      />
      <div
        className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
        style={{ marginLeft: isMobile ? '0' : (sidebarCollapsed ? '4rem' : '16rem') }}
      >
        <Navbar onSidebarToggle={handleSidebarToggle} showHamburger={isMobile || !sidebarCollapsed} />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-3 md:p-6 mt-14">
          <div className="max-w-7xl mx-auto">
            {/* Main Form Card */}
            <div className="bg-white rounded-2xl shadow-xl p-4 md:p-8 mb-4 border border-gray-100">
              <div className="mb-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-4">
                  <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-1">
                      {editProposalId ? (
                        <span className="flex items-center">
                          <Edit className="mr-3 text-orange-600" size={24} />
                          Update Proposal
                        </span>
                      ) : (
                        <span className="flex items-center">
                          <Plus className="mr-3 text-orange-600" size={24} />
                          Create New Proposal
                        </span>
                      )}
                    </h1>
                    <p className="text-gray-600 text-sm md:text-base">
                      Follow the steps below to create a professional proposal for your lead
                    </p>
                  </div>
                  {editProposalId && (
                    <div className="mt-2 md:mt-0">
                      <span className="inline-flex items-center px-3 py-1 bg-gradient-to-r from-orange-100 to-orange-200 text-orange-800 text-xs font-medium rounded-full">
                        <Target className="mr-1" size={12} />
                        Editing Mode
                      </span>
                    </div>
                  )}
                </div>
              </div>
            
              {/* Step Indicator */}
              {renderStepIndicator()}
            
              {/* Form */}
              {loading && step === 1 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader className="animate-spin text-orange-500 mb-4" size={32} />
                  <p className="text-gray-600 text-lg mb-1">Loading proposal form...</p>
                  <p className="text-gray-400 text-sm">Preparing your workspace</p>
                </div>
              ) : (
                <div className="min-h-[500px]">
                  {step === 1 && renderStep1()}
                  {step === 2 && renderStep2()}
                  {step === 3 && renderStep3()}
                  {step === 4 && renderStep4()}
                  {step === 5 && renderStep5()}
                </div>
              )}
            </div>
            {/* Action Buttons for existing proposals */}
            {editProposalId && (
              <div className="bg-white rounded-2xl shadow-xl p-6 mt-4 border border-gray-100">
                <h3 className="font-bold text-lg text-gray-800 mb-4 flex items-center">
                  <Briefcase className="mr-2 text-orange-600" size={20} />
                  Proposal Actions
                </h3>
                <div className="flex flex-wrap gap-3">
                  <button
                    className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white px-5 py-3 rounded-xl text-sm font-medium flex items-center shadow-md hover:shadow-lg transition-all transform hover:scale-[1.02]"
                    onClick={handleSend}
                  >
                    <Send size={16} className="mr-2" />
                    Send to Customer
                  </button>
                  <button
                    className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white px-5 py-3 rounded-xl text-sm font-medium flex items-center shadow-md hover:shadow-lg transition-all transform hover:scale-[1.02]"
                    onClick={handleAccept}
                  >
                    <CheckSquare size={16} className="mr-2" />
                    Accept Proposal
                  </button>
                  <button
                    className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-5 py-3 rounded-xl text-sm font-medium flex items-center shadow-md hover:shadow-lg transition-all transform hover:scale-[1.02]"
                    onClick={handleReject}
                  >
                    <X size={16} className="mr-2" />
                    Reject Proposal
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
      {/* Success Modal */}
      {showSuccessModal && <SuccessModal />}
      {/* Add CSS for animations */}
      <style jsx>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
       
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
       
        @keyframes scale-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
       
        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }
       
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
       
        .animate-scale-in {
          animation: scale-in 0.2s ease-out;
        }
       
        /* Responsive improvements */
        @media (max-width: 768px) {
          .proposal-form {
            padding: 1rem;
          }
         
          .step-indicator {
            overflow-x: auto;
          }
         
          .grid-cols-1 {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

// Add missing RefreshCw icon component
const RefreshCw = ({ className, size = 16 }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 16h5v5" />
  </svg>
);

export default ProposalComponent;