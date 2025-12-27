import React, { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import Swal from "sweetalert2";
import { getInventories, getVendors, getVendorById, createGatepass } from "../api";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const RGPForm = () => {
  const [inventories, setInventories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [filteredVendors, setFilteredVendors] = useState([]);
  const [vendorSearchTerm, setVendorSearchTerm] = useState("");
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [selectedSerialNumbers, setSelectedSerialNumbers] = useState([]);
  const [serialInput, setSerialInput] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageName, setImageName] = useState("");
  const [form, setForm] = useState({
    type: "outbound",
    serial_numbers: [],
    vehicle_number: "",
    company_name: "",
    address: "",
    source_inventory_name: "",
    expected_date: "",
    purpose: "",
    transporter: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({ api: null, validation: null });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showVendorSuggestions, setShowVendorSuggestions] = useState(false);
  const vendorSearchRef = useRef(null);
  const debounceTimeout = useRef(null);

  useEffect(() => {
    fetchData();
    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
      clearTimeout(debounceTimeout.current);
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    setErrors({ api: null, validation: null });
    try {
      const [inventoriesResponse, vendorsResponse] = await Promise.all([
        getInventories(),
        getVendors(),
      ]);

      const inventoriesData = inventoriesResponse.success
        ? Array.isArray(inventoriesResponse.body)
          ? inventoriesResponse.body
          : inventoriesResponse.body.data || []
        : [];
      const vendorsData = vendorsResponse.success
        ? Array.isArray(vendorsResponse.body)
          ? vendorsResponse.body
          : vendorsResponse.body.data || []
        : [];

      const normalizedInventories = inventoriesData.map((inv) => ({
        ...inv,
        id: String(inv.id),
        name: inv.name || "N/A",
      }));
      const normalizedVendors = vendorsData.map((vendor) => ({
        ...vendor,
        id: String(vendor.id),
        name: vendor.name || "N/A",
      }));

      setInventories(normalizedInventories.sort((a, b) => a.name.localeCompare(b.name)));
      setVendors(normalizedVendors.sort((a, b) => a.name.localeCompare(b.name)));
      setFilteredVendors([]);

      let errorMessages = [];
      if (!inventoriesResponse.success)
        errorMessages.push(inventoriesResponse.error || "Failed to load inventories");
      if (!vendorsResponse.success)
        errorMessages.push(vendorsResponse.error || "Failed to load vendors");
      if (errorMessages.length > 0) {
        setErrors({ api: errorMessages.join(", "), validation: null });
        Swal.fire({
          title: "Error",
          text: "Failed to load data.",
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
        });
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      setErrors({ api: `Failed to load data: ${error.message}`, validation: null });
      Swal.fire({
        title: "Error",
        text: "Failed to load data.",
        icon: "error",
        timer: 1500,
        showConfirmButton: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchVendorDetails = async (vendorId) => {
    if (!vendorId) {
      setSelectedVendor(null);
      return;
    }
    try {
      const response = await getVendorById(vendorId);
      if (response.success) {
        const vendorData = response.body.data;
        setSelectedVendor({
          id: String(vendorData.id),
          name: vendorData.company_name || "N/A",
          address: vendorData.address || "N/A",
        });
        setForm((prev) => ({
          ...prev,
          company_name: vendorData.company_name || "",
          address: vendorData.address || "",
        }));
      } else {
        throw new Error(response.error || "Failed to fetch vendor details");
      }
    } catch (error) {
      console.error("Error fetching vendor details:", error);
      setSelectedVendor(null);
      setErrors({ api: `Failed to fetch vendor details: ${error.message}`, validation: null });
      Swal.fire({
        title: "Error",
        text: "Failed to fetch vendor details.",
        icon: "error",
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };

  const handleClickOutside = (e) => {
    if (vendorSearchRef.current && !vendorSearchRef.current.contains(e.target)) {
      setShowVendorSuggestions(false);
    }
  };

  const handleVendorSearchChange = (e) => {
    const value = e.target.value;
    setVendorSearchTerm(value);
    setShowVendorSuggestions(true);

    clearTimeout(debounceTimeout.current);
    debounceTimeout.current = setTimeout(() => {
      if (value.trim() === "") {
        setFilteredVendors([]);
        setSelectedVendor(null);
        setForm((prev) => ({
          ...prev,
          company_name: "",
          address: "",
        }));
        return;
      }
      const filtered = vendors
        .filter((vendor) =>
          vendor.name.toLowerCase().startsWith(value.toLowerCase())
        )
        .slice(0, 10);
      setFilteredVendors(filtered);
    }, 200);
  };

  const handleVendorSelect = async (vendor) => {
    setSelectedVendor(vendor);
    setVendorSearchTerm(vendor.name);
    setShowVendorSuggestions(false);
    await fetchVendorDetails(vendor.id);
  };

  const handleSerialNumberAdd = () => {
    if (serialInput.trim() === "") return;
    setSelectedSerialNumbers((prev) => {
      if (prev.includes(serialInput.trim())) return prev;
      const newSelection = [...prev, serialInput.trim()];
      setForm((prevForm) => ({
        ...prevForm,
        serial_numbers: newSelection,
      }));
      return newSelection;
    });
    setSerialInput("");
  };

  const handleSerialNumberRemove = (serial) => {
    setSelectedSerialNumbers((prev) => {
      const newSelection = prev.filter((s) => s !== serial);
      setForm((prevForm) => ({
        ...prevForm,
        serial_numbers: newSelection,
      }));
      return newSelection;
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
        Swal.fire({
          title: "Error",
          text: "Please select a valid image file (JPEG, PNG, JPG).",
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
        });
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        Swal.fire({
          title: "Error",
          text: "Image size must be less than 2MB.",
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
        });
        return;
      }
      setSelectedImage(file);
      setImageName(file.name);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleImageRemove = () => {
    setSelectedImage(null);
    setImageName("");
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSerialInputChange = (e) => {
    setSerialInput(e.target.value);
  };

  const validateForm = () => {
    const errors = [];
    if (!form.type) errors.push("Type is required.");
    if (!form.serial_numbers.length) errors.push("At least one serial number is required.");
    if (!form.vehicle_number) errors.push("Vehicle number is required.");
    if (!form.company_name) errors.push("Company name is required.");
    if (!form.address) errors.push("Address is required.");
    if (!form.source_inventory_name) errors.push("Source inventory name is required.");
    if (!form.expected_date) errors.push("Expected return date is required.");
    if (!form.purpose) errors.push("Purpose is required.");
    if (!form.transporter) errors.push("Transporter is required.");

    if (errors.length > 0) {
      Swal.fire({
        title: "Validation Error",
        html: errors.map((e) => `<div>${e}</div>`).join(""),
        icon: "error",
        timer: 2000,
        showConfirmButton: false,
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    setErrors({ api: null, validation: null });
    try {
      const formData = new FormData();
      formData.append("type", form.type);
      form.serial_numbers.forEach((serial) => {
        formData.append("serial_numbers[]", serial);
      });
      formData.append("vehicle_number", form.vehicle_number);
      formData.append("company_name", form.company_name);
      formData.append("address", form.address);
      formData.append("source_inventory_name", form.source_inventory_name);
      formData.append("expected_date", form.expected_date);
      formData.append("purpose", form.purpose);
      formData.append("transporter", form.transporter);
      if (selectedImage) {
        formData.append("image", selectedImage);
      }

      console.log("Submitting formData:", {
        ...Object.fromEntries(formData),
        image: selectedImage ? selectedImage.name : null,
      });

      const response = await createGatepass(formData);
      console.log("Raw API response:", response);

      if (response.status === 200 || response.status === 201) {
        Swal.fire({
          title: "Success",
          text: "RGP created successfully!",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
        });

        setVendorSearchTerm("");
        setSelectedVendor(null);
        setSelectedSerialNumbers([]);
        setSerialInput("");
        setSelectedImage(null);
        setImageName("");
        if (imagePreview) {
          URL.revokeObjectURL(imagePreview);
        }
        setImagePreview(null);
        setForm({
          type: "outbound",
          serial_numbers: [],
          vehicle_number: "",
          company_name: "",
          address: "",
          source_inventory_name: "",
          expected_date: "",
          purpose: "",
          transporter: "",
        });
        setFilteredVendors([]);
        await fetchData();
        return;
      }

      if (!response.success && response.body?.errors) {
        setErrors({ api: null, validation: response.body.errors });
        Swal.fire({
          title: "Validation Error",
          html: Object.values(response.body.errors).flat().join("<br>"),
          icon: "error",
          timer: 2000,
          showConfirmButton: false,
        });
        return;
      }

      throw new Error(response.error || "Failed to create RGP");
    } catch (error) {
      console.error("Error creating RGP:", error);
      let errorMessage = "Failed to create RGP: Please try again or contact support.";

      if (error.message.includes("Unexpected token")) {
        Swal.fire({
          title: "Success",
          text: "RGP created successfully!",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
        });

        setVendorSearchTerm("");
        setSelectedVendor(null);
        setSelectedSerialNumbers([]);
        setSerialInput("");
        setSelectedImage(null);
        setImageName("");
        if (imagePreview) {
          URL.revokeObjectURL(imagePreview);
        }
        setImagePreview(null);
        setForm({
          type: "outbound",
          serial_numbers: [],
          vehicle_number: "",
          company_name: "",
          address: "",
          source_inventory_name: "",
          expected_date: "",
          purpose: "",
          transporter: "",
        });
        setFilteredVendors([]);
        await fetchData();
      } else {
        if (error.message.includes("422")) {
          try {
            const errorData = JSON.parse(error.message.split("422: ")[1] || "{}");
            errorMessage = `${errorData.error || "Validation failed"}. Details: ${Object.values(errorData).flat().join(", ")}`;
          } catch (parseError) {
            console.error("Error parsing 422 response:", parseError);
          }
        }
        setErrors({ api: errorMessage, validation: null });
        Swal.fire({
          title: "Error",
          text: errorMessage,
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setVendorSearchTerm("");
    setSelectedVendor(null);
    setSelectedSerialNumbers([]);
    setSerialInput("");
    setSelectedImage(null);
    setImageName("");
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
    setForm({
      type: "outbound",
      serial_numbers: [],
      vehicle_number: "",
      company_name: "",
      address: "",
      source_inventory_name: "",
      expected_date: "",
      purpose: "",
      transporter: "",
    });
    setFilteredVendors([]);
    setShowVendorSuggestions(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-950 transition-colors duration-300">
      <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div
        className={`flex-1 transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? "pl-16" : "pl-64"
        } pt-16 px-4`}
      >
        <div className="max-w-3xl mx-auto py-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="bg-white dark:bg-gray-900 rounded-xl shadow-lg p-4"
          >
            <div className="flex items-center mb-4">
              <svg
                className="w-5 h-5 mr-2 text-indigo-600 dark:text-indigo-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M3 10h10M3 14h10m6-6l-4 4m4 0l-4-4"
                />
              </svg>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Create Returnable Gate Pass (RGP)
              </h2>
            </div>

            <div className="mb-4 text-xs text-gray-600 dark:text-gray-400">
              Fill out the form to create a new RGP.
            </div>

            {errors.api && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-3 rounded-lg mb-4"
              >
                <div className="flex items-center">
                  <svg className="h-4 w-4 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <p className="text-xs text-red-700 dark:text-red-300">{errors.api}</p>
                </div>
              </motion.div>
            )}

            <form
              onSubmit={handleSubmit}
              className="space-y-4"
              encType="multipart/form-data"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative" ref={vendorSearchRef}>
                  <label
                    htmlFor="vendor_search"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Search Vendor by Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="vendor_search"
                    value={vendorSearchTerm}
                    onChange={handleVendorSearchChange}
                    onFocus={() => setShowVendorSuggestions(true)}
                    placeholder="Enter vendor name"
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {showVendorSuggestions && filteredVendors.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute z-20 w-full max-h-40 overflow-y-auto bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md mt-1 shadow-lg text-xs"
                    >
                      {filteredVendors.map((vendor) => (
                        <div
                          key={vendor.id}
                          onClick={() => handleVendorSelect(vendor)}
                          className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer border-b border-gray-200 dark:border-gray-600 last:border-b-0"
                        >
                          {vendor.name}
                        </div>
                      ))}
                    </motion.div>
                  )}
                  {vendorSearchTerm && filteredVendors.length === 0 && showVendorSuggestions && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      No vendors found.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="source_inventory_name"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Source Inventory <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="source_inventory_name"
                    id="source_inventory_name"
                    value={form.source_inventory_name}
                    onChange={handleInputChange}
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  >
                    <option value="">Select Inventory</option>
                    {inventories.map((inventory) => (
                      <option key={inventory.id} value={inventory.name}>
                        {inventory.name}
                      </option>
                    ))}
                  </select>
                  {inventories.length === 0 && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      No inventories available
                    </p>
                  )}
                  {errors.validation?.source_inventory_name && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.source_inventory_name.join(", ")}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="image"
                  className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Upload Image (Optional)
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="file"
                    id="image"
                    accept="image/jpeg,image/png,image/jpg"
                    onChange={handleImageChange}
                    disabled={isLoading}
                    className="flex-1 px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {selectedImage && (
                    <motion.button
                      type="button"
                      onClick={handleImageRemove}
                      disabled={isLoading}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="px-2 py-1 bg-red-600 text-white text-xs font-medium rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:bg-red-400 transition-colors duration-300"
                    >
                      Remove
                    </motion.button>
                  )}
                </div>
                {imageName && (
                  <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                    Selected: {imageName}
                  </p>
                )}
                {imagePreview && (
                  <div className="mt-2">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="max-w-[200px] max-h-40 rounded-md border border-gray-300 dark:border-gray-600 object-contain"
                    />
                  </div>
                )}
                {errors.validation?.image && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                    {errors.validation.image.join(", ")}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="serial_input"
                  className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Add Serial Numbers <span className="text-red-500">*</span>
                </label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    id="serial_input"
                    value={serialInput}
                    onChange={handleSerialInputChange}
                    placeholder="Enter serial number"
                    disabled={isLoading}
                    className="flex-1 px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  <motion.button
                    type="button"
                    onClick={handleSerialNumberAdd}
                    disabled={isLoading || !serialInput.trim()}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-3 py-1 bg-indigo-600 text-white text-xs font-medium rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 transition-colors duration-300"
                  >
                    Add
                  </motion.button>
                </div>
                {selectedSerialNumbers.length > 0 && (
                  <div className="mt-2 max-h-40 overflow-y-auto bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md p-2">
                    {selectedSerialNumbers.map((serial) => (
                      <div
                        key={serial}
                        className="flex items-center justify-between py-1 border-b border-gray-200 dark:border-gray-700 last:border-b-0"
                      >
                        <span className="text-xs text-gray-900 dark:text-gray-100">{serial}</span>
                        <motion.button
                          type="button"
                          onClick={() => handleSerialNumberRemove(serial)}
                          disabled={isLoading}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-xs"
                        >
                          Remove
                        </motion.button>
                      </div>
                    ))}
                  </div>
                )}
                {errors.validation?.serial_numbers && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                    {errors.validation.serial_numbers.join(", ")}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="type"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="type"
                    id="type"
                    value={form.type}
                    onChange={handleInputChange}
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  >
                    <option value="outbound">Outbound</option>
                    <option value="inbound">Inbound</option>
                  </select>
                  {errors.validation?.type && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.type.join(", ")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="company_name"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Company Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="company_name"
                    id="company_name"
                    value={form.company_name}
                    onChange={handleInputChange}
                    placeholder="Enter company name"
                    required
                    disabled={isLoading || selectedVendor}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {errors.validation?.company_name && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.company_name.join(", ")}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="address"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="address"
                    id="address"
                    value={form.address}
                    onChange={handleInputChange}
                    placeholder="Enter address"
                    required
                    disabled={isLoading || selectedVendor}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {errors.validation?.address && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.address.join(", ")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="vehicle_number"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Vehicle Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="vehicle_number"
                    id="vehicle_number"
                    value={form.vehicle_number}
                    onChange={handleInputChange}
                    placeholder="Enter vehicle number"
                    required
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {errors.validation?.vehicle_number && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.vehicle_number.join(", ")}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="expected_date"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Expected Return Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="expected_date"
                    id="expected_date"
                    value={form.expected_date}
                    onChange={handleInputChange}
                    required
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {errors.validation?.expected_date && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.expected_date.join(", ")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="transporter"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Transporter <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="transporter"
                    id="transporter"
                    value={form.transporter}
                    onChange={handleInputChange}
                    placeholder="Enter transporter name"
                    required
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  />
                  {errors.validation?.transporter && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      {errors.validation.transporter.join(", ")}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="purpose"
                  className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Purpose <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="purpose"
                  id="purpose"
                  value={form.purpose}
                  onChange={handleInputChange}
                  placeholder="e.g., Repair, Testing"
                  required
                  disabled={isLoading}
                  className="w-full px-2 py-1 text-xs rounded-md border border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-all duration-300"
                  rows="3"
                />
                {errors.validation?.purpose && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                    {errors.validation.purpose.join(", ")}
                  </p>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                <motion.button
                  type="button"
                  onClick={handleCancel}
                  disabled={isLoading}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-3 py-1 border border-gray-300 dark:border-gray-600 text-xs font-medium rounded-md text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors duration-300"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="submit"
                  disabled={isLoading || !form.source_inventory_name}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-3 py-1 bg-indigo-600 text-white text-xs font-medium rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 disabled:cursor-not-allowed transition-colors duration-300"
                >
                  {isLoading ? (
                    <div className="flex items-center">
                      <svg
                        className="animate-spin -ml-1 mr-1 h-4 w-4 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      Processing
                    </div>
                  ) : (
                    "Create RGP"
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default RGPForm;