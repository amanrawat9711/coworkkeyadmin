import React, { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { Toaster, toast } from "react-hot-toast";
import {
  Download,
  Plus,
  Search,
  X,
  Eye,
  Edit,
  UserCheck,
  UserPlus,
  Filter,
  ChevronUp,
  ChevronDown,
  MoreVertical,
} from "lucide-react";
import {
  getAllLeads,
  updateLead,
  convertLeadToCustomer,
  createLead,
  getCustomers,
  assignLead,
  listUsers,
} from "../api";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Converted",
  "Lost",
];
const LEAD_SOURCES = [
  "Website",
  "Referral",
  "Social Media",
  "Email",
  "Phone",
  "Other",
];
const CUSTOMER_TYPES = [
  "Individual",
  "Company",
  "Proprietor",
  "Partnership",
  "LLP",
  "Trust",
  "HUF",
  "Society",
  "Government",
];

// ✅ Backend missing field labels -> payload keys (same idea as your UserLeadReport)
const missingFieldKeyMap = {
  Address: "address",
  City: "city",
  State: "state",
  Pincode: "pincode",
  "Aadhaar Number": "aadhaar_number",
  "PAN Number": "pan_number",
};

export default function LeadsPage() {
  const [leads, setLeads] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [viewingLead, setViewingLead] = useState(null);
  const [convertingLead, setConvertingLead] = useState(null);
  const [leadType, setLeadType] = useState("new");
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [assigningLead, setAssigningLead] = useState(null);
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [duplicateCustomer, setDuplicateCustomer] = useState(null);
  const [isConfirmingDuplicate, setIsConfirmingDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showMobileActions, setShowMobileActions] = useState({});

  // ✅ NEW: Required-fields modal state for Convert flow (reference from UserLeadReport)
  const [isReqModalOpen, setIsReqModalOpen] = useState(false);
  const [missingFields, setMissingFields] = useState([]); // labels
  const [reqValues, setReqValues] = useState({}); // form values for required fields
  const [pendingConvert, setPendingConvert] = useState(null); // lead object
  const [reqSubmitting, setReqSubmitting] = useState(false);

  // Filtering & Sorting
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [assignedFilter, setAssignedFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: "id", direction: "asc" });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm();

  const watchedCustomerType = watch("customer_type");
  const watchedPincode = watch("pincode");

  // ---------------------------
  // ✅ Response helpers (copied in spirit from UserLeadReport to handle your api.js error shape)
  // ---------------------------
  const tryParseErrorJsonFromMessage = (x) => {
    const msg = String(x?.message || "");
    // supports: "API Error 422: {...json...}"
    const idx = msg.indexOf("API Error");
    if (idx === -1) return null;

    const colonIdx = msg.indexOf(":");
    if (colonIdx === -1) return null;

    const jsonPart = msg.slice(colonIdx + 1).trim();
    if (!jsonPart) return null;

    try {
      return JSON.parse(jsonPart);
    } catch {
      return null;
    }
  };

  const getBody = (x) => {
    const parsed = tryParseErrorJsonFromMessage(x);
    return parsed || x?.body || x?.data || x?.response?.data || x;
  };

  const getStatus = (x) => x?.status || x?.response?.status;

  const getMsg = (x) => {
    const b = getBody(x);
    return b?.message || x?.message || "";
  };

  const getMissingFields = (x) => {
    const b = getBody(x);
    return b?.missing_fields || b?.missingFields || x?.missing_fields || [];
  };

  const isConvertMissingFieldsError = (x) => {
    const status = getStatus(x);
    const msg = String(getMsg(x) || "").toLowerCase();
    return (
      status === 422 ||
      msg.includes("required fields before converting") ||
      msg.includes("complete the following fields") ||
      msg.includes("complete required fields") ||
      msg.includes("before converting this lead")
    );
  };

  // ---------------------------
  // Mobile detection with breakpoints
  // ---------------------------
  useEffect(() => {
    const checkMobile = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Close mobile dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".mobile-actions-dropdown")) {
        setShowMobileActions({});
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  const toggleMobileActions = (leadId) => {
    setShowMobileActions((prev) => ({
      ...prev,
      [leadId]: !prev[leadId],
    }));
  };

  // Fetch data with toast notifications
  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await getAllLeads();
      console.log(res)
      let leadsData = [];
      if (res?.body?.data) {
        leadsData = res.body.data;
      } else if (res?.data) {
        leadsData = res.data;
      } else if (Array.isArray(res)) {
        leadsData = res;
      }
      setLeads(leadsData);
      toast.success("Leads loaded successfully!");
    } catch (err) {
      console.error("Failed to load leads:", err);
      toast.error("Failed to load leads");
      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await getCustomers();
      const customersData = res.body?.data || res.data || [];
      setCustomers(customersData);
    } catch (err) {
      console.error("Failed to load customers:", err);
    }
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await listUsers();
      const usersData = res.body?.data || res.data || [];

      const employeeUsers = usersData.filter(
        (user) =>
          user.role_type?.toLowerCase() === "employee" ||
          user.role?.toLowerCase() === "employee"
      );

      setUsers(employeeUsers);
    } catch (err) {
      console.error("Failed to load users:", err);
      toast.error("Failed to load team members");
    } finally {
      setLoadingUsers(false);
    }
  };

  // Pincode auto-fill
  const fetchPincodeDetails = async (pincode) => {
    if (!pincode || pincode.length !== 6) return;
    setPincodeLoading(true);
    try {
      const response = await fetch(
        `https://api.postalpincode.in/pincode/${pincode}`
      );
      const data = await response.json();
      if (data[0]?.Status === "Success" && data[0]?.PostOffice?.length > 0) {
        const postOffice = data[0].PostOffice[0];
        setValue("city", postOffice.District);
        setValue("state", postOffice.State);
        setValue("country", "India");
        clearErrors(["city", "state"]);
      } else {
        setError("pincode", { type: "manual", message: "Invalid pincode" });
      }
    } catch (error) {
      setError("pincode", { type: "manual", message: "Failed to fetch location" });
    } finally {
      setPincodeLoading(false);
    }
  };

  useEffect(() => {
    if (
      watchedPincode &&
      watchedPincode.length === 6 &&
      /^\d{6}$/.test(watchedPincode)
    ) {
      const timer = setTimeout(() => fetchPincodeDetails(watchedPincode), 500);
      return () => clearTimeout(timer);
    }
  }, [watchedPincode]);

  useEffect(() => {
    fetchLeads();
    fetchCustomers();
    fetchUsers();
  }, []);

  // Filtering & Sorting
  const getFilteredAndSortedLeads = () => {
    let filtered = leads.filter((lead) => {
      const matchesSearch =
        lead.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.contact_person_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.contact_person_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.customer_email?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || lead.lead_status === statusFilter;
      const matchesSource =
        sourceFilter === "all" || lead.lead_source === sourceFilter;
      const matchesAssigned =
        assignedFilter === "all" ||
        (assignedFilter === "assigned" && lead.assigned_to) ||
        (assignedFilter === "unassigned" && !lead.assigned_to);

      return matchesSearch && matchesStatus && matchesSource && matchesAssigned;
    });

    filtered.sort((a, b) => {
      const aValue = a[sortConfig.key] || "";
      const bValue = b[sortConfig.key] || "";
      if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  };

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === "asc" ? "desc" : "asc",
    });
  };

  // Handlers with toast notifications
  const handleAssign = (lead) => {
    setAssigningLead(lead);
    setSelectedUserId(lead.assigned_to || "");
    setShowMobileActions({});
  };

  const confirmAssign = async () => {
    if (!selectedUserId) {
      toast.error("Please select a user");
      return;
    }
    try {
      await assignLead(assigningLead.id, { assigned_to: selectedUserId });
      setLeads((prev) =>
        prev.map((l) =>
          l.id === assigningLead.id ? { ...l, assigned_to: selectedUserId } : l
        )
      );
      toast.success("Lead assigned successfully!");
      setAssigningLead(null);
      setSelectedUserId("");
    } catch (err) {
      toast.error(getBody(err)?.message || err.response?.data?.message || "Error assigning lead");
    }
  };

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const isIndividual = watchedCustomerType === "Individual";

      const payload = {
        lead_source: data.lead_source,
        customer_name: data.customer_name,
        customer_type: data.customer_type || watchedCustomerType,
        contact_person_name: data.contact_person_name,
        contact_person_phone: (data.contact_person_phone || "").trim(),
        contact_number:
          (data.contact_number || "").trim() ||
          (data.contact_person_phone || "").trim(),
        address: data.address || null,
        city: data.city || null,
        state: data.state || null,
        pincode: data.pincode || null,
        country: (data.country || "").trim() || "India",
        pan_number: data.pan_number?.toUpperCase() || null,
        aadhaar_number: isIndividual ? data.aadhaar_number : null,
        gst_number: !isIndividual ? data.gst_number : null,
        notes: data.notes || "",
        lead_status: data.lead_status || "New",
      };

      if (isIndividual) {
        payload.customer_email = (data.customer_email || "").trim();
        payload.contact_person_email = (data.customer_email || "").trim();
      } else {
        payload.customer_email = (data.customer_email || "").trim();
        payload.contact_person_email = (data.contact_person_email || "").trim();
      }

      if (!payload.customer_email) {
        toast.error("Customer Email is required");
        setSubmitting(false);
        return;
      }
      if (!payload.contact_person_email) {
        toast.error("Contact Person Email is required");
        setSubmitting(false);
        return;
      }
      if (!payload.contact_person_phone) {
        toast.error("Contact Phone is required");
        setSubmitting(false);
        return;
      }

      let response;
      if (editingId) {
        response = await updateLead(editingId, payload);
        toast.success("Lead updated successfully!");
      } else {
        response = await createLead(payload);
        toast.success("Lead created successfully!");
      }

      const newLead = response.body?.data || response.data;
      if (editingId) {
        setLeads((prev) =>
          prev.map((lead) => (lead.id === editingId ? { ...lead, ...newLead } : lead))
        );
      } else {
        setLeads((prev) => [newLead, ...prev]);
      }

      resetForm();
      fetchLeads();
    } catch (err) {
      console.error("Error saving lead:", err);
      toast.error(getMsg(err) || err.response?.data?.message || "Error saving lead");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (lead) => {
    reset();
    setSelectedCustomer(null);
    setCustomerSearch("");
    setEditingId(lead.id);
    setShowMobileActions({});

    if (lead.customer_id) {
      setLeadType("existing");
      const customer = customers.find((c) => c.id === lead.customer_id);
      if (customer) {
        setSelectedCustomer(customer);
        setCustomerSearch(`${customer.customer_name} (ID: ${customer.id})`);
        setValue("existing_customer_id", customer.id);
      }
    } else {
      setLeadType("new");
      Object.keys(lead).forEach((key) => {
        if (!["id", "created_at", "updated_at"].includes(key)) {
          setValue(key, lead[key] || "");
        }
      });
      if (
        lead.customer_type === "Individual" &&
        !lead.customer_email &&
        lead.contact_person_email
      ) {
        setValue("customer_email", lead.contact_person_email);
      }
    }

    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleView = (lead) => {
    setViewingLead(lead);
    setShowMobileActions({});
  };

  // ✅ Convert click
  const handleConvert = (lead) => {
    setConvertingLead(lead);
    setShowMobileActions({});
  };

  // ---------------------------
  // ✅ Required-fields modal open/close + validation (reference from UserLeadReport)
  // ---------------------------
  const openRequiredFieldsModal = (lead, missing) => {
    const list = Array.isArray(missing) ? missing : [];
    if (!lead || !lead.id) return;

    if (!list || list.length === 0) {
      // If backend didn't return labels, still show a message
      toast.error("Please complete required fields before converting.");
      return;
    }

    setPendingConvert(lead);
    setMissingFields(list);

    // prefill
    const initial = {};
    list.forEach((label) => {
      const key = missingFieldKeyMap[label];
      if (!key) return;
      const val = lead?.[key];
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        initial[key] = val;
      }
    });
    setReqValues(initial);

    // close convert modal so required modal is visible
    setConvertingLead(null);
    setIsConfirmingDuplicate(false);

    setIsReqModalOpen(true);
  };

  const closeRequiredFieldsModal = () => {
    setIsReqModalOpen(false);
    setMissingFields([]);
    setPendingConvert(null);
    setReqValues({});
  };

  const validateRequiredFields = () => {
    const errs = [];

    const get = (label) => {
      const key = missingFieldKeyMap[label];
      return String(reqValues?.[key] ?? "").trim();
    };

    missingFields.forEach((label) => {
      const key = missingFieldKeyMap[label];
      const v = String(reqValues?.[key] ?? "").trim();

      if (!v) {
        errs.push(`${label} is required`);
        return;
      }

      if (label === "Pincode" && !/^\d{6}$/.test(v)) {
        errs.push("Pincode must be 6 digits");
      }

      if (label === "Aadhaar Number" && !/^\d{12}$/.test(v)) {
        errs.push("Aadhaar must be 12 digits");
      }

      if (label === "PAN Number" && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(v)) {
        errs.push("PAN format is invalid (e.g. ABCDE1234F)");
      }
    });

    return errs;
  };

  const handleSaveRequiredAndConvert = async () => {
    if (!pendingConvert?.id) {
      toast.error("No lead selected");
      return;
    }

    const errs = validateRequiredFields();
    if (errs.length > 0) {
      toast.error(errs[0]);
      return;
    }

    setReqSubmitting(true);
    try {
      // ✅ Update lead with ONLY missing fields
      const updatePayload = {};
      missingFields.forEach((label) => {
        const key = missingFieldKeyMap[label];
        if (!key) return;
        updatePayload[key] = String(reqValues?.[key] ?? "").trim();
      });

      // normalize PAN upper
      if (updatePayload.pan_number) {
        updatePayload.pan_number = String(updatePayload.pan_number).toUpperCase();
      }

      await updateLead(pendingConvert.id, updatePayload);
      toast.success("Required fields updated!");

      // ✅ Now convert again
      try {
        await convertLeadToCustomer(pendingConvert.id);
        toast.success("Lead converted successfully!");
        closeRequiredFieldsModal();
        fetchLeads();
      } catch (err2) {
        // handle duplicate or still missing fields
        if (getStatus(err2) === 409 || err2?.response?.status === 409) {
          setConvertingLead(pendingConvert);
          setIsConfirmingDuplicate(true);
          closeRequiredFieldsModal();
          return;
        }

        const mf2 = getMissingFields(err2);
        if (isConvertMissingFieldsError(err2) && Array.isArray(mf2) && mf2.length > 0) {
          toast.error(getMsg(err2) || "Some required fields are still missing.");
          setMissingFields(mf2);
          // keep modal open, update chips
          return;
        }

        toast.error(getMsg(err2) || "Error converting lead");
      }
    } catch (err) {
      const mf = getMissingFields(err);
      if (Array.isArray(mf) && mf.length > 0) {
        toast.error(getMsg(err) || "Please complete required fields.");
        setMissingFields(mf);
        return;
      }
      toast.error(getMsg(err) || "Failed to update required fields");
    } finally {
      setReqSubmitting(false);
    }
  };

  // ✅ Confirm Convert (existing modal button)
  const confirmConvert = async () => {
    if (!convertingLead) return;
    try {
      setIsConfirmingDuplicate(false);
      await convertLeadToCustomer(convertingLead.id);
      toast.success("Lead converted successfully!");
      setConvertingLead(null);
      fetchLeads();
    } catch (err) {
      // ✅ Duplicate case
      if (err?.response?.status === 409 || getStatus(err) === 409) {
        setIsConfirmingDuplicate(true);
        return;
      }

      // ✅ Missing required fields case (422)
      const mf = getMissingFields(err);
      if (isConvertMissingFieldsError(err) && Array.isArray(mf) && mf.length > 0) {
        toast.error(getMsg(err) || "Please complete required fields before converting.");
        openRequiredFieldsModal(convertingLead, mf);
        return;
      }

      toast.error(getMsg(err) || err.response?.data?.message || "Error converting lead");
    }
  };

  const forceConvertAndLink = async () => {
    try {
      await convertLeadToCustomer(convertingLead.id, { force_convert: true });
      toast.success("Lead linked to existing customer!");
      setConvertingLead(null);
      setIsConfirmingDuplicate(false);
      fetchLeads();
    } catch (err) {
      toast.error(getMsg(err) || err.response?.data?.message || "Failed to link");
    }
  };

  const resetForm = () => {
    reset({
      customer_name: "",
      customer_type: "",
      customer_email: "",
      contact_person_email: "",
      contact_person_name: "",
      contact_person_phone: "",
      contact_number: "",
      pan_number: "",
      aadhaar_number: "",
      gst_number: "",
      address: "",
      city: "",
      state: "",
      pincode: "",
      country: "India",
      lead_source: "",
      lead_status: "New",
      notes: "",
    });
    setShowForm(false);
    setEditingId(null);
    setLeadType("new");
    setSelectedCustomer(null);
    setCustomerSearch("");
    setShowCustomerDropdown(false);
  };

  const cancelForm = () => {
    resetForm();
    toast("Form cancelled", { icon: "⚠️" });
  };

  const handleCustomerSelect = (customer) => {
    setSelectedCustomer(customer);
    setValue("existing_customer_id", customer.id);
    setCustomerSearch(`${customer.customer_name} (ID: ${customer.id})`);
    setShowCustomerDropdown(false);
    toast.success(`Selected customer: ${customer.customer_name}`);
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.customer_name?.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.id?.toString().includes(customerSearch)
  );

  const exportToCSV = () => {
    const header =
      "ID,Customer Name,Type,Company Email,Contact Email,Phone,City,Status,Source,Assigned To,Created\n";
    const rows = getFilteredAndSortedLeads()
      .map((lead) =>
        [
          lead.id,
          `"${lead.customer_name}"`,
          lead.customer_type || "",
          lead.customer_email || "",
          lead.contact_person_email || "",
          lead.contact_person_phone || lead.contact_number || "",
          lead.city || "",
          lead.lead_status || "",
          lead.lead_source || "",
          getAssignedUserName(lead),
          lead.created_at ? new Date(lead.created_at).toLocaleDateString("en-GB") : "",
        ].join(",")
      )
      .join("\n");

    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    toast.success("CSV exported successfully!");
  };

  const getStatusColor = (status) => {
    const colors = {
      New: "bg-orange-50 text-orange-700 border border-orange-100",
      Contacted: "bg-blue-50 text-blue-700 border border-blue-100",
      Qualified: "bg-emerald-50 text-emerald-700 border border-emerald-100",
      Proposal: "bg-purple-50 text-purple-700 border border-purple-100",
      Negotiation: "bg-indigo-50 text-indigo-700 border border-indigo-100",
      Converted: "bg-green-50 text-green-700 border border-green-100",
      Lost: "bg-red-50 text-red-700 border border-red-100",
    };
    return colors[status] || "bg-gray-50 text-gray-700 border border-gray-100";
  };

  const getAssignedUserName = (lead) => {
    if (!lead.assigned_to) return "Unassigned";
    const user = users.find((u) => u.id === lead.assigned_to);
    return user ? user.name : `User ${lead.assigned_to}`;
  };

  const filteredLeads = getFilteredAndSortedLeads();

  // Stats
  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => l.lead_status === "New").length;
  const convertedLeads = leads.filter((l) => l.lead_status === "Converted" || l.customer_id).length;
  const activeLeads = leads.filter((l) => !["Converted", "Lost"].includes(l.lead_status)).length;

  const SortableHeader = ({ label, sortKey, children, className = "" }) => (
    <th className={`px-2 py-1.5 text-left ${className}`}>
      <button
        onClick={() => handleSort(sortKey)}
        className="flex items-center gap-0.5 hover:text-orange-600 transition-colors text-gray-700 font-medium text-xs"
      >
        {children || label}
        {sortConfig.key === sortKey ? (
          sortConfig.direction === "asc" ? (
            <ChevronUp size={10} className="text-orange-600" />
          ) : (
            <ChevronDown size={10} className="text-orange-600" />
          )
        ) : (
          <div className="w-2.5 h-2.5 opacity-30">
            <ChevronUp size={8} className="absolute -mt-1" />
            <ChevronDown size={8} className="absolute mt-1" />
          </div>
        )}
      </button>
    </th>
  );

  // Responsive table columns
  const TableRow = ({ lead }) => (
    <tr key={lead.id} className="hover:bg-gray-50 transition-colors">
      <td className="px-2 py-2 font-medium text-gray-900">#{lead.id}</td>
      <td className="px-2 py-2">
        <div className="font-medium text-gray-900">{lead.customer_name}</div>
        {lead.customer_id && (
          <span className="inline-block mt-0.5 text-xs bg-emerald-50 text-emerald-700 px-1 py-0.5 rounded border border-emerald-100">
            Converted
          </span>
        )}
      </td>

      <td className="px-2 py-2 hidden sm:table-cell">
        <span className="inline-block bg-orange-50 text-orange-700 text-xs px-1.5 py-0.5 rounded border border-orange-100">
          {lead.customer_type}
        </span>
      </td>
      <td className="px-2 py-2 hidden lg:table-cell text-blue-600">
        {lead.customer_email || "-"}
      </td>
      <td className="px-2 py-2 hidden md:table-cell text-orange-600">
        {lead.contact_person_email}
      </td>
      <td className="px-2 py-2 hidden md:table-cell text-gray-700">
        {lead.contact_person_phone || lead.contact_number || "-"}
      </td>

      <td className="px-2 py-2">
        <span className="inline-block bg-blue-50 text-blue-700 text-xs px-1.5 py-0.5 rounded border border-blue-100">
          {lead.lead_source}
        </span>
      </td>
      <td className="px-2 py-2">
        <span className={`inline-block text-xs px-1.5 py-0.5 rounded ${getStatusColor(lead.lead_status)}`}>
          {lead.lead_status}
        </span>
      </td>
      <td className="px-2 py-2 hidden lg:table-cell">
        <span
          className={`inline-block text-xs px-1.5 py-0.5 rounded border ${
            lead.assigned_to
              ? "bg-purple-50 text-purple-700 border-purple-100"
              : "bg-gray-100 text-gray-600 border-gray-200"
          }`}
        >
          {getAssignedUserName(lead)}
        </span>
      </td>
      <td className="px-2 py-2 hidden xl:table-cell text-gray-500 text-xs">
        {lead.created_at ? new Date(lead.created_at).toLocaleDateString("en-GB") : "N/A"}
      </td>

      <td className="px-2 py-2">
        <div className="flex items-center gap-1">
          <div className="hidden sm:flex gap-1">
            <button
              onClick={() => handleView(lead)}
              className="text-gray-400 hover:text-orange-600 transition-colors p-0.5"
              title="View"
            >
              <Eye size={14} />
            </button>
            <button
              onClick={() => handleEdit(lead)}
              className="text-gray-400 hover:text-blue-600 transition-colors p-0.5"
              title="Edit"
            >
              <Edit size={14} />
            </button>
            <button
              onClick={() => handleAssign(lead)}
              className="text-gray-400 hover:text-purple-600 transition-colors p-0.5"
              title="Assign"
            >
              <UserPlus size={14} />
            </button>
            {!lead.customer_id && !["Converted", "Lost"].includes(lead.lead_status) && (
              <button
                onClick={() => handleConvert(lead)}
                className="text-gray-400 hover:text-emerald-600 transition-colors p-0.5"
                title="Convert"
              >
                <UserCheck size={14} />
              </button>
            )}
          </div>

          <div className="sm:hidden relative">
            <button
              onClick={() => toggleMobileActions(lead.id)}
              className="text-gray-400 hover:text-gray-600 p-0.5"
            >
              <MoreVertical size={16} />
            </button>

            {showMobileActions[lead.id] && (
              <div className="mobile-actions-dropdown absolute right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-32">
                <button
                  onClick={() => handleView(lead)}
                  className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 border-b border-gray-100"
                >
                  <Eye size={12} />
                  View Details
                </button>
                <button
                  onClick={() => handleEdit(lead)}
                  className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 border-b border-gray-100"
                >
                  <Edit size={12} />
                  Edit
                </button>
                <button
                  onClick={() => handleAssign(lead)}
                  className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 border-b border-gray-100"
                >
                  <UserPlus size={12} />
                  Assign
                </button>
                {!lead.customer_id && !["Converted", "Lost"].includes(lead.lead_status) && (
                  <button
                    onClick={() => handleConvert(lead)}
                    className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50"
                  >
                    <UserCheck size={12} />
                    Convert
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </td>
    </tr>
  );

  // ✅ Render input for missing fields (Tailwind UI, similar behavior to UserLeadReport)
  const renderMissingFieldInput = (label) => {
    const key = missingFieldKeyMap[label] || label;
    const value = reqValues?.[key] ?? "";

    const baseInput =
      "w-full px-2.5 py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500";

    const onChange = (e) => {
      let v = e.target.value;

      if (label === "Pincode" || label === "Aadhaar Number") {
        v = v.replace(/\D/g, "");
      }
      if (label === "PAN Number") {
        v = v.toUpperCase();
      }

      setReqValues((prev) => ({ ...prev, [key]: v }));
    };

    if (label === "Address") {
      return (
        <div key={label} className="mb-3">
          <label className="block text-xs font-medium text-gray-700 mb-1">
            {label} <span className="text-red-500">*</span>
          </label>
          <textarea
            value={value}
            onChange={onChange}
            rows={2}
            className={baseInput}
            placeholder="Enter Address"
          />
        </div>
      );
    }

    const maxLength =
      label === "Pincode" ? 6 : label === "Aadhaar Number" ? 12 : label === "PAN Number" ? 10 : undefined;

    return (
      <div key={label} className="mb-3">
        <label className="block text-xs font-medium text-gray-700 mb-1">
          {label} <span className="text-red-500">*</span>
        </label>
        <input
          value={value}
          onChange={onChange}
          maxLength={maxLength}
          inputMode={label === "Pincode" || label === "Aadhaar Number" ? "numeric" : undefined}
          className={baseInput}
          placeholder={`Enter ${label}`}
        />
        {label === "PAN Number" && (
          <p className="text-xs text-gray-500 mt-1">Format: ABCDE1234F</p>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: "#363636",
            color: "#fff",
            fontSize: "13px",
          },
          success: { iconTheme: { primary: "#10B981", secondary: "#fff" } },
          error: { iconTheme: { primary: "#EF4444", secondary: "#fff" } },
        }}
      />

      <Sidebar
        collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
        onToggle={handleSidebarToggle}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onMobileSidebarOpen={setIsMobileSidebarOpen}
      />

      <div
        className="flex-1 flex flex-col relative transition-all duration-300 ease-in-out"
        style={{
          marginLeft: isMobile ? "0" : sidebarCollapsed ? "3.5rem" : "15rem",
          width: isMobile
            ? "100%"
            : sidebarCollapsed
            ? "calc(100% - 3.5rem)"
            : "calc(100% - 15rem)",
        }}
      >
        <div
          className="fixed top-0 right-0 z-40 bg-white border-b border-gray-200 shadow-sm w-full"
          style={{
            marginLeft: isMobile ? "0" : sidebarCollapsed ? "3.5rem" : "15rem",
            transition: "margin-left 0.3s ease",
            width: isMobile
              ? "100%"
              : `calc(100% - ${sidebarCollapsed ? "3.5rem" : "15rem"})`,
          }}
        >
          <Navbar
            onSidebarToggle={handleSidebarToggle}
            showHamburger={isMobile || !sidebarCollapsed}
          />
        </div>

        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 mt-16">
          <div className="max-w-7xl mx-auto p-3 sm:p-4">
            <div className="bg-white rounded-lg p-3 sm:p-4 mb-3 sm:mb-4 shadow-xs border border-gray-200">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
                <div>
                  <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
                    Leads
                  </h1>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Manage your leads pipeline
                  </p>
                </div>
                <div className="text-xs text-gray-700">
                  Total:{" "}
                  <span className="font-semibold text-orange-600">{totalLeads}</span>
                  {(statusFilter !== "all" || sourceFilter !== "all") && (
                    <span className="ml-2">
                      Filtered:{" "}
                      <span className="font-semibold text-orange-600">
                        {filteredLeads.length}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 mb-4">
                {[
                  { label: "New", value: newLeads, color: "border-l-orange-500", icon: "🆕" },
                  { label: "Active", value: activeLeads, color: "border-l-blue-500", icon: "📈" },
                  { label: "Converted", value: convertedLeads, color: "border-l-emerald-500", icon: "✅" },
                  { label: "Total", value: totalLeads, color: "border-l-purple-500", icon: "📊" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`bg-white rounded-lg p-2 sm:p-3 shadow-xs border border-gray-200 border-l-4 ${stat.color}`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wide">
                          {stat.label}
                        </div>
                        <div className="text-lg sm:text-xl font-bold text-gray-900 mt-0.5">
                          {stat.value}
                        </div>
                      </div>
                      <span className="text-lg">{stat.icon}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-lg p-3 shadow-xs border border-gray-200">
                <div className="sm:hidden mb-3">
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setShowMobileFilters(!showMobileFilters)}
                      className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-2.5 py-1.5 rounded text-xs font-medium transition-colors"
                    >
                      <Filter size={14} />
                      {showMobileFilters ? "Hide Filters" : "Show Filters"}
                    </button>
                    <button
                      onClick={() => setShowForm(!showForm)}
                      className="inline-flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 text-white px-2.5 py-1.5 rounded text-xs font-medium transition-colors border border-orange-700"
                    >
                      <Plus size={14} />
                      {showForm ? "Cancel" : "New Lead"}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 sm:gap-3">
                  <div className="hidden sm:flex gap-1.5">
                    <button
                      onClick={() => setShowForm(!showForm)}
                      className="inline-flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 text-white px-3 py-1.5 rounded text-xs font-medium transition-colors border border-orange-700"
                    >
                      <Plus size={14} />
                      {showForm ? "Cancel" : "New Lead"}
                    </button>
                    <button
                      onClick={exportToCSV}
                      className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-3 py-1.5 rounded text-xs font-medium transition-colors"
                    >
                      <Download size={14} />
                      Export
                    </button>
                    <button
                      onClick={() => setShowFilters(!showFilters)}
                      className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-3 py-1.5 rounded text-xs font-medium transition-colors"
                    >
                      <Filter size={14} />
                      Filters
                    </button>
                  </div>

                  <div className="relative w-full max-w-lg">
                    <Search
                      className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400"
                      size={14}
                    />
                    <input
                      type="text"
                      placeholder="Search leads by name, email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    />
                    {isMobile && searchTerm && (
                      <button
                        onClick={() => setSearchTerm("")}
                        className="absolute right-2.5 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {(showFilters || showMobileFilters) && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-xs font-semibold text-gray-900">Filters</h3>
                      <button
                        onClick={() => {
                          setStatusFilter("all");
                          setSourceFilter("all");
                          setAssignedFilter("all");
                          setShowMobileFilters(false);
                          toast.success("Filters cleared");
                        }}
                        className="text-xs text-orange-600 hover:text-orange-800"
                      >
                        Clear all
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs text-gray-700 mb-1">
                          Status
                        </label>
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                        >
                          <option value="all">All Status</option>
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-700 mb-1">
                          Source
                        </label>
                        <select
                          value={sourceFilter}
                          onChange={(e) => setSourceFilter(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                        >
                          <option value="all">All Sources</option>
                          {LEAD_SOURCES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-700 mb-1">
                          Assignment
                        </label>
                        <select
                          value={assignedFilter}
                          onChange={(e) => setAssignedFilter(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                        >
                          <option value="all">All Assignments</option>
                          <option value="assigned">Assigned</option>
                          <option value="unassigned">Unassigned</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {showForm && (
              <div className="bg-white rounded-lg shadow-xs mb-4 overflow-hidden border border-gray-300">
                <div className="border-b border-gray-200 p-3 sm:p-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                        {editingId ? `Edit Lead #${editingId}` : "Add New Lead"}
                      </h2>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {editingId ? "Update lead information" : "Create a new lead record"}
                      </p>
                    </div>
                    <button
                      onClick={cancelForm}
                      className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {!editingId && (
                    <div className="mt-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLeadType("new");
                            toast("New lead mode selected", { icon: "📝" });
                          }}
                          className={`px-2.5 py-1 text-xs rounded transition-colors border ${
                            leadType === "new"
                              ? "bg-orange-600 text-white border-orange-700"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-300"
                          }`}
                        >
                          New Lead
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLeadType("existing");
                            toast("Existing customer mode selected", { icon: "👥" });
                          }}
                          className={`px-2.5 py-1 text-xs rounded transition-colors border ${
                            leadType === "existing"
                              ? "bg-orange-600 text-white border-orange-700"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-300"
                          }`}
                        >
                          Existing Customer
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="p-3 sm:p-4">
                  {leadType === "existing" && (
                    <div className="mb-3">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Search Customer <span className="text-red-500">*</span>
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
                          placeholder="Type customer name or ID..."
                          className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                        />
                        <input
                          type="hidden"
                          {...register("existing_customer_id", { required: leadType === "existing" })}
                        />
                        {showCustomerDropdown && customerSearch && (
                          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                            {filteredCustomers.map((c) => (
                              <div
                                key={c.id}
                                onClick={() => handleCustomerSelect(c)}
                                className="px-2.5 py-1.5 hover:bg-orange-50 cursor-pointer border-b border-gray-200 last:border-b-0"
                              >
                                <div className="font-medium text-gray-900 text-xs">
                                  {c.customer_name}
                                </div>
                                <div className="text-xs text-gray-500 mt-0.5">
                                  ID: {c.id} • {c.contact_person_email}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {leadType === "new" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            {watchedCustomerType === "Individual" ? "Full Name" : "Company Name"}{" "}
                            <span className="text-red-500">*</span>
                          </label>
                          <input
                            {...register("customer_name", { required: "Name is required" })}
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                          />
                          {errors.customer_name && (
                            <p className="text-red-500 text-xs mt-0.5">
                              {errors.customer_name.message}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Customer Type <span className="text-red-500">*</span>
                          </label>
                          <select
                            {...register("customer_type", { required: "Type is required" })}
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                          >
                            <option value="">Select Type</option>
                            {CUSTOMER_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:gap-3">
                        {watchedCustomerType === "Individual" ? (
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Customer Email <span className="text-red-500">*</span>
                              <span className="text-gray-500 text-xs ml-1">
                                (Will be used for both customer and contact)
                              </span>
                            </label>
                            <input
                              type="email"
                              {...register("customer_email", {
                                required: "Customer email is required for individuals",
                                pattern: {
                                  value:
                                    /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                  message: "Invalid email address",
                                },
                              })}
                              className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                              placeholder="personal@email.com"
                            />
                            {errors.customer_email && (
                              <p className="text-red-500 text-xs mt-0.5">
                                {errors.customer_email.message}
                              </p>
                            )}
                          </div>
                        ) : watchedCustomerType && watchedCustomerType !== "Individual" ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Company Email <span className="text-red-500">*</span>
                                <span className="text-gray-500 text-xs ml-1">
                                  (Official business email)
                                </span>
                              </label>
                              <input
                                type="email"
                                {...register("customer_email", {
                                  required: "Company email is required for businesses",
                                  pattern: {
                                    value:
                                      /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                    message: "Invalid email address",
                                  },
                                })}
                                className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                                placeholder="company@email.com"
                              />
                              {errors.customer_email && (
                                <p className="text-red-500 text-xs mt-0.5">
                                  {errors.customer_email.message}
                                </p>
                              )}
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Contact Person Email{" "}
                                <span className="text-red-500">*</span>
                                <span className="text-gray-500 text-xs ml-1">
                                  (For communication)
                                </span>
                              </label>
                              <input
                                type="email"
                                {...register("contact_person_email", {
                                  required: "Contact email is required",
                                  pattern: {
                                    value:
                                      /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                    message: "Invalid email address",
                                  },
                                })}
                                className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                                placeholder="contact@email.com"
                              />
                              {errors.contact_person_email && (
                                <p className="text-red-500 text-xs mt-0.5">
                                  {errors.contact_person_email.message}
                                </p>
                              )}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            PAN Number{" "}
                            <span className="text-gray-500 text-xs ml-1">(Optional)</span>
                          </label>
                          <input
                            {...register("pan_number", {
                              pattern: {
                                value: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
                                message: "Invalid PAN format (e.g. ABCDE1234F)",
                              },
                            })}
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 uppercase"
                            placeholder="ABCDE1234F (Optional)"
                            maxLength="10"
                            onInput={(e) => (e.target.value = e.target.value.toUpperCase())}
                          />
                          {errors.pan_number && (
                            <p className="text-red-500 text-xs mt-0.5">
                              {errors.pan_number.message}
                            </p>
                          )}
                        </div>
                        {watchedCustomerType === "Individual" ? (
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              Aadhaar Number{" "}
                              <span className="text-gray-500 text-xs ml-1">(Optional)</span>
                            </label>
                            <input
                              {...register("aadhaar_number", {
                                pattern: { value: /^\d{12}$/, message: "Must be 12 digits" },
                              })}
                              maxLength="12"
                              className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                              placeholder="123456789012 (Optional)"
                              onInput={(e) => (e.target.value = e.target.value.replace(/\D/g, ""))}
                            />
                          </div>
                        ) : watchedCustomerType && watchedCustomerType !== "Individual" ? (
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              GST Number{" "}
                              <span className="text-gray-500 text-xs ml-1">(Optional)</span>
                            </label>
                            <input
                              {...register("gst_number")}
                              className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 uppercase"
                              placeholder="22AAAAA0000A1Z5 (Optional)"
                              onInput={(e) => (e.target.value = e.target.value.toUpperCase())}
                            />
                          </div>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Contact Person <span className="text-red-500">*</span>
                          </label>
                          <input
                            {...register("contact_person_name", {
                              required: "Contact person is required",
                            })}
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                          />
                          {errors.contact_person_name && (
                            <p className="text-red-500 text-xs mt-0.5">
                              {errors.contact_person_name.message}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Contact Phone <span className="text-red-500">*</span>
                          </label>
                          <input
                            {...register("contact_person_phone", {
                              required: "Contact phone is required",
                              pattern: { value: /^[0-9]{10}$/, message: "Must be 10 digits" },
                            })}
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                            maxLength="10"
                            onInput={(e) => (e.target.value = e.target.value.replace(/\D/g, ""))}
                          />
                          {errors.contact_person_phone && (
                            <p className="text-red-500 text-xs mt-0.5">
                              {errors.contact_person_phone.message}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Business Phone{" "}
                            <span className="text-gray-500 text-xs ml-1">(Optional)</span>
                          </label>
                          <input
                            {...register("contact_number", {
                              pattern: { value: /^[0-9]{10}$/, message: "Must be 10 digits" },
                            })}
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                            maxLength="10"
                            onInput={(e) => (e.target.value = e.target.value.replace(/\D/g, ""))}
                          />
                        </div>
                      </div>

                      <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="text-xs font-medium text-gray-700">Address Information</h3>
                          <span className="text-xs text-gray-500">Optional</span>
                        </div>

                        <div className="mb-2 sm:mb-3">
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Pincode
                          </label>
                          <div className="relative">
                            <input
                              {...register("pincode", {
                                pattern: { value: /^\d{6}$/, message: "Must be 6 digits" },
                              })}
                              maxLength="6"
                              className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                              placeholder="Enter 6-digit pincode"
                            />
                            {pincodeLoading && (
                              <div className="absolute right-2.5 top-1/2 transform -translate-y-1/2">
                                <div className="animate-spin h-3 w-3 border-2 border-orange-600 rounded-full border-t-transparent"></div>
                              </div>
                            )}
                          </div>
                          {errors.pincode && (
                            <p className="text-red-500 text-xs mt-0.5">{errors.pincode.message}</p>
                          )}
                          <p className="text-xs text-gray-500 mt-0.5">
                            Enter pincode to auto-fill city & state
                          </p>
                        </div>

                        <div className="mb-2 sm:mb-3">
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Address
                          </label>
                          <textarea
                            {...register("address")}
                            rows="2"
                            className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                            placeholder="Street address, area, landmark"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              City
                            </label>
                            <input
                              {...register("city")}
                              readOnly={pincodeLoading}
                              className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                              placeholder="City"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">
                              State
                            </label>
                            <input
                              {...register("state")}
                              readOnly={pincodeLoading}
                              className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                              placeholder="State"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 mt-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Lead Source <span className="text-red-500">*</span>
                      </label>
                      <select
                        {...register("lead_source", { required: "Lead source is required" })}
                        className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                      >
                        <option value="">Select Source</option>
                        {LEAD_SOURCES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      {errors.lead_source && (
                        <p className="text-red-500 text-xs mt-0.5">{errors.lead_source.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Lead Status
                      </label>
                      <select
                        {...register("lead_status")}
                        defaultValue="New"
                        className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Notes <span className="text-gray-500 text-xs ml-1">(Optional)</span>
                    </label>
                    <textarea
                      {...register("notes")}
                      rows="2"
                      className="w-full px-2.5 py-1.5 sm:py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mt-4 pt-3 border-t border-gray-200">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center bg-orange-600 hover:bg-orange-700 text-white px-3 py-2 rounded text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-orange-700"
                    >
                      {submitting ? (
                        <>
                          <div className="animate-spin h-3 w-3 border-2 border-white rounded-full border-t-transparent mr-1.5"></div>
                          {editingId ? "Updating..." : "Saving..."}
                        </>
                      ) : editingId ? (
                        "Update Lead"
                      ) : (
                        "Save Lead"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={cancelForm}
                      className="inline-flex items-center justify-center bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-3 py-2 rounded text-xs font-medium transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="bg-white rounded-lg shadow-xs overflow-hidden border border-gray-300">
              <div className="overflow-x-auto -mx-2 sm:mx-0">
                <div className="min-w-full">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr className="border-b border-gray-200">
                        <SortableHeader label="ID" sortKey="id" className="px-2 py-2">
                          ID
                        </SortableHeader>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium">
                          Name/Company
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium hidden sm:table-cell">
                          Type
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium hidden lg:table-cell">
                          Company Email
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium hidden md:table-cell">
                          Contact Email
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium hidden md:table-cell">
                          Phone
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium">
                          Source
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium">
                          Status
                        </th>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium hidden lg:table-cell">
                          Assigned To
                        </th>
                        <SortableHeader
                          label="Created"
                          sortKey="created_at"
                          className="px-2 py-2 hidden xl:table-cell"
                        >
                          Created
                        </SortableHeader>
                        <th className="px-2 py-2 text-left text-gray-700 font-medium">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {loading ? (
                        <tr>
                          <td colSpan="11" className="text-center py-8">
                            <div className="flex flex-col items-center justify-center">
                              <div className="animate-spin h-6 w-6 border-2 border-orange-600 rounded-full border-t-transparent mb-2"></div>
                              <span className="text-xs text-gray-500">Loading leads...</span>
                            </div>
                          </td>
                        </tr>
                      ) : filteredLeads.length === 0 ? (
                        <tr>
                          <td colSpan="11" className="text-center py-8">
                            <div className="flex flex-col items-center justify-center">
                              <Search size={24} className="text-gray-400 mb-2" />
                              <span className="text-sm text-gray-500">No leads found</span>
                              {searchTerm && (
                                <button
                                  onClick={() => setSearchTerm("")}
                                  className="text-xs text-orange-600 hover:text-orange-700 mt-1"
                                >
                                  Clear search
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((lead) => <TableRow key={lead.id} lead={lead} />)
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {isMobile && !loading && filteredLeads.length > 0 && (
                <div className="sm:hidden p-3">
                  {filteredLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="bg-white border border-gray-200 rounded-lg p-3 mb-3 shadow-xs"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="font-medium text-gray-900">{lead.customer_name}</div>
                          <div className="text-xs text-gray-500">#{lead.id}</div>
                        </div>
                        <div className="relative">
                          <button
                            onClick={() => toggleMobileActions(lead.id)}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            <MoreVertical size={16} />
                          </button>
                          {showMobileActions[lead.id] && (
                            <div className="mobile-actions-dropdown absolute right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-32">
                              <button
                                onClick={() => handleView(lead)}
                                className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 border-b border-gray-100"
                              >
                                <Eye size={12} />
                                View Details
                              </button>
                              <button
                                onClick={() => handleEdit(lead)}
                                className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 border-b border-gray-100"
                              >
                                <Edit size={12} />
                                Edit
                              </button>
                              <button
                                onClick={() => handleAssign(lead)}
                                className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 border-b border-gray-100"
                              >
                                <UserPlus size={12} />
                                Assign
                              </button>
                              {!lead.customer_id && !["Converted", "Lost"].includes(lead.lead_status) && (
                                <button
                                  onClick={() => handleConvert(lead)}
                                  className="flex items-center gap-2 w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-gray-50"
                                >
                                  <UserCheck size={12} />
                                  Convert
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <div>
                          <span className="text-xs text-gray-500">Type</span>
                          <div className="text-xs font-medium">{lead.customer_type}</div>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Source</span>
                          <div>
                            <span className="inline-block bg-blue-50 text-blue-700 text-xs px-1.5 py-0.5 rounded border border-blue-100">
                              {lead.lead_source}
                            </span>
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Status</span>
                          <div>
                            <span className={`inline-block text-xs px-1.5 py-0.5 rounded ${getStatusColor(lead.lead_status)}`}>
                              {lead.lead_status}
                            </span>
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Assigned</span>
                          <div className="text-xs font-medium">{getAssignedUserName(lead)}</div>
                        </div>
                      </div>

                      <div className="text-xs text-gray-500 border-t border-gray-100 pt-2">
                        <div className="truncate">
                          <span className="font-medium">Email:</span> {lead.contact_person_email}
                        </div>
                        <div className="truncate">
                          <span className="font-medium">Phone:</span>{" "}
                          {lead.contact_person_phone || lead.contact_number || "-"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="px-3 py-2 border-t border-gray-200 bg-gray-50 flex flex-col sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-gray-500 mb-2 sm:mb-0">
                  Showing <span className="font-medium">{filteredLeads.length}</span> of{" "}
                  <span className="font-medium">{leads.length}</span> leads
                </div>
                <div className="text-xs text-gray-500">
                  {filteredLeads.length > 0 && (
                    <span>
                      Last updated:{" "}
                      {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* View Lead Modal */}
      {viewingLead && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto border border-gray-300">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-3 sm:p-4 flex justify-between items-center">
              <h3 className="text-base font-semibold text-gray-900">Lead Details</h3>
              <button
                onClick={() => setViewingLead(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-3 sm:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-2">
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Company/Name</div>
                    <div className="text-gray-900 font-medium">{viewingLead.customer_name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Customer Type</div>
                    <div className="text-gray-900">{viewingLead.customer_type}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Company Email</div>
                    <div className="text-blue-600 break-all">{viewingLead.customer_email || "N/A"}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Contact Person</div>
                    <div className="text-gray-900">{viewingLead.contact_person_name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Contact Email</div>
                    <div className="text-orange-600 break-all">{viewingLead.contact_person_email}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Contact Phone</div>
                    <div className="text-gray-900">{viewingLead.contact_person_phone || viewingLead.contact_number}</div>
                  </div>
                  {viewingLead.aadhaar_number && (
                    <div>
                      <div className="text-xs text-gray-500 font-medium mb-0.5">Aadhaar Number</div>
                      <div className="text-gray-900">{viewingLead.aadhaar_number}</div>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Lead Source</div>
                    <div>
                      <span className="inline-block bg-blue-50 text-blue-700 text-xs px-1.5 py-0.5 rounded border border-blue-100">
                        {viewingLead.lead_source}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Lead Status</div>
                    <div>
                      <span className={`inline-block text-xs px-1.5 py-0.5 rounded ${getStatusColor(viewingLead.lead_status)}`}>
                        {viewingLead.lead_status}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Assigned To</div>
                    <div className="text-gray-900">{getAssignedUserName(viewingLead)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Created</div>
                    <div className="text-gray-900">
                      {new Date(viewingLead.created_at).toLocaleDateString("en-GB")}
                    </div>
                  </div>
                  {viewingLead.customer_id && (
                    <div>
                      <div className="text-xs text-gray-500 font-medium mb-0.5">Customer ID</div>
                      <div className="text-emerald-600 font-medium">#{viewingLead.customer_id}</div>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <div className="text-xs text-gray-500 font-medium mb-0.5">Address</div>
                  <div className="text-gray-900">{viewingLead.address || "N/A"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 font-medium mb-0.5">City</div>
                  <div className="text-gray-900">{viewingLead.city || "N/A"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 font-medium mb-0.5">State</div>
                  <div className="text-gray-900">{viewingLead.state || "N/A"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 font-medium mb-0.5">Pincode</div>
                  <div className="text-gray-900">{viewingLead.pincode || "N/A"}</div>
                </div>
                {viewingLead.pan_number && (
                  <div>
                    <div className="text-xs text-gray-500 font-medium mb-0.5">PAN Number</div>
                    <div className="text-gray-900">{viewingLead.pan_number}</div>
                  </div>
                )}
                {viewingLead.notes && (
                  <div className="sm:col-span-2">
                    <div className="text-xs text-gray-500 font-medium mb-0.5">Notes</div>
                    <div className="text-gray-900 whitespace-pre-line">{viewingLead.notes}</div>
                  </div>
                )}
              </div>
              <div className="flex flex-col sm:flex-row justify-end gap-1.5 mt-4 pt-3 border-t border-gray-200">
                <button
                  onClick={() => setViewingLead(null)}
                  className="px-3 py-2 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors order-2 sm:order-1"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleEdit(viewingLead);
                    setViewingLead(null);
                  }}
                  className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium rounded transition-colors border border-orange-700 order-1 sm:order-2 mb-2 sm:mb-0"
                >
                  Edit Lead
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Convert Lead Modal */}
      {(convertingLead || isConfirmingDuplicate) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full border border-gray-300">
            <div className="border-b border-gray-200 p-3 sm:p-4 flex justify-between items-center">
              <h3 className="text-base font-semibold text-gray-900">
                {isConfirmingDuplicate ? "Duplicate Found!" : "Convert Lead"}
              </h3>
              <button
                onClick={() => {
                  setConvertingLead(null);
                  setIsConfirmingDuplicate(false);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-3 sm:p-4">
              {isConfirmingDuplicate ? (
                <>
                  <div className="bg-red-50 border border-red-200 rounded p-2 sm:p-3 mb-3">
                    <p className="font-semibold text-red-800 text-xs">Customer Already Exists!</p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      A customer with the same details already exists.
                    </p>
                  </div>
                  <p className="text-gray-700 text-xs mb-3">
                    Do you want to link this lead to the existing customer?
                  </p>
                </>
              ) : (
                <p className="text-gray-700 text-xs mb-3">
                  Convert <strong className="text-gray-900">{convertingLead?.customer_name}</strong>{" "}
                  to a customer?
                </p>
              )}
              <div className="flex flex-col sm:flex-row justify-end gap-1.5">
                <button
                  onClick={() => {
                    setConvertingLead(null);
                    setIsConfirmingDuplicate(false);
                  }}
                  className="px-3 py-2 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors order-2 sm:order-1"
                >
                  Cancel
                </button>
                {isConfirmingDuplicate ? (
                  <button
                    onClick={forceConvertAndLink}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded transition-colors flex items-center justify-center gap-1 border border-emerald-700 order-1 sm:order-2 mb-2 sm:mb-0"
                  >
                    <UserCheck size={14} />
                    Link to Existing
                  </button>
                ) : (
                  <button
                    onClick={confirmConvert}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded transition-colors flex items-center justify-center gap-1 border border-emerald-700 order-1 sm:order-2 mb-2 sm:mb-0"
                  >
                    <UserCheck size={14} />
                    Convert
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Missing Required Fields Modal (NEW) */}
      {isReqModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg border border-gray-300">
            <div className="border-b border-gray-200 p-3 sm:p-4 flex justify-between items-center">
              <h3 className="text-base font-semibold text-gray-900">
                Complete Required Fields (Lead #{pendingConvert?.id})
              </h3>
              <button
                onClick={closeRequiredFieldsModal}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3 sm:p-4">
              <div className="mb-3">
                <p className="text-xs text-gray-600">
                  Please fill these required fields to continue:
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {missingFields.map((f) => (
                    <span
                      key={f}
                      className="inline-block text-xs bg-red-50 text-red-700 px-2 py-1 rounded border border-red-200"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>

              <div className="max-h-[55vh] overflow-y-auto pr-1">
                {missingFields.map(renderMissingFieldInput)}
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-2 mt-4 pt-3 border-t border-gray-200">
                <button
                  onClick={closeRequiredFieldsModal}
                  className="px-3 py-2 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors order-2 sm:order-1"
                  disabled={reqSubmitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveRequiredAndConvert}
                  disabled={reqSubmitting}
                  className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium rounded transition-colors border border-orange-700 order-1 sm:order-2 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {reqSubmitting ? (
                    <>
                      <div className="animate-spin h-3 w-3 border-2 border-white rounded-full border-t-transparent"></div>
                      Saving...
                    </>
                  ) : (
                    "Save & Convert"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assign Lead Modal */}
      {assigningLead && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full border border-gray-300">
            <div className="border-b border-gray-200 p-3 sm:p-4 flex justify-between items-center">
              <h3 className="text-base font-semibold text-gray-900">Assign Lead</h3>
              <button
                onClick={() => {
                  setAssigningLead(null);
                  setSelectedUserId("");
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-3 sm:p-4">
              <p className="text-gray-700 text-xs mb-2">
                Assign <strong className="text-gray-900">{assigningLead.customer_name}</strong> to a team member.
              </p>
              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Select User <span className="text-red-500">*</span>
                </label>
                {loadingUsers ? (
                  <div className="flex justify-center py-2">
                    <div className="animate-spin h-5 w-5 border-2 border-orange-600 rounded-full border-t-transparent"></div>
                  </div>
                ) : (
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="">Select user</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex flex-col sm:flex-row justify-end gap-1.5">
                <button
                  onClick={() => {
                    setAssigningLead(null);
                    setSelectedUserId("");
                  }}
                  className="px-3 py-2 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors order-2 sm:order-1"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmAssign}
                  disabled={!selectedUserId}
                  className={`px-3 py-2 text-xs font-medium rounded transition-colors border ${
                    selectedUserId
                      ? "bg-purple-600 hover:bg-purple-700 text-white border-purple-700 order-1 sm:order-2 mb-2 sm:mb-0"
                      : "bg-gray-200 text-gray-400 cursor-not-allowed border-gray-300 order-1 sm:order-2 mb-2 sm:mb-0"
                  }`}
                >
                  Assign
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
