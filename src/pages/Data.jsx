import { useState, useEffect, useRef, useCallback, useMemo, memo } from "react";
import {
  DatePicker,
  Input,
  message,
  Spin,
  Empty,
  Row,
  Col,
  Card,
  Modal,
  Button,
  Skeleton,
} from "antd";
import moment from "moment";
import { LabelList } from "recharts";
import "moment/locale/en-gb";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import debounce from "lodash.debounce";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import Swal from "sweetalert2";
import PieCharts from "../components/dashboard/PieCharts";
import TimeFilter from "../components/dashboard/TimeFilter";
import {
  getRecordsByDateRangeAll,
  searchEmployees,
  getTrendGraphData,
  getAdminThreshold,
  getEmployeeBreakAndExtraTime,
} from "../api";
import DetailModal from "../components/dashboard/DetailModal";

moment.locale("en-gb");

const { RangePicker } = DatePicker;
const { Search } = Input;

// Memoized BreakTimeTrend component
const BreakTimeTrend = memo(({ trendData, activeFilter, adminThreshold, daysWithData }) => {
  const [isChartModalVisible, setIsChartModalVisible] = useState(false);

  useEffect(() => {
    console.log("BreakTimeTrend trendData:", trendData);
  }, [trendData]);

  const transformData = useMemo(() => {
    if (!trendData || trendData.length === 0 || !adminThreshold) return [];

    return trendData.map((item) => {
      const totalBreakMinutes = item.total_break_time_minutes || 0;

      let breakMinutes = totalBreakMinutes;
      let extraBreakMinutes = 0;

      if (totalBreakMinutes > adminThreshold) {
        breakMinutes = adminThreshold;
        extraBreakMinutes = totalBreakMinutes - adminThreshold;
      }

      return {
        date: item.date,
        name: moment(item.date).format("ddd, MMM D, YYYY"),
        breakMinutes: Number(breakMinutes.toFixed(2)),
        extraBreakMinutes: Number(extraBreakMinutes.toFixed(2)),
        breakCount: item.breakCount || 0,
      };
    });
  }, [trendData, adminThreshold]);

  const colors = {
    breakMinutes: "#10B981",
    extraBreakMinutes: "#EF4444",
    breakCount: "#8B5CF6",
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-4 border border-gray-200 rounded-lg shadow-lg animate-in fade-in-50">
          <p className="font-semibold text-gray-800 mb-2">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}:{" "}
              {entry.dataKey === "breakCount"
                ? entry.value
                : `${entry.value.toFixed(2)} min`}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const renderChart = () => (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart
        data={transformData}
        margin={{ top: 30, right: 40, left: 20, bottom: 80 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
        <XAxis
          dataKey="name"
          angle={-45}
          textAnchor="end"
          height={80}
          interval={0}
          tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
        />
        <YAxis
          yAxisId="minutes"
          label={{
            value: "Minutes",
            angle: -90,
            position: "insideLeft",
            fill: "#1F2937",
            fontSize: 14,
            fontWeight: "700",
          }}
          tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
          tickFormatter={(value) => value.toFixed(0)}
          domain={[0, "auto"]}
        />
        <YAxis
          yAxisId="count"
          orientation="right"
          label={{
            value: "Count",
            angle: 90,
            position: "insideRight",
            fill: "#1F2937",
            fontSize: 14,
            fontWeight: "700",
          }}
          tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
          domain={[0, "auto"]}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F3F4F6" }} />
        <Legend
          wrapperStyle={{
            paddingTop: "20px",
            fontSize: "14px",
            fontWeight: "600",
            color: "#1F2937",
          }}
        />
        <Bar
          yAxisId="minutes"
          dataKey="breakMinutes"
          name="Break Minutes"
          fill={colors.breakMinutes}
          barSize={15}
          radius={[4, 4, 0, 0]}
          animationDuration={300}
        >
          <LabelList
            dataKey="breakMinutes"
            position="top"
            fill="#1F2937"
            fontSize={12}
            fontWeight="600"
            formatter={(value) => value.toFixed(0)}
          />
        </Bar>
        <Bar
          yAxisId="minutes"
          dataKey="extraBreakMinutes"
          name="Extra Break Minutes"
          fill={colors.extraBreakMinutes}
          barSize={15}
          radius={[4, 4, 0, 0]}
          animationDuration={300}
        >
          <LabelList
            dataKey="extraBreakMinutes"
            position="top"
            fill="#1F2937"
            fontSize={12}
            fontWeight="600"
            formatter={(value) => value.toFixed(0)}
          />
        </Bar>
        <Bar
          yAxisId="count"
          dataKey="breakCount"
          name="Break Count"
          fill={colors.breakCount}
          barSize={15}
          radius={[4, 4, 0, 0]}
          animationDuration={300}
        >
          <LabelList
            dataKey="breakCount"
            position="top"
            fill="#1F2937"
            fontSize={12}
            fontWeight="600"
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 mb-6 transition-all duration-300 hover:shadow-xl animate-in fade-in-50">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-gray-800">Break Time Trend</h2>
        <Button
          type="primary"
          onClick={() => setIsChartModalVisible(true)}
          className="bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
        >
          View Full
        </Button>
      </div>
      {transformData.length === 0 ? (
        <Empty description="No break time data available" />
      ) : (
        renderChart()
      )}
      <Modal
        title="Break Time Trend - Full View"
        open={isChartModalVisible}
        onCancel={() => setIsChartModalVisible(false)}
        footer={null}
        width={1000}
        className="rounded-lg animate-in slide-in-from-top-10"
      >
        {transformData.length === 0 ? (
          <Empty description="No break time data available" />
        ) : (
          renderChart()
        )}
      </Modal>
    </div>
  );
});

// Memoized ActivityBreakdown component
const ActivityBreakdown = memo(({ trendData, activeFilter, onDrillDown, adminThreshold, daysWithData }) => {
  const [drillDownLevel, setDrillDownLevel] = useState("main");
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [isChartModalVisible, setIsChartModalVisible] = useState(false);

  useEffect(() => {
    console.log("ActivityBreakdown trendData:", trendData);
  }, [trendData]);

  const transformData = useMemo(() => {
    return (data, level) => {
      if (!data || data.length === 0 || !adminThreshold) return [];

      const processItem = (item, days = 1) => {
        const totalBreakMinutes =
          (item.total_break_time_minutes || 0) + (item.extra_time_consumer_minutes || 0);
        let breakMinutes = totalBreakMinutes;
        let extraBreakMinutes = 0;

        const thresholdMinutes = adminThreshold * days;
        if (totalBreakMinutes > thresholdMinutes) {
          breakMinutes = thresholdMinutes;
          extraBreakMinutes = totalBreakMinutes - thresholdMinutes;
        }

        return {
          date: item.date,
          name: item.name || moment(item.date).format("ddd, MMM D"),
          workingMinutes: Number((item.total_working_time_minutes || 0).toFixed(2)),
          breakMinutes: Number(breakMinutes.toFixed(2)),
          extraBreakMinutes: Number(extraBreakMinutes.toFixed(2)),
          checkInCount: item.checkInCount || 0,
          checkOutCount: item.checkOutCount || 0,
          breakCount: item.breakCount || 0,
        };
      };

      if (level === "main") {
        if (activeFilter === "month" || activeFilter === "previousMonth") {
          const months = {};
          const daysInMonthMap = {};

          data.forEach((item) => {
            const monthStart = moment(item.date).startOf("month").format("YYYY-MM-DD");
            if (!months[monthStart]) {
              months[monthStart] = {
                date: monthStart,
                name: moment(monthStart).format("MMMM YYYY"),
                total_working_time_minutes: 0,
                total_break_time_minutes: 0,
                extra_time_consumer_minutes: 0,
                checkInCount: 0,
                checkOutCount: 0,
                breakCount: 0,
              };
              daysInMonthMap[monthStart] = new Set();
            }
            months[monthStart].total_working_time_minutes += item.total_working_time_minutes || 0;
            months[monthStart].total_break_time_minutes += item.total_break_time_minutes || 0;
            months[monthStart].extra_time_consumer_minutes += item.extra_time_consumer_minutes || 0;
            months[monthStart].checkInCount += item.checkInCount || 0;
            months[monthStart].checkOutCount += item.checkOutCount || 0;
            months[monthStart].breakCount += item.breakCount || 0;
            daysInMonthMap[monthStart].add(moment(item.date).format("YYYY-MM-DD"));
          });

          return Object.values(months).map((month) => {
            const daysInMonth = daysInMonthMap[month.date].size || 1;
            return processItem(month, daysInMonth);
          });
        } else if (activeFilter === "week") {
          const uniqueDates = new Set(data.map((item) => moment(item.date).format("YYYY-MM-DD")));
          const daysInWeek = uniqueDates.size || 1;

          const aggregated = data.reduce(
            (acc, item) => ({
              date: moment(data[0].date).startOf("week").format("YYYY-MM-DD"),
              name: `Week of ${moment(data[0].date).startOf("week").format("MMM D")}`,
              total_working_time_minutes: acc.total_working_time_minutes + (item.total_working_time_minutes || 0),
              total_break_time_minutes: acc.total_break_time_minutes + (item.total_break_time_minutes || 0),
              extra_time_consumer_minutes: acc.extra_time_consumer_minutes + (item.extra_time_consumer_minutes || 0),
              checkInCount: acc.checkInCount + (item.checkInCount || 0),
              checkOutCount: acc.checkOutCount + (item.checkOutCount || 0),
              breakCount: acc.breakCount + (item.breakCount || 0),
            }),
            {
              total_working_time_minutes: 0,
              total_break_time_minutes: 0,
              extra_time_consumer_minutes: 0,
              checkInCount: 0,
              checkOutCount: 0,
              breakCount: 0,
            }
          );

          return [processItem(aggregated, daysInWeek)];
        } else {
          return data.map((item) =>
            processItem(
              {
                ...item,
                name: moment(item.date).format("ddd, MMM D, YYYY"),
              },
              1
            )
          );
        }
      } else if (level === "month") {
        const monthStart = moment(selectedPeriod.date).startOf("month");
        const monthEnd = moment(selectedPeriod.date).endOf("month");
        const weeks = {};
        const daysInWeekMap = {};

        data
          .filter((item) => moment(item.date).isBetween(monthStart, monthEnd, null, "[]"))
          .forEach((item) => {
            const weekStart = moment(item.date).startOf("week").format("YYYY-MM-DD");
            if (!weeks[weekStart]) {
              weeks[weekStart] = {
                date: weekStart,
                name: `Week of ${moment(item.date).startOf("week").format("MMM D")}`,
                total_working_time_minutes: 0,
                total_break_time_minutes: 0,
                extra_time_consumer_minutes: 0,
                checkInCount: 0,
                checkOutCount: 0,
                breakCount: 0,
              };
              daysInWeekMap[weekStart] = new Set();
            }
            weeks[weekStart].total_working_time_minutes += item.total_working_time_minutes || 0;
            weeks[weekStart].total_break_time_minutes += item.total_break_time_minutes || 0;
            weeks[weekStart].extra_time_consumer_minutes += item.extra_time_consumer_minutes || 0;
            weeks[weekStart].checkInCount += item.checkInCount || 0;
            weeks[weekStart].checkOutCount += item.checkOutCount || 0;
            weeks[weekStart].breakCount += item.breakCount || 0;
            daysInWeekMap[weekStart].add(moment(item.date).format("YYYY-MM-DD"));
          });

        return Object.values(weeks).map((week) => {
          const daysInWeek = daysInWeekMap[week.date].size || 1;
          return processItem(week, daysInWeek);
        });
      } else if (level === "week") {
        const weekStart = moment(selectedPeriod.date).startOf("week");
        const weekEnd = moment(selectedPeriod.date).endOf("week");
        return data
          .filter((item) => moment(item.date).isBetween(weekStart, weekEnd, null, "[]"))
          .map((item) =>
            processItem(
              {
                ...item,
                name: moment(item.date).format("ddd, MMM D"),
              },
              1
            )
          );
      } else {
        return data
          .filter((item) => item.date === selectedPeriod.date)
          .map((item) =>
            processItem(
              {
                ...item,
                name: moment(item.date).format("ddd, MMM D, YYYY"),
              },
              1
            )
          );
      }
    };
  }, [adminThreshold, activeFilter, selectedPeriod]);

  const handleBarClick = useCallback(
    (data) => {
      if (!data || !data.activePayload) return;
      const clickedItem = data.activePayload[0].payload;

      if (
        drillDownLevel === "main" &&
        (activeFilter === "month" || activeFilter === "previousMonth")
      ) {
        setSelectedPeriod(clickedItem);
        setDrillDownLevel("month");
        onDrillDown("month", clickedItem);
      } else if (drillDownLevel === "month") {
        setSelectedPeriod(clickedItem);
        setDrillDownLevel("week");
        onDrillDown("week", clickedItem);
      } else if (drillDownLevel === "week") {
        setSelectedPeriod(clickedItem);
        setDrillDownLevel("day");
        onDrillDown("day", clickedItem);
      }
    },
    [drillDownLevel, activeFilter, onDrillDown]
  );

  const handleBackClick = useCallback(() => {
    if (drillDownLevel === "day") {
      setDrillDownLevel("week");
      onDrillDown("week", selectedPeriod);
    } else if (drillDownLevel === "week") {
      setDrillDownLevel("month");
      onDrillDown("month", selectedPeriod);
    } else if (drillDownLevel === "month") {
      setDrillDownLevel("main");
      setSelectedPeriod(null);
      onDrillDown("main", null);
    }
  }, [drillDownLevel, selectedPeriod, onDrillDown]);

  const handleViewFull = useCallback(() => {
    setIsChartModalVisible(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setIsChartModalVisible(false);
  }, []);

  const currentData = useMemo(
    () => transformData(trendData, drillDownLevel),
    [transformData, trendData, drillDownLevel]
  );

  const colors = {
    workingMinutes: "#3B82F6",
    breakMinutes: "#10B981",
    extraBreakMinutes: "#CB0404",
    checkInCount: "#14B8A6",
    checkOutCount: "#F97316",
    breakCount: "#8B5CF6",
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-4 border border-gray-200 rounded-lg shadow-lg animate-in fade-in-50">
          <p className="font-semibold text-gray-800 mb-2">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}:{" "}
              {entry.dataKey.includes("Minutes")
                ? `${entry.value.toFixed(2)} min`
                : entry.value}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const renderChart = useCallback(
    () => (
      <ResponsiveContainer width="100%" height={450}>
        <BarChart
          data={currentData}
          margin={{ top: 30, right: 40, left: 20, bottom: 80 }}
          onClick={drillDownLevel !== "day" ? handleBarClick : null}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
          <XAxis
            dataKey="name"
            angle={-45}
            textAnchor="end"
            height={80}
            interval={0}
            tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
          />
          <YAxis
            yAxisId="minutes"
            label={{
              value: "Minutes",
              angle: -90,
              position: "insideLeft",
              fill: "#1F2937",
              fontSize: 14,
              fontWeight: "700",
            }}
            tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
            tickFormatter={(value) => value.toFixed(0)}
            domain={[0, "auto"]}
          />
          <YAxis
            yAxisId="count"
            orientation="right"
            label={{
              value: "Count",
              angle: 90,
              position: "insideRight",
              fill: "#1F2937",
              fontSize: 14,
              fontWeight: "700",
            }}
            tick={{ fill: "#1F2937", fontSize: 12, fontWeight: "600" }}
            domain={[0, "auto"]}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F3F4F6" }} />
          <Legend
            wrapperStyle={{
              paddingTop: "20px",
              fontSize: "14px",
              fontWeight: "600",
              color: "#1F2937",
            }}
          />
          <Bar
            yAxisId="minutes"
            dataKey="workingMinutes"
            name="Working Minutes"
            fill={colors.workingMinutes}
            barSize={20}
            radius={[4, 4, 0, 0]}
            animationDuration={300}
          >
            <LabelList
              dataKey="workingMinutes"
              position="top"
              fill="#1F2937"
              fontSize={12}
              fontWeight="600"
              formatter={(value) => value.toFixed(0)}
            />
          </Bar>
          <Bar
            yAxisId="minutes"
            dataKey="breakMinutes"
            name="Break Minutes"
            fill={colors.breakMinutes}
            barSize={20}
            radius={[4, 4, 0, 0]}
            animationDuration={300}
          >
            <LabelList
              dataKey="breakMinutes"
              position="top"
              fill="#1F2937"
              fontSize={12}
              fontWeight="600"
              formatter={(value) => value.toFixed(0)}
            />
          </Bar>
          <Bar
            yAxisId="minutes"
            dataKey="extraBreakMinutes"
            name="Extra Break Minutes"
            fill={colors.extraBreakMinutes}
            barSize={20}
            radius={[4, 4, 0, 0]}
            animationDuration={300}
          >
            <LabelList
              dataKey="extraBreakMinutes"
              position="top"
              fill="#1F2937"
              fontSize={12}
              fontWeight="600"
              formatter={(value) => value.toFixed(0)}
            />
          </Bar>
          <Bar
            yAxisId="count"
            dataKey="checkInCount"
            name="Check-ins"
            fill={colors.checkInCount}
            barSize={20}
            radius={[4, 4, 0, 0]}
            animationDuration={300}
          >
            <LabelList
              dataKey="checkInCount"
              position="top"
              fill="#1F2937"
              fontSize={12}
              fontWeight="600"
            />
          </Bar>
          <Bar
            yAxisId="count"
            dataKey="checkOutCount"
            name="Check-outs"
            fill={colors.checkOutCount}
            barSize={20}
            radius={[4, 4, 0, 0]}
            animationDuration={300}
          >
            <LabelList
              dataKey="checkOutCount"
              position="top"
              fill="#1F2937"
              fontSize={12}
              fontWeight="600"
            />
          </Bar>
          <Bar
            yAxisId="count"
            dataKey="breakCount"
            name="Break Count"
            fill={colors.breakCount}
            barSize={20}
            radius={[4, 4, 0, 0]}
            animationDuration={300}
          >
            <LabelList
              dataKey="breakCount"
              position="top"
              fill="#1F2937"
              fontSize={12}
              fontWeight="600"
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    ),
    [currentData, drillDownLevel, handleBarClick, colors]
  );

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 mb-6 transition-all duration-300 hover:shadow-xl animate-in fade-in-50">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-gray-800">
          {drillDownLevel === "main"
            ? "Attendance Trend"
            : drillDownLevel === "month"
            ? `Month: ${selectedPeriod?.date ? moment(selectedPeriod.date).format("MMMM YYYY") : ""}`
            : drillDownLevel === "week"
            ? `Week of ${selectedPeriod?.date ? moment(selectedPeriod.date).format("MMM D, YYYY") : ""}`
            : `Day: ${selectedPeriod?.date ? moment(selectedPeriod.date).format("MMM D, YYYY") : ""}`}
        </h2>
        <div className="space-x-2">
          {drillDownLevel !== "main" && (
            <Button
              onClick={handleBackClick}
              className="bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-md shadow-sm transform transition-transform hover:scale-105"
            >
              Back
            </Button>
          )}
          <Button
            type="primary"
            onClick={handleViewFull}
            className="bg-teal-600 hover:bg-teal-700 rounded-md shadow-sm transform transition-transform hover:scale-105"
          >
            View Full
          </Button>
        </div>
      </div>
      {currentData.length === 0 ? (
        <Empty description="No data available" />
      ) : (
        renderChart()
      )}
      <Modal
        title="Attendance Trend - Full View"
        open={isChartModalVisible}
        onCancel={handleModalClose}
        footer={null}
        width={1000}
        className="rounded-lg animate-in slide-in-from-top-10"
      >
        {currentData.length === 0 ? (
          <Empty description="No data available" />
        ) : (
          renderChart()
        )}
      </Modal>
    </div>
  );
});

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState("month");
  const [dateRange, setDateRange] = useState([
    moment().startOf("month"),
    moment().endOf("month"),
  ]);
  const [trendData, setTrendData] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeData, setEmployeeData] = useState([]);
  const [breakData, setBreakData] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalContent, setModalContent] = useState([]);
  const [modalTitle, setModalTitle] = useState("");
  const [modalCategory, setModalCategory] = useState("");
  const [adminThreshold, setAdminThreshold] = useState(null);
  const [daysWithData, setDaysWithData] = useState(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [username, setUsername] = useState("User");
  const [isCustomDateRange, setIsCustomDateRange] = useState(false);
  const [noCheckIns, setNoCheckIns] = useState([]);
  const [noCheckOuts, setNoCheckOuts] = useState([]);
  const searchRef = useRef(null);
  const isInitialMount = useRef(true);
  const cache = useRef(new Map());

  const filterOptions = useMemo(
    () => [
      { id: "day", label: "Day", timePeriod: "day" },
      { id: "week", label: "Week", timePeriod: "week" },
      { id: "month", label: "Month", timePeriod: "month" },
      {
        id: "previousMonth",
        label: "Previous Month",
        timePeriod: "previous_month",
      },
      { id: "custom", label: "Custom Range", timePeriod: "day" },
    ],
    []
  );

  useEffect(() => {
    const storedUsername = localStorage.getItem("username");
    if (storedUsername) {
      setUsername(storedUsername);
    } else {
      console.warn("No username found in localStorage. Using default: 'User'");
      setUsername("User");
    }
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") {
      console.log("Dashboard State:", {
        stats,
        employeeData,
        breakData,
        trendData,
        suggestions,
        selectedEmployee,
        searchQuery,
        dateRange: dateRange.map((d) => d?.format("YYYY-MM-DD")),
        activeFilter,
        adminThreshold,
        daysWithData,
        modalContent,
        modalCategory,
        username,
        noCheckIns,
        noCheckOuts,
      });
    }
  }, [
    stats,
    employeeData,
    breakData,
    trendData,
    suggestions,
    selectedEmployee,
    searchQuery,
    dateRange,
    activeFilter,
    adminThreshold,
    daysWithData,
    modalContent,
    modalCategory,
    username,
    noCheckIns,
    noCheckOuts,
  ]);

  const fetchAdminThreshold = useCallback(async (fromDate, toDate) => {
    if (!fromDate?.isValid() || !toDate?.isValid()) {
      console.warn("Invalid date inputs");
      setAdminThreshold(null);
      return null;
    }

    const startDate = fromDate.format("YYYY-MM-DD");
    const endDate = toDate.format("YYYY-MM-DD");

    try {
      const response = await getAdminThreshold(startDate, endDate);
      console.log("Admin Threshold API Response:", response);

      const thresholds = response?.body?.thresholds || [];

      if (!Array.isArray(thresholds) || thresholds.length === 0) {
        console.warn("No thresholds returned from API");
        setAdminThreshold(0);
        return 0;
      }

      const selectedStartDate = new Date(startDate);
      const selectedEndDate = new Date(endDate);
      const matchingThreshold = thresholds.find((threshold) => {
        const thresholdStart = new Date(threshold.start_date_time);
        const thresholdEnd = new Date(threshold.end_date_time);
        return selectedStartDate <= thresholdEnd && selectedEndDate >= thresholdStart;
      });

      const thresholdValue = matchingThreshold
        ? parseInt(matchingThreshold.break_duration_minutes, 10)
        : 0;

      setAdminThreshold(thresholdValue);
      return thresholdValue;
    } catch (err) {
      console.error("Error fetching admin threshold:", err);
      setAdminThreshold(0);
      return 0;
    }
  }, [setAdminThreshold]);

  const fetchBreakData = useCallback(
    async (fromDate, toDate, personnelId = null, threshold) => {
      if (!threshold && threshold !== 0) {
        console.warn("fetchBreakData skipped: No valid adminThreshold provided");
        return [];
      }

      try {
        const response = await getEmployeeBreakAndExtraTime(
          fromDate.format("YYYY-MM-DD"),
          toDate.format("YYYY-MM-DD"),
          personnelId,
          threshold,
          0
        );
        console.log("getEmployeeBreakAndExtraTime response:", response?.body);

        if (personnelId) {
          if (!response?.body?.personnel_id) {
            console.warn("No break data found for personnelId:", personnelId);
            return [];
          }
          return [
            {
              personnel_id: response.body.personnel_id,
              first_name: response.body.first_name || "Employee",
              last_name: response.body.last_name || "",
              total_break_time_minutes: response.body.total_break_time_minutes || 0,
              extra_time_consumer_minutes: response.body.extra_time_consumer_minutes || 0,
              total_office_time_minutes: response.body.total_office_time_minutes || 0,
              break_sessions: response.body.break_sessions || [],
              checkin_days: response.body.checkin_days || 0,
              checkout_days: response.body.checkout_days || 0,
            },
          ];
        }

        if (!Array.isArray(response?.body?.employees)) {
          console.warn("Invalid or empty employees array in break data:", response?.body);
          return [];
        }

        return response.body.employees.map((emp) => ({
          ...emp,
          first_name: emp.first_name || "Employee",
          last_name: emp.last_name || "",
          total_break_time_minutes: emp.total_break_time_minutes || 0,
          extra_time_consumer_minutes: emp.extra_time_consumer_minutes || 0,
          total_office_time_minutes: emp.total_office_time_minutes || 0,
          checkin_days: emp.checkin_days || 0,
          checkout_days: emp.checkout_days || 0,
          break_sessions: emp.break_sessions || [],
        }));
      } catch (err) {
        console.error("Error fetching break data:", err);
        return [];
      }
    },
    []
  );

  const fetchTrendData = useCallback(
    async (fromDate, toDate, personnelId = null, timePeriod = "day", threshold) => {
      if (!threshold && threshold !== 0) {
        console.warn("fetchTrendData skipped: No valid adminThreshold provided");
        return { data: [], total_extra_break_time_minutes: 0 };
      }

      try {
        const response = await getTrendGraphData({
          startDate: fromDate.format("YYYY-MM-DD"),
          endDate: toDate.format("YYYY-MM-DD"),
          timePeriod,
          personnelId,
          adminThreshold: threshold,
          minBreakDuration: 0,
        });

        console.log("getTrendGraphData response:", response?.body);

        if (!response?.body) {
          console.error("fetchTrendData: Empty response body");
          return { data: [], total_extra_break_time_minutes: 0 };
        }

        const data = Array.isArray(response.body.data)
          ? response.body.data.map((item) => ({
              date: item.date || item.day || item.week || item.month || "",
              total_working_time_minutes: Number(item.total_working_time_minutes || 0),
              total_break_time_minutes: Number(item.total_break_time_minutes || 0),
              extra_time_consumer_minutes: Number(item.extra_time_consumer_minutes || 0),
              checkInCount: Number(item.checkInCount || item.checkin_count || 0),
              checkOutCount: Number(item.checkOutCount || item.checkout_count || 0),
              breakCount: Number(item.break_count || item.breakCount || 0),
            }))
          : [];

        let totalExtraBreakTimeMinutes = 0;

        if (timePeriod === "month" || timePeriod === "previous_month") {
          const months = {};
          const daysInMonthMap = {};

          data.forEach((item) => {
            const monthStart = moment(item.date).startOf("month").format("YYYY-MM-DD");
            if (!months[monthStart]) {
              months[monthStart] = {
                date: monthStart,
                total_break_time_minutes: 0,
                extra_time_consumer_minutes: 0,
              };
              daysInMonthMap[monthStart] = new Set();
            }
            months[monthStart].total_break_time_minutes += item.total_break_time_minutes || 0;
            months[monthStart].extra_time_consumer_minutes += item.extra_time_consumer_minutes || 0;
            daysInMonthMap[monthStart].add(moment(item.date).format("YYYY-MM-DD"));
          });

          totalExtraBreakTimeMinutes = Object.values(months).reduce((sum, month) => {
            const daysInMonth = daysInMonthMap[month.date].size || 1;
            const thresholdMinutes = threshold * daysInMonth;
            const monthBreakTime = (month.total_break_time_minutes || 0) + (month.extra_time_consumer_minutes || 0);
            return sum + (monthBreakTime > thresholdMinutes ? monthBreakTime - thresholdMinutes : 0);
          }, 0);
        } else if (timePeriod === "week") {
          const uniqueDates = new Set(data.map((item) => moment(item.date).format("YYYY-MM-DD")));
          const daysInWeek = uniqueDates.size || 1;
          const totalBreakTime = data.reduce(
            (sum, item) => sum + (item.total_break_time_minutes || 0) + (item.extra_time_consumer_minutes || 0),
            0
          );
          const thresholdMinutes = threshold * daysInWeek;
          totalExtraBreakTimeMinutes = totalBreakTime > thresholdMinutes ? totalBreakTime - thresholdMinutes : 0;
        } else {
          totalExtraBreakTimeMinutes = data.reduce((sum, item) => {
            const breakTime = (item.total_break_time_minutes || 0) + (item.extra_time_consumer_minutes || 0);
            return sum + (breakTime > threshold ? breakTime - threshold : 0);
          }, 0);
        }

        return { data, total_extra_break_time_minutes: totalExtraBreakTimeMinutes };
      } catch (err) {
        console.error("Error fetching trend data:", err);
        return { data: [], total_extra_break_time_minutes: 0 };
      }
    },
    []
  );

  const parsePersonnelId = useCallback((query) => {
    const idMatch = query.match(/\(ID:\s*(\d+)\)/);
    return idMatch ? idMatch[1] : null;
  }, []);

  const handleFilterChange = useCallback(
    async (filterId, timePeriod, fromDate = null, toDate = null) => {
      setLoading(true);
      setActiveFilter(filterId);

      let adjustedFromDate = fromDate;
      let adjustedToDate = toDate;

      // Handle date range for different filter types
      if (!adjustedFromDate || !adjustedToDate) {
        if (filterId === "month") {
          adjustedFromDate = moment().startOf("month");
          adjustedToDate = moment().endOf("month");
        } else if (filterId === "previousMonth") {
          adjustedFromDate = moment().subtract(1, "month").startOf("month");
          adjustedToDate = moment().subtract(1, "month").endOf("month");
        } else if (filterId === "week") {
          adjustedFromDate = moment().startOf("week");
          adjustedToDate = moment().endOf("week");
        } else if (filterId === "day") {
          adjustedFromDate = moment().startOf("day");
          adjustedToDate = moment().endOf("day");
        } else {
          // For custom range, use the provided dates
          adjustedFromDate = dateRange[0] || moment().startOf("month");
          adjustedToDate = dateRange[1] || moment().endOf("month");
        }
      }

      if (!adjustedFromDate?.isValid() || !adjustedToDate?.isValid()) {
        console.warn("Invalid date range");
        setLoading(false);
        message.error("Invalid date range selected.");
        return;
      }

      // Ensure end date is not in the future
      if (adjustedToDate.isAfter(moment())) {
        adjustedToDate = moment();
      }

      setDateRange([adjustedFromDate, adjustedToDate]);
      setIsCustomDateRange(filterId === "custom" || (fromDate && toDate));

      setStats(null);
      setEmployeeData([]);
      setBreakData([]);
      setTrendData([]);
      setDaysWithData(1);
      setNoCheckIns([]);
      setNoCheckOuts([]);

      const cacheKey = `${filterId}-${adjustedFromDate.format("YYYY-MM-DD")}-${adjustedToDate.format("YYYY-MM-DD")}-${selectedEmployee?.personnel_id || "all"}`;
      if (cache.current.has(cacheKey)) {
        const cachedData = cache.current.get(cacheKey);
        setStats(cachedData.stats);
        setEmployeeData(cachedData.employeeData);
        setBreakData(cachedData.breakData);
        setTrendData(cachedData.trendData);
        setDaysWithData(cachedData.daysWithData);
        setNoCheckIns(cachedData.noCheckIns);
        setNoCheckOuts(cachedData.noCheckOuts);
        setAdminThreshold(cachedData.adminThreshold);
        setLoading(false);
        return;
      }

      try {
        const personnelId = selectedEmployee?.personnel_id || parsePersonnelId(searchQuery);
        const threshold = await fetchAdminThreshold(adjustedFromDate, adjustedToDate);

        const [breakEmployees, rangeData, trendDataResponse] = await Promise.all([
          fetchBreakData(adjustedFromDate, adjustedToDate, personnelId, threshold),
          getRecordsByDateRangeAll(
            adjustedFromDate.format("YYYY-MM-DD"),
            adjustedToDate.format("YYYY-MM-DD"),
            threshold,
            0
          ),
          fetchTrendData(adjustedFromDate, adjustedToDate, personnelId, timePeriod, threshold),
        ]);

        const trendData = trendDataResponse.data || [];
        const totalExtraBreakTimeMinutes = trendDataResponse.total_extra_break_time_minutes || 0;

        console.log("API Responses in handleFilterChange:", {
          getRecordsByDateRangeAll: rangeData?.body,
          breakEmployees,
          trendData,
          total_extra_break_time_minutes: totalExtraBreakTimeMinutes,
          no_check_ins: rangeData?.body?.no_check_ins,
          no_check_outs: rangeData?.body?.no_check_outs,
        });

        const noCheckInsData = Array.isArray(rangeData?.body?.no_check_ins) ? rangeData.body.no_check_ins : [];
        const noCheckOutsData = Array.isArray(rangeData?.body?.no_check_outs) ? rangeData.body.no_check_outs : [];
        setNoCheckIns(noCheckInsData);
        setNoCheckOuts(noCheckOutsData);

        const rangeEmployees = Array.isArray(rangeData?.body?.employees)
          ? rangeData.body.employees.map((emp) => ({
              ...emp,
              total_office_time_minutes: emp.total_office_time_minutes || 0,
              checkin_count: emp.checkin_count || 0,
              checkout_count: emp.checkout_count || 0,
              extra_time_consumer_minutes: emp.extra_time_consumer_minutes || 0,
              first_name: emp.first_name || "Employee",
              last_name: emp.last_name || "",
              break_sessions: emp.break_sessions || [],
            }))
          : [];

        const employees = rangeEmployees.map((rangeEmp) => {
          const breakEmp = breakEmployees.find((emp) => emp.personnel_id === rangeEmp.personnel_id) || {};
          return {
            ...rangeEmp,
            first_name: breakEmp.first_name || rangeEmp.first_name || "Employee",
            last_name: breakEmp.last_name || rangeEmp.last_name || "",
            total_break_time_minutes: breakEmp.total_break_time_minutes || rangeEmp.total_break_time_minutes || 0,
            total_office_time_minutes: breakEmp.total_office_time_minutes || rangeEmp.total_office_time_minutes || 0,
            extra_time_consumer_minutes: breakEmp.extra_time_consumer_minutes || rangeEmp.extra_time_consumer_minutes || 0,
            break_sessions: breakEmp.break_sessions || rangeEmp.break_sessions || [],
          };
        });

        let filteredEmployees = employees;
        if (personnelId) {
          filteredEmployees = employees.filter((emp) => emp.personnel_id.toString() === personnelId.toString());
          if (filteredEmployees.length === 0 && employees.length === 0) {
            filteredEmployees = [
              {
                personnel_id: personnelId,
                first_name: selectedEmployee?.first_name || "Employee",
                last_name: selectedEmployee?.last_name || "",
                total_break_time_minutes: 0,
                extra_time_consumer_minutes: 0,
                total_office_time_minutes: 0,
                checkin_count: 0,
                checkout_count: 0,
                break_sessions: [],
              },
            ];
          }
        } else if (searchQuery && !personnelId) {
          const searchResponse = await searchEmployees(searchQuery);
          const matchingEmployees = searchResponse?.body?.employees || [];
          const matchingIds = matchingEmployees.map((emp) => emp.personnel_id.toString());
          filteredEmployees = employees.filter((emp) => matchingIds.includes(emp.personnel_id.toString()));
        }

        setEmployeeData(filteredEmployees);
        setBreakData(filteredEmployees);
        setTrendData(trendData);

        let calculatedDaysWithData = 1;
        if (trendData.length > 0) {
          const uniqueDates = new Set();
          trendData.forEach((item) => {
            const date = moment(item.date).format("YYYY-MM-DD");
            if (
              item.total_working_time_minutes > 0 ||
              item.total_break_time_minutes > 0 ||
              item.checkInCount > 0 ||
              item.checkOutCount > 0 ||
              item.breakCount > 0
            ) {
              uniqueDates.add(date);
            }
          });
          calculatedDaysWithData = uniqueDates.size || 1;
        }
        setDaysWithData(calculatedDaysWithData);

        let totalEmployees = personnelId ? 1 : filteredEmployees.length;
        let totalCheckinCount = 0;
        let totalCheckoutCount = 0;
        let totalBreakMinutes = 0;
        let totalOfficeMinutes = 0;
        let totalExtraTimeMinutes = totalExtraBreakTimeMinutes;
        let totalBreakCount = 0;

        trendData.forEach((item) => {
          totalCheckinCount += item.checkInCount || 0;
          totalCheckoutCount += item.checkOutCount || 0;
          totalBreakMinutes += item.total_break_time_minutes || 0;
          totalOfficeMinutes += item.total_working_time_minutes || 0;
          totalBreakCount += item.breakCount || 0;
        });

        if (trendData.length === 0 && filteredEmployees.length > 0) {
          totalExtraTimeMinutes = filteredEmployees.reduce((sum, emp) => {
            const breakTime = (emp.total_break_time_minutes || 0) + (emp.extra_time_consumer_minutes || 0);
            const thresholdMinutes = threshold * calculatedDaysWithData;
            return sum + (breakTime > thresholdMinutes ? breakTime - thresholdMinutes : 0);
          }, 0);
        }

        const statsData = {
          totalEmployees,
          checkinData: personnelId
            ? [filteredEmployees[0]?.checkin_count || 0, filteredEmployees[0]?.checkin_count ? 0 : 1]
            : [totalCheckinCount, noCheckInsData.length],
          checkoutData: personnelId
            ? [filteredEmployees[0]?.checkout_count || 0, filteredEmployees[0]?.checkout_count ? 0 : 1]
            : [totalCheckoutCount, noCheckOutsData.length],
          breakData: personnelId
            ? [
                filteredEmployees[0]?.total_break_time_minutes || filteredEmployees[0]?.extra_time_consumer_minutes > 0
                  ? 1
                  : 0,
                filteredEmployees[0]?.total_break_time_minutes || filteredEmployees[0]?.extra_time_consumer_minutes > 0
                  ? 0
                  : 1,
              ]
            : [
                filteredEmployees.filter(
                  (emp) => emp.total_break_time_minutes > 0 || emp.extra_time_consumer_minutes > 0
                ).length,
                Math.max(
                  totalEmployees -
                    filteredEmployees.filter(
                      (emp) => emp.total_break_time_minutes > 0 || emp.extra_time_consumer_minutes > 0
                    ).length,
                  0
                ),
              ],
          totalBreakTimeMinutes: totalBreakMinutes,
          totalOfficeTimeMinutes: totalOfficeMinutes,
          extraTimeConsumerMinutes: totalExtraTimeMinutes,
          totalBreakCount: totalBreakCount,
          timeDistribution: {
            officeHours: totalOfficeMinutes / 60,
            breakHours: totalBreakMinutes / 60,
            extraBreakHours: totalExtraTimeMinutes / 60,
          },
        };

        setStats(statsData);

        cache.current.set(cacheKey, {
          stats: statsData,
          employeeData: filteredEmployees,
          breakData: filteredEmployees,
          trendData,
          daysWithData: calculatedDaysWithData,
          noCheckIns: noCheckInsData,
          noCheckOuts: noCheckOutsData,
          adminThreshold: threshold,
        });

        if (filteredEmployees.length === 0 && noCheckInsData.length === 0 && noCheckOutsData.length === 0) {
          message.warning("No employee records found for the selected criteria.");
        }
      } catch (error) {
        console.error("Error fetching stats:", error);
        message.error("Failed to fetch data. Please try again.");
        setStats({
          totalEmployees: personnelId ? 1 : 0,
          checkinData: [0, personnelId ? 1 : 0],
          checkoutData: [0, personnelId ? 1 : 0],
          breakData: [0, personnelId ? 1 : 0],
          totalBreakTimeMinutes: 0,
          totalOfficeTimeMinutes: 0,
          extraTimeConsumerMinutes: 0,
          totalBreakCount: 0,
          timeDistribution: { officeHours: 0, breakHours: 0, extraBreakHours: 0 },
        });
        setEmployeeData([]);
        setBreakData([]);
        setTrendData([]);
        setDaysWithData(1);
        setNoCheckIns([]);
        setNoCheckOuts([]);
        if (adminThreshold === null) {
          setAdminThreshold(null);
        }
      } finally {
        setLoading(false);
      }
    },
    [selectedEmployee, searchQuery, parsePersonnelId, adminThreshold, fetchAdminThreshold, fetchBreakData, fetchTrendData]
  );

  const debouncedSearch = useCallback(
    debounce(async (query) => {
      if (query.length >= 2) {
        try {
          setIsSearchLoading(true);
          const response = await searchEmployees(query);
          console.log("searchEmployees response (debounced):", response?.body);
          const employees = response?.body?.employees || [];
          const uniqueEmployees = [];
          const seenIds = new Set();
          employees.forEach((emp) => {
            if (!seenIds.has(emp.personnel_id)) {
              uniqueEmployees.push(emp);
              seenIds.add(emp.personnel_id);
            }
          });
          setSuggestions(uniqueEmployees);
          setShowSuggestions(true);
        } catch (err) {
          console.error("Error fetching suggestions:", err);
          setSuggestions([]);
          setShowSuggestions(false);
        } finally {
          setIsSearchLoading(false);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
        setIsSearchLoading(false);
      }
    }, 200),
    []
  );

  useEffect(() => {
    debouncedSearch(searchQuery);
    return () => debouncedSearch.cancel();
  }, [searchQuery, debouncedSearch]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectEmployee = useCallback(
    (employee) => {
      const formattedName = `${employee.first_name || "Employee"} ${employee.last_name || ""} (ID: ${employee.personnel_id})`.trim();
      setSelectedEmployee({
        personnel_id: employee.personnel_id,
        first_name: employee.first_name || "Employee",
        last_name: employee.last_name || "",
      });
      setSearchQuery(formattedName);
      setShowSuggestions(false);
      debouncedSearch.cancel();
      handleFilterChange(
        activeFilter,
        activeFilter === "previousMonth" ? "previous_month" : activeFilter,
        dateRange[0],
        dateRange[1]
      );
    },
    [activeFilter, dateRange, handleFilterChange]
  );

  const handleSearch = useCallback(
    async (value) => {
      setSearchQuery(value);
      if (!value) {
        setSelectedEmployee(null);
        setSuggestions([]);
        setShowSuggestions(false);
        debouncedSearch.cancel();
        handleFilterChange(
          activeFilter,
          activeFilter === "previousMonth" ? "previous_month" : activeFilter,
          dateRange[0],
          dateRange[1]
        );
        return;
      }

      const personnelId = parsePersonnelId(value);
      setIsSearchLoading(true);
      try {
        if (personnelId) {
          const response = await searchEmployees(`ID:${personnelId}`);
          console.log("searchEmployees response:", response?.body);
          const employees = response?.body?.employees || [];
          const employee = employees.find((emp) => emp.personnel_id.toString() === personnelId.toString());
          if (employee) {
            const formattedName = `${employee.first_name || "Employee"} ${employee.last_name || ""} (ID: ${employee.personnel_id})`.trim();
            setSelectedEmployee({
              personnel_id: employee.personnel_id,
              first_name: employee.first_name || "Employee",
              last_name: employee.last_name || "",
            });
            setSearchQuery(formattedName);
            setSuggestions([]);
            setShowSuggestions(false);
          } else {
            message.warning(`No employee found with ID: ${personnelId}`);
            setSelectedEmployee({
              personnel_id: personnelId,
              first_name: "Employee",
              last_name: "",
            });
            setSearchQuery(`Employee (ID: ${personnelId})`);
          }
        } else {
          const response = await searchEmployees(value);
          console.log("searchEmployees response:", response?.body);
          const employees = response?.body?.employees || [];
          if (employees.length === 1) {
            const employee = employees[0];
            const formattedName = `${employee.first_name || "Employee"} ${employee.last_name || ""} (ID: ${employee.personnel_id})`.trim();
            setSelectedEmployee({
              personnel_id: employee.personnel_id,
              first_name: employee.first_name || "Employee",
              last_name: employee.last_name || "",
            });
            setSearchQuery(formattedName);
            setSuggestions([]);
            setShowSuggestions(false);
          } else {
            setSelectedEmployee(null);
            setSuggestions(employees);
            setShowSuggestions(true);
          }
        }
        handleFilterChange(
          activeFilter,
          activeFilter === "previousMonth" ? "previous_month" : activeFilter,
          dateRange[0],
          dateRange[1]
        );
      } catch (err) {
        console.error("Search error:", err);
        message.error("Failed to search employees");
      } finally {
        setIsSearchLoading(false);
      }
    },
    [activeFilter, dateRange, handleFilterChange, parsePersonnelId]
  );

  const handleClear = useCallback(() => {
    setSelectedEmployee(null);
    setSearchQuery("");
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveFilter("month");
    setDateRange([moment().startOf("month"), moment().endOf("month")]);
    setIsCustomDateRange(false);
    debouncedSearch.cancel();
    handleFilterChange("month", "month", moment().startOf("month"), moment().endOf("month"));
  }, [handleFilterChange]);

  const handleDateRangeChange = useCallback(
    (dates) => {
      if (dates && dates.length === 2) {
        const [fromDate, toDate] = dates;
        if (fromDate.isAfter(toDate)) {
          message.error("Start date cannot be after end date.");
          return;
        }
        if (toDate.isAfter(moment())) {
          message.error("End date cannot be in the future.");
          return;
        }
        setDateRange([fromDate, toDate]);
        setActiveFilter("custom");
        setIsCustomDateRange(true);
        handleFilterChange("custom", "day", fromDate, toDate);
      } else {
        const defaultRange = [moment().startOf("month"), moment().endOf("month")];
        setDateRange(defaultRange);
        setActiveFilter("month");
        setIsCustomDateRange(false);
        handleFilterChange("month", "month", defaultRange[0], defaultRange[1]);
        message.info("Invalid date range selected. Reverted to current month view.");
      }
    },
    [handleFilterChange]
  );

  const handlePieChartClick = useCallback(
    (category, subCategory, data) => {
      let filteredEmployees = [];
      let title = "";
      let modalCategory = category;

      const isNotCheckedIn = subCategory === "Not Checked In" || data?.name === "Not Checked In";
      const isNotCheckedOut = subCategory === "Not Checked Out" || data?.name === "Not Checked Out";
      const isNotOnBreak = subCategory === "Not on Break" || data?.name === "Not on Break";
      const isOfficeMinutes = subCategory === "Office Minutes" || data?.name === "Office Minutes";
      const isBreakMinutes = subCategory === "Break Minutes" || data?.name === "Break Minutes";
      const isExtraBreakMinutes = subCategory === "Extra Break Minutes" || data?.name === "Extra Break Minutes";

      const noCheckInsData = noCheckIns.map((emp) => ({
        personnel_id: emp.personnel_id,
        first_name: emp.first_name || "Employee",
        last_name: emp.last_name || "",
        total_break_time: 0,
        extra_time_consumer_minutes: 0,
        total_office_time_minutes: 0,
        checkin_count: 0,
        checkout_count: emp.checkout_count || 0,
        break_sessions: [],
      }));

      const noCheckOutsData = noCheckOuts.map((emp) => ({
        personnel_id: emp.personnel_id,
        first_name: emp.first_name || "Employee",
        last_name: emp.last_name || "",
        total_break_time: 0,
        extra_time_consumer_minutes: 0,
        total_office_time_minutes: 0,
        checkin_count: emp.checkin_count || 0,
        checkout_count: 0,
        break_sessions: [],
      }));

      switch (category) {
        case "checkin":
          if (isNotCheckedIn) {
            filteredEmployees = noCheckInsData;
            title = selectedEmployee
              ? `Employee Not Checked In: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees Not Checked In (${filteredEmployees.length}/${employeeData.length + noCheckIns.length})`;
          } else {
            filteredEmployees = employeeData.filter((emp) => emp.checkin_count > 0);
            title = selectedEmployee
              ? `Employee Checked In: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees Checked In (${filteredEmployees.length}/${employeeData.length})`;
          }
          modalCategory = "checkin";
          break;
        case "checkout":
          if (isNotCheckedOut) {
            filteredEmployees = noCheckOutsData;
            title = selectedEmployee
              ? `Employee Not Checked Out: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees Not Checked Out (${filteredEmployees.length}/${employeeData.length + noCheckOuts.length})`;
          } else {
            filteredEmployees = employeeData.filter((emp) => emp.checkout_count > 0);
            title = selectedEmployee
              ? `Employee Checked Out: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees Checked Out (${filteredEmployees.length}/${employeeData.length})`;
          }
          modalCategory = "checkout";
          break;
        case "break":
          if (isNotOnBreak) {
            filteredEmployees = employeeData.filter(
              (emp) => !(emp.total_break_time_minutes > 0 || emp.extra_time_consumer_minutes > 0)
            );
            title = selectedEmployee
              ? `Employee Not on Break: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees Not on Break (${filteredEmployees.length}/${employeeData.length})`;
          } else {
            filteredEmployees = employeeData.filter(
              (emp) => emp.total_break_time_minutes > 0 || emp.extra_time_consumer_minutes > 0
            );
            title = selectedEmployee
              ? `Employee on Break: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees on Break (${filteredEmployees.length}/${employeeData.length})`;
          }
          modalCategory = "break";
          break;
        case "time_distribution":
          if (isOfficeMinutes) {
            filteredEmployees = employeeData.filter(
              (emp) => emp.total_office_time_minutes > 0
            );
            title = selectedEmployee
              ? `Employee Office Minutes: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees with Office Minutes (${filteredEmployees.length}/${employeeData.length})`;
          } else if (isBreakMinutes) {
            filteredEmployees = employeeData.filter(
              (emp) => emp.total_break_time_minutes > 0
            );
            title = selectedEmployee
              ? `Employee Break Minutes: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees with Break Minutes (${filteredEmployees.length}/${employeeData.length})`;
          } else if (isExtraBreakMinutes) {
            filteredEmployees = employeeData.filter(
              (emp) => emp.extra_time_consumer_minutes > 0
            );
            title = selectedEmployee
              ? `Employee Extra Break Minutes: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
              : `Employees with Extra Break Minutes (${filteredEmployees.length}/${employeeData.length})`;
          } else {
            filteredEmployees = employeeData;
            title = selectedEmployee
              ? `Time Distribution for ${selectedEmployee.first_name} ${selectedEmployee.last_name}: ${subCategory}`
              : `Time Distribution: ${subCategory}`;
          }
          modalCategory = "time_distribution";
          break;
        default:
          filteredEmployees = employeeData;
          title = selectedEmployee
            ? `Employee Details: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
            : "Employee Details";
          modalCategory = "";
          break;
      }

      if (selectedEmployee?.personnel_id) {
        filteredEmployees = filteredEmployees.filter(
          (emp) => emp.personnel_id.toString() === selectedEmployee.personnel_id.toString()
        );
        title = filteredEmployees.length > 0
          ? `${modalCategory === "checkin" ? (isNotCheckedIn ? "Not Checked In" : "Checked In") : 
              modalCategory === "checkout" ? (isNotCheckedOut ? "Not Checked Out" : "Checked Out") : 
              modalCategory === "break" ? (isNotOnBreak ? "Not on Break" : "On Break") : 
              modalCategory === "time_distribution" ? subCategory : "Details"}: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
          : `No Data for ${selectedEmployee.first_name} ${selectedEmployee.last_name} in ${subCategory}`;
      }

      console.log("handlePieChartClick:", {
        category,
        subCategory,
        selectedEmployee,
        filteredEmployees,
        modalTitle: title,
        noCheckInsData,
        noCheckOutsData,
        noCheckIns,
        noCheckOuts,
      });

      if (filteredEmployees.length === 0) {
        message.warning(
          selectedEmployee
            ? `No data found for ${selectedEmployee.first_name} ${selectedEmployee.last_name} in ${subCategory}.`
            : `No employees found for ${subCategory}.`
        );
      }

      setModalContent(filteredEmployees);
      setModalTitle(title);
      setModalCategory(modalCategory);
      setIsModalVisible(true);
    },
    [employeeData, selectedEmployee, noCheckIns, noCheckOuts]
  );

  const handleModalClose = useCallback(() => {
    setIsModalVisible(false);
    setModalContent([]);
    setModalTitle("");
    setModalCategory("");
  }, []);

  const handleSidebarToggle = useCallback(() => {
    if (window.innerWidth < 768) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobileSidebarOpen, sidebarCollapsed]);

  const handleDrillDown = useCallback((level, period) => {
    // No additional logic needed
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      handleFilterChange("month", "month", moment().startOf("month"), moment().endOf("month"));
    }
  }, [handleFilterChange]);

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isBreakTimeExceeded = useMemo(() => {
    if (!stats || !adminThreshold || !daysWithData) return false;
    const totalBreakTime = (stats.totalBreakTimeMinutes || 0) + (stats.extraTimeConsumerMinutes || 0);
    const totalThreshold = adminThreshold * daysWithData;
    return totalBreakTime > totalThreshold;
  }, [stats, adminThreshold, daysWithData]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-teal-50">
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
        <div className="mb-6 animate-in fade-in-50">
          <h1 className="text-2xl md:text-3xl font-extrabold text-teal-900 tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm md:text-base text-gray-600 font-medium">
            Welcome back, {username}! Here's your attendance overview.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-4 mb-6 animate-in slide-in-from-top-10">
          <div className="w-full md:w-auto">
            <TimeFilter
              onFilterChange={(filterId, timePeriod, fromDate, toDate) =>
                handleFilterChange(filterId, timePeriod, fromDate, toDate)
              }
              activeFilter={activeFilter}
              filterOptions={filterOptions}
              className="w-full"
            />
          </div>
          <div className="w-full md:w-auto">
            <RangePicker
              className="w-full"
              format="YYYY-MM-DD"
              disabledDate={(current) => current && current > moment().endOf("day")}
              onChange={handleDateRangeChange}
              value={dateRange}
            />
          </div>
          <div className="w-full md:w-auto relative" ref={searchRef}>
            <div className="flex gap-2">
              <div className="relative w-full">
                <Search
                  placeholder="Search employees by name or ID"
                  onSearch={handleSearch}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  value={searchQuery}
                  enterButton={
                    <Button
                      style={{ backgroundColor: "#0D9488", borderColor: "#0D9488" }}
                      type="primary"
                    >
                      <span className="font-semibold text-white">Search</span>
                    </Button>
                  }
                  className="w-full bg-white border-gray-200 rounded-lg shadow-sm transition-all duration-200 hover:shadow-lg focus:ring-2 focus:ring-teal-500"
                  size={isMobile ? "small" : "middle"}
                  disabled={isSearchLoading}
                />
                {isSearchLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75 rounded-lg">
                    <Spin
                      tip="Searching..."
                      size="large"
                      className="text-teal-600"
                    />
                  </div>
                )}
              </div>
              {searchQuery && (
                <Button
                  onClick={handleClear}
                  size={isMobile ? "small" : "middle"}
                  className="bg-gray-200 text-gray-800 hover:bg-gray-300 rounded-lg shadow-sm transform transition-transform hover:scale-105 font-semibold"
                >
                  Clear
                </Button>
              )}
            </div>
            {showSuggestions && suggestions.length > 0 && (
              <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-xl mt-1 max-h-60 overflow-y-auto animate-in zoom-in-95">
                {suggestions.map((employee, index) => (
                  <li
                    key={`${employee.personnel_id}-${index}`}
                    onClick={() => handleSelectEmployee(employee)}
                    className="px-4 py-2 hover:bg-teal-100 cursor-pointer text-sm text-gray-700 font-medium transition-colors duration-150"
                  >
                    {employee.first_name} {employee.last_name} (ID: ${employee.personnel_id})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="mb-6 animate-in fade-in-50">
          <p className="text-sm md:text-base text-gray-600 font-medium">
            From: {dateRange[0]?.format("MMMM D, YYYY")} To: {dateRange[1]?.format("MMMM D, YYYY")} | Days with data: {daysWithData}
          </p>
          {adminThreshold !== null && (
            <p className="text-sm md:text-base text-gray-600 font-medium">
              Admin Threshold: {adminThreshold * daysWithData} minutes for {daysWithData} {daysWithData === 1 ? "day" : "days"}
            </p>
          )}
        </div>
        {selectedEmployee?.personnel_id && (
          <div className="mb-6 bg-gradient-to-r from-teal-100 to-teal-100 rounded-xl shadow-lg p-6 animate-in zoom-in-95">
            <h3 className="text-xl font-bold text-gray-800 tracking-tight">
              Viewing Data for:
            </h3>
            <p className="text-lg text-gray-700 font-semibold">
              {selectedEmployee.first_name} {selectedEmployee.last_name} (ID: {selectedEmployee.personnel_id})
            </p>
          </div>
        )}

        <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} md={6}>
            <Card
              className="h-full bg-white shadow-lg rounded-xl hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] animate-in fade-in-50"
              hoverable
            >
              <h3 className="font-bold text-gray-700 text-lg">Total Employees</h3>
              <p className="text-3xl font-extrabold text-teal-600">
                {stats?.totalEmployees || 0}
              </p>
            </Card>
          </Col>
          <Col xs={24} md={6}>
            <Card
              className="h-full bg-white shadow-lg rounded-xl hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] animate-in fade-in-50"
              hoverable
            >
              <h3 className="font-bold text-gray-700 text-lg">Total Office Time</h3>
              <p className="text-3xl font-extrabold text-teal-600">
                {(stats?.totalOfficeTimeMinutes || 0).toFixed(2)} min
              </p>
            </Card>
          </Col>
          <Col xs={24} md={6}>
            <Card
              className="h-full bg-white shadow-lg rounded-xl hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] animate-in fade-in-50"
              hoverable
            >
              <h3 className="font-bold text-gray-700 text-lg">Total Break Time</h3>
              <p
                className={`text-3xl font-extrabold ${
                  isBreakTimeExceeded ? "text-red-600" : "text-teal-600"
                }`}
              >
                {(stats?.totalBreakTimeMinutes || 0).toFixed(2)} min
              </p>
            </Card>
          </Col>
          <Col xs={24} md={6}>
            <Card
              className="h-full bg-white shadow-lg rounded-xl hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] animate-in fade-in-50"
              hoverable
              onClick={() => handlePieChartClick("time_distribution", "Extra Break Minutes", { name: "Extra Break Minutes" })}
            >
              <h3 className="font-bold text-gray-700 text-lg">Extra Break Time</h3>
              <p
                className={`text-3xl font-extrabold ${
                  isBreakTimeExceeded ? "text-red-600" : "text-teal-600"
                }`}
              >
                {(stats?.extraTimeConsumerMinutes || 0).toFixed(2)} min
              </p>
            </Card>
          </Col>
        </Row>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <Spin size="large" tip="Loading data..." />
          </div>
        ) : employeeData.length === 0 ? (
          <div className="text-center text-gray-600 py-8 animate-in fade-in-50">
            <Empty description="No records found for the selected criteria" />
          </div>
        ) : (
          <>
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6 animate-in fade-in-50">
              <PieCharts
                checkinData={stats?.checkinData || [0, 0]}
                checkoutData={stats?.checkoutData || [0, 0]}
                breakStatusData={stats?.breakData || [0, 0]}
                breakData={breakData}
                timeDistribution={stats?.timeDistribution}
                onChartClick={handlePieChartClick}
              />
            </div>
            <ActivityBreakdown
              trendData={trendData}
              activeFilter={activeFilter}
              onDrillDown={handleDrillDown}
              adminThreshold={adminThreshold}
              daysWithData={daysWithData}
            />
            <BreakTimeTrend
              trendData={trendData}
              activeFilter={activeFilter}
              adminThreshold={adminThreshold}
              daysWithData={daysWithData}
            />
          </>
        )}
      </main>
      <DetailModal
        open={isModalVisible}
        data={modalContent}
        title={modalTitle}
        onClose={handleModalClose}
        adminThreshold={adminThreshold}
        daysWithData={daysWithData}
        modalCategory={modalCategory}
        className="animate-in slide-in-from-bottom-10"
      />
    
    </div>
  );
}