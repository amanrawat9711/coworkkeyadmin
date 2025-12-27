import React, { useState } from 'react';
import { Modal, Button, Tag } from 'antd';
import { DownloadOutlined, PlusOutlined, MinusOutlined } from '@ant-design/icons';
import moment from 'moment';
import * as XLSX from 'xlsx';

const DetailModal = ({ open, data = [], title, onClose, adminThreshold = 50, daysWithData = 1, modalCategory }) => {
  const [expandedRows, setExpandedRows] = useState([]);

  const formatTime = (minutes) => {
    if (typeof minutes !== 'number' || isNaN(minutes)) return '0h 0m';
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hrs}h ${mins}m`;
  };

  const getBreakTime = (emp) => {
    return emp.total_break_time_minutes ?? emp.break_times?.total_break_time_minutes ?? 0;
  };

  const getWorkTime = (emp) => {
    return emp.total_office_time_minutes ?? emp.total_working_time_minutes ?? 0;
  };

  const getExtraTime = (emp) => {
    return emp.extra_time_consumer_minutes ?? 0;
  };

  const getOutHourTime = (emp) => {
    return emp.total_out_hours_minutes ?? 0;
  };

  const getStatusTag = (emp) => {
    if (modalCategory === 'outHour') {
      const outHourTime = getOutHourTime(emp);
      return <Tag color={outHourTime > 0 ? 'purple' : 'default'}>{outHourTime > 0 ? 'Has Out-Hours' : 'No Out-Hours'}</Tag>;
    }
    const breakTime = getBreakTime(emp);
    const status = breakTime <= adminThreshold ? 'Break within limit' : 'Break exceeded limit';
    return <Tag color={breakTime <= adminThreshold ? 'green' : 'red'}>{status}</Tag>;
  };

  const handleExport = () => {
    if (!Array.isArray(data) || data.length === 0) return;

    let exportData;
    if (modalCategory === 'outHour') {
      exportData = data.flatMap(emp => {
        const baseData = {
          'Employee Name': `${emp.first_name || 'Unknown'} ${emp.last_name || ''}`.trim(),
          'Personnel ID': emp.personnel_id || 'N/A',
          'Department': emp.department || 'N/A',
          'Out-Hour Time (minutes)': getOutHourTime(emp),
        };
        if (emp.date_wise && Array.isArray(emp.date_wise)) {
          return emp.date_wise.map((dateData, index) => ({
            ...baseData,
            'Date': dateData.date || 'N/A',
            'Out-Hour Time on Date (minutes)': dateData.out_hours_minutes || 0,
            'Out-Hour Time on Date (formatted)': dateData.out_hours || '0h 0m',
            'Working Hours on Date (minutes)': dateData.working_hours_minutes || 0,
            'Working Hours on Date (formatted)': dateData.working_hours || '0h 0m',
            'Record': index + 1,
          }));
        }
        return [baseData];
      });
    } else {
      exportData = data.map(emp => ({
        'Employee Name': `${emp.first_name || 'Unknown'} ${emp.last_name || ''}`.trim(),
        'Personnel ID': emp.personnel_id || 'N/A',
        'Check-ins': emp.checkin_count || 0,
        'Check-outs': emp.checkout_count || 0,
        'Work Time (minutes)': getWorkTime(emp),
        'Break Time (minutes)': getBreakTime(emp),
        'Extra Time (minutes)': getExtraTime(emp),
        'Status': getBreakTime(emp) <= adminThreshold ? 'OK' : 'Exceeded',
        'Extra Time Status': getExtraTime(emp) <= adminThreshold * daysWithData ? 'OK' : 'Exceeded',
      }));
    }

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, modalCategory === 'outHour' ? 'Out-Hour Report' : 'Employees');
    XLSX.writeFile(workbook, `${title.replace(/ /g, '_')}_${moment().format('YYYY-MM-DD')}.xlsx`);
  };

  const toggleRow = (id, index) => {
    const rowId = id ?? `index-${index}`; // Fallback to index-based ID if personnel_id is undefined
    console.log(`Toggling row with ID: ${rowId}`); // Debug log to confirm click
    setExpandedRows(prev =>
      prev.includes(rowId)
        ? prev.filter(row => row !== rowId)
        : [...prev, rowId]
    );
  };

  const renderDateWiseTable = (dateWiseData) => {
    if (!dateWiseData || !Array.isArray(dateWiseData) || dateWiseData.length === 0) {
      console.warn('No valid date_wise data provided:', dateWiseData); // Debug log for data issues
      return <p className="p-2 text-sm text-gray-600">No date-wise data available.</p>;
    }

    return (
      <table className="w-full mt-2 mb-4">
        <thead>
          <tr className="bg-gray-50">
            <th className="p-2 text-left text-sm font-medium text-gray-600">Date</th>
            <th className="p-2 text-left text-sm font-medium text-gray-600">Out-Hour Time</th>
            <th className="p-2 text-left text-sm font-medium text-gray-600">Working Hours</th>
          </tr>
        </thead>
        <tbody>
          {dateWiseData.map((dateData, index) => (
            <tr key={index} className="border-b border-gray-200">
              <td className="p-2 text-sm">{dateData.date || 'N/A'}</td>
              <td className="p-2 text-sm">
                <Tag color="purple">{dateData.out_hours || formatTime(dateData.out_hours_minutes || 0)}</Tag>
              </td>
              <td className="p-2 text-sm">{dateData.working_hours || formatTime(dateData.working_hours_minutes || 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const renderTable = () => {
    if (modalCategory === 'outHour') {
      return (
        <table className="w-full">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-2 text-left"></th>
              <th className="p-2 text-left">Employee</th>
              <th className="p-2 text-left">ID</th>
              <th className="p-2 text-left">Department</th>
              <th className="p-2 text-left">Status</th>
              <th className="p-2 text-left">Out-Hour Time</th>
            </tr>
          </thead>
          <tbody>
            {data.map((emp, index) => {
              const rowId = emp.personnel_id ?? `index-${index}`; // Fallback ID
              const hasDateWiseData = emp.date_wise && Array.isArray(emp.date_wise) && emp.date_wise.length > 0;
              if (!hasDateWiseData) {
                console.warn(`No date_wise data for employee: ${emp.first_name} ${emp.last_name}`, emp); // Debug log
              }
              return (
                <React.Fragment key={rowId}>
                  <tr className="border-b border-gray-200 hover:bg-gray-50">
                    <td className="p-2">
                      {hasDateWiseData && (
                        <Button
                          type="text"
                          icon={expandedRows.includes(rowId) ? <MinusOutlined /> : <PlusOutlined />}
                          onClick={() => toggleRow(emp.personnel_id, index)}
                        />
                      )}
                    </td>
                    <td className="p-2">
                      {hasDateWiseData ? (
                        <span
                          style={{ cursor: 'pointer', color: '#1890ff', position: 'relative', zIndex: 1 }}
                          onClick={() => toggleRow(emp.personnel_id, index)}
                        >
                          {`${emp.first_name || 'Unknown'} ${emp.last_name || ''}`.trim()}
                        </span>
                      ) : (
                        <span>{`${emp.first_name || 'Unknown'} ${emp.last_name || ''}`.trim()}</span>
                      )}
                    </td>
                    <td className="p-2">{emp.personnel_id || 'N/A'}</td>
                    <td className="p-2">{emp.department || 'N/A'}</td>
                    <td className="p-2">{getStatusTag(emp)}</td>
                    <td className="p-2">
                      {hasDateWiseData ? (
                        <Tag
                          color={getOutHourTime(emp) > 0 ? 'purple' : 'default'}
                          style={{ cursor: 'pointer' }}
                          onClick={() => toggleRow(emp.personnel_id, index)}
                        >
                          {formatTime(getOutHourTime(emp))}
                        </Tag>
                      ) : (
                        <Tag color={getOutHourTime(emp) > 0 ? 'purple' : 'default'}>
                          {formatTime(getOutHourTime(emp))}
                        </Tag>
                      )}
                    </td>
                  </tr>
                  {expandedRows.includes(rowId) && (
                    <tr>
                      <td colSpan={6}>{renderDateWiseTable(emp.date_wise)}</td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      );
    }

    return (
      <table className="w-full">
        <thead>
          <tr className="bg-gray-100">
            <th className="p-2 text-left">Employee</th>
            <th className="p-2 text-left">ID</th>
            <th className="p-2 text-left">Status</th>
            <th className="p-2 text-left">Check-ins</th>
            <th className="p-2 text-left">Check-outs</th>
            <th className="p-2 text-left">Work Time</th>
            <th className="p-2 text-left">Break Time</th>
            <th className="p-2 text-left">Extra Time</th>
          </tr>
        </thead>
        <tbody>
          {data.map((emp, index) => (
            <tr key={index} className="border-b border-gray-200 hover:bg-gray-50">
              <td className="p-2">{`${emp.first_name || 'Unknown'} ${emp.last_name || ''}`.trim()}</td>
              <td className="p-2">{emp.personnel_id || 'N/A'}</td>
              <td className="p-2">{getStatusTag(emp)}</td>
              <td className="p-2">{emp.checkin_count || 0}</td>
              <td className="p-2">{emp.checkout_count || 0}</td>
              <td className="p-2">{getWorkTime(emp).toFixed(2)} mins</td>
              <td className="p-2">
                <Tag color={getBreakTime(emp) <= adminThreshold ? 'green' : 'red'}>
                  {getBreakTime(emp)} mins
                </Tag>
              </td>
              <td className="p-2">
                <Tag color={getExtraTime(emp) <= adminThreshold * daysWithData ? 'green' : 'red'}>
                  {getExtraTime(emp)} mins
                </Tag>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <Modal
      title={<h2 className="text-xl font-bold text-gray-800">{title}</h2>}
      open={open}
      onCancel={onClose}
      width={1000}
      footer={[
        <Button key="close" onClick={onClose}>
          Close
        </Button>,
        <Button
          key="export"
          type="primary"
          icon={<DownloadOutlined />}
          onClick={handleExport}
          disabled={data.length === 0}
        >
          Export to Excel
        </Button>,
      ]}
      className="rounded-lg"
    >
      {Array.isArray(data) && data.length > 0 ? (
        <div className="overflow-auto" style={{ maxHeight: '60vh' }}>
          {renderTable()}
        </div>
      ) : (
        <p>No employees found for this category.</p>
      )}
      {modalCategory !== 'outHour' && adminThreshold !== null && daysWithData && (
        <p className="mt-4 text-sm text-gray-600">
          Admin Threshold: {adminThreshold * daysWithData} minutes for{' '}
          {daysWithData} {daysWithData === 1 ? 'day' : 'days'}
        </p>
      )}
    </Modal>
  );
};

export default DetailModal;