import { useEffect, useState } from "react";
import { apiGet } from "../api/client.js";
import CrudPage from "../components/CrudPage.jsx";
import { getTodayStr } from "../utils/date.js";

export default function PaymentsPage() {
  const [bookingOptions, setBookingOptions] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);
  const today = getTodayStr();

  useEffect(() => {
    apiGet("/bookings")
      .then((data) => {
        if (Array.isArray(data)) {
          setBookingOptions(
            data.map((b) => ({
              value: b.bookingId,
              label: `Booking #${b.bookingId} (Guest #${b.guestId} · Room ID ${b.roomId} · ${b.status})`,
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
      endpoint="/payments"
      idKey="paymentId"
      title="Payments"
      subtitle="Record payments against bookings."
      fields={[
        {
          key: "bookingId",
          label: "Booking",
          type: bookingOptions.length > 0 ? "select" : "number",
          required: true,
          options: bookingOptions,
          placeholder: "Select booking",
        },
        {
          key: "receivedBy",
          label: "Received By (Staff)",
          type: staffOptions.length > 0 ? "select" : "number",
          required: true,
          options: staffOptions,
          placeholder: "Select staff member",
        },
        { key: "amount", label: "Amount (৳)", type: "number", required: true, placeholder: "5000" },
        { key: "paymentDate", label: "Payment Date", type: "date", required: true, defaultValue: today, min: today },
        {
          key: "method",
          label: "Method",
          type: "select",
          required: true,
          defaultValue: "Cash",
          options: [
            { value: "Cash", label: "Cash" },
            { value: "Card", label: "Card" },
            { value: "Bkash", label: "Bkash" },
            { value: "Bank Transfer", label: "Bank Transfer" },
          ],
        },
        {
          key: "status",
          label: "Status",
          type: "select",
          required: true,
          defaultValue: "COMPLETED",
          options: [
            { value: "COMPLETED", label: "COMPLETED" },
            { value: "PENDING", label: "PENDING" },
            { value: "REFUNDED", label: "REFUNDED" },
          ],
        },
      ]}
    />
  );
}
