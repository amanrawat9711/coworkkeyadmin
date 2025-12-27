import React from 'react';

const ReportTable = ({ data, columns }) => {
  return (
    <div className="overflow-x-auto max-h-[60vh]">
      <table className="min-w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-sm">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className="py-3 px-4 border-b border-gray-200 dark:border-gray-700 font-semibold text-gray-700 dark:text-gray-200 text-left"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-gray-600 dark:text-gray-300">
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-4 px-4 text-center text-gray-500 dark:text-gray-400">
                No data available
              </td>
            </tr>
          ) : (
            data.map((row, index) => (
              <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                {columns.map((col) => (
                  <td key={col.key} className="py-3 px-4 border-b border-gray-200 dark:border-gray-700">
                    {col.render ? (
                      <div dangerouslySetInnerHTML={{ __html: col.render(row) }} />
                    ) : (
                      row[col.key] || 'N/A'
                    )}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default ReportTable;