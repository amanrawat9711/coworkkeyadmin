import React, { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import Swal from "sweetalert2";
import {
  getAssets,
  getInventories,
  getInventoryById,
  createMoveOrder,
  getMoveOrders,
  updateMoveOrder,
  deleteMoveOrder,
  completeMoveOrder,
  getAssignedSerialNumbersByItemCode,
  unassignInventory,
  getBuildings, 
  getFloorsWithSpaces
} from "../api";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const MoveOrderManager = () => {
  const [assets, setAssets] = useState([]);
  const [inventories, setInventories] = useState([]);
  const [moveOrders, setMoveOrders] = useState([]);
  const [filteredMoveOrders, setFilteredMoveOrders] = useState([]);
  const [filteredAssets, setFilteredAssets] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [moveOrderSearchTerm, setMoveOrderSearchTerm] = useState("");
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [currentInventory, setCurrentInventory] = useState(null);
  const [serialNumbers, setSerialNumbers] = useState([]);
  const [form, setForm] = useState({
    asset_id: "",
    source_inventory_id: "1",
    destination_inventory_id: "",
    quantity: "",
    date_required: "",
    building_id: "",
    floor_id: "",
    space_id: "",
    space_name: "",
    building_name: "",
    floor_name: ""
  });
  const [editingId, setEditingId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({ api: null, validation: null });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [loadingBuildings, setLoadingBuildings] = useState(false);
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  
  const searchRef = useRef(null);
  const debounceTimeout = useRef(null);
  const [sortColumn, setSortColumn] = useState('id');
  const [sortDirection, setSortDirection] = useState('desc');

  useEffect(() => {
    fetchData();
    fetchBuildings();
    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
      clearTimeout(debounceTimeout.current);
    };
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    setErrors({ api: null, validation: null });
    try {
      const [assetsResponse, inventoriesResponse, moveOrdersResponse] = await Promise.all([
        getAssets(),
        getInventories(),
        getMoveOrders(),
      ]);

      const assetsData = assetsResponse.success
        ? Array.isArray(assetsResponse.body)
          ? assetsResponse.body
          : assetsResponse.body.data || []
        : [];
      const inventoriesData = inventoriesResponse.success
        ? Array.isArray(inventoriesResponse.body)
          ? inventoriesResponse.body
          : inventoriesResponse.body.data || []
        : [];
      const moveOrdersData = moveOrdersResponse.success
        ? Array.isArray(moveOrdersResponse.body)
          ? moveOrdersResponse.body
          : moveOrdersResponse.body.data || []
        : [];

      const normalizedAssets = assetsData.map((asset) => ({
        ...asset,
        item_code: asset.item_code || "N/A",
        id: String(asset.id),
        inventory_id: String(asset.inventory_id || ""),
      }));
      const normalizedInventories = inventoriesData.map((inv) => ({
        ...inv,
        id: String(inv.id),
      }));
      const normalizedMoveOrders = moveOrdersData.map((order) => {
        const fromInventory =
          order.source_inventory ||
          normalizedInventories.find((inv) => inv.id === String(order.from_inventory_id)) || {
            id: order.from_inventory_id,
            name: order.from_inventory_id ? "Unknown Inventory" : "N/A",
          };
        const toInventory =
          order.destination_inventory ||
          (order.to_inventory_id
            ? normalizedInventories.find((inv) => inv.id === String(order.to_inventory_id)) || {
                id: order.to_inventory_id,
                name: "Unknown Inventory",
              }
            : { id: null, name: "N/A" });
        const asset =
          order.asset ||
          normalizedAssets.find((asset) => asset.id === String(order.asset_id)) || {
            id: order.asset_id,
            name: "N/A",
          };

        const destination = order.employee_name
          ? `Assigned to ${order.employee_name}`
          : toInventory.name;

        return {
          ...order,
          id: String(order.id),
          asset_id: String(order.asset_id || ""),
          source_inventory_id: String(order.from_inventory_id || ""),
          destination_inventory_id: String(order.to_inventory_id || ""),
          item_code: order.item_code || "N/A",
          date_required: order.date_required || "",
          from_inventory: fromInventory,
          to_inventory: toInventory,
          asset: asset,
          employee_name: order.employee_name || null,
          destination,
        };
      });

      setAssets(normalizedAssets.sort((a, b) => a.item_code.localeCompare(b.item_code)));
      setInventories(normalizedInventories.sort((a, b) => a.name.localeCompare(b.name)));
      setMoveOrders(normalizedMoveOrders);
      setFilteredMoveOrders(normalizedMoveOrders);
      setFilteredAssets([]);

      let errorMessages = [];
      if (!assetsResponse.success)
        errorMessages.push(assetsResponse.error || "Failed to load assets");
      if (!inventoriesResponse.success)
        errorMessages.push(inventoriesResponse.error || "Failed to load inventories");
      if (!moveOrdersResponse.success)
        errorMessages.push(moveOrdersResponse.error || "Failed to load move orders");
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
      setErrors({
        api: `Failed to load data: ${error.message}`,
        validation: null,
      });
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

  const fetchBuildings = async () => {
    setLoadingBuildings(true);
    try {
      const response = await getBuildings();
      if (response.success) {
        const buildingsData = Array.isArray(response.body)
          ? response.body
          : response.body.data || [];
        setBuildings(buildingsData);
      } else {
        throw new Error(response.error || "Failed to fetch buildings");
      }
    } catch (error) {
      console.error("Error fetching buildings:", error);
      setErrors({
        api: `Failed to load buildings: ${error.message}`,
        validation: null,
      });
    } finally {
      setLoadingBuildings(false);
    }
  };

  const fetchFloorsForBuilding = async (buildingId) => {
    if (!buildingId) {
      setFloors([]);
      setSpaces([]);
      setForm(prev => ({ 
        ...prev, 
        floor_id: "", 
        floor_name: "",
        space_id: "", 
        space_name: "",
        destination_inventory_id: "",
        building_name: buildings.find(b => String(b.id) === buildingId)?.name || ""
      }));
      return;
    }
    
    setLoadingFloors(true);
    try {
      const response = await getFloorsWithSpaces(buildingId);
      
      if (response.success) {
        const buildingData = response.body;
        const floorsData = Array.isArray(buildingData.floors)
          ? buildingData.floors
          : buildingData.floors?.data || [];
        
        const extractedFloors = floorsData.map(floor => ({
          id: floor.floor_id,
          floor_name: floor.floor_name,
          floor_number: floor.floor_number,
          spaces: floor.spaces || []
        }));
        
        setFloors(extractedFloors);
        setSpaces([]);
        
        setForm(prev => ({
          ...prev,
          building_name: buildingData.building_name || ""
        }));
      } else {
        throw new Error(response.error || "Failed to fetch floors");
      }
    } catch (error) {
      console.error("Error fetching floors:", error);
      setErrors({
        api: `Failed to load floors: ${error.message}`,
        validation: null,
      });
      setFloors([]);
      setSpaces([]);
    } finally {
      setLoadingFloors(false);
    }
  };

  const handleBuildingChange = async (e) => {
    const buildingId = e.target.value;
    const selectedBuilding = buildings.find(b => String(b.id) === buildingId);
    
    setForm(prev => ({ 
      ...prev, 
      building_id: buildingId,
      building_name: selectedBuilding?.name || "",
      floor_id: "",
      floor_name: "",
      space_id: "",
      space_name: "",
      destination_inventory_id: ""
    }));
    
    setFloors([]);
    setSpaces([]);
    
    if (buildingId) {
      await fetchFloorsForBuilding(buildingId);
    }
  };

  const handleFloorChange = (e) => {
    const floorId = e.target.value;
    const selectedFloor = floors.find(floor => String(floor.id) === floorId);
    
    setForm(prev => ({ 
      ...prev, 
      floor_id: floorId,
      floor_name: selectedFloor?.floor_name || "",
      space_id: "",
      space_name: "",
      destination_inventory_id: ""
    }));
    
    if (selectedFloor && selectedFloor.spaces) {
      const spacesData = Array.isArray(selectedFloor.spaces) 
        ? selectedFloor.spaces 
        : selectedFloor.spaces.data || [];
      setSpaces(spacesData);
    } else {
      setSpaces([]);
    }
  };

  const handleSpaceChange = (e) => {
    const spaceId = e.target.value;
    const selectedSpace = spaces.find(space => String(space.inventory_id) === spaceId);
    
    if (selectedSpace) {
      setForm(prev => ({ 
        ...prev, 
        space_id: spaceId,
        space_name: selectedSpace.space_type_name || selectedSpace.unit_name || "Unknown Space",
        destination_inventory_id: spaceId
      }));
    }
  };

  const fetchInventoryForAsset = async (inventoryId) => {
    if (!inventoryId) {
      setCurrentInventory(null);
      return;
    }
    try {
      const response = await getInventoryById(inventoryId);
      if (response.success) {
        setCurrentInventory({
          id: String(response.body.id),
          name: response.body.name || "N/A",
        });
      } else {
        throw new Error(response.error || "Failed to fetch inventory");
      }
    } catch (error) {
      console.error("Error fetching inventory:", error);
      setCurrentInventory(null);
      setErrors({
        api: `Failed to fetch inventory: ${error.message}`,
        validation: null,
      });
      Swal.fire({
        title: "Error",
        text: "Failed to fetch inventory details.",
        icon: "error",
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };

  const fetchSerialNumbers = async (itemCode) => {
    try {
      const response = await getAssignedSerialNumbersByItemCode(itemCode);
      if (response.success) {
        const serialNumbersData = Array.isArray(response.body)
          ? response.body
          : response.body.data || [];
        setSerialNumbers(serialNumbersData);
      } else {
        throw new Error(response.error || "Failed to fetch serial numbers");
      }
    } catch (error) {
      console.error("Error fetching serial numbers:", error);
      let errorMessage = error.message || "Failed to fetch serial numbers";
      if (error.message.includes("422")) {
        try {
          const errorData = JSON.parse(error.message.split("422: ")[1]);
          errorMessage = `${errorData.error}. Available: ${errorData.available}`;
        } catch (parseError) {
          console.error("Error parsing 422 response:", parseError);
        }
      }
      setSerialNumbers([]);
      setErrors({ api: errorMessage, validation: null });
      Swal.fire({
        title: "Error",
        text: errorMessage,
        icon: "error",
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };

  const handleClickOutside = (e) => {
    if (searchRef.current && !searchRef.current.contains(e.target)) {
      setShowSuggestions(false);
    }
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setShowSuggestions(true);

    clearTimeout(debounceTimeout.current);
    debounceTimeout.current = setTimeout(() => {
      if (value.trim() === "") {
        setFilteredAssets([]);
        setSelectedAsset(null);
        setCurrentInventory(null);
        setSerialNumbers([]);
        setForm({
          asset_id: "",
          source_inventory_id: "1",
          destination_inventory_id: "",
          quantity: "",
          date_required: "",
          building_id: "",
          floor_id: "",
          space_id: "",
          space_name: "",
          building_name: "",
          floor_name: ""
        });
        return;
      }
      const filtered = assets
        .filter(
          (asset) =>
            asset.item_code.toLowerCase().startsWith(value.toLowerCase()) ||
            asset.name.toLowerCase().startsWith(value.toLowerCase())
        )
        .slice(0, 10);
      setFilteredAssets(filtered);
    }, 200);
  };

  const handleMoveOrderSearchChange = (e) => {
    const value = e.target.value;
    setMoveOrderSearchTerm(value);
    setCurrentPage(1);
    if (value.trim() === "") {
      setFilteredMoveOrders(moveOrders);
      return;
    }
    const filtered = moveOrders.filter(
      (order) =>
        (order.asset?.name || "").toLowerCase().includes(value.toLowerCase()) ||
        (order.from_inventory?.name || "").toLowerCase().includes(value.toLowerCase()) ||
        (order.destination || "").toLowerCase().includes(value.toLowerCase()) ||
        (order.id || "").toLowerCase().includes(value.toLowerCase()) ||
        (order.item_code || "").toLowerCase().includes(value.toLowerCase())
    );
    setFilteredMoveOrders(filtered);
  };

  const handleAssetSelect = async (asset) => {
    setSelectedAsset(asset);
    setSearchTerm(asset.item_code);
    setShowSuggestions(false);
    setForm({
      asset_id: asset.id,
      source_inventory_id: "1",
      destination_inventory_id: "",
      quantity: "",
      date_required: "",
      building_id: "",
      floor_id: "",
      space_id: "",
      space_name: "",
      building_name: "",
      floor_name: ""
    });
    setSerialNumbers([]);
    setSpaces([]);
    setFloors([]);
    await Promise.all([
      fetchInventoryForAsset(asset.inventory_id),
      fetchSerialNumbers(asset.item_code),
    ]);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validateForm = () => {
    const errors = [];

    if (!form.asset_id) {
      errors.push("Please select an asset.");
    }

    if (!form.source_inventory_id) {
      errors.push("Source inventory is required.");
    }

    if (!form.destination_inventory_id) {
      errors.push("Please select a destination space.");
    }

    if (
      form.source_inventory_id &&
      form.destination_inventory_id &&
      form.source_inventory_id === form.destination_inventory_id
    ) {
      errors.push("Source and destination cannot be the same.");
    }

    if (!form.quantity || form.quantity <= 0) {
      errors.push("Quantity must be a positive number.");
    }

    if (!form.date_required) {
      errors.push("Date required is mandatory.");
    }

    if (!form.building_id) {
      errors.push("Please select a building.");
    }

    if (!form.floor_id) {
      errors.push("Please select a floor.");
    }

    if (!form.space_id) {
      errors.push("Please select a space.");
    }

    if (errors.length > 0) {
      Swal.fire({
        title: "Error",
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
      const formData = {
        asset_id: parseInt(form.asset_id),
        source_inventory_id: parseInt(form.source_inventory_id),
        destination_inventory_id: parseInt(form.destination_inventory_id),
        item_code: selectedAsset.item_code,
        quantity: parseInt(form.quantity),
        date_required: form.date_required,
      };

      const response = editingId
        ? await updateMoveOrder(editingId, formData)
        : await createMoveOrder(formData);

      if (!response.success) {
        if (response.body?.errors) {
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
        throw new Error(
          response.error ||
            `Failed to ${editingId ? "update" : "create"} move order`
        );
      }

      Swal.fire({
        title: "Success",
        text: `Move order ${editingId ? "updated" : "created"} successfully!`,
        icon: "success",
        timer: 1000,
        showConfirmButton: false,
      });
      setSearchTerm("");
      setSelectedAsset(null);
      setCurrentInventory(null);
      setSerialNumbers([]);
      setForm({
        asset_id: "",
        source_inventory_id: "1",
        destination_inventory_id: "",
        quantity: "",
        date_required: "",
        building_id: "",
        floor_id: "",
        space_id: "",
        space_name: "",
        building_name: "",
        floor_name: ""
      });
      setEditingId(null);
      setFilteredAssets([]);
      setSpaces([]);
      setFloors([]);
      await fetchData();
    } catch (error) {
      console.error("Error submitting move order:", error);
      let errorMessage = `Failed to ${
        editingId ? "update" : "create"
      } move order: ${error.message}`;
      if (error.message.includes("422")) {
        try {
          const errorData = JSON.parse(error.message.split("422: ")[1]);
          errorMessage = `${errorData.error}. Available: ${errorData.available}`;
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
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = async (order) => {
    const asset = assets.find((a) => a.id === order.asset_id);
    setSelectedAsset(asset || null);
    setSearchTerm(asset ? asset.item_code : "");
    setForm({
      asset_id: order.asset_id,
      source_inventory_id: order.source_inventory_id || "1",
      destination_inventory_id: order.destination_inventory_id,
      quantity: order.quantity || "",
      date_required: order.date_required || "",
      building_id: "",
      floor_id: "",
      space_id: "",
      space_name: "",
      building_name: "",
      floor_name: ""
    });
    setEditingId(order.id);
    setShowSuggestions(false);
    setSerialNumbers([]);
    setSpaces([]);
    setFloors([]);
    await Promise.all([
      fetchInventoryForAsset(asset?.inventory_id || order.source_inventory_id),
      asset ? fetchSerialNumbers(asset.item_code) : Promise.resolve(),
    ]);
  };

  const handleDelete = async (id, assetName) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: `Delete move order for asset "${assetName}"? This cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
    });

    if (result.isConfirmed) {
      setIsLoading(true);
      setErrors({ api: null, validation: null });
      try {
        const response = await deleteMoveOrder(id);
        if (!response.success) {
          throw new Error(response.error || "Failed to delete move order");
        }
        Swal.fire({
          title: "Deleted",
          text: "Move order deleted successfully!",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
        });
        setSearchTerm("");
        setSelectedAsset(null);
        setCurrentInventory(null);
        setSerialNumbers([]);
        setForm({
          asset_id: "",
          source_inventory_id: "1",
          destination_inventory_id: "",
          quantity: "",
          date_required: "",
          building_id: "",
          floor_id: "",
          space_id: "",
          space_name: "",
          building_name: "",
          floor_name: ""
        });
        setEditingId(null);
        setFilteredAssets([]);
        setSpaces([]);
        setFloors([]);
        await fetchData();
      } catch (error) {
        console.error("Error deleting move order:", error);
        setErrors({
          api: `Failed to delete move order: ${error.message}`,
          validation: null,
        });
        Swal.fire({
          title: "Error",
          text: "Failed to delete move order.",
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleComplete = async (id, assetName) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: `Complete move order for asset "${assetName}"?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Complete",
      cancelButtonText: "Cancel",
    });

    if (result.isConfirmed) {
      setIsLoading(true);
      setErrors({ api: null, validation: null });
      try {
        const response = await completeMoveOrder(id);
        if (!response.success) {
          throw new Error(response.error || "Failed to complete move order");
        }
        Swal.fire({
          title: "Completed",
          text: "Move order completed successfully!",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
        });
        await fetchData();
      } catch (error) {
        console.error("Error completing move order:", error);
        setErrors({
          api: `Failed to complete move order: ${error.message}`,
          validation: null,
        });
        Swal.fire({
          title: "Error",
          text: "Failed to complete move order.",
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleUnassign = async (order) => {
    const sourceInventory = inventories.find(
      (inv) => inv.id === order.source_inventory_id
    );
    const result = await Swal.fire({
      title: "Unassign Inventory",
      html: `
        <div class="text-left space-y-2">
          <div>
            <label class="block text-xs font-medium text-gray-700">Item Code</label>
            <input type="text" id="item_code" value="${
              order.item_code || "N/A"
            }" class="w-full px-2 py-1 border rounded-lg bg-gray-100" readonly />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700">Source Inventory</label>
            <input type="text" id="source_inventory_name" value="${
              sourceInventory ? sourceInventory.name : "N/A"
            }" class="w-full px-2 py-1 border rounded-lg bg-gray-100" readonly />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700">Destination Inventory</label>
            <select id="destination_inventory_id" class="w-full px-2 py-1 border rounded-lg">
              <option value="">-- Select destination inventory --</option>
              ${inventories
                .filter((inv) => inv.id !== order.source_inventory_id)
                .map(
                  (inv) =>
                    `<option value="${inv.id}" ${
                      inv.id === order.destination_inventory_id ? "selected" : ""
                    }>${inv.name}</option>`
                )
                .join("")}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700">Quantity</label>
            <input type="number" id="quantity" min="1" value="${
              order.quantity || ""
            }" class="w-full px-2 py-1 border rounded-lg" />
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Unassign",
      cancelButtonText: "Cancel",
      preConfirm: () => {
        const destinationInventoryId = document
          .getElementById("destination_inventory_id")
          .value.trim();
        const quantity = document.getElementById("quantity").value.trim();
        if (!destinationInventoryId) {
          Swal.showValidationMessage("Please select a destination inventory.");
          return false;
        }
        if (!quantity || parseInt(quantity) <= 0) {
          Swal.showValidationMessage("Quantity must be a positive number.");
          return false;
        }
        return { destinationInventoryId, quantity };
      },
    });

    if (result.isConfirmed) {
      setIsLoading(true);
      setErrors({ api: null, validation: null });
      try {
        const payload = {
          move_order_id: order.id,
          item_code: order.item_code,
          source_inventory_id: parseInt(order.source_inventory_id),
          destination_inventory_id: parseInt(result.value.destinationInventoryId),
          quantity: parseInt(result.value.quantity),
        };
        const response = await unassignInventory(payload);
        if (!response.success) {
          throw new Error(response.error || "Failed to unassign inventory");
        }
        Swal.fire({
          title: "Success",
          text: "Inventory unassigned successfully!",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
        });
        await fetchData();
      } catch (error) {
        console.error("Error unassigning inventory:", error);
        let errorMessage = `Failed to unassign inventory: ${error.message}`;
        if (error.message.includes("422")) {
          try {
            const errorData = JSON.parse(error.message.split("422: ")[1]);
            errorMessage = `${errorData.error}. Available: ${errorData.available}`;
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
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleInventoryUnassign = async (inventory) => {
    if (
      !inventory ||
      !inventory.item_code ||
      !inventory.inventory_id ||
      !inventory.count
    ) {
      Swal.fire({
        title: "Error",
        text: "Invalid inventory data provided.",
        icon: "error",
        timer: 1500,
        showConfirmButton: false,
      });
      return;
    }

    const sourceInventory = inventories.find(
      (inv) => inv.id === String(inventory.inventory_id)
    );
    const sourceInventoryName = sourceInventory ? sourceInventory.name : "N/A";

    const { value: formValues } = await Swal.fire({
      title:
        '<h3 class="text-lg font-semibold text-gray-800">Unassign Inventory</h3>',
      html: `
        <div class="text-left space-y-2 py-1">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-0.5">Item Code</label>
            <input type="text" id="swal-item_code" value="${
              inventory.item_code || "N/A"
            }" 
                class="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 text-gray-700 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" readonly />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-0.5">Source Inventory</label>
            <input type="text" id="swal-source_inventory_name" value="${sourceInventoryName}" 
                class="w-full px-2 py-1 border border-gray-300 rounded-md bg-gray-100 text-gray-700 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" readonly />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-0.5">Destination Inventory <span class="text-red-500">*</span></label>
            <select id="swal-destination_inventory_id" 
                class="w-full px-2 py-1 border border-gray-300 rounded-md text-gray-700 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400">
              <option value="">-- Select --</option>
              ${inventories
                .filter((inv) => inv.id !== String(inventory.inventory_id))
                .map(
                  (inv) => `<option value="${inv.id}">${inv.name}</option>`
                )
                .join("")}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-0.5">Quantity <span class="text-red-500">*</span></label>
            <input type="number" id="swal-quantity" min="1" max="${
              inventory.count
            }" value="${inventory.count || ""}" 
                class="w-full px-2 py-1 border border-gray-300 rounded-md text-gray-700 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" />
            <p class="text-[10px] text-gray-500 mt-0.5">Max: ${
              inventory.count
            }</p>
          </div>
        </div>
      `,
      width: "380px",
      background: "#ffffff",
      padding: "15px",
      showCancelButton: true,
      confirmButtonColor: "#f97316",
      cancelButtonColor: "#6b7280",
      confirmButtonText: '<span class="px-3 py-1 text-sm">Unassign</span>',
      cancelButtonText: '<span class="px-3 py-1 text-sm">Cancel</span>',
      focusConfirm: false,
      customClass: {
        popup: "rounded-md shadow-lg",
        confirmButton:
          "bg-orange-500 hover:bg-orange-600 text-white font-medium text-sm py-1 px-3 rounded-md transition-colors",
        cancelButton:
          "bg-gray-500 hover:bg-gray-600 text-white font-medium text-sm py-1 px-3 rounded-md transition-colors",
      },
      preConfirm: () => {
        const destinationInventoryId = Swal.getPopup().querySelector(
          "#swal-destination_inventory_id"
        ).value;
        const quantity = Swal.getPopup().querySelector("#swal-quantity").value;

        if (!destinationInventoryId) {
          Swal.showValidationMessage("Please select a destination inventory.");
          return false;
        }

        if (!quantity || parseInt(quantity) <= 0) {
          Swal.showValidationMessage("Quantity must be a positive number.");
          return false;
        }

        if (parseInt(quantity) > inventory.count) {
          Swal.showValidationMessage(
            `Quantity cannot exceed available count (${inventory.count}).`
          );
          return false;
        }

        return { destinationInventoryId, quantity };
      },
    });

    if (formValues) {
      setIsLoading(true);
      setErrors({ api: null, validation: null });

      try {
        const payload = {
          item_code: inventory.item_code,
          source_inventory_id: parseInt(inventory.inventory_id),
          destination_inventory_id: parseInt(formValues.destinationInventoryId),
          quantity: parseInt(formValues.quantity),
        };

        const response = await unassignInventory(payload);
        if (!response.success) {
          throw new Error(response.error || "Failed to unassign inventory");
        }

        Swal.fire({
          title: "Success",
          text: "Inventory unassigned successfully!",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
          background: "#fffbeb",
          iconColor: "#f59e0b",
        });

        await fetchData();
        if (selectedAsset) {
          await fetchSerialNumbers(selectedAsset.item_code);
        }
      } catch (error) {
        console.error("Error unassigning inventory:", error);
        let errorMessage = `Failed to unassign inventory: ${error.message}`;
        if (error.message.includes("422")) {
          try {
            const errorData = JSON.parse(error.message.split("422: ")[1]);
            errorMessage = `${errorData.error}. Available: ${errorData.available}`;
          } catch (parseError) {
            console.error("Error parsing 422 response:", parseError);
            errorMessage =
              "Failed to unassign inventory: Invalid response format";
          }
        }

        setErrors({ api: errorMessage, validation: null });
        Swal.fire({
          title: "Error",
          text: errorMessage,
          icon: "error",
          timer: 1500,
          showConfirmButton: false,
          background: "#fef2f2",
          iconColor: "#ef4444",
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleCancelEdit = () => {
    setSearchTerm("");
    setSelectedAsset(null);
    setCurrentInventory(null);
    setSerialNumbers([]);
    setForm({
      asset_id: "",
      source_inventory_id: "1",
      destination_inventory_id: "",
      quantity: "",
      date_required: "",
      building_id: "",
      floor_id: "",
      space_id: "",
      space_name: "",
      building_name: "",
      floor_name: ""
    });
    setEditingId(null);
    setFilteredAssets([]);
    setShowSuggestions(false);
    setSpaces([]);
    setFloors([]);
  };

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const sortMoveOrders = (orders) => {
    return [...orders].sort((a, b) => {
      let valA, valB;
      switch (sortColumn) {
        case 'id':
          valA = a.id;
          valB = b.id;
          break;
        case 'asset':
          valA = a.asset?.name?.toLowerCase() || '';
          valB = b.asset?.name?.toLowerCase() || '';
          break;
        case 'from':
          valA = a.from_inventory?.name?.toLowerCase() || '';
          valB = b.from_inventory?.name?.toLowerCase() || '';
          break;
        case 'to':
          valA = a.destination?.toLowerCase() || '';
          valB = b.destination?.toLowerCase() || '';
          break;
        case 'qty':
          valA = a.quantity || 0;
          valB = b.quantity || 0;
          break;
        case 'status':
          valA = (a.status || 'pending').toLowerCase();
          valB = (b.status || 'pending').toLowerCase();
          break;
        case 'date':
          valA = a.date_required ? new Date(a.date_required) : new Date(0);
          valB = b.date_required ? new Date(b.date_required) : new Date(0);
          break;
        default:
          return 0;
      }
      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  };

  const handleExportCSV = () => {
    const headers = [
      "ID",
      "Asset Name",
      "Item Code",
      "From Inventory",
      "To",
      "Quantity",
      "Status",
      "Date Required"
    ];
    const rows = filteredMoveOrders.map(order => [
      order.id,
      `"${order.asset?.name || "N/A"}"`,
      `"${order.item_code || "N/A"}"`,
      `"${order.from_inventory?.name || "N/A"}"`,
      `"${order.destination || "N/A"}"`,
      order.quantity || "N/A",
      order.status || "Pending",
      `"${order.date_required || "N/A"}"`
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `move_orders_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const sortedFilteredMoveOrders = sortMoveOrders(filteredMoveOrders);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentMoveOrders = sortedFilteredMoveOrders.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.ceil(sortedFilteredMoveOrders.length / itemsPerPage);

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const filteredSerialNumbers = serialNumbers.filter(
    (inventory) => inventory.inventory_name !== currentInventory?.name
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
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
        <div className="max-w-4xl mx-auto py-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-orange-200 dark:border-orange-900 mb-3"
          >
            <div className="px-3 py-2 border-b border-orange-200 dark:border-orange-900 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center">
                <svg
                  className="w-4 h-4 mr-1.5 text-orange-600 dark:text-orange-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M3 10h10M3 14h10m6-6l-4 4m4 0l-4-4"
                  ></path>
                </svg>
                {editingId ? "Edit Move Order" : "Create Move Order"}
              </h2>
            </div>

            <div className="p-3">
              {errors.api && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-2 rounded text-xs border border-red-200 dark:border-red-800 flex justify-between items-center mb-3"
                >
                  <p className="text-xs">{errors.api}</p>
                  <button
                    onClick={fetchData}
                    className="text-orange-600 hover:text-orange-800 dark:text-orange-400 dark:hover:text-orange-300 text-xs font-medium ml-2"
                  >
                    Retry
                  </button>
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="relative" ref={searchRef}>
                  <label
                    htmlFor="asset_search"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Search Asset by Item Code or Name*
                  </label>
                  <input
                    type="text"
                    id="asset_search"
                    value={searchTerm}
                    onChange={handleSearchChange}
                    onFocus={() => setShowSuggestions(true)}
                    placeholder="Enter item code or name"
                    disabled={isLoading || editingId}
                    className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                  />
                  {showSuggestions && filteredAssets.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute z-20 w-full max-h-40 overflow-y-auto bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded mt-0.5 shadow-lg text-xs"
                    >
                      {filteredAssets.map((asset) => (
                        <div
                          key={asset.id}
                          onClick={() => handleAssetSelect(asset)}
                          className="px-3 py-1.5 hover:bg-orange-50 dark:hover:bg-orange-900/30 cursor-pointer border-b border-gray-200 dark:border-gray-600 last:border-b-0"
                        >
                          <div className="font-medium text-gray-800 dark:text-gray-200">
                            {asset.item_code}
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">
                            {asset.name}
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                  {searchTerm &&
                    filteredAssets.length === 0 &&
                    showSuggestions && (
                      <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                        No assets found.
                      </p>
                    )}
                </div>

                {selectedAsset && (
                  <div className="bg-orange-50 dark:bg-orange-900/10 p-2.5 rounded border border-orange-200 dark:border-orange-800">
                    <h3 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
                      Asset Details
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <p className="flex">
                        <span className="font-medium text-gray-700 dark:text-gray-300 min-w-24">Name:</span>
                        <span className="text-gray-900 dark:text-gray-100 ml-1">{selectedAsset.name}</span>
                      </p>
                      <p className="flex">
                        <span className="font-medium text-gray-700 dark:text-gray-300 min-w-24">Item Code:</span>
                        <span className="text-gray-900 dark:text-gray-100 ml-1">{selectedAsset.item_code}</span>
                      </p>
                      <p className="flex">
                        <span className="font-medium text-gray-700 dark:text-gray-300 min-w-24">Current Inv:</span>
                        <span className="text-gray-900 dark:text-gray-100 ml-1">{currentInventory?.name || "N/A"}</span>
                      </p>
                      <p className="flex">
                        <span className="font-medium text-gray-700 dark:text-gray-300 min-w-24">Model:</span>
                        <span className="text-gray-900 dark:text-gray-100 ml-1">{selectedAsset.model_no || "N/A"}</span>
                      </p>
                      <p className="flex">
                        <span className="font-medium text-gray-700 dark:text-gray-300 min-w-24">Available Qty:</span>
                        <span className="text-gray-900 dark:text-gray-100 ml-1">{selectedAsset.quantity || "N/A"}</span>
                      </p>
                      <p className="flex">
                        <span className="font-medium text-gray-700 dark:text-gray-300 min-w-24">Product:</span>
                        <span className="text-gray-900 dark:text-gray-100 ml-1">{selectedAsset.product_name || "N/A"}</span>
                      </p>
                    </div>
                  </div>
                )}

                 {/* Building, Floor, Space Hierarchy */}
                <div className="bg-orange-50 dark:bg-orange-900/10 p-2.5 rounded border border-orange-200 dark:border-orange-800">
                  <h3 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
                    Select Destination Location
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor="building_id"
                        className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                      >
                        Building*
                      </label>
                      <select
                        name="building_id"
                        id="building_id"
                        value={form.building_id}
                        onChange={handleBuildingChange}
                        disabled={isLoading || loadingBuildings}
                        className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                      >
                        <option value="">Select Building</option>
                        {buildings.map((building) => (
                          <option key={building.id} value={building.id}>
                            {building.name}
                          </option>
                        ))}
                      </select>
                      {loadingBuildings && (
                        <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                          Loading...
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="floor_id"
                        className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                      >
                        Floor*
                      </label>
                      <select
                        name="floor_id"
                        id="floor_id"
                        value={form.floor_id}
                        onChange={handleFloorChange}
                        disabled={isLoading || !form.building_id || loadingFloors}
                        className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                      >
                        <option value="">Select Floor</option>
                        {floors.map((floor) => (
                          <option key={floor.id} value={floor.id}>
                            {floor.floor_name}
                          </option>
                        ))}
                      </select>
                      {loadingFloors && (
                        <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                          Loading...
                        </p>
                      )}
                      {!form.building_id && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Select building first
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="space_id"
                        className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                      >
                        Space Name*
                      </label>
                      <select
                        name="space_id"
                        id="space_id"
                        value={form.space_id}
                        onChange={handleSpaceChange}
                        disabled={isLoading || !form.floor_id || spaces.length === 0}
                        className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                      >
                        <option value="">Select Space</option>
                        {spaces.map((space) => (
                          <option key={space.inventory_id} value={space.inventory_id}>
                            {space.space_type_name || space.unit_name}
                          </option>
                        ))}
                      </select>
                      {!form.floor_id && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Select floor first
                        </p>
                      )}
                      {form.floor_id && spaces.length === 0 && (
                        <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                          No spaces available
                        </p>
                      )}
                    </div>
                  </div>
                  
                  {form.space_id && (
                    <div className="mt-2 p-2 bg-gradient-to-r from-orange-100 to-amber-100 dark:from-orange-900/30 dark:to-amber-900/30 border border-orange-300 dark:border-orange-700 rounded">
                      <p className="text-xs text-gray-800 dark:text-gray-200 font-medium">
                        <span className="text-orange-600 dark:text-orange-400">Selected Location:</span>{" "}
                        {form.building_name} → {form.floor_name} → {form.space_name}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                        Destination ID: {form.destination_inventory_id}
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="source_inventory_id"
                      className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Source Inventory*
                    </label>
                    <select
                      name="source_inventory_id"
                      id="source_inventory_id"
                      value={form.source_inventory_id}
                      onChange={handleInputChange}
                      disabled={isLoading}
                      className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                    >
                      <option value="1">Store</option>
                    </select>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Default source is Store
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="destination_inventory_id"
                      className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Destination Space*
                    </label>
                    <input
                      type="text"
                      name="destination_inventory_id"
                      id="destination_inventory_id"
                      value={form.space_name || form.destination_inventory_id}
                      readOnly
                      className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-800"
                      placeholder="Select building, floor, and space"
                    />
                  </div>
                </div>

               

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="quantity"
                      className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Quantity*
                    </label>
                    <input
                      type="number"
                      name="quantity"
                      id="quantity"
                      value={form.quantity}
                      onChange={handleInputChange}
                      placeholder="e.g., 10"
                      required
                      min="1"
                      disabled={isLoading || !selectedAsset}
                      className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="date_required"
                      className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Date Required*
                    </label>
                    <input
                      type="date"
                      name="date_required"
                      id="date_required"
                      value={form.date_required}
                      onChange={handleInputChange}
                      required
                      disabled={isLoading || !selectedAsset}
                      className="w-full px-3 py-1.5 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                  {editingId && (
                    <>
                      <motion.button
                        type="button"
                        onClick={handleCancelEdit}
                        disabled={isLoading}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 text-xs font-medium rounded text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-1 focus:ring-orange-500 transition-colors"
                      >
                        Cancel
                      </motion.button>
                      <motion.button
                        type="button"
                        onClick={() =>
                          handleDelete(
                            editingId,
                            selectedAsset?.name || "Unknown"
                          )
                        }
                        disabled={isLoading}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded hover:bg-red-700 focus:outline-none focus:ring-1 focus:ring-red-500 disabled:bg-red-400 transition-colors"
                      >
                        Delete
                      </motion.button>
                    </>
                  )}
                  <motion.button
                    type="submit"
                    disabled={isLoading || !selectedAsset || !form.destination_inventory_id}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-3 py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-medium rounded hover:from-orange-600 hover:to-amber-600 focus:outline-none focus:ring-1 focus:ring-orange-500 disabled:from-orange-400 disabled:to-amber-400 transition-all"
                  >
                    {isLoading ? (
                      <div className="flex items-center">
                        <svg
                          className="animate-spin -ml-1 mr-1.5 h-3 w-3 text-white"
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
                          ></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Processing
                      </div>
                    ) : editingId ? (
                      "Update Move Order"
                    ) : (
                      "Create Move Order"
                    )}
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>

          {filteredSerialNumbers.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mb-3 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-orange-200 dark:border-orange-900"
            >
              <div className="px-3 py-2 border-b border-orange-200 dark:border-orange-900 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center">
                  <svg
                    className="w-4 h-4 mr-1.5 text-orange-600 dark:text-orange-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    ></path>
                  </svg>
                  Assigned Serial Numbers
                </h3>
              </div>
              <div className="p-2">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-gray-500 dark:text-gray-400">
                    <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                      <tr>
                        <th className="px-2 py-1.5">Inventory</th>
                        <th className="px-2 py-1.5">Item Code</th>
                        <th className="px-2 py-1.5">Count</th>
                        <th className="px-2 py-1.5">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSerialNumbers.map((inventory, index) => (
                        <tr
                          key={index}
                          className="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
                        >
                          <td className="px-2 py-1.5 font-medium text-gray-900 dark:text-white">
                            {inventory.inventory_name}
                          </td>
                          <td className="px-2 py-1.5">{inventory.item_code}</td>
                          <td className="px-2 py-1.5">{inventory.count}</td>
                          <td className="px-2 py-1.5">
                            <motion.button
                              onClick={() => handleInventoryUnassign(inventory)}
                              disabled={isLoading}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className="px-2 py-1 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-medium rounded hover:from-orange-600 hover:to-amber-600 focus:outline-none focus:ring-1 focus:ring-orange-500 disabled:from-orange-400 disabled:to-amber-400 transition-all"
                            >
                              Unassign
                            </motion.button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700"
          >
            <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center">
                <svg
                  className="w-4 h-4 mr-1.5 text-orange-600 dark:text-orange-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  ></path>
                </svg>
                Recent Move Orders
              </h3>
              <div className="flex items-center space-x-2">
                <div className="w-48">
                  <input
                    type="text"
                    id="move_order_search"
                    value={moveOrderSearchTerm}
                    onChange={handleMoveOrderSearchChange}
                    placeholder="Search orders..."
                    disabled={isLoading}
                    className="w-full px-2 py-1 text-xs rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 disabled:bg-gray-100 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200"
                  />
                </div>
                <motion.button
                  onClick={handleExportCSV}
                  disabled={isLoading || filteredMoveOrders.length === 0}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-2.5 py-1 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-medium rounded hover:from-orange-600 hover:to-amber-600 focus:outline-none focus:ring-1 focus:ring-orange-500 disabled:from-orange-400 disabled:to-amber-400 flex items-center"
                >
                  <svg
                    className="w-3.5 h-3.5 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H3a2 2 0 01-2-2V3a2 2 0 012-2h18a2 2 0 012 2v16a2 2 0 01-2 2z"
                    ></path>
                  </svg>
                  Export
                </motion.button>
              </div>
            </div>
            <div className="p-2">
              {filteredMoveOrders.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center py-2">
                  No move orders found.
                </p>
              ) : (
                <>
                  <div className="overflow-auto max-h-80">
                    <table className="w-full text-xs text-left text-gray-500 dark:text-gray-400">
                      <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400 sticky top-0 z-10">
                        <tr>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('id')}>
                            ID {sortColumn === 'id' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('asset')}>
                            Asset {sortColumn === 'asset' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('from')}>
                            From {sortColumn === 'from' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('to')}>
                            To {sortColumn === 'to' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('qty')}>
                            Qty {sortColumn === 'qty' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('status')}>
                            Status {sortColumn === 'status' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5 cursor-pointer" onClick={() => handleSort('date')}>
                            Date {sortColumn === 'date' && (sortDirection === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-2 py-1.5">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentMoveOrders.map((order) => (
                          <tr
                            key={order.id}
                            className="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
                          >
                            <td className="px-2 py-1.5">{order.id}</td>
                            <td className="px-2 py-1.5">
                              {order.asset?.name || "N/A"} ({order.item_code || "N/A"})
                            </td>
                            <td className="px-2 py-1.5">{order.from_inventory?.name || "N/A"}</td>
                            <td className="px-2 py-1.5">{order.destination}</td>
                            <td className="px-2 py-1.5">{order.quantity}</td>
                            <td className="px-2 py-1.5">{order.status || "Pending"}</td>
                            <td className="px-2 py-1.5">{order.date_required || "N/A"}</td>
                            <td className="px-2 py-1.5 flex space-x-1">
                              <motion.button
                                onClick={() => handleEdit(order)}
                                disabled={isLoading || order.status === "completed"}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                className="px-1.5 py-0.5 bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300 text-xs font-medium rounded hover:bg-orange-200 dark:hover:bg-orange-800 disabled:opacity-50"
                              >
                                Edit
                              </motion.button>
                              <motion.button
                                onClick={() =>
                                  handleDelete(order.id, order.asset?.name || "Unknown")
                                }
                                disabled={isLoading || order.status === "completed"}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                className="px-1.5 py-0.5 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 text-xs font-medium rounded hover:bg-red-200 dark:hover:bg-red-800 disabled:opacity-50"
                              >
                                Delete
                              </motion.button>
                              <motion.button
                                onClick={() =>
                                  handleComplete(order.id, order.asset?.name || "Unknown")
                                }
                                disabled={isLoading || order.status === "completed"}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                className="px-1.5 py-0.5 bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 text-xs font-medium rounded hover:bg-green-200 dark:hover:bg-green-800 disabled:opacity-50"
                              >
                                Complete
                              </motion.button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs">
                    <p className="text-gray-500 dark:text-gray-400">
                      Showing {indexOfFirstItem + 1} to{" "}
                      {Math.min(indexOfLastItem, sortedFilteredMoveOrders.length)} of{" "}
                      {sortedFilteredMoveOrders.length} orders
                    </p>
                    <div className="flex space-x-1">
                      <motion.button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1 || isLoading}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className="px-2 py-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50"
                      >
                        Prev
                      </motion.button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (page) => (
                          <motion.button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            disabled={isLoading}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className={`px-2 py-1 rounded ${
                              currentPage === page
                                ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white"
                                : "bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600"
                            }`}
                          >
                            {page}
                          </motion.button>
                        )
                      )}
                      <motion.button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages || isLoading}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className="px-2 py-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50"
                      >
                        Next
                      </motion.button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default MoveOrderManager;