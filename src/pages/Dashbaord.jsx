import { useState, useEffect, useCallback } from "react";
import { getDashboard, trackLeadStatus } from "../api";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

// ---------- SMALL HELPERS ----------
const formatCurrency = (amount) => {
  if (amount == null) return "₹0";
  if (typeof amount === "number") return `₹${amount.toLocaleString("en-IN")}`;
  return amount;
};

const calculatePercentages = (data) => {
  if (!data) return { percentages: {}, total: 0 };

  const total = Object.values(data).reduce((sum, value) => {
    if (typeof value === "object" || Array.isArray(value)) return sum;
    const num =
      typeof value === "string"
        ? parseFloat(value.replace(/[^0-9.-]+/g, "")) || 0
        : value;
    return sum + (Number.isFinite(num) ? num : 0);
  }, 0);

  const percentages = {};
  Object.entries(data).forEach(([key, value]) => {
    if (typeof value === "object" || Array.isArray(value)) return;
    const num =
      typeof value === "string"
        ? parseFloat(value.replace(/[^0-9.-]+/g, "")) || 0
        : value;
    percentages[key] =
      total > 0 && Number.isFinite(num) ? Math.round((num / total) * 100) : 0;
  });

  return { percentages, total };
};

// ---------- LEAD TRACKING MODAL COMPONENT ----------
// Update the LeadTrackingModal component with these changes:

// ---------- LEAD TRACKING MODAL COMPONENT ----------
// Update the LeadTrackingModal component with these changes:

const LeadTrackingModal = ({ isOpen, onClose, leadData }) => {
  const [isSmall, setIsSmall] = useState(false);

  useEffect(() => {
    const onResize = () => setIsSmall(window.innerWidth < 640);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Lock background scroll when modal open
  useEffect(() => {
    if (!isOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [isOpen]);

  // Close on ESC
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !leadData) return null;

  const { details, ...leadInfo } = leadData || {};

  const getStatusColor = (status) => {
    if (!status) return "bg-slate-100 text-slate-800 border-slate-200";

    const s = status.toString().toLowerCase();
    if (s.includes("completed") || s.includes("sent") || s === "true") {
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
    if (s.includes("rejected")) {
      return "bg-rose-50 text-rose-700 border-rose-200";
    }
    if (s.includes("pending") || s.includes("progress") || s.includes("await")) {
      return "bg-amber-50 text-amber-700 border-amber-200";
    }
    return "bg-slate-50 text-slate-700 border-slate-200";
  };

  const isCompleted = (val) => {
    if (val === true) return true;
    if (val == null) return false;
    const s = val.toString().toLowerCase();
    return s === "true" || s.includes("completed") || s.includes("sent");
  };

  const StatusDot = ({ sent }) => (
    <span
      className={`inline-flex h-2.5 w-2.5 rounded-full ${
        sent ? "bg-emerald-500" : "bg-amber-400"
      }`}
    />
  );


  // ✅ FIX 2: If status is "Sent" it should NOT show "In progress"
// Replace ONLY this part inside StepCard:


const StepCard = ({ title, subtitle, status, description, team, completed, icon }) => {
  const sent =
    isCompleted(completed) ||
    (status && status.toString().toLowerCase().includes("sent")) ||
    (status && status.toString().toLowerCase().includes("completed"));

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="p-3 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
              {icon}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-slate-900 truncate">
                  {title}
                </h4>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <StatusDot sent={sent} />
                  {sent ? "Completed" : "In progress"}
                </span>
              </div>
              {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
            </div>
          </div>

          <span
            className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(status)}`}
            title={status || ""}
          >
            {status || "N/A"}
          </span>
        </div>

        {description ? (
          <p className="text-xs sm:text-sm text-slate-600 mt-3 leading-relaxed">
            {description}
          </p>
        ) : null}

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-slate-500">
          <span>Team: {team || "N/A"}</span>
        </div>
      </div>
    </div>
  );
};


// -------- FLOW HELPERS (MUST be outside StepCard) --------
const isSentLike = (v) => {
  if (v === true) return true;
  if (v == null) return false;
  const s = v.toString().toLowerCase();
  return s.includes("sent") || s.includes("completed") || s === "true";
};

const isRejectedLike = (v) => v?.toString().toLowerCase().includes("rejected");
const isAcceptedLike = (v) => {
  const s = v?.toString().toLowerCase() || "";
  return s.includes("accepted") || s.includes("approved");
};

// Proposal status
const proposalStatus =
  details?.lead_status?.current ||
  details?.lead_status?.status ||
  details?.proposal?.status ||
  details?.application?.status ||
  "N/A";

const isProposalRejected = isRejectedLike(proposalStatus);
const isProposalAccepted = isAcceptedLike(proposalStatus);

// downstream steps (only after accepted)
const agreementDone =
  isSentLike(details?.agreement?.completed) ||
  isSentLike(details?.agreement?.status) ||
  isSentLike(details?.agreement?.current);

const applicationDone =
  isSentLike(details?.application?.completed) ||
  isSentLike(details?.application?.status);

const invoiceDone =
  isSentLike(details?.invoice?.completed) ||
  isSentLike(details?.invoice?.status) ||
  isSentLike(details?.invoice?.current);

// -------- ICONS / DOTS --------
const Tick = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
  </svg>
);

const Cross = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const StepDot = ({ state }) => {
  const base =
    "h-7 w-7 rounded-full border-2 border-white shadow-md flex items-center justify-center";
  if (state === "done")
    return (
      <div className={`${base} bg-emerald-500 text-white`}>
        <Tick className="w-4 h-4" />
      </div>
    );
  if (state === "fail")
    return (
      <div className={`${base} bg-rose-500 text-white`}>
        <Cross className="w-4 h-4" />
      </div>
    );
  return (
    <div className={`${base} bg-amber-500 text-white`}>
      <span className="text-[10px] font-bold">…</span>
    </div>
  );
};

const StepLabel = ({ text, state }) => (
  <span
    className={`text-[11px] font-medium ${
      state === "done"
        ? "text-emerald-700"
        : state === "fail"
        ? "text-rose-700"
        : "text-slate-600"
    }`}
  >
    {text}
  </span>
);

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm px-2 sm:px-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        // close when clicking outside panel
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {/* Panel: uses dynamic viewport height for mobile browsers */}
      <div
        className="
          w-full
          max-w-[980px]
          rounded-2xl
          bg-white
          shadow-2xl
          overflow-hidden
          flex flex-col
          border border-slate-200
        "
        style={{
          // Avoid hidden header/footer on mobile browser UI changes:
          height: "min(92dvh, 860px)",
        }}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-orange-500 to-amber-500">
          <div className="px-4 sm:px-6 py-4 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-semibold truncate">
                  {`Lead Tracking #${leadInfo?.lead_id ?? "N/A"}`}
                </h2>
                <p className="text-[11px] sm:text-xs text-orange-100 mt-1">
                  Real-time status tracking
                </p>
              </div>

              <button
                onClick={onClose}
                className="shrink-0 inline-flex items-center justify-center h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 transition focus:outline-none focus:ring-2 focus:ring-white/60"
                aria-label="Close modal"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Quick header chips (optional, looks nice on desktop) */}
            <div className="mt-3 flex flex-wrap gap-2">
              {leadInfo?.current_stage ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
                  Stage: <b className="font-semibold">{leadInfo.current_stage}</b>
                </span>
              ) : null}
              {leadInfo?.responsible_team ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px]">
                  Team: <b className="font-semibold">{leadInfo.responsible_team}</b>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 sm:px-6 py-4 sm:py-6 space-y-5">
            {/* Sales to Proposal Status Bar */}
            {/* ✅ REPLACE YOUR WHOLE "Sales to Proposal Status Bar" UI WITH THIS */}
<div className="bg-slate-50 rounded-xl border border-slate-200 p-3 sm:p-4">
  {/* CASE 1: Proposal Rejected → show ONLY rejected */}
  {isProposalRejected ? (
    <div className="flex items-center justify-center gap-3">
      <div className="h-9 w-9 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md border-2 border-white">
        <Cross className="w-5 h-5" />
      </div>
      <div className="text-center">
        <div className="text-sm font-semibold text-rose-700">Proposal Rejected</div>
        <div className="text-[11px] text-slate-500">Lead stopped at proposal stage</div>
      </div>
    </div>
  ) : (
    <>
      {/* CASE 2: Proposal Accepted or Pending → show the full chain */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs sm:text-sm font-medium text-slate-700">Sales</span>
        <span className="text-xs sm:text-sm font-medium text-slate-700">
          {isProposalAccepted ? "Invoice" : "Proposal"}
        </span>
      </div>

      <div className="relative">
        {/* base line */}
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-300 -translate-y-1/2" />

        {/* Steps */}
        <div className="relative grid grid-cols-5 items-center">
          {/* Sales always done */}
          <div className="flex flex-col items-center gap-1">
            <StepDot state="done" />
            <StepLabel text="Sales" state="done" />
          </div>

          {/* Proposal */}
          <div className="flex flex-col items-center gap-1">
            <StepDot state={isProposalAccepted ? "done" : "pending"} />
            <StepLabel text="Proposal" state={isProposalAccepted ? "done" : "pending"} />
          </div>

          {/* Agreement: show result ONLY if proposal accepted, else pending */}
          <div className="flex flex-col items-center gap-1">
            <StepDot
              state={
                !isProposalAccepted ? "pending" : agreementDone ? "done" : "fail"
              }
            />
            <StepLabel
              text="Agreement"
              state={!isProposalAccepted ? "pending" : agreementDone ? "done" : "fail"}
            />
          </div>

          {/* Application */}
          <div className="flex flex-col items-center gap-1">
            <StepDot
              state={
                !isProposalAccepted ? "pending" : applicationDone ? "done" : "fail"
              }
            />
            <StepLabel
              text="Application"
              state={!isProposalAccepted ? "pending" : applicationDone ? "done" : "fail"}
            />
          </div>

          {/* Invoice */}
          <div className="flex flex-col items-center gap-1">
            <StepDot
              state={!isProposalAccepted ? "pending" : invoiceDone ? "done" : "fail"}
            />
            <StepLabel
              text="Invoice"
              state={!isProposalAccepted ? "pending" : invoiceDone ? "done" : "fail"}
            />
          </div>
        </div>
      </div>

      {/* Bottom status pill */}
      <div className="mt-4 flex justify-center">
        {isProposalAccepted ? (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Tick className="w-3.5 h-3.5" />
            Proposal Accepted
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Proposal {proposalStatus}
          </span>
        )}
      </div>
    </>
  )}
</div>


            {/* Lead Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 font-medium">Customer</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                  {leadInfo?.customer_name || "N/A"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 font-medium">Contact Person</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                  {leadInfo?.contact_person || "N/A"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 font-medium">Current Stage</p>
                <p className="mt-1 text-sm font-semibold text-orange-700 truncate">
                  {leadInfo?.current_stage || "N/A"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 font-medium">Responsible Team</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                  {leadInfo?.responsible_team || "N/A"}
                </p>
              </div>
            </div>

            {/* Email */}
            {leadInfo?.contact_email ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500 font-medium">Contact Email</p>
                <p className="mt-1 text-sm font-semibold text-slate-900 break-all">
                  {leadInfo.contact_email}
                </p>
              </div>
            ) : null}

            {/* Message */}
            {leadInfo?.message ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
                <div className="flex items-start gap-2">
                  <svg
                    className="w-4 h-4 text-blue-600 mt-0.5 shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                      clipRule="evenodd"
                    />
                  </svg>

                  <div
                    className="text-xs sm:text-sm text-blue-900 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: leadInfo.message }}
                  />
                </div>
              </div>
            ) : null}

            {/* Process Status */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                  Process Status
                </h3>
                <span className="text-[11px] text-slate-500">
                  {isSmall ? "Scroll for more" : "Live updates"}
                </span>
              </div>

              {details ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {details.lead_status ? (
                    <StepCard
                      title="Lead Status"
                      subtitle="Initial lead qualification"
                      status={details.lead_status.current}
                      description={details.lead_status.description}
                      team={details.lead_status.team}
                      completed={details.lead_status.completed}
                      icon={
                        <svg
                          className="w-4 h-4 text-orange-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                        </svg>
                      }
                    />
                  ) : null}

                  {details.application ? (
                    <StepCard
                      title="Application"
                      subtitle="Document processing"
                      status={details.application.status}
                      description={details.application.description}
                      team={details.application.team}
                      completed={details.application.completed}
                      icon={
                        <svg
                          className="w-4 h-4 text-blue-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                      }
                    />
                  ) : null}

                  {details.agreement ? (
                    <StepCard
                      title="Agreement"
                      subtitle="Legal documentation"
                      status={details.agreement.current || details.agreement.status}
                      description={details.agreement.description}
                      team={details.agreement.team}
                      completed={details.agreement.completed}
                      icon={
                        <svg
                          className="w-4 h-4 text-purple-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      }
                    />
                  ) : null}

                  {details.invoice ? (
                    <StepCard
                      title="Invoice"
                      subtitle="Financial processing"
                      status={details.invoice.current || details.invoice.status}
                      description={details.invoice.description}
                      team={details.invoice.team}
                      completed={details.invoice.completed}
                      icon={
                        <svg
                          className="w-4 h-4 text-emerald-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                          />
                        </svg>
                      }
                    />
                  ) : null}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <p className="text-xs sm:text-sm text-slate-600">
                    No detailed status information available.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 z-10 border-t border-slate-200 bg-white/90 backdrop-blur">
          <div className="px-4 sm:px-6 py-3 flex items-center justify-end gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
// ---------- 3D-ISH PIE CHART COMPONENT ----------
const PieChart = ({ data, colors, size = 140, title = "" }) => {
  if (!data) return null;

  const { percentages, total } = calculatePercentages(data);
  const radius = size / 3;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercentage = 0;
  const segments = Object.entries(percentages)
    .map(([key, percentage], index) => {
      if (percentage === 0) return null;
      const strokeLength = (percentage / 100) * circumference;
      const strokeDasharray = `${strokeLength} ${circumference}`;
      const rotation = cumulativePercentage * 3.6; // each 1% = 3.6deg
      cumulativePercentage += percentage;

      return (
        <circle
          key={key}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={colors[index % colors.length]}
          strokeWidth={radius}
          strokeDasharray={strokeDasharray}
          strokeDashoffset="0"
          transform={`rotate(${rotation - 90} ${size / 2} ${size / 2})`}
          className="transition-all duration-500 hover:opacity-90"
        />
      );
    })
    .filter(Boolean);

  return (
    <div className="flex flex-col items-center">
      {title && (
        <h4 className="text-sm font-medium text-slate-700 mb-2">{title}</h4>
      )}
      <div
        className="relative"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          className="drop-shadow-xl transition-transform duration-300 hover:scale-105"
        >
          <defs>
            <filter id="pieShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow
                dx="0"
                dy="4"
                stdDeviation="4"
                floodColor="rgba(15,23,42,0.25)"
              />
            </filter>
          </defs>

          <g filter="url(#pieShadow)">{segments}</g>

          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius / 1.7}
            fill="#f8fafc"
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <div className="text-lg font-bold text-orange-700">
              {Number.isFinite(total) ? total : 0}
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400">
              Total
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------- DASHBOARD COMPONENT ----------
const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  const [leadId, setLeadId] = useState("");
  const [trackingLead, setTrackingLead] = useState(null);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [isTrackingLoading, setIsTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await getDashboard();
        console.log("Dashboard response:", response);

        if (response.success) {
          const data =
            response.body?.data || response.data || response.body;
          console.log("Dashboard data:", data);
          setDashboardData(data);
        } else {
          setError(response.message || "Failed to fetch dashboard data");
        }
      } catch (err) {
        console.error("Fetch error:", err);
        setError("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const handleTrackLead = async (e) => {
    e.preventDefault();
    if (!leadId.trim()) return;

    setIsTrackingLoading(true);
    setTrackingError("");
    setTrackingLead(null);
    
    try {
      const response = await trackLeadStatus({ lead_id: leadId });
      console.log("Lead tracking response:", response);
      
      if (response.success) {
        const leadData = response.data || response.body?.data || response.body;
        
        if (leadData) {
          setTrackingLead(leadData);
          setIsTrackingModalOpen(true);
          setLeadId("");
        } else {
          setTrackingError("No lead data found in response");
        }
      } else {
        setTrackingError(response.message || "Failed to track lead status");
      }
    } catch (err) {
      console.error("Tracking error:", err);
      setTrackingError("Failed to load lead status. Please try again.");
    } finally {
      setIsTrackingLoading(false);
    }
  };

  const leadColors = ["#fb923c", "#f97316", "#facc15", "#22c55e"];
  const employeeColors = ["#0ea5e9", "#ef476f", "#0f172a", "#22c55e"];
  const bookingColors = ["#facc15", "#ef476f", "#0ea5e9", "#22c55e"];
  const roomColors = ["#22c55e", "#ef476f", "#0ea5e9", "#facc15"];

  const handleSidebarToggle = useCallback(() => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  }, [isMobile, isMobileSidebarOpen, sidebarCollapsed]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-amber-50/40 to-slate-50 flex">
        <Sidebar />
        <div className="flex-1 ml-0 md:ml-64">
          <Navbar />
          <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-500" />
              <p className="mt-4 text-slate-600 text-sm">
                Loading dashboard...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-amber-50/40 to-slate-50 flex">
        <Sidebar />
        <div className="flex-1 ml-0 md:ml-64">
          <Navbar />
          <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
            <div className="text-center p-6 bg-red-50 border border-red-200 rounded-xl shadow-sm">
              <p className="text-red-600 text-sm">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 px-4 py-2 bg-orange-600 text-white rounded-full text-sm hover:bg-orange-700"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-amber-50/40 to-slate-50 flex">
        <Sidebar />
        <div className="flex-1 ml-0 md:ml-64">
          <Navbar />
          <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
            <div className="text-center p-6 bg-yellow-50 border border-yellow-200 rounded-xl shadow-sm">
              <p className="text-yellow-700 text-sm">
                No dashboard data available
              </p>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 px-4 py-2 bg-orange-600 text-white rounded-full text-sm hover:bg-orange-700"
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-amber-50/40 to-slate-50">
      <LeadTrackingModal
        isOpen={isTrackingModalOpen}
        onClose={() => setIsTrackingModalOpen(false)}
        leadData={trackingLead}
      />

      <div className="flex">
        <Sidebar
          collapsed={isMobile ? !isMobileSidebarOpen : sidebarCollapsed}
          onToggle={handleSidebarToggle}
          isMobileSidebarOpen={isMobileSidebarOpen}
          onMobileSidebarOpen={setIsMobileSidebarOpen}
        />

        <div
          className="flex-1 flex flex-col overflow-hidden transition-all duration-300"
          style={{
            marginLeft: isMobile ? "0" : sidebarCollapsed ? "4rem" : "16rem",
          }}
        >
          <Navbar
            onSidebarToggle={handleSidebarToggle}
            showHamburger={isMobile || !sidebarCollapsed}
          />
          
          <main className="p-4 md:p-6 pt-10 md:pt-20">
            <div className="max-w-7xl mx-auto space-y-6">
              {/* HEADER WITH LEAD TRACKING */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-[10px] font-medium text-orange-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse" />
                    Workspace Analytics
                  </div>
                  <h1 className="mt-2 text-2xl md:text-3xl font-semibold text-slate-900">
                    Dashboard Overview
                  </h1>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Real-time snapshot of leads, bookings, rooms & employees.
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Last updated: {dashboardData?.last_updated || "N/A"}
                  </p>
                </div>

                {/* Lead Tracking Input */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <div className="w-full sm:w-auto">
                    

<form onSubmit={handleTrackLead} className="relative w-full">
  <div className="flex flex-row items-center gap-2 w-full">
    {/* Track button (LEFT) — smaller width on mobile, pushed a bit to the right */}
    <button
      type="submit"
      disabled={isTrackingLoading || !leadId.trim()}
      className="
        ml-auto
        w-32 sm:w-auto
        px-3 sm:px-4
        py-2
        bg-gradient-to-r from-orange-500 to-amber-500
        text-white text-sm font-medium
        rounded-lg
        hover:from-orange-600 hover:to-amber-600
        disabled:opacity-50 disabled:cursor-not-allowed
        transition-all duration-300
        flex items-center justify-center gap-2
      "
    >
      {isTrackingLoading ? (
        <>
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          Tracking...
        </>
      ) : (
        <>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          Track Lead
        </>
      )}
    </button>

    {/* Input (RIGHT) — takes remaining space on mobile */}
    <input
      type="text"
      value={leadId}
      onChange={(e) => setLeadId(e.target.value)}
      placeholder="Enter Lead ID (e.g., 3)"
      className="
        flex-1 min-w-0
        sm:w-48 sm:flex-none
        px-4 py-2
        text-sm
        border border-slate-300
        rounded-lg
        focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent
        transition-all
      "
      disabled={isTrackingLoading}
    />
  </div>

  {trackingError && (
    <p className="text-red-500 text-xs mt-1 animate-fadeIn">{trackingError}</p>
  )}
</form>

                  </div>

                  <div className="hidden sm:flex flex-col items-end text-[11px] text-slate-500">
                    <span>System Status</span>
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      Live
                    </span>
                  </div>
                </div>
              </div>

              {/* REST OF YOUR DASHBOARD CODE REMAINS THE SAME FROM HERE */}
              {/* TOP SUMMARY CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {dashboardData?.leads && (
                  <div className="rounded-xl border border-orange-100 bg-white/90 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        Total Leads
                      </p>
                      <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] text-orange-700">
                        Leads
                      </span>
                    </div>
                    <p className="text-2xl font-semibold text-slate-900">
                      {dashboardData.leads.total_leads || 0}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      New today:{" "}
                      <span className="font-semibold text-emerald-600">
                        {dashboardData.leads.new_leads_today || 0}
                      </span>
                    </p>
                  </div>
                )}

                {dashboardData?.bookings && (
                  <div className="rounded-xl border border-emerald-100 bg-white/90 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        Bookings
                      </p>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700">
                        Today
                      </span>
                    </div>
                    <p className="text-2xl font-semibold text-slate-900">
                      {dashboardData.bookings.total_bookings || 0}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Pending:{" "}
                      <span className="font-semibold text-amber-600">
                        {dashboardData.bookings.pending_bookings || 0}
                      </span>
                    </p>
                  </div>
                )}

                {dashboardData?.conference_rooms && (
                  <div className="rounded-xl border border-purple-100 bg-white/90 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        Active Rooms
                      </p>
                      <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] text-purple-700">
                        Rooms
                      </span>
                    </div>
                    <p className="text-2xl font-semibold text-slate-900">
                      {dashboardData.conference_rooms.active_rooms || 0}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Total:{" "}
                      <span className="font-semibold text-slate-800">
                        {dashboardData.conference_rooms.total_rooms || 0}
                      </span>
                    </p>
                  </div>
                )}

                {dashboardData?.employees && (
                  <div className="rounded-xl border border-sky-100 bg-white/90 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        Employees
                      </p>
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] text-sky-700">
                        Team
                      </span>
                    </div>
                    <p className="text-2xl font-semibold text-slate-900">
                      {dashboardData.employees.total_employees || 0}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Departments:{" "}
                      <span className="font-semibold text-slate-800">
                        {dashboardData.employees.department_wise
                          ? dashboardData.employees.department_wise.length
                          : 0}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              {/* MAIN CARDS GRID (STATS) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Leads Card */}
                {dashboardData?.leads && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-orange-500">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Leads Overview
                      </h3>
                      <div className="p-2 bg-orange-50 rounded-lg">
                        <svg
                          className="w-4 h-4 text-orange-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                          />
                        </svg>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {Object.entries(dashboardData.leads).map(
                        ([key, value]) => (
                          <div
                            key={key}
                            className="flex justify-between items-center py-0.5"
                          >
                            <span className="text-slate-600 capitalize">
                              {key.replace(/_/g, " ")}
                            </span>
                            <span className="font-semibold text-orange-700">
                              {typeof value === "number"
                                ? value.toLocaleString()
                                : value}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

                {/* Employees Card */}
                {dashboardData?.employees && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-sky-500">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Employees
                      </h3>
                      <div className="p-2 bg-sky-50 rounded-lg">
                        <svg
                          className="w-4 h-4 text-sky-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5 0H21"
                          />
                        </svg>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {Object.entries(dashboardData.employees)
                        .filter(
                          ([key]) =>
                            !Array.isArray(
                              dashboardData.employees[key]
                            )
                        )
                        .map(([key, value]) => (
                          <div
                            key={key}
                            className="flex justify-between items-center py-0.5"
                          >
                            <span className="text-slate-600 capitalize">
                              {key.replace(/_/g, " ")}
                            </span>
                            <span className="font-semibold text-sky-700">
                              {typeof value === "number"
                                ? value.toLocaleString()
                                : value}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Bookings Card */}
                {dashboardData?.bookings && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-emerald-500">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Bookings
                      </h3>
                      <div className="p-2 bg-emerald-50 rounded-lg">
                        <svg
                          className="w-4 h-4 text-emerald-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {Object.entries(dashboardData.bookings).map(
                        ([key, value]) => (
                          <div
                            key={key}
                            className="flex justify-between items-center py-0.5"
                          >
                            <span className="text-slate-600 capitalize">
                              {key.replace(/_/g, " ")}
                            </span>
                            <span className="font-semibold text-emerald-700">
                              {typeof value === "number"
                                ? value.toLocaleString()
                                : value}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

                {/* Conference Rooms Card */}
                {dashboardData?.conference_rooms && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-purple-500">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Conference Rooms
                      </h3>
                      <div className="p-2 bg-purple-50 rounded-lg">
                        <svg
                          className="w-4 h-4 text-purple-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                          />
                        </svg>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {Object.entries(dashboardData.conference_rooms)
                        .filter(([key]) => key !== "total_rooms")
                        .map(([key, value]) => (
                          <div
                            key={key}
                            className="flex justify-between items-center py-0.5"
                          >
                            <span className="text-slate-600 capitalize">
                              {key.replace(/_/g, " ")}
                            </span>
                            <span className="font-semibold text-purple-700">
                              {typeof value === "number"
                                ? value.toLocaleString()
                                : value}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {/* CHARTS SECTION */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Leads Pie Chart */}
                {dashboardData?.leads && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Leads Distribution
                      </h3>
                      <span className="text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded-full">
                        {dashboardData.leads.total_leads || 0} total
                      </span>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-6">
                      <PieChart
                        data={dashboardData.leads}
                        colors={leadColors}
                        size={160}
                      />
                      <div className="flex-1 min-w-0">
                        {(() => {
                          const { percentages } = calculatePercentages(
                            dashboardData.leads
                          );
                          return (
                            <div className="space-y-3 text-xs">
                              {Object.entries(
                                dashboardData.leads
                              ).map(([key, value], index) => (
                                <div
                                  key={key}
                                  className="flex items-center"
                                >
                                  <div
                                    className="w-3 h-3 rounded-full mr-3"
                                    style={{
                                      backgroundColor:
                                        leadColors[index % leadColors.length],
                                    }}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                      <span className="font-medium text-slate-700 capitalize truncate">
                                        {key.replace(/_/g, " ")}
                                      </span>
                                      <span className="font-semibold text-slate-900 ml-2">
                                        {typeof value === "number"
                                          ? value.toLocaleString()
                                          : value}
                                      </span>
                                    </div>
                                    <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1">
                                      <div
                                        className="h-1.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            leadColors[
                                              index % leadColors.length
                                            ],
                                          width: `${
                                            percentages[key] || 0
                                          }%`,
                                        }}
                                      />
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 text-right">
                                      {percentages[key] || 0}%
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* Conference Rooms Pie */}
                {dashboardData?.conference_rooms && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Conference Rooms Status
                      </h3>
                      <span className="text-xs text-purple-600 bg-purple-50 px-2 py-1 rounded-full">
                        {dashboardData.conference_rooms.total_rooms || 0}{" "}
                        total
                      </span>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-6">
                      <PieChart
                        data={dashboardData.conference_rooms}
                        colors={roomColors}
                        size={160}
                      />
                      <div className="flex-1 min-w-0">
                        {(() => {
                          const { percentages } = calculatePercentages(
                            dashboardData.conference_rooms
                          );
                          return (
                            <div className="space-y-3 text-xs">
                              {Object.entries(
                                dashboardData.conference_rooms
                              ).map(([key, value], index) => (
                                <div
                                  key={key}
                                  className="flex items-center"
                                >
                                  <div
                                    className="w-3 h-3 rounded-full mr-3"
                                    style={{
                                      backgroundColor:
                                        roomColors[index % roomColors.length],
                                    }}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                      <span className="font-medium text-slate-700 capitalize truncate">
                                        {key.replace(/_/g, " ")}
                                      </span>
                                      <span className="font-semibold text-slate-900 ml-2">
                                        {typeof value === "number"
                                          ? value.toLocaleString()
                                          : value}
                                      </span>
                                    </div>
                                    <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1">
                                      <div
                                        className="h-1.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            roomColors[
                                              index % roomColors.length
                                            ],
                                          width: `${
                                            percentages[key] || 0
                                          }%`,
                                        }}
                                      />
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 text-right">
                                      {percentages[key] || 0}%
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* Bookings Pie */}
                {dashboardData?.bookings && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Bookings Status
                      </h3>
                      <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                        {dashboardData.bookings.total_bookings || 0} total
                      </span>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-6">
                      <PieChart
                        data={dashboardData.bookings}
                        colors={bookingColors}
                        size={160}
                      />
                      <div className="flex-1 min-w-0">
                        {(() => {
                          const { percentages } = calculatePercentages(
                            dashboardData.bookings
                          );
                          return (
                            <div className="space-y-3 text-xs">
                              {Object.entries(
                                dashboardData.bookings
                              ).map(([key, value], index) => (
                                <div
                                  key={key}
                                  className="flex items-center"
                                >
                                  <div
                                    className="w-3 h-3 rounded-full mr-3"
                                    style={{
                                      backgroundColor:
                                        bookingColors[
                                          index % bookingColors.length
                                        ],
                                    }}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                      <span className="font-medium text-slate-700 capitalize truncate">
                                        {key.replace(/_/g, " ")}
                                      </span>
                                      <span className="font-semibold text-slate-900 ml-2">
                                        {typeof value === "number"
                                          ? value.toLocaleString()
                                          : value}
                                      </span>
                                    </div>
                                    <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1">
                                      <div
                                        className="h-1.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            bookingColors[
                                              index % bookingColors.length
                                            ],
                                          width: `${
                                            percentages[key] || 0
                                          }%`,
                                        }}
                                      />
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 text-right">
                                      {percentages[key] || 0}%
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* Department Distribution */}
                {dashboardData?.employees?.department_wise && (
                  <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-800 text-sm">
                        Department Distribution
                      </h3>
                      <span className="text-xs text-sky-600 bg-sky-50 px-2 py-1 rounded-full">
                        {dashboardData.employees.total_employees || 0}{" "}
                        employees
                      </span>
                    </div>
                    <div className="space-y-3 text-xs">
                      {dashboardData.employees.department_wise?.map(
                        (dept, index) => {
                          const total =
                            dashboardData.employees
                              .total_employees || 0;
                          const perc =
                            total > 0
                              ? Math.round(
                                  (dept.total_employees / total) * 100
                                )
                              : 0;
                          return (
                            <div key={dept.department_id} className="space-y-1">
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                  <div
                                    className="w-3 h-3 rounded-full"
                                    style={{
                                      backgroundColor:
                                        employeeColors[
                                          index % employeeColors.length
                                        ],
                                    }}
                                  />
                                  <span className="font-medium text-slate-700">
                                    {dept.department_name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-800">
                                    {dept.total_employees}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    ({perc}%)
                                  </span>
                                </div>
                              </div>
                              <div className="w-full bg-slate-100 rounded-full h-2">
                                <div
                                  className="h-2 rounded-full transition-all duration-500"
                                  style={{
                                    backgroundColor:
                                      employeeColors[
                                        index % employeeColors.length
                                      ],
                                    width: `${perc}%`,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* BOTTOM SUMMARY ROW */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Quick Stats */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 text-xs">
                  <h3 className="font-semibold text-slate-800 mb-3">
                    Quick Stats
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-2 bg-orange-50 rounded-lg">
                      <span className="text-slate-700">Active Rooms</span>
                      <span className="font-bold text-orange-700">
                        {dashboardData?.conference_rooms?.active_rooms || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-sky-50 rounded-lg">
                      <span className="text-slate-700">
                        Pending Bookings
                      </span>
                      <span className="font-bold text-sky-700">
                        {dashboardData?.bookings?.pending_bookings || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 bg-emerald-50 rounded-lg">
                      <span className="text-slate-700">Today&apos;s Leads</span>
                      <span className="font-bold text-emerald-700">
                        {dashboardData?.leads?.new_leads_today || 0}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Performance Indicators */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 text-xs">
                  <h3 className="font-semibold text-slate-800 mb-3">
                    Performance Indicators
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Conversion Rate</span>
                      <span className="font-semibold text-slate-800">
                        {dashboardData?.leads?.total_leads > 0
                          ? `${Math.round(
                              (dashboardData.leads.converted_customers /
                                dashboardData.leads.total_leads) *
                                100
                            )}%`
                          : "0%"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">
                        Room Utilization
                      </span>
                      <span className="font-semibold text-slate-800">
                        {dashboardData?.conference_rooms?.total_rooms > 0
                          ? `${Math.round(
                              (dashboardData.conference_rooms.active_rooms /
                                dashboardData.conference_rooms
                                  .total_rooms) *
                                100
                            )}%`
                          : "0%"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">
                        Booking Confirmation
                      </span>
                      <span className="font-semibold text-slate-800">
                        {dashboardData?.bookings?.total_bookings > 0
                          ? `${Math.round(
                              (dashboardData.bookings.confirmed_bookings /
                                dashboardData.bookings.total_bookings) *
                                100
                            )}%`
                          : "0%"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* System Status */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 text-xs">
                  <h3 className="font-semibold text-slate-800 mb-3">
                    System Status
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2" />
                        <span className="text-slate-700">Data Sync</span>
                      </div>
                      <span className="text-[11px] text-emerald-600 font-medium">
                        Active
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2" />
                        <span className="text-slate-700">API Status</span>
                      </div>
                      <span className="text-[11px] text-emerald-600 font-medium">
                        Healthy
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-2 h-2 bg-amber-400 rounded-full mr-2" />
                        <span className="text-slate-700">Last Update</span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {dashboardData?.last_updated?.split(", ")[1] ||
                          "N/A"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* FOOTER */}
              <div className="mt-2 pt-3 border-t border-slate-200 text-center text-[10px] text-slate-400">
                Dashboard data updates automatically • Last refresh:{" "}
                {dashboardData?.last_updated || "N/A"}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;