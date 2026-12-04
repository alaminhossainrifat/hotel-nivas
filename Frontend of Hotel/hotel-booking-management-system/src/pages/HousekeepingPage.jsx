import { useEffect, useState } from "react";
import { apiGet } from "../api/client.js";
import CrudPage from "../components/CrudPage.jsx";
import { getTodayStr } from "../utils/date.js";

export default function HousekeepingPage() {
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
              value: s.staffId,
              label: `#${s.staffId} - ${s.name}`,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  return (
    <CrudPage
      endpoint="/housekeeping-tasks"
      idKey="taskId"
      title="Housekeeping"
      subtitle="View and update assigned cleaning tasks."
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
          key: "staffId",
          label: "Assigned Staff",
          type: staffOptions.length > 0 ? "select" : "number",
          required: true,
          options: staffOptions,
          placeholder: "Select staff member",
        },
        { key: "taskDate", label: "Task Date", type: "date", required: true, defaultValue: today, min: today },
        {
          key: "status",
          label: "Status",
          type: "select",
          required: true,
          defaultValue: "PENDING",
          options: [
            { value: "PENDING", label: "PENDING" },
            { value: "IN_PROGRESS", label: "IN_PROGRESS" },
            { value: "COMPLETED", label: "COMPLETED" },
          ],
        },
        { key: "remarks", label: "Remarks", type: "text", placeholder: "Any notes" },
      ]}
      columns={[
        { key: "taskId", label: "Task ID" },
        { key: "roomId", label: "Room ID" },
        { key: "staffId", label: "Staff ID" },
        { key: "taskDate", label: "Task Date" },
        { key: "status", label: "Status" },
        { key: "remarks", label: "Remarks" },
      ]}
    />
  );
}
