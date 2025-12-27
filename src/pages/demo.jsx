import { useState, useEffect, useRef, useCallback } from 'react';
import { DatePicker, Input, message, Spin, Empty, Row, Col, Card } from 'antd';
import moment from 'moment';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import debounce from 'lodash.debounce';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import PieCharts from '../components/dashboard/PieCharts';
import TimeFilter from '../components/dashboard/TimeFilter';
import {
  getRecordsByDateRangeAll,
  searchEmployees,
  getTrendGraphData,
  getAdminThreshold,
  getEmployeeBreakAndExtraTime,
} from '../api';
import DetailModal from '../components/dashboard/DetailModal';

const { RangePicker } = DatePicker;
const { Search } = Input;

// Custom tooltip for charts
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border border-gray-200 rounded shadow">
        <p className="font-semibold">{`Date: ${label}`}</p>
        {payload.map((entry, index) => (
          <p key={index} style={{ color: entry.fill }}>
            {`${entry.name}: ${entry.value.toFixed(1)}${entry.name.includes('Hours') ? ' hrs' : ''}`}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// ActivityBreakdown component
const ActivityBreakdown = ({ trendData, activeFilter, onDrillDown }) => {
  const [drillDownLevel, setDrillDownLevel] = useState('main');
  const [selectedPeriod, setSelectedPeriod] = useState(null);

  // Transform data based on the current view level
  const transformData = (data, level) => {
    if (!data || data.length === 0) return [];

    if (level === 'main') {
      if (activeFilter === 'month') {
        const weeks = {};
        data.forEach(item => {
          const weekStart = moment(item.date).startOf('week').format('YYYY-MM-DD');
          if (!weeks[weekStart]) {
            weeks[weekStart] = {
              date: weekStart,
              name: `Week of ${moment(weekStart).format('MMM D')}`,
              workingHours: 0,
              breakHours: 0,
              checkInCount: 0,
              checkOutCount: 0,
              breakCount: 0
            };
          }
          weeks[weekStart].workingHours += item.workingHours || 0;
          weeks[weekStart].breakHours += item.breakHours || 0;
          weeks[weekStart].checkInCount += item.checkInCount || 0;
          weeks[weekStart].checkOutCount += item.checkOutCount || 0;
          weeks[weekStart].breakCount += item.breakCount || 0;
        });
        return Object.values(weeks);
      } else if (activeFilter === 'week') {
        return data.map(item => ({
          date: item.date,
          name: moment(item.date).format('ddd, MMM D'),
          workingHours: item.workingHours || 0,
          breakHours: item.breakHours || 0,
          checkInCount: item.checkInCount || 0,
          checkOutCount: item.checkOutCount || 0,
          breakCount: item.breakCount || 0,
        }));
      } else {
        return data.map(item => ({
          date: item.date,
          name: moment(item.date).format('ddd, MMM D, YYYY'),
          workingHours: item.workingHours || 0,
          breakHours: item.breakHours || 0,
          checkInCount: item.checkInCount || 0,
          checkOutCount: item.checkOutCount || 0,
          breakCount: item.breakCount || 0,
        }));
      }
    } else if (level === 'week') {
      const weekStart = moment(selectedPeriod.date).startOf('week');
      const weekEnd = moment(selectedPeriod.date).endOf('week');
      return data
        .filter(item => moment(item.date).isBetween(weekStart, weekEnd, null, '[]'))
        .map(item => ({
          date: item.date,
          name: moment(item.date).format('ddd, MMM D'),
          workingHours: item.workingHours || 0,
          breakHours: item.breakHours || 0,
          checkInCount: item.checkInCount || 0,
          checkOutCount: item.checkOutCount || 0,
          breakCount: item.breakCount || 0,
        }));
    } else {
      return data
        .filter(item => item.date === selectedPeriod.date)
        .map(item => ({
          date: item.date,
          name: moment(item.date).format('ddd, MMM D, YYYY'),
          workingHours: item.workingHours || 0,
          breakHours: item.breakHours || 0,
          checkInCount: item.checkInCount || 0,
          checkOutCount: item.checkOutCount || 0,
          breakCount: item.breakCount || 0,
        }));
    }
  };

  const handleBarClick = (data) => {
    if (!data || !data.activePayload) return;
    const clickedItem = data.activePayload[0].payload;

    if (drillDownLevel === 'main' && activeFilter === 'month') {
      setSelectedPeriod(clickedItem);
      setDrillDownLevel('week');
      onDrillDown('week', clickedItem);
    } else if (drillDownLevel === 'week') {
      setSelectedPeriod(clickedItem);
      setDrillDownLevel('day');
      onDrillDown('day', clickedItem);
    }
  };

  const handleBackClick = () => {
    if (drillDownLevel === 'day') {
      setDrillDownLevel('week');
      onDrillDown('week', selectedPeriod);
    } else if (drillDownLevel === 'week') {
      setDrillDownLevel('main');
      setSelectedPeriod(null);
      onDrillDown('main', null);
    }
  };

  const currentData = transformData(trendData, drillDownLevel);

  return (
    <div className="bg-white rounded-lg shadow p-4 mb-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-gray-800">
          {drillDownLevel === 'main'
            ? 'Attendance Trend'
            : drillDownLevel === 'week'
            ? `Week of ${moment(selectedPeriod.date).format('MMM D, YYYY')}`
            : `Day: ${moment(selectedPeriod.date).format('MMM D, YYYY')}`}
        </h2>
        {drillDownLevel !== 'main' && (
          <button
            onClick={handleBackClick}
            className="text-blue-600 hover:underline"
          >
            Back
          </button>
        )}
      </div>
      {currentData.length === 0 ? (
        <Empty description="No data available" />
      ) : (
        <ResponsiveContainer width="100%" height={400}>
          <BarChart
            data={currentData}
            margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
            onClick={drillDownLevel !== 'day' ? handleBarClick : null}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="name"
              angle={-45}
              textAnchor="end"
              height={70}
              interval={0}
            />
            <YAxis
              yAxisId="hours"
              label={{ value: 'Hours', angle: -90, position: 'insideLeft' }}
            />
            <YAxis
              yAxisId="count"
              orientation="right"
              label={{ value: 'Count', angle: 90, position: 'insideRight' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar
              yAxisId="hours"
              dataKey="workingHours"
              name="Working Hours"
              fill="#8884d8"
              stackId="hoursStack"
              barSize={20}
            />
            <Bar
              yAxisId="hours"
              dataKey="breakHours"
              name="Break Hours"
              fill="#ffc658"
              stackId="hoursStack"
              barSize={20}
            />
            <Bar
              yAxisId="count"
              dataKey="checkInCount"
              name="Check-ins"
              fill="#82ca9d"
              stackId="countStack"
              barSize={20}
            />
            <Bar
              yAxisId="count"
              dataKey="checkOutCount"
              name="Check-outs"
              fill="#ff8042"
              stackId="countStack"
              barSize={20}
            />
            <Bar
              yAxisId="count"
              dataKey="breakCount"
              name="Break Count"
              fill="#0088FE"
              stackId="countStack"
              barSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};


export default function Dashboard() {
  // State declarations (keep existing state declarations)
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState('day');
  const [dateRange, setDateRange] = useState([
    moment().startOf('day'),
    moment().endOf('day'),
  ]);
const [trendData, setTrendData] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeData, setEmployeeData] = useState([]);
  const [breakData, setBreakData] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalContent, setModalContent] = useState([]);
  const [modalTitle, setModalTitle] = useState('');
  const [adminThreshold, setAdminThreshold] = useState(50);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef(null);
  const isInitialMount = useRef(true);
  const cache = useRef(new Map());


   // Fetch admin threshold
    const fetchAdminThreshold = async (date) => {
      try {
        const requestDate = date.format('YYYY-MM-DD');
        console.log('getAdminThreshold Request:', requestDate);
        const response = await getAdminThreshold(requestDate);
        console.log('getAdminThreshold Response:', response);
        const threshold = response?.body?.threshold_value || 50;
        setAdminThreshold(threshold);
        return threshold;
      } catch (err) {
        console.error('Error fetching admin threshold:', err);
        return 50;
      }
    };
  
    // Fetch break data
    const fetchBreakData = async (fromDate, toDate, personnelId = null) => {
      try {
        const requestPayload = {
          fromDate: fromDate.format('YYYY-MM-DD'),
          toDate: toDate.format('YYYY-MM-DD'),
          personnelId,
          adminThreshold,
          minBreakDuration: 5,
        };
        console.log('getEmployeeBreakAndExtraTime Request:', requestPayload);
        const response = await getEmployeeBreakAndExtraTime(
          requestPayload.fromDate,
          requestPayload.toDate,
          personnelId,
          adminThreshold,
          5
        );
        console.log('getEmployeeBreakAndExtraTime Response:', response);
        if (personnelId) {
          return [
            {
              personnel_id: response.body.personnel_id,
              first_name: response.body.first_name,
              last_name: response.body.last_name,
              total_break_time_minutes: response.body.total_break_time_minutes || 0,
              extra_time_consumer_minutes:
                response.body.extra_time_consumer_minutes || 0,
              total_office_time_minutes: response.body.total_office_time_minutes || 0,
              break_sessions: response.body.break_sessions || [],
            },
          ];
        }
        return Array.isArray(response.body.employees)
          ? response.body.employees
          : [];
      } catch (err) {
        console.error('Error fetching break data:', err);
        return [];
      }
    };

  // Enhanced fetchTrendData with better debugging
  const fetchTrendData = async (fromDate, toDate, personnelId = null, timePeriod = 'day') => {
    try {
      console.log('[DEBUG] fetchTrendData called with:', {
        fromDate: fromDate?.format('YYYY-MM-DD'),
        toDate: toDate?.format('YYYY-MM-DD'),
        personnelId,
        timePeriod
      });

      // Validate inputs
      if (!fromDate || !toDate || !fromDate.isValid() || !toDate.isValid()) {
        throw new Error('Invalid or missing date range');
      }
      
      if (!['day', 'week', 'month', 'custom'].includes(timePeriod)) {
        throw new Error(`Invalid time period: ${timePeriod}`);
      }

      // Cap toDate at current date
      const cappedToDate = toDate.isAfter(moment()) ? moment() : toDate;
      
      const requestPayload = {
        startDate: fromDate.format('YYYY-MM-DD'),
        endDate: cappedToDate.format('YYYY-MM-DD'),
        time_period: timePeriod,
        personnel_id: personnelId,
        min_break_duration: 5,
      };

      console.log('[DEBUG] API request payload:', requestPayload);

      const response = await getTrendGraphData(requestPayload);
      console.log('[DEBUG] API response:', response);

      if (response?.errors || response?.error) {
        const errorMessage = response.message || response.error || 'Failed to fetch trend data';
        console.error('[DEBUG] API Validation Error:', response.errors);
        message.error(errorMessage);
        return [];
      }

      const formattedData = response?.body?.data?.map((item) => ({
        date: item.date || item.day || item.week || item.month,
        workingHours: (item.total_working_time_minutes || 0) / 60,
        breakHours: (item.total_break_time_minutes || 0) / 60,
        checkInCount: item.checkInCount || item.checkin_count || 0,
        checkOutCount: item.checkOutCount || item.checkout_count || 0,
        breakCount: item.breakCount || item.break_count || 0,
      })) || [];

      console.log('[DEBUG] Formatted trend data:', formattedData);
      return formattedData;
    } catch (err) {
      console.error('[DEBUG] Error in fetchTrendData:', {
        error: err,
        message: err.message,
        stack: err.stack
      });
      message.error('Failed to fetch trend data: ' + err.message);
      return [];
    }
  };

  const parsePersonnelId = (query) => {
    const idMatch = query.match(/\(ID:\s*(\d+)\)/);
    return idMatch ? idMatch[1] : null;
  };


  // Enhanced handleFilterChange with debugging
  const handleFilterChange = useCallback(
    async (timePeriod, fromDate = null, toDate = null) => {
      console.log('[DEBUG] handleFilterChange called with:', {
        timePeriod,
        fromDate: fromDate?.format('YYYY-MM-DD'),
        toDate: toDate?.format('YYYY-MM-DD')
      });

      setLoading(true);

      let adjustedFromDate, adjustedToDate, finalTimePeriod;

      // Set time period and dates based on filter
      switch (timePeriod) {
        case 'day':
          adjustedFromDate = moment().startOf('day');
          adjustedToDate = moment().endOf('day');
          finalTimePeriod = 'day';
          break;
        case 'week':
          adjustedFromDate = moment().startOf('week');
          adjustedToDate = moment().endOf('week');
          finalTimePeriod = 'week';
          break;
        case 'month':
          adjustedFromDate = moment().startOf('month');
          adjustedToDate = moment().endOf('month');
          finalTimePeriod = 'month';
          break;
        case 'custom':
          if (!fromDate || !toDate || !fromDate.isValid() || !toDate.isValid()) {
            message.error('Please select a valid date range.');
            setLoading(false);
            return;
          }
          adjustedFromDate = moment(fromDate).startOf('day');
          adjustedToDate = moment(toDate).endOf('day');
          finalTimePeriod = 'custom';
          break;
        default:
          adjustedFromDate = moment().startOf('day');
          adjustedToDate = moment().endOf('day');
          finalTimePeriod = 'day';
          break;
      }

      console.log('[DEBUG] Adjusted dates:', {
        from: adjustedFromDate.format('YYYY-MM-DD'),
        to: adjustedToDate.format('YYYY-MM-DD'),
        finalTimePeriod
      });

      // Validate and adjust dates
      if (adjustedFromDate.isAfter(adjustedToDate)) {
        console.error('[DEBUG] Invalid date range - start after end');
        message.error('Start date cannot be after end date.');
        setLoading(false);
        return;
      }
      if (adjustedToDate.isAfter(moment())) {
        adjustedToDate = moment().endOf('day');
        console.log('[DEBUG] Adjusted end date to current date');
        message.info('End date adjusted to current date.');
      }

      // Update state
      setActiveFilter(finalTimePeriod);
      setDateRange([adjustedFromDate, adjustedToDate]);

      const cacheKey = `${finalTimePeriod}-${adjustedFromDate.format(
        'YYYY-MM-DD'
      )}-${adjustedToDate.format('YYYY-MM-DD')}-${selectedEmployee?.personnel_id || 'all'}`;

      console.log('[DEBUG] Cache key:', cacheKey);

      // Check cache
      if (cache.current.has(cacheKey)) {
        console.log('[DEBUG] Using cached data');
        const cached = cache.current.get(cacheKey);
        setStats(cached.stats);
        setEmployeeData(cached.employeeData);
        setBreakData(cached.breakData);
        setTrendData(cached.trendData);
        setLoading(false);
        return;
      }

      try {
        console.log('[DEBUG] Fetching new data...');
        const fetchedThreshold = await fetchAdminThreshold(adjustedFromDate);
        const personnelId = selectedEmployee?.personnel_id || parsePersonnelId(searchQuery);

        console.log('[DEBUG] Fetching parallel data...');
        const [breakEmployees, rangeData, trendData] = await Promise.all([
          fetchBreakData(adjustedFromDate, adjustedToDate, personnelId),
          getRecordsByDateRangeAll(
            adjustedFromDate.format('YYYY-MM-DD'),
            adjustedToDate.format('YYYY-MM-DD'),
            fetchedThreshold
          ),
          fetchTrendData(
            adjustedFromDate,
            adjustedToDate,
            personnelId,
            finalTimePeriod // Ensure time period is passed
          ),
        ]);

        console.log('[DEBUG] Data fetched:', {
          breakEmployees,
          rangeData,
          trendData
        });

        // Process and set state (keep existing implementation)
        // ... (rest of your existing handleFilterChange implementation)

      } catch (error) {
        console.error('[DEBUG] Error in handleFilterChange:', {
          error,
          message: error.message,
          stack: error.stack
        });
        message.error('Failed to fetch data. Please try again.');
        // ... (rest of error handling)
      } finally {
        setLoading(false);
      }
    },
    [selectedEmployee, searchQuery, adminThreshold]
  );
    // Debounced search for employee suggestions
    const debouncedSearch = useCallback(
      debounce(async (query) => {
        if (query.length >= 2 && !selectedEmployee && !parsePersonnelId(query)) {
          try {
            console.log('searchEmployees (debounced) Request:', query);
            const response = await searchEmployees(query);
            console.log('searchEmployees (debounced) Response:', response);
            setSuggestions(response.body.employees || []);
            setShowSuggestions(true);
          } catch (err) {
            console.error('Error fetching suggestions:', err);
            setSuggestions([]);
            setShowSuggestions(false);
          }
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      }, 300),
      [selectedEmployee]
    );
  
    useEffect(() => {
      debouncedSearch(searchQuery);
      return () => debouncedSearch.cancel();
    }, [searchQuery, debouncedSearch]);
  
    // Handle click outside for suggestions
    useEffect(() => {
      const handleClickOutside = (event) => {
        if (searchRef.current && !searchRef.current.contains(event.target)) {
          setShowSuggestions(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);
  
    // Handle employee selection
    const handleSelectEmployee = useCallback(
      (employee) => {
        setSelectedEmployee(employee);
        setSearchQuery(
          `${employee.first_name} ${employee.last_name} (ID: ${employee.personnel_id})`
        );
        setShowSuggestions(false);
        handleFilterChange(activeFilter, dateRange[0], dateRange[1]);
      },
      [activeFilter, dateRange, handleFilterChange]
    );
  
    // Handle search
    const handleSearch = useCallback(
      (value) => {
        console.log('handleSearch Called:', value);
        if (!value) {
          setSelectedEmployee(null);
          setSearchQuery('');
          handleFilterChange(activeFilter, dateRange[0], dateRange[1]);
        } else {
          const personnelId = parsePersonnelId(value);
          if (personnelId) {
            setSelectedEmployee({
              personnel_id: personnelId,
              first_name: '',
              last_name: '',
            });
            handleFilterChange(activeFilter, dateRange[0], dateRange[1]);
          } else {
            setSelectedEmployee(null);
            setSearchQuery(value);
            handleFilterChange(activeFilter, dateRange[0], dateRange[1]);
          }
        }
      },
      [activeFilter, dateRange, handleFilterChange]
    );
  
    // Handle date range change
    const handleDateRangeChange = useCallback(
      (dates) => {
        console.log('handleDateRangeChange Called:', dates);
        if (dates && dates.length === 2) {
          let [fromDate, toDate] = dates;
          if (fromDate.isAfter(toDate)) {
            console.warn('Start date is after end date:', { fromDate, toDate });
            message.error('Start date cannot be after end date.');
            return;
          }
          if (toDate.isAfter(moment())) {
            console.log('Capping toDate to current date');
            toDate = moment().endOf('day');
            message.info('End date adjusted to current date.');
          }
          setDateRange([fromDate, toDate]);
          setActiveFilter('custom');
          handleFilterChange('custom', fromDate, toDate);
        } else {
          console.warn('Invalid date range selected, reverting to today');
          const defaultRange = [moment().startOf('day'), moment().endOf('day')];
          setDateRange(defaultRange);
          setActiveFilter('day');
          handleFilterChange('day', defaultRange[0], defaultRange[1]);
          message.info('Invalid date range selected. Reverted to today view.');
        }
      },
      [handleFilterChange]
    );
  
    // Handle pie chart clicks
    const handlePieChartClick = (category) => {
      console.log('handlePieChartClick Called:', category);
      let filteredEmployees = [];
      let title = '';
  
      switch (category) {
        case 'checkin':
          filteredEmployees = employeeData.filter((emp) => emp.checkin_count > 0);
          title = `Employees Checked In (${filteredEmployees.length}/${employeeData.length})`;
          break;
        case 'checkout':
          filteredEmployees = employeeData.filter((emp) => emp.checkout_count > 0);
          title = `Employees Checked Out (${filteredEmployees.length}/${employeeData.length})`;
          break;
        case 'break':
          filteredEmployees = employeeData.filter(
            (emp) => emp.total_break_time_minutes > 0
          );
          title = `Employees on Break (${filteredEmployees.length}/${employeeData.length})`;
          break;
        default:
          break;
      }
  
      setModalContent(filteredEmployees);
      setModalTitle(title);
      setIsModalVisible(true);
    };
  
    // Handle modal close
    const handleModalClose = () => {
      console.log('handleModalClose Called');
      setIsModalVisible(false);
      setModalContent([]);
      setModalTitle('');
    };
  
    // Handle sidebar toggle
    const handleSidebarToggle = () => {
      console.log('handleSidebarToggle Called');
      if (window.innerWidth < 768) {
        setIsMobileSidebarOpen(!isMobileSidebarOpen);
      } else {
        setSidebarCollapsed(!sidebarCollapsed);
      }
    };
  
    // Handle drill-down changes
    const handleDrillDown = (level, period) => {
      console.log('handleDrillDown Called:', { level, period });
      // No additional logic needed here as the state is managed in ActivityBreakdown
    };
  
    // Initial data fetch
    useEffect(() => {
      console.log('Initial useEffect Called, isInitialMount:', isInitialMount.current);
      if (isInitialMount.current) {
        isInitialMount.current = false;
        handleFilterChange('day');
      }
    }, [handleFilterChange]);
  
    // Handle window resize for mobile detection
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    useEffect(() => {
      const handleResize = () => {
        console.log('handleResize Called, window.innerWidth:', window.innerWidth);
        setIsMobile(window.innerWidth < 768);
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);
  

    return (
      <div className="min-h-screen bg-gray-100">
        <Navbar
          onSidebarToggle={handleSidebarToggle}
          showHamburger={!sidebarCollapsed}
        />
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          isMobileSidebarOpen={isMobileSidebarOpen}
          onMobileSidebarToggle={setIsMobileSidebarOpen}
        />
        <main
          className={`pt-12 p-4 md:p-6 transition-all duration-300 ${
            sidebarCollapsed ? 'md:ml-20' : 'md:ml-64'
          }`}
        >
          <div className="mb-6">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
              Dashboard
            </h1>
            <p className="text-sm md:text-base text-gray-600">
              Welcome back! Here's your attendance overview.
            </p>
          </div>
  
          <div className="flex flex-col md:flex-row gap-3 mb-6">
            <div className="w-full md:w-auto">
              <TimeFilter
                onFilterChange={(period) => handleFilterChange(period)}
                activeFilter={activeFilter}
                className="w-full"
              />
            </div>
            <div className="w-full md:w-auto">
              <RangePicker
                onChange={handleDateRangeChange}
                value={dateRange}
                format="YYYY-MM-DD"
                className="w-full"
                disabledDate={(current) =>
                  current && current > moment().endOf('day')
                }
                size={isMobile ? 'small' : 'middle'}
                placeholder={['Start Date', 'End Date']}
              />
              {activeFilter === 'custom' && dateRange[0] && dateRange[1] && (
                <p className="text-sm text-gray-600 mt-1">
                  Selected range: {dateRange[0].format('YYYY-MM-DD')} to{' '}
                  {dateRange[1].format('YYYY-MM-DD')}
                </p>
              )}
            </div>
            <div className="w-full md:w-auto relative" ref={searchRef}>
              <Search
                placeholder="Search employees by name or ID"
                onSearch={handleSearch}
                onChange={(e) => setSearchQuery(e.target.value)}
                value={searchQuery}
                enterButton
                className="w-full"
                size={isMobile ? 'small' : 'middle'}
              />
              {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-md shadow-lg mt-1 max-h-60 overflow-y-auto">
                  {suggestions.map((employee) => (
                    <li
                      key={employee.personnel_id}
                      onClick={() => handleSelectEmployee(employee)}
                      className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                    >
                      {employee.first_name} {employee.last_name} (ID:{' '}
                      {employee.personnel_id})
                    </li>
                  ))}
                </ul>
              )}
              {selectedEmployee?.personnel_id && (
                <Input
                  value={selectedEmployee.personnel_id}
                  readOnly
                  placeholder="Selected Personnel ID"
                  className="mt-2 w-full"
                  size={isMobile ? 'small' : 'middle'}
                />
              )}
            </div>
          </div>
  
          <Row gutter={[16, 16]} className="mb-6">
            <Col xs={24} md={8}>
              <Card className="h-full">
                <h3 className="font-semibold text-gray-700">Total Employees</h3>
                <p className="text-3xl font-bold text-blue-600">
                  {stats?.totalEmployees || 0}
                </p>
              </Card>
            </Col>
            <Col xs={24} md={8}>
              <Card className="h-full">
                <h3 className="font-semibold text-gray-700">Total Office Hours</h3>
                <p className="text-3xl font-bold text-green-600">
                  {(stats?.totalOfficeTimeMinutes / 60).toFixed(1)} hrs
                </p>
              </Card>
            </Col>
            <Col xs={24} md={8}>
              <Card className="h-full">
                <h3 className="font-semibold text-gray-700">Total Break Time</h3>
                <p className="text-3xl font-bold text-orange-600">
                  {(stats?.totalBreakTimeMinutes / 60).toFixed(1)} hrs
                </p>
              </Card>
            </Col>
          </Row>
  
          {loading ? (
            <div className="flex justify-center items-center h-64">
              <Spin size="large" />
            </div>
          ) : employeeData.length === 0 ? (
            <div className="text-center text-gray-600 py-8">
              <Empty description="No records found for the selected criteria" />
            </div>
          ) : (
            <>
              <div className="bg-white rounded-lg shadow p-4 mb-6">
                <PieCharts
                  checkinData={stats?.checkinData || [0, 0]}
                  checkoutData={stats?.checkoutData || [0, 0]}
                  breakData={stats?.breakData || [0, 0]}
                  totalEmployees={stats?.totalEmployees || 0}
                  totalBreakTimeMinutes={stats?.totalBreakTimeMinutes || 0}
                  totalOfficeTimeMinutes={stats?.totalOfficeTimeMinutes || 0}
                  extraTimeConsumerMinutes={stats?.extraTimeConsumerMinutes || 0}
                  onChartClick={handlePieChartClick}
                />
              </div>
              <ActivityBreakdown
                trendData={trendData}
                activeFilter={activeFilter}
                onDrillDown={handleDrillDown}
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
        />
      </div>
    );
}