import { useState, useEffect, useMemo, useRef } from "react";
import {
  getEmployeeBreakReport,
  getAdminThreshold,
  searchEmployees,
} from "../../api.js";
import Navbar from "../common/Navbar";
import Sidebar from "../common/Sidebar";
import { DatePicker, Button, Spin, Input } from "antd";
import moment from "moment";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LabelList,
} from "recharts";

const { RangePicker } = DatePicker;

export default function BreakReport() {
  const [personnelId, setPersonnelId] = useState("");
  const [name, setName] = useState("");
  const [dateRange, setDateRange] = useState([moment(), moment()]);
  const [timePeriod, setTimePeriod] = useState("day");
  const [isCustomDateRange, setIsCustomDateRange] = useState(false);
  const [adminThreshold, setAdminThreshold] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showTimePopup, setShowTimePopup] = useState(false);
  const [showEventPopup, setShowEventPopup] = useState(false);
  const [showPiePopup, setShowPiePopup] = useState(false);
  const [showTimelinePopup, setShowTimelinePopup] = useState(false);
  const nameInputRef = useRef(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const calculateDaysInRange = (start, end) => {
    if (!start || !end) return 1;
    const startDate = moment(start).startOf("day");
    const endDate = moment(end).endOf("day");
    return endDate.diff(startDate, "days") + 1;
  };

  useEffect(() => {
    if (!isCustomDateRange && timePeriod) {
      let start, end;
      const today = moment();
      if (timePeriod === "day") {
        start = today;
        end = today;
      } else if (timePeriod === "week") {
        start = moment(today).startOf("week").add(1, "days");
        end = moment(today).endOf("week").add(1, "days");
      } else if (timePeriod === "month") {
        start = moment(today).startOf("month");
        end = moment(today).endOf("month");
      } else if (timePeriod === "last_month") {
        start = moment(today).subtract(1, "month").startOf("month");
        end = moment(today).subtract(1, "month").endOf("month");
      }
      if (start && end) {
        setDateRange([start, end]);
        setIsCustomDateRange(false);
        console.log(
          `Auto-set ${timePeriod} range: ${start.format("YYYY-MM-DD")} to ${end.format("YYYY-MM-DD")}`
        );
      }
    }
  }, [timePeriod, isCustomDateRange]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const fetchThreshold = async () => {
      if (dateRange.length === 2 && dateRange[0] && dateRange[1]) {
        try {
          setLoading(true);
          const startDate = dateRange[0].format("YYYY-MM-DD");
        const endDate = dateRange[1].format("YYYY-MM-DD");
        console.log("Fetching threshold for date range:", startDate, endDate);
        const response = await getAdminThreshold(startDate, endDate);
        console.log("Threshold API Response:", response);
        const thresholds = response.body.thresholds || [];
        const selectedStartDate = new Date(startDate);
        const selectedEndDate = new Date(endDate);
        const matchingThreshold = thresholds.find((threshold) => {
          const thresholdStart = new Date(threshold.start_date_time);
          const thresholdEnd = new Date(threshold.end_date_time);
          return (
            selectedStartDate <= thresholdEnd &&
            selectedEndDate >= thresholdStart
          );
        });
        const thresholdValue = matchingThreshold
          ? parseInt(matchingThreshold.break_duration_minutes, 10)
          : 0;
        setAdminThreshold(thresholdValue || null);
      } catch (err) {
        console.error("Error fetching admin threshold:", err);
        setError("Failed to fetch admin threshold.");
        setAdminThreshold(null);
      } finally {
        setLoading(false);
      }
    } else {
      setAdminThreshold(null);
    }
  };
  fetchThreshold();
}, [dateRange]);

useEffect(() => {
  let debounceTimer;
  if (name.length >= 2) {
    debounceTimer = setTimeout(async () => {
      try {
        const response = await searchEmployees(name);
        setSuggestions(response.body.employees || []);
        setShowSuggestions(true);
      } catch (err) {
        console.error("Error fetching employee suggestions:", err);
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);
  } else {
    setSuggestions([]);
    setShowSuggestions(false);
  }
  return () => clearTimeout(debounceTimer);
}, [name]);

useEffect(() => {
  const handleClickOutside = (event) => {
    if (nameInputRef.current && !nameInputRef.current.contains(event.target)) {
      setShowSuggestions(false);
    }
  };
  document.addEventListener("mousedown", handleClickOutside);
  return () => document.removeEventListener("mousedown", handleClickOutside);
}, []);

const handleSelectEmployee = (employee) => {
  setName(`${employee.first_name} ${employee.last_name}`);
  setPersonnelId(employee.personnel_id);
  setShowSuggestions(false);
};

const handleSearch = async () => {
  if (!personnelId && !name) {
    setError("Personnel ID or Name is required.");
    return;
  }
  if (dateRange.length !== 2 || !dateRange[0] || !dateRange[1]) {
    setError("Please select a valid date range.");
    return;
  }

  setError("");
  setLoading(true);
  setData(null);

  try {
    const startDate = dateRange[0].format("YYYY-MM-DD");
    const endDate = dateRange[1].format("YYYY-MM-DD");
    const parsedAdminThreshold =
      adminThreshold !== null && !isNaN(parseInt(adminThreshold, 10))
        ? parseInt(adminThreshold, 10)
        : null;

    const payload = {
      personnel_id: personnelId || null,
      from_date: startDate,
      to_date: endDate,
      time_period: isCustomDateRange ? null : timePeriod,
      admin_threshold: parsedAdminThreshold,
    };

    console.log("Search Payload:", payload);

    const res = await getEmployeeBreakReport(
      payload.personnel_id,
      payload.from_date,
      payload.to_date,
      payload.time_period || null,
      payload.admin_threshold
    );
    console.log("Employee Break Report API Response:", res.body);
    setData(res.body);
  } catch (err) {
    console.error("Error fetching employee break report:", err);
    let errorMessage = "An error occurred while fetching the report.";
    if (err.message.includes("422")) {
      try {
        const errorData = JSON.parse(err.message.replace("API Error 422: ", ""));
        const errors = errorData.errors || {};
        const errorMessages = [];
        if (errors.time_period) {
          errorMessages.push(`Time period error: ${errors.time_period.join(", ")}`);
        }
        if (errors.admin_threshold) {
          errorMessages.push(`Admin threshold error: ${errors.admin_threshold.join(", ")}`);
        }
        if (errors.from_date || errors.to_date) {
          errorMessages.push(`Date range error: ${Object.values(errors).flat().join(", ")}`);
        }
        errorMessage = errorMessages.length > 0 ? errorMessages.join("; ") : (errorData.message || errorMessage);
      } catch (parseErr) {
        errorMessage = err.message;
      }
    } else if (err.message.includes("404")) {
      errorMessage = `No records found for employee ID ${personnelId} in the specified date range.`;
    }
    setError(errorMessage);
  } finally {
    setLoading(false);
  }
};

const isBreakTimeExceeded = useMemo(() => {
  if (!data || !data.adjusted_threshold) return false;
  const totalBreakTime = Number(data.total_break_time_minutes) || 0;
  const result = totalBreakTime > data.adjusted_threshold;
  console.log("isBreakTimeExceeded:", result, {
    total_break_time_minutes: totalBreakTime,
    adjusted_threshold: data.adjusted_threshold,
  });
  return result;
}, [data]);

const breakTimeDifference = useMemo(() => {
  if (!data || !data.admin_threshold || !data.total_days) return 0; // Guard clause for missing data or threshold
  const totalBreakTime = Number(data.total_break_time_minutes) || 0; // Convert to number, default to 0 if invalid
  const allowedThreshold = data.admin_threshold * data.total_days; // Calculate total allowed threshold
  const difference = totalBreakTime - allowedThreshold; // Calculate excess
  return difference > 0 ? difference : 0; // Return excess if positive, else 0
}, [data]);

console.log("break time", breakTimeDifference);



const breakTimeMessage = useMemo(() => {
  if (!data || !data.admin_threshold || !data.total_days) return null;
  const totalBreakTime = Number(data.total_break_time_minutes) || 0;
  const adjustedThreshold = data.admin_threshold * data.total_days;
  const difference = totalBreakTime - adjustedThreshold;
  
  return isBreakTimeExceeded
    ? `Break time (${totalBreakTime} minutes) exceeds the allowed threshold of ${data.admin_threshold} minutes/day × ${data.total_days} days = ${adjustedThreshold} minutes by ${difference} minutes.`
    : `Break time (${totalBreakTime} minutes) is within the allowed threshold of ${data.admin_threshold} minutes/day × ${data.total_days} days = ${adjustedThreshold} minutes.`;
}, [data, isBreakTimeExceeded]);

const prepareChartData = () => {
  if (!data || !data.in_out_times || data.in_out_times.length === 0)
    return { eventData: [], timeData: [] };

  let checkIn = 0;
  let checkOut = 0;
  let breaks = 0;

  const events = data.in_out_times;

  for (let i = 0; i < events.length; i++) {
    const event = events[i].event_point;
    if (event === "IN") checkIn++;
    if (event === "OUT") checkOut++;
    if (
      i < events.length - 1 &&
      event === "OUT" &&
      events[i + 1].event_point === "IN"
    ) {
      breaks++;
    }
  }

  const eventData = [
    {
      name: "Events",
      checkIn,
      checkOut,
      breaks,
      extraTime: data.extra_time_consumer_minutes || 0,
    },
  ];

  const timeData = [
    {
      name: "Time",
      working: data.net_effective_work_minutes || 0,
      break: data.total_break_time_minutes || 0,
      extraTime: isBreakTimeExceeded ? breakTimeDifference : 0,
    },
  ];

  return { eventData, timeData };
};

const { eventData, timeData } = useMemo(() => prepareChartData(), [data, isBreakTimeExceeded, breakTimeDifference]);

const prepareTimeBasedSummary = () => {
  if (!data || !data.daily_breakdowns || data.daily_breakdowns.length === 0) {
    console.log("No daily_breakdowns data available");
    return [];
  }

  console.log("Input daily_breakdowns:", data.daily_breakdowns);

  const timelineData = data.daily_breakdowns.map((day) => {
    const breakTime = day.break_time_minutes || 0;
    const perDayThreshold = data.admin_threshold
      ? parseInt(data.admin_threshold, 10)
      : 0;
    let extraTime = 0;
    if (breakTime > perDayThreshold) {
      extraTime = breakTime - perDayThreshold;
    }

    return {
      name: day.date,
      workingTime: day.working_time_minutes || 0,
      breakTime,
      extraTime,
      sessionDetails: day.session_details || [],
      skippedEvents: day.skipped_events || [],
    };
  });

  console.log("Processed timelineData:", timelineData);
  return timelineData.sort((a, b) => new Date(a.name) - new Date(b.name));
};

const preparePieData = () => {
  if (!data) return [];

  const pieData = [
    { name: "Working Time", value: data.net_effective_work_minutes || 0 },
    { name: "Break Time", value: data.total_break_time_minutes || 0 },
  ];

  if (isBreakTimeExceeded && breakTimeDifference > 0) {
    pieData.push({ name: "Extra Break Time", value: breakTimeDifference });
  }

  return pieData;
};

const COLORS = ["#3B82F6", "#10B981", "#F59E0B"];

const labelFormatter = (value, name) => {
  if (name === "checkIn" || name === "checkOut" || name === "breaks") {
    return value > 0 ? value : "";
  }
  return value > 0 ? `${value} min` : "";
};

const TimeDistributionChart = ({ height = 250, barSize = 20 }) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={timeData} barSize={barSize} barCategoryGap={10}>
      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
      <XAxis dataKey="name" tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }} />
      <YAxis tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }} />
      <Tooltip
        cursor={{ fill: "#F3F4F6" }}
        contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: "8px" }}
      />
      <Legend wrapperStyle={{ paddingTop: "10px", fontSize: "14px", fontWeight: "600", color: "#1F2937" }} />
      <Bar dataKey="working" fill="#3B82F6" name="Working Time" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="working"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "working")}
        />
      </Bar>
      <Bar dataKey="break" fill="#10B981" name="Break Time" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="break"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "break")}
        />
      </Bar>
      <Bar dataKey="extraTime" fill="#F59E0B" name="Extra Break Time" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="extraTime"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "extraTime")}
        />
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

const EventDistributionChart = ({ height = 250, barSize = 4 }) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={eventData} barSize={barSize} barCategoryGap={10}>
      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
      <XAxis dataKey="name" tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }} />
      <YAxis allowDecimals={false} tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }} />
      <Tooltip
        cursor={{ fill: "#F3F4F6" }}
        contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: "8px" }}
      />
      <Legend wrapperStyle={{ paddingTop: "10px", fontSize: "14px", fontWeight: "600", color: "#1F2937" }} />
      <Bar dataKey="checkIn" fill="#14B8A6" name="Check-ins" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="checkIn"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "checkIn")}
        />
      </Bar>
      <Bar dataKey="checkOut" fill="#F97316" name="Check-outs" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="checkOut"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "checkOut")}
        />
      </Bar>
      <Bar dataKey="breaks" fill="#8B5CF6" name="Break Events" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="breaks"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "breaks")}
        />
      </Bar>
      <Bar dataKey="extraTime" fill="#C5172E" name="Extra Break Time (min)" radius={[4, 4, 0, 0]}>
        <LabelList
          dataKey="extraTime"
          position="top"
          fill="#1F2937"
          fontSize={12}
          fontWeight="600"
          formatter={(value) => labelFormatter(value, "extraTime")}
        />
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

const PieChartComponent = ({ height = 250 }) => (
  <ResponsiveContainer width="100%" height={height}>
    <PieChart>
      <Pie
        data={preparePieData()}
        dataKey="value"
        outerRadius={height / 4}
        label={({ name, value }) => {
          const total = preparePieData().reduce((sum, entry) => sum + entry.value, 0);
          const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
          return value > 0 ? `${name}: ${value} min (${percentage}%)` : "";
        }}
        labelLine={true}
      >
        {preparePieData().map((entry, index) => (
          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
        ))}
      </Pie>
      <Tooltip
        formatter={(value, name) => {
          const total = preparePieData().reduce((sum, entry) => sum + entry.value, 0);
          const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
          return [`${value} min (${percentage}%)`, name];
        }}
        contentStyle={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: "8px" }}
      />
    </PieChart>
  </ResponsiveContainer>
);

const TimelineChart = ({ height = 300, showLabels = true }) => {
  const timelineData = prepareTimeBasedSummary();
  console.log("TimelineChart data:", timelineData);
  const shouldShowLabels = showLabels && timelineData.length <= 10;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={timelineData}
        margin={{ top: 20, right: 30, left: 20, bottom: 80 }}
        barSize={15}
        barCategoryGap={10}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
        <XAxis
          dataKey="name"
          angle={-45}
          textAnchor="end"
          height={60}
          tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
          tickFormatter={(value) => moment(value).format("YYYY-MM-DD")}
        />
        <YAxis tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }} />
        <Tooltip
          content={({ active, payload, label }) => {
            if (active && payload && payload.length) {
              const item = payload[0].payload;
              return (
                <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-200 text-sm text-gray-800">
                  <p className="font-bold">{moment(label).format("YYYY-MM-DD")}</p>
                  <p>Working Time: {item.workingTime} min</p>
                  <p>Break Time: {item.breakTime} min</p>
                  {item.extraTime > 0 && (
                    <p>Extra Break Time: {item.extraTime} min</p>
                  )}
                  <p>Break Sessions: {item.sessionDetails.length}</p>
                  <ul className="ml-2">
                    {item.sessionDetails.map((session, i) => (
                      <li key={i}>
                        ⏸ {session.break_from} → {session.break_to} ({session.break_duration} min) - {session.status}
                      </li>
                    ))}
                  </ul>
                  {item.skippedEvents.length > 0 && (
                    <>
                      <p>Skipped Events: {item.skippedEvents.length}</p>
                      <ul className="ml-2">
                        {item.skippedEvents.map((event, i) => (
                          <li key={i}>
                            {event.event_point} at {event.date_time}: {event.reason}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              );
            }
            return null;
          }}
        />
        <Legend wrapperStyle={{ paddingTop: "10px", fontSize: "14px", fontWeight: "600", color: "#1F2937" }} />
        <Bar dataKey="workingTime" fill="#3B82F6" name="Working Time (min)" radius={[4, 4, 0, 0]}>
          {shouldShowLabels && (
            <LabelList
              dataKey="workingTime"
              position="top"
              fill="#1F2937"
              fontSize={10}
              fontWeight="600"
              formatter={(value) => labelFormatter(value, "workingTime")}
            />
          )}
        </Bar>
        <Bar dataKey="breakTime" fill="#10B981" name="Break Time (min)" radius={[4, 4, 0, 0]}>
          {shouldShowLabels && (
            <LabelList
              dataKey="breakTime"
              position="top"
              fill="#1F2937"
              fontSize={10}
              fontWeight="600"
              formatter={(value) => labelFormatter(value, "breakTime")}
            />
          )}
        </Bar>
        <Bar dataKey="extraTime" fill="#C5172E" name="Extra Break Time (min)" radius={[4, 4, 0, 0]}>
          {shouldShowLabels && (
            <LabelList
              dataKey="extraTime"
              position="top"
              fill="#1F2937"
              fontSize={10}
              fontWeight="600"
              formatter={(value) => labelFormatter(value, "extraTime")}
            />
          )}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

const handleSidebarToggle = () => {
  if (isMobile) {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  } else {
    setSidebarCollapsed(!sidebarCollapsed);
  }
};

return (
  <div className="min-h-screen bg-gradient-to-br from-teal-50 to-teal-50">
    <style>
      {`
        .card-3d {
          transition: transform 0.3s ease, box-shadow 0.3s ease;
          transform-style: preserve-3d;
        }
        .card-3d:hover {
          transform: scale(1.05) rotateX(2deg) rotateY(2deg);
          box-shadow: 0 10px 20px rgba(0, 0, 0, 0.2);
        }
        .animate-in {
          animation: fadeIn 0.5s ease-in;
        }
        .slide-in-from-top {
          animation: slideInFromTop 0.5s ease-in;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideInFromTop {
          from { transform: translateY(-20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}
    </style>
    <Navbar
      onSidebarToggle={handleSidebarToggle}
      showHamburger={isMobile || !sidebarCollapsed}
    />
    <Sidebar
      collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
      onToggle={handleSidebarToggle}
      isMobileSidebarOpen={isMobileSidebarOpen}
      onMobileSidebarToggle={setIsMobileSidebarOpen}
    />

    <main
      className={`pt-20 p-6 transition-all duration-300 ${
        isMobile ? "ml-0" : sidebarCollapsed ? "ml-20" : "ml-64"
      }`}
    >
      <div className="mb-6 animate-in">
        <h1 className="text-2xl md:text-3xl font-extrabold text-teal-900 tracking-tight">
          Employee Break Report
        </h1>
        <p className="text-sm md:text-base text-gray-600 font-medium">
          Generate detailed break reports for employees
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-lg p-6 mb-6 animate-in slide-in-from-top">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative" ref={nameInputRef}>
            <label className="block text-sm font-medium text-gray-700">
              Employee Name
            </label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!e.target.value) setPersonnelId("");
              }}
              className="mt-1 w-full border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-teal-500"
              placeholder="Type employee name"
            />
            {showSuggestions && suggestions.length > 0 && (
              <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-xl mt-1 max-h-60 overflow-y-auto animate-in zoom-in-95">
                {suggestions.map((employee) => (
                  <li
                    key={employee.personnel_id}
                    onClick={() => handleSelectEmployee(employee)}
                    className="px-4 py-2 hover:bg-teal-100 cursor-pointer text-sm text-gray-700 font-medium transition-colors duration-150"
                  >
                    {employee.first_name} {employee.last_name} (ID: {employee.personnel_id})
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Personnel ID
            </label>
            <Input
              value={personnelId}
              onChange={(e) => {
                setPersonnelId(e.target.value);
                if (!e.target.value) setName("");
              }}
              className="mt-1 w-full border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-teal-500"
              placeholder="Enter or select ID"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Date Range
            </label>
            <RangePicker
              className="w-full"
              format="YYYY-MM-DD"
              disabledDate={(current) => current && current > moment().endOf("day")}
              onChange={(dates) => {
                setDateRange(dates || [moment(), moment()]);
                setIsCustomDateRange(!!dates);
              }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Time Period
            </label>
            <select
              value={timePeriod || ""}
              onChange={(e) => {
                const value = e.target.value || "";
                setTimePeriod(value);
                setIsCustomDateRange(!value);
              }}
              className="mt-1 w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Custom Range</option>
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="last_month">Last Month</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button
              onClick={handleSearch}
              type="primary"
              className="w-full bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
            >
              Search
            </Button>
          </div>
        </div>
      </div>

      {adminThreshold === null && dateRange.length === 2 && !loading && (
        <div className="text-yellow-600 mb-4 animate-in">
          No threshold defined for the selected date range.
        </div>
      )}

      {error && (
        <div className="text-red-600 mb-4 animate-in">{error}</div>
      )}

      {loading && (
        <div className="flex justify-center items-center h-64 animate-in">
          <Spin size="large" />
        </div>
      )}

      {!loading && data && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6 card-3d animate-in">
            <h3 className="text-lg font-semibold mb-4 text-gray-800">
              Time Summary ({data.total_days} days)
            </h3>
            <div className="w-full overflow-x-auto">
              <table className="min-w-full text-sm text-gray-700 text-center border border-gray-200 rounded">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 border">Emp Name</th>
                    <th className="px-4 py-2 border">Card No</th>
                    <th className="px-4 py-2 border">Days</th>
                    <th className="px-4 py-2 border">Check-ins</th>
                    <th className="px-4 py-2 border">Check-outs</th>
                    <th className="px-4 py-2 border">Office Time</th>
                    <th className="px-4 py-2 border">Working Time</th>
                    <th className="px-4 py-2 border">Total Break Time</th>
                    <th className="px-4 py-2 border">Total Extra Time</th>
                  </tr>
                </thead>
<tbody>
  <tr className="bg-white">
    <td className="px-4 py-2 border">
      {data.first_name} {data.last_name}
    </td>
    <td className="px-4 py-2 border">{data.card_number}</td>
    <td className="px-4 py-2 border">{data.total_days}</td>
    <td className="px-4 py-2 border">{data.checkin_count}</td>
    <td className="px-4 py-2 border">{data.checkout_count}</td>
    <td className="px-4 py-2 border">{data.total_office_time_minutes} min</td>
    <td className="px-4 py-2 border text-green-600 font-medium">
      {data.net_effective_work_minutes} min
    </td>
    <td
      className={`px-4 py-2 border font-medium ${
        isBreakTimeExceeded ? "text-red-800" : "text-green-600"
      }`}
    >
      {data.total_break_time_minutes} min
    </td>
    <td
      className={`px-4 py-2 border font-medium ${
        isBreakTimeExceeded ? "text-red-800" : "text-green-600"
      }`}
    >
      {breakTimeDifference} min {/* Use breakTimeDifference here */}
    </td>
  </tr>
</tbody>
              </table>
            </div>
          </div>

       {breakTimeMessage && (
  <div
    className={`bg-white rounded-xl shadow-lg p-4 mb-6 card-3d animate-in ${
      isBreakTimeExceeded ? "bg-red-100" : "bg-green-100"
    }`}
  >
    <p
      className={`text-lg font-bold ${
        isBreakTimeExceeded ? "text-red-800" : "text-green-600"
      }`}
    >
      {breakTimeMessage}
    </p>
    <div className="bg-teal-50 p-3 rounded-md mt-2">
      <p className="font-medium text-gray-800">
        Calculation: {data.admin_threshold} minutes/day × {data.total_days} days = {data.admin_threshold * data.total_days} minutes total allowed
      </p>
      <p className="font-medium text-gray-800">
        Actual Break Time: {data.total_break_time_minutes} minutes
      </p>
      {isBreakTimeExceeded && (
        <p className="font-medium text-red-800">
          Excess Break Time: {data.total_break_time_minutes - (data.admin_threshold * data.total_days)} minutes
        </p>
      )}
    </div>
  </div>
)}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl shadow-lg p-4 card-3d animate-in">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-md font-semibold text-gray-800">Time Distribution</h3>
                <Button
                  onClick={() => setShowTimePopup(true)}
                  type="primary"
                  className="bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
                >
                  View Full
                </Button>
              </div>
              <TimeDistributionChart height={250} barSize={20} />
            </div>

            <div className="bg-white rounded-xl shadow-lg p-4 card-3d animate-in">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-md font-semibold text-gray-800">Event Distribution</h3>
                <Button
                  onClick={() => setShowEventPopup(true)}
                  type="primary"
                  className="bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
                >
                  View Full
                </Button>
              </div>
              <EventDistributionChart height={250} barSize={20} />
            </div>

            <div className="bg-white rounded-xl shadow-lg p-4 card-3d animate-in">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-md font-semibold text-gray-800">Time Breakdown</h3>
                <Button
                  onClick={() => setShowPiePopup(true)}
                  type="primary"
                  className="bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
                >
                  View Full
                </Button>
              </div>
              <PieChartComponent height={250} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-lg p-4 card-3d animate-in">
              <h3 className="text-lg font-semibold mb-4 text-gray-800">
                Check-in / Check-out Times
              </h3>
              <div className="max-h-96 overflow-y-auto">
                <table className="min-w-full text-sm text-gray-700 text-center border border-gray-200 rounded">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-4 py-2 border">#</th>
                      <th className="px-4 py-2 border">Event</th>
                      <th className="px-4 py-2 border">Date & Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.in_out_times && data.in_out_times.length > 0 ? (
                      data.in_out_times.map((entry, index) => (
                        <tr key={index} className="bg-white hover:bg-gray-50">
                          <td className="px-4 py-2 border">{index + 1}</td>
                          <td className="px-4 py-2 border">
                            <span
                              className={`inline-block w-10 h-6 rounded-full ${
                                entry.event_point === "IN"
                                  ? "bg-green-500"
                                  : "bg-red-500"
                              } text-white text-center`}
                            >
                              {entry.event_point === "IN" ? "IN" : "OUT"}
                            </span>
                          </td>
                          <td className="px-4 py-2 border">{entry.date_time}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-4 py-2 border text-center">
                          No in/out times available
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-lg p-4 card-3d animate-in">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-800">
                  Daily Summary
                </h3>
                <Button
                  onClick={() => setShowTimelinePopup(true)}
                  type="primary"
                  className="bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
                >
                  View Full
                </Button>
              </div>
              <TimelineChart height={300} />
            </div>
          </div>
        </div>
      )}

      {showTimePopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-in">
          <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-4xl card-3d">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Time Distribution (Full View)</h3>
              <Button
                onClick={() => setShowTimePopup(false)}
                className="bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm transform transition-transform hover:scale-105"
              >
                Close
              </Button>
            </div>
            <TimeDistributionChart height={500} barSize={30} />
          </div>
        </div>
      )}

      {showEventPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-in">
          <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-4xl card-3d">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Event Distribution (Full View)</h3>
              <Button
                onClick={() => setShowEventPopup(false)}
                className="bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm transform transition-transform hover:scale-105"
              >
                Close
              </Button>
            </div>
            <EventDistributionChart height={500} barSize={30} />
          </div>
        </div>
      )}

      {showPiePopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-in">
          <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-4xl card-3d">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Time Breakdown (Full View)</h3>
              <Button
                onClick={() => setShowPiePopup(false)}
                className="bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm transform transition-transform hover:scale-105"
              >
                Close
              </Button>
            </div>
            <PieChartComponent height={500} />
          </div>
        </div>
      )}

      {showTimelinePopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-in">
          <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-4xl card-3d">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">
                Daily Summary (Full View)
              </h3>
              <Button
                onClick={() => setShowTimelinePopup(false)}
                className="bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm transform transition-transform hover:scale-105"
              >
                Close
              </Button>
            </div>
            <TimelineChart height={500} />
          </div>
        </div>
      )}
    </main>
  </div>
);
}