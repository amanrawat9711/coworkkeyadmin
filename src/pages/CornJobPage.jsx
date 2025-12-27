import React, { useEffect, useState } from "react";
import { getSchedule, updateSchedule } from "../api"; // import api calls
import Sidebar from "../components/common/Sidebar";
import Navbar from "../components/common/Navbar";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const CronJobPage = () => {
  const [cronTime, setCronTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [scheduleData, setScheduleData] = useState(null); // store full response

  // Fetch schedule on load
  useEffect(() => {
    fetchSchedule();
  }, []);

  const fetchSchedule = async () => {
    try {
      setLoading(true);
      const res = await getSchedule();
      console.log("API response:", res);

      setScheduleData(res); // keep full response for report

      if (res?.body?.cron_time) {
        setCronTime(res.body.cron_time);
      }
    } catch (err) {
      toast.error("❌ Failed to fetch schedule");
    } finally {
      setLoading(false);
    }
  };

  // Update schedule
  const handleUpdate = async () => {
    setErrors({});
    if (!cronTime) {
      setErrors({ cron_time: ["The cron time field is required."] });
      return;
    }

    try {
      setLoading(true);
      const res = await updateSchedule({ cron_time: cronTime });
      console.log("Update response:", res);

      if (res?.message) {
        toast.success(`✅ ${res.message}`);
        fetchSchedule();
      } else {
        toast.success("✅ Schedule updated successfully!");
      }
    } catch (err) {
      if (err?.response?.data?.errors) {
        setErrors(err.response.data.errors);
        toast.error("⚠️ Please fix validation errors.");
      } else {
        toast.error("❌ Failed to update schedule");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Sidebar */}
      <Sidebar />

      <div className="flex-1 flex flex-col">
        {/* Navbar */}
        <Navbar />

        {/* Main Content */}
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md border">
            <h1 className="text-2xl font-bold mb-6 text-center text-teal-700">
              Cron Job Schedule
            </h1>

            {/* Cron Time Input */}
            <div className="mb-6">
              <label className="block text-gray-700 font-medium mb-2">
                Set Cron Time
              </label>
              <input
                type="time"
                value={cronTime}
                onChange={(e) => setCronTime(e.target.value)}
                className="w-full border border-gray-300 rounded-xl p-3 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
              {errors.cron_time && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.cron_time[0]}
                </p>
              )}
            </div>

            {/* Update Button */}
            <button
              onClick={handleUpdate}
              disabled={loading}
              className={`w-full px-6 py-3 rounded-xl shadow text-white font-semibold transition-all ${
                loading
                  ? "bg-teal-400 cursor-not-allowed"
                  : "bg-teal-600 hover:bg-teal-700"
              }`}
            >
              {loading ? "⏳ Updating..." : "Update Schedule"}
            </button>

            {/* Divider */}
            <hr className="my-8 border-gray-200" />

            {/* Report Section */}
            {scheduleData && (
              <div className="text-left bg-gray-50 border rounded-xl p-4">
                <h2 className="font-semibold text-lg mb-3 text-gray-700">
                  📊 Schedule Report
                </h2>
                <p className="mb-1">
                  <span className="font-medium">Status:</span>{" "}
                  {scheduleData.status ?? "-"}
                </p>
                <p className="mb-1">
                  <span className="font-medium">Success:</span>{" "}
                  {scheduleData.success ? "✅ Yes" : "❌ No"}
                </p>
                <p>
                  <span className="font-medium">Cron Time:</span>{" "}
                  {scheduleData.body?.cron_time || "-"}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CronJobPage;
