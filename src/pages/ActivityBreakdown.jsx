import { useState, useEffect, useCallback, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import moment from "moment";
import { Button, Modal, Spin } from "antd";

// Custom hook for fetching trend data
const useTrendData = (fromDate, toDate, personnelId, timePeriod, adminThreshold) => {
  const [data, setData] = useState([]);
  const [totalExtraBreakTime, setTotalExtraBreakTime] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchTrendData = useCallback(async () => {
    if (!adminThreshold) {
      console.warn("fetchTrendData skipped: No valid adminThreshold provided");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await getTrendGraphData({
        startDate: fromDate.format("YYYY-MM-DD"),
        endDate: toDate.format("YYYY-MM-DD"),
        timePeriod,
        personnelId,
        adminThreshold,
        minBreakDuration: 0,
      });

      console.log("getTrendGraphData response:", response?.body);

      if (!response?.body) {
        throw new Error("Empty response body");
      }

      const trendData = Array.isArray(response.body.data)
        ? response.body.data.map((item) => ({
            date: item.date || item.day || item.week || item.month || "",
            total_working_time_minutes: Number(item.total_working_time_minutes || 0),
            total_break_time_minutes: Number(item.total_break_time_minutes || 0),
            checkInCount: Number(item.checkInCount || item.checkin_count || 0),
            checkOutCount: Number(item.checkOutCount || item.checkout_count || 0),
            breakCount: Number(item.break_count || item.breakCount || 0),
          }))
        : [];

      // Recompute total extra break time based on timePeriod
      let totalExtraBreakTimeMinutes = 0;
      if (timePeriod === "month") {
        const months = {};
        const daysInMonthMap = {};

        trendData.forEach((item) => {
          const monthStart = moment(item.date).startOf("month").format("YYYY-MM-DD");
          if (!months[monthStart]) {
            months[monthStart] = {
              date: monthStart,
              total_break_time_minutes: 0,
              valid_days: new Set(),
            };
          }
          months[monthStart].total_break_time_minutes += item.total_break_time_minutes || 0;
          months[monthStart].valid_days.add(moment(item.date).format("YYYY-MM-DD"));
        });

        totalExtraBreakTimeMinutes = Object.values(months).reduce((sum, month) => {
          const daysWithData = month.valid_days.size || 1;
          const thresholdMinutes = adminThreshold * daysWithData;
          const monthBreakTime = month.total_break_time_minutes;
          return sum + (monthBreakTime > thresholdMinutes ? monthBreakTime - thresholdMinutes : 0);
        }, 0);
      } else if (timePeriod === "week") {
        const weeks = {};
        const daysInWeekMap = {};

        trendData.forEach((item) => {
          const weekStart = moment(item.date).startOf("week").format("YYYY-MM-DD");
          if (!weeks[weekStart]) {
            weeks[weekStart] = {
              date: weekStart,
              total_break_time_minutes: 0,
              valid_days: new Set(),
            };
          }
          weeks[weekStart].total_break_time_minutes += item.total_break_time_minutes || 0;
          weeks[weekStart].valid_days.add(moment(item.date).format("YYYY-MM-DD"));
        });

        totalExtraBreakTimeMinutes = Object.values(weeks).reduce((sum, week) => {
          const daysWithData = week.valid_days.size || 1;
          const thresholdMinutes = adminThreshold * daysWithData;
          const weekBreakTime = week.total_break_time_minutes;
          return sum + (weekBreakTime > thresholdMinutes ? weekBreakTime - thresholdMinutes : 0);
        }, 0);
      } else {
        totalExtraBreakTimeMinutes = trendData.reduce((sum, item) => {
          const breakTime = item.total_break_time_minutes || 0;
          return sum + (breakTime > adminThreshold ? breakTime - adminThreshold : 0);
        }, 0);
      }

      setData(trendData);
      setTotalExtraBreakTime(totalExtraBreakTimeMinutes);
    } catch (err) {
      console.error("Error fetching trend data:", err);
      setError(err.message);
      setData([]);
      setTotalExtraBreakTime(0);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, personnelId, timePeriod, adminThreshold]);

  useEffect(() => {
    fetchTrendData();
  }, [fetchTrendData]);

  return { data, totalExtraBreakTime, loading, error, refetch: fetchTrendData };
};

const ActivityBreakdown = ({
  fromDate,
  toDate,
  personnelId,
  activeFilter,
  onDrillDown,
  adminThreshold,
  timePeriod = "day",
}) => {
  const [drillDownLevel, setDrillDownLevel] = useState("main");
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [isChartModalVisible, setIsChartModalVisible] = useState(false);

  // Fetch trend data using custom hook
  const { data: trendData, loading, error } = useTrendData(
    fromDate,
    toDate,
    personnelId,
    timePeriod,
    adminThreshold
  );

  useEffect(() => {
    console.log("ActivityBreakdown trendData:", trendData);
  }, [trendData]);

 const transformData = useMemo(() => {
  return (data, level) => {
    if (!data || data.length === 0 || !adminThreshold) return [];

    const processItem = (item, days = 1) => {
      const totalBreakMinutes = item.total_break_time_minutes || 0;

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
      // ... keep existing main level logic ...
    } else if (level === "month") {
      // ... keep existing month drill-down logic ...
    } else if (level === "week") {
      // Fix for week drill-down - properly split into days
      const weekStart = moment(selectedPeriod.date).startOf('week');
      const weekEnd = moment(selectedPeriod.date).endOf('week');
      
      // Create a map of all days in the week
      const daysInWeek = {};
      let currentDay = weekStart.clone();
      
      while (currentDay.isSameOrBefore(weekEnd)) {
        const dayStr = currentDay.format('YYYY-MM-DD');
        daysInWeek[dayStr] = {
          date: dayStr,
          name: currentDay.format("ddd, MMM D"),
          total_working_time_minutes: 0,
          total_break_time_minutes: 0,
          checkInCount: 0,
          checkOutCount: 0,
          breakCount: 0,
        };
        currentDay.add(1, 'day');
      }

      // Aggregate data for each day
      data
        .filter((item) => moment(item.date).isBetween(weekStart, weekEnd, null, "[]"))
        .forEach((item) => {
          const dayStr = moment(item.date).format('YYYY-MM-DD');
          if (daysInWeek[dayStr]) {
            daysInWeek[dayStr].total_working_time_minutes += item.total_working_time_minutes || 0;
            daysInWeek[dayStr].total_break_time_minutes += item.total_break_time_minutes || 0;
            daysInWeek[dayStr].checkInCount += item.checkInCount || 0;
            daysInWeek[dayStr].checkOutCount += item.checkOutCount || 0;
            daysInWeek[dayStr].breakCount += item.breakCount || 0;
          }
        });

      // Convert to array and process each day
      return Object.values(daysInWeek).map(day => processItem(day, 1));
    } else {
      // ... keep existing day level logic ...
    }
  };
}, [adminThreshold, activeFilter, selectedPeriod]);
  const handleBarClick = useCallback(
    (data) => {
      if (!data || !data.activePayload) return;
      const clickedItem = data.activePayload[0].payload;

      if (drillDownLevel === "main" && (activeFilter === "month" || activeFilter === "previousMonth")) {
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
            animationDuration={800}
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
            animationDuration={800}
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
            animationDuration={800}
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
            animationDuration={800}
          >
            <LabelList
              dataKey="checkInCount"
              position="top"
              fill="#1F293cour7"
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
            animationDuration={800}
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
            animationDuration={800}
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

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center text-red-600 py-8">
        <p>Error: {error}</p>
      </div>
    );
  }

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
        </div>z
      </div>
      {currentData.length === 0 ? (
        <div className="text-center text-gray-600 py-8">
          <p>No data available</p>
        </div>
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
          <div className="text-center text-gray-600 py-8">
            <p>No data available</p>
          </div>
        ) : (
          renderChart()
        )}
      </Modal>
    </div>
  );
};

export default ActivityBreakdown;