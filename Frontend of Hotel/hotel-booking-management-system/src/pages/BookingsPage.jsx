import { useEffect, useState } from "react";
import { apiGet } from "../api/client.js";
import CrudPage from "../components/CrudPage.jsx";

export default function BookingsPage() {
  const [bid, setBid] = useState("");
  const [total, setTotal] = useState(null);
  const [totalErr, setTotalErr] = useState("");

  const [guestOptions, setGuestOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);

  useEffect(() => {
    apiGet("/guests")
      .then((data) => {
        if (Array.isArray(data)) {
          setGuestOptions(
            data.map((g) => ({
              value: g.guestId,
              label: `#${g.guestId} - ${g.name} (${g.phone || g.email || ""})`,
            }))
          );
        }
      })
      .catch(() => {});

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

  async function loadTotal() {
    setTotal(null);
    setTotalErr("");
    try {
      const data = await apiGet("/bookings/" + bid + "/total");
      setTotal(data);
    } catch (e) {
      setTotalErr("Could not load the total. " + e.message);
    }
  }

  return (
    <div>
      <CrudPage
        endpoint="/bookings"
        idKey="bookingId"
        title="Bookings"
        subtitle="Create and manage bookings. Select from registered guests, rooms, and staff to prevent foreign key errors."
        fields={[
          {
            key: "guestId",
            label: "Guest",
            type: guestOptions.length > 0 ? "select" : "number",
            required: true,
            options: guestOptions,
            placeholder: "Select registered guest",
          },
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
            label: "Staff",
            type: staffOptions.length > 0 ? "select" : "number",
            required: true,
            options: staffOptions,
            placeholder: "Select staff",
          },
          { key: "checkIn", label: "Check In", type: "date", required: true },
          { key: "checkOut", label: "Check Out", type: "date", required: true },
          { key: "nightlyRate", label: "Nightly Rate", type: "number", required: true, placeholder: "2500" },
          {
            key: "status",
            label: "Status",
            type: "select",
            required: true,
            defaultValue: "BOOKED",
            options: [
              { value: "BOOKED", label: "BOOKED" },
              { value: "CHECKED_IN", label: "CHECKED_IN" },
              { value: "CHECKED_OUT", label: "CHECKED_OUT" },
              { value: "CANCELLED", label: "CANCELLED" },
            ],
          },
          { key: "notes", label: "Notes", type: "textarea", placeholder: "Any special notes" },
        ]}
      />

      <div className="form-card card" style={{ marginTop: 20 }}>
        <h3>Booking Total (Bill)</h3>
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="totalBid">Booking ID</label>
            <input id="totalBid" className="input" type="number" value={bid} onChange={(e) => setBid(e.target.value)} placeholder="1" />
          </div>
        </div>
        <button className="btn btn-primary" type="button" onClick={loadTotal}>View Total</button>
        {totalErr && <div className="error-box" style={{ marginTop: 12 }}>{totalErr}</div>}
        {total && (
          <div style={{ marginTop: 12 }}>
            <p>Booking ID: {total.bookingId}</p>
            <p>Nights: {total.nights}</p>
            <p>Room Charge: ৳{total.roomCharge}</p>
            {total.serviceCharge !== undefined && <p>Service Charge: ৳{total.serviceCharge}</p>}
            <p><strong>Total: ৳{total.total}</strong></p>
          </div>
        )}
      </div>
    </div>
  );
}
