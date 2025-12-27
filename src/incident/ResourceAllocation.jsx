import React from 'react';
import { motion } from 'framer-motion';

const ResourceAllocation = ({ resources, isLoading }) => {
  return (
    <motion.div
      className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.5 }}
    >
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Resource Allocation</h3>
      
      {isLoading ? (
        <div className="animate-pulse h-48 bg-gray-200 dark:bg-gray-700 rounded"></div>
      ) : resources.length === 0 || resources.every(r => r.incidents === 0) ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
          No resource allocation data available
        </div>
      ) : (
        <div className="space-y-4">
          {resources.map((resource, index) => (
            <div key={index}>
              <div className="flex justify-between text-sm text-gray-600 dark:text-gray-300 mb-1">
                <span>{resource.name}</span>
                <span>{resource.allocated}% allocated</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
                <motion.div
                  className="bg-gradient-to-r from-blue-500 to-purple-600 h-2.5 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${resource.allocated}%` }}
                  transition={{ duration: 1, delay: index * 0.2 }}
                />
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Handling {resource.incidents} active incidents
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default ResourceAllocation;