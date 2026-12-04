import { useEffect, useState } from "react";
import { apiGet } from "../api/client.js";
import CrudPage from "../components/CrudPage.jsx";
import { getTodayStr } from "../utils/date.js";

export default function MaintenancePage() {
  const [roomOptions, setRoomOptions] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);
  const today = getTodayStr();

  useEffect(() => {
    apiGet("/rooms")
      .then((data) => {
        if (Array.isArray(data)) {
          setRoomOptions(
            data.map((r) => ({
              value: r.roomId,
              label: `Room ${r.roomNumber} (ID: ${r.roomId})`,
            }))
          );
        }
      })
      .catch(() => {});

    apiGet("/staff")
      .then((data) => {
        if (Array.isArray(data)) {
          setStaffOptions(
            data.map((s) => ({
              value: String(s.staffId),
              label: `#${s.staffId} - ${s.name}`,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  return (
    <CrudPage
      endpoint="/maintenance"
      idKey="maintenanceId"
      title="Maintenance"
      subtitle="Report room maintenance issues and mark them resolved."
      fields={[
        {
          key: "roomId",
          label: "Room",
          type: roomOptions.length > 0 ? "select" : "number",
          required: true,
          options: roomOptions,
          placeholder: "Select room",
        },
        {
          key: "reportedBy",
          label: "Reported By (Staff)",
          type: staffOptions.length > 0 ? "select" : "number",
          required: true,
          options: staffOptions,
          placeholder: "Select staff member",
        },
        { key: "issueDescription", label: "Issue Description", type: "textarea", required: true, placeholder: "What is the problem?" },
        { key: "reportedDate", label: "Reported Date", type: "date", required: true, defaultValue: today, min: today },
        {
          key: "status",
          label: "Status",
          type: "select",
          required: true,
          defaultValue: "OPEN",
          options: [
            { value: "OPEN", label: "OPEN" },
            { value: "IN_PROGRESS", label: "IN_PROGRESS" },
            { value: "RESOLVED", label: "RESOLVED" },
          ],
        },
        {
          key: "resolvedDate",
          label: "Resolved Date",
          type: "date",
          min: (form) => form.reportedDate || today,
          enforceMinOnEdit: true,
        },
      ]}
    />
  );
}
