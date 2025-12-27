import moment from 'moment';
import { useCallback, useMemo } from 'react';

export default function TimeFilter({ onFilterChange, activeFilter, dateRange }) {
  const filters = useMemo(() => [
    { id: 'day', label: 'Today', time_period: 'day' },
    { id: 'week', label: 'This Week', time_period: 'week' },
    { id: 'month', label: 'This Month', time_period: 'month' },
    { id: 'previousMonth', label: 'Previous Month', time_period: 'previous_month' },
  ], []);

  const handleFilterClick = useCallback((filter) => {
    if (filter.id === 'previousMonth') {
      const previousMonthStart = moment().subtract(1, 'month').startOf('month');
      const previousMonthEnd = moment().subtract(1, 'month').endOf('month');
      onFilterChange(filter.id, filter.time_period, previousMonthStart, previousMonthEnd);
    } else {
      onFilterChange(filter.id, filter.time_period);
    }
  }, [onFilterChange]);

  // Memoize the isPreviousMonth calculation
  const isPreviousMonth = useCallback(() => {
    if (!dateRange || dateRange.length !== 2) return false;
    const [start, end] = dateRange;
    const prevMonthStart = moment().subtract(1, 'month').startOf('month');
    const prevMonthEnd = moment().subtract(1, 'month').endOf('month');
    return start.isSame(prevMonthStart, 'day') && end.isSame(prevMonthEnd, 'day');
  }, [dateRange]);

  return (
    <div className="flex items-center space-x-4 mb-8">
      {filters.map((filter) => (
        <button
          key={filter.id}
          onClick={() => handleFilterClick(filter)}
          className={`px-4 py-2 rounded-md transition-all font-medium ${
            (activeFilter === filter.id) || 
            (filter.id === 'previousMonth' && isPreviousMonth())
              ? 'bg-teal-600 text-white shadow-md'
              : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
          }`}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}