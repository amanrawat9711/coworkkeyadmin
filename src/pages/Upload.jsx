import { useState, useEffect } from 'react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import CSVUpload from '../components/upload/CSVUpload';

export default function Upload() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Handle sidebar toggle for both desktop and mobile
  const handleSidebarToggle = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  // Detect mobile view
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024); // lg breakpoint in Tailwind
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="min-h-screen bg-teal-50">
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
      
      <main className={`${isMobile ? 'ml-0' : sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'} pt-24 p-4 sm:p-6 md:p-20 transition-all duration-300`}>
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Upload CSV</h1>
          <p className="mt-2 text-sm sm:text-base text-gray-700">Upload employee attendance data in CSV format</p>
        </div>

        {/* Sample CSV Download */}
        <div className="mb-6 p-4 sm:p-6 bg-white rounded-lg shadow-md border border-teal-100">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-2">Need a sample?</h2>
          <p className="text-sm sm:text-base text-gray-600 mb-4">
            Download a sample CSV file to understand the correct format.
          </p>
          <a 
            href="/sample.csv" 
            download 
            className="inline-flex items-center bg-teal-600 hover:bg-teal-700 text-white text-sm sm:text-base px-4 py-2 rounded-lg transition-colors duration-200"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download Sample CSV
          </a>
        </div>

        <CSVUpload />
      </main>
    </div>
  );
}