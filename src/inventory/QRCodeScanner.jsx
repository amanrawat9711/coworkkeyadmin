import React, { useState, useCallback, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { QrReader } from "react-qr-reader";
import { fetchSerialNumber } from "../api";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

const QRCodeScanner = () => {
    const [scannedSerial, setScannedSerial] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isCameraActive, setIsCameraActive] = useState(true);
    const [cameraAvailable, setCameraAvailable] = useState(true);

    useEffect(() => {
        const checkCamera = async () => {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const videoDevices = devices.filter(device => device.kind === "videoinput");
                if (videoDevices.length === 0) {
                    setCameraAvailable(false);
                    setError("No camera found. Please ensure a camera is connected and try again.");
                } else {
                    console.log("Available cameras:", videoDevices);
                }
            } catch (err) {
                console.error("Error checking camera devices:", err);
                setCameraAvailable(false);
                setError("Unable to access camera devices. Please check permissions and try again.");
            }
        };
        checkCamera();
    }, []);

    const constraints = useMemo(() => ({
        facingMode: { ideal: "user" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
    }), []);
    const handleScan = useCallback(
        async (data) => {
            if (data && isCameraActive) {
                const scannedSerialNumber = data.text || data;
                setIsLoading(true);
                setError(null);
                try {
                    const response = await fetchSerialNumber(scannedSerialNumber);
                    console.log("API Response:", response);

                    // Instead of normalizing, just save the body
                    if (response.success) {
                        setScannedSerial(response.body); // store body as-is
                        setIsCameraActive(false);
                    }
                    else {
                        setError("No data found for this serial number.");
                    }
                } catch (err) {
                    console.error("Error fetching serial number:", err);
                    setError(`Failed to fetch data for serial number: ${scannedSerialNumber}`);
                } finally {
                    setIsLoading(false);
                }
            }
        },
        [isCameraActive]
    );

    const renderData = (data) => {
        if (!data || typeof data !== "object") return null;

        return Object.entries(data).map(([key, value]) => {
            if (
                value === null ||
                value === undefined ||
                (Array.isArray(value) && value.length === 0)
            ) {
                return null; // skip null/empty
            }

            if (typeof value === "object" && !Array.isArray(value)) {
                return (
                    <div key={key} className="mb-3">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white capitalize">
                            {key.replace(/_/g, " ")}:
                        </p>
                        <div className="ml-4 border-l border-gray-300 dark:border-gray-600 pl-3">
                            {renderData(value)}
                        </div>
                    </div>
                );
            }

            return (
                <p key={key} className="text-sm text-gray-700 dark:text-gray-200">
                    <span className="font-medium capitalize">{key.replace(/_/g, " ")}:</span>{" "}
                    {String(value)}
                </p>
            );
        });
    };



    const handleError = useCallback((err) => {
        console.error("QR Camera error:", err);
        let errorMessage = "Failed to access camera. Please try again.";
        if (err.name === "NotAllowedError") {
            errorMessage = "Camera access denied. Please grant permissions in your browser settings.";
        } else if (err.name === "NotFoundError") {
            errorMessage = "No camera found. Please ensure a camera is connected.";
        } else if (err.name === "NotReadableError") {
            errorMessage = "Unable to access camera. It may be in use by another application.";
        }
        setError(errorMessage);
        setCameraAvailable(false);
    }, []);

    const handleClear = () => {
        setScannedSerial(null);
        setError(null);
        setIsCameraActive(true);
        setCameraAvailable(true);
    };

    const handleRetry = () => {
        setError(null);
        setIsCameraActive(true);
        setCameraAvailable(true);
    };

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex">
            <Navbar onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className={`flex-1 transition-all duration-300 ease-in-out ${sidebarCollapsed ? "pl-16" : "pl-56"} pt-16`}
            >
                <div className="max-w-2xl mx-auto px-4 py-6">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center">
                                <svg
                                    className="w-5 h-5 mr-2 text-indigo-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M12 4v16m8-8H4"
                                    ></path>
                                </svg>
                                QR Code Scanner
                            </h2>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Scan a QR code to view serial number details.
                            </p>
                        </div>
                        <div className="p-6">
                            {isLoading ? (
                                <div className="flex justify-center items-center">
                                    <svg
                                        className="animate-spin h-6 w-6 text-indigo-600"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                    >
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        ></circle>
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                    </svg>
                                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-200">
                                        Fetching data...
                                    </span>
                                </div>
                            ) : error || !cameraAvailable ? (
                                <div className="text-center">
                                    <p className="text-sm text-red-500 dark:text-red-400 mb-4">
                                        {error}
                                    </p>
                                    <button
                                        onClick={handleRetry}
                                        className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : (
                                <>
                                    {isCameraActive && (
                                        <div className="mb-6">
                                            <div className="relative w-full max-w-md mx-auto rounded-lg overflow-hidden border border-gray-300 dark:border-gray-600">
                                                <QrReader
                                                    onResult={(result, error) => {
                                                        if (result) handleScan(result);
                                                        if (error) {
                                                            // Only handle critical camera errors
                                                            if (
                                                                error.name === "NotAllowedError" ||
                                                                error.name === "NotFoundError" ||
                                                                error.name === "NotReadableError"
                                                            ) {
                                                                handleError(error);
                                                            }
                                                        }
                                                    }}
                                                    constraints={constraints}
                                                    scanDelay={500}
                                                    className="w-full h-64"
                                                    videoStyle={{
                                                        objectFit: "cover",
                                                        width: "100%",
                                                        height: "100%",
                                                    }}
                                                    videoId="qr-video"
                                                />
                                                <div
                                                    className="absolute inset-0 border-4 border-indigo-600 rounded-lg pointer-events-none"
                                                    style={{
                                                        borderWidth: "4px",
                                                        borderColor: "#4f46e5",
                                                        opacity: 0.3,
                                                    }}
                                                ></div>
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 text-center mt-2">
                                                Align the QR code within the frame to scan.
                                            </p>
                                        </div>
                                    )}
                                    {scannedSerial && (
                                        <div className="mt-6">
                                            <div className="flex justify-between items-center mb-4">
                                                <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                                                    Scanned Serial Number Details
                                                </h3>
                                                <button
                                                    onClick={handleClear}
                                                    className="px-3 py-1 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-200 text-sm font-medium rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                            <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg border border-gray-200 dark:border-gray-600">
                                                {renderData(scannedSerial)}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default QRCodeScanner;