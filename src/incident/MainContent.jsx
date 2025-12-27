import React from 'react';
import { motion } from 'framer-motion';

const MainContent = ({ children }) => {
  return (
    <motion.main
      className="w-full max-w-full min-h-full overflow-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className="w-full max-w-full p-4 sm:p-6 lg:p-8 bg-white dark:bg-gray-800 rounded-lg shadow-md">
        {children}
      </div>
    </motion.main>
  );
};

export default MainContent;