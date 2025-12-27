import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';
import { uploadCsv } from '../../api';

export default function CSVUpload() {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadHistory, setUploadHistory] = useState([]);
  const fileInputRef = useRef(null);

  // Load history from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('uploadHistory');
    if (saved) {
      setUploadHistory(JSON.parse(saved));
    }
  }, []);

  // Save to localStorage when history changes
  useEffect(() => {
    localStorage.setItem('uploadHistory', JSON.stringify(uploadHistory));
  }, [uploadHistory]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!['text/csv', 'text/plain'].includes(selectedFile.type)) {
        Swal.fire({
          icon: 'error',
          title: 'Invalid File Type',
          text: 'Please select a .csv or .txt file.',
          confirmButtonColor: '#e3342f',
        });
        return;
      }
      if (selectedFile.size > 20 * 1024 * 1024) {
        Swal.fire({
          icon: 'error',
          title: 'File Too Large',
          text: 'File size must not exceed 10MB.',
          confirmButtonColor: '#e3342f',
        });
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileChange({ target: { files: [droppedFile] } });
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleUpload = async () => {
    if (!file) {
      Swal.fire({
        icon: 'warning',
        title: 'No File Selected',
        text: 'Please select a CSV file to upload.',
        confirmButtonColor: '#e3342f',
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadResult(null);

    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return prev;
        }
        return Math.min(prev + 10, 90);
      });
    }, 200);

    try {
      const res = await uploadCsv(file);
      clearInterval(interval);
      setUploadProgress(100);
      setIsUploading(false);
      setUploadResult(res.body);

      // Add to history
      const uploadDateTime = new Date().toLocaleString();
      setUploadHistory((prev) => [
        ...prev,
        {
          date: uploadDateTime,
          fileName: file.name,
          newRecords: res.body.new_records,
          duplicateRecords: res.body.existing_records,
          failedRecords: res.body.failed_records_count,
          total: res.body.total_processed,
        },
      ]);

      Swal.fire({
        icon: 'success',
        title: 'Upload Complete!',
        html: `
          <p>${res.body.message}</p>
          <p><strong>New Records:</strong> ${res.body.new_records}</p>
          <p><strong>Duplicate Records:</strong> ${res.body.existing_records}</p>
          <p><strong>Failed Records:</strong> ${res.body.failed_records_count}</p>
          <p><strong>Total Processed:</strong> ${res.body.total_processed}</p>
        `,
        confirmButtonColor: '#3085d6',
      });

      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      clearInterval(interval);
      setIsUploading(false);
      setUploadProgress(0);

      let errorMessage = 'Something went wrong. Please try again.';
      if (err.message.includes('422')) {
        errorMessage = 'Invalid CSV file format or data. Please check the file and try again.';
      } else if (err.message.includes('401')) {
        errorMessage = 'Unauthorized. Please log in and try again.';
      }

      Swal.fire({
        icon: 'error',
        title: 'Upload Failed',
        text: errorMessage,
        confirmButtonColor: '#e3342f',
      });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-4 rounded-lg shadow-md max-w-2xl mx-auto"
    >
      <h2 className="text-lg font-semibold text-gray-800 mb-3">Upload CSV File</h2>

      <div
        className="border-2 border-dashed border-gray-300 rounded-md p-4 text-center mb-3"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        style={{ backgroundColor: file ? '#f0f9ff' : '#fff' }}
      >
        <p className="text-xs text-gray-500 mb-1">Drag and drop your CSV or TXT file here, or</p>
        <label className="cursor-pointer bg-teal-600 text-white px-2 py-1 rounded text-xs hover:bg-teal-700 transition-colors">
          Browse Files
          <input
            type="file"
            className="hidden"
            accept=".csv,.txt"
            onChange={handleFileChange}
            ref={fileInputRef}
          />
        </label>
        {file && (
          <p className="mt-1 text-xs text-gray-700">
            Selected file: <span className="font-medium">{file.name}</span>
          </p>
        )}
      </div>

      {isUploading && (
        <div className="mb-3">
          <div className="h-1 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
          <p className="text-right text-xs text-gray-500 mt-0.5">{uploadProgress}% uploaded</p>
        </div>
      )}

      <button
        onClick={handleUpload}
        disabled={!file || isUploading}
        className={`w-full py-1 px-2 rounded text-xs ${
          !file || isUploading
            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            : 'bg-teal-600 text-white hover:bg-teal-700'
        }`}
      >
        {isUploading ? 'Uploading...' : 'Upload CSV'}
      </button>

      {/* Upload History Table */}
      {uploadHistory.length > 0 && (
        <div className="mt-4">
          <h3 className="text-base font-semibold text-gray-800 mb-2">Upload History</h3>
          <div className="overflow-x-auto rounded-md shadow">
            <table className="min-w-full bg-white text-xs text-left text-gray-700">
              <thead className="bg-gray-100 text-xs font-semibold uppercase text-gray-500">
                <tr>
                  <th className="px-2 py-1">Date & Time</th>
                  <th className="px-2 py-1">File Name</th>
                  <th className="px-2 py-1">New</th>
                  <th className="px-2 py-1">Duplicates</th>
                  <th className="px-2 py-1">Failed</th>
                  <th className="px-2 py-1">Total</th>
                </tr>
              </thead>
              <tbody>
                {uploadHistory.map((entry, index) => (
                  <tr key={index} className="border-t">
                    <td className="px-2 py-1">{entry.date}</td>
                    <td className="px-2 py-1">{entry.fileName}</td>
                    <td className="px-2 py-1">{entry.newRecords}</td>
                    <td className="px-2 py-1">{entry.duplicateRecords}</td>
                    <td className="px-2 py-1">{entry.failedRecords}</td>
                    <td className="px-2 py-1">{entry.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}