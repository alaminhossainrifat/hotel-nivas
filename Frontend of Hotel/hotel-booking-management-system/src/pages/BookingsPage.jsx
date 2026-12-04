import { useEffect, useState } from "react";
import { apiGet } from "../api/client.js";
import CrudPage from "../components/CrudPage.jsx";
import { getTodayStr, addDaysStr } from "../utils/date.js";

export default function BookingsPage() {
  const today = getTodayStr();
  const tomorrow = addDaysStr(today, 1);
  const [bid, setBid] = useState("");
  const [total, setTotal] = useState(null);
  const [totalErr, setTotalErr] = useState("");

  const [guestOptions, setGuestOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);
  const [bookingOptions, setBookingOptions] = useState([]);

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
  }, []);

  async function loadTotal() {
    setTotal(null);
    setTotalErr("");
    if (!bid) {
      setTotalErr("Please select a booking first.");
      return;
    }
    try {
      const data = await apiGet("/bookings/" + bid + "/total");
      setTotal(data);
    } catch (e) {
      setTotalErr("Could not load the total: " + e.message);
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
          {
            key: "checkIn",
            label: "Check In",
            type: "date",
            required: true,
            defaultValue: today,
            min: today,
            onChange: (val, next) =>
              val && (!next.checkOut || next.checkOut <= val)
                ? { ...next, checkOut: addDaysStr(val, 1) }
                : next,
          },
          {
            key: "checkOut",
            label: "Check Out",
            type: "date",
            required: true,
            defaultValue: tomorrow,
            min: (form) => addDaysStr(form.checkIn || today, 1),
            enforceMinOnEdit: true,
          },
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
        <h3>Booking Total (Bill Calculator)</h3>
        <p className="guest-note" style={{ marginBottom: 14 }}>
          Calculates total room nights charge plus any additional hotel services ordered for the booking.
        </p>
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="totalBid">Booking</label>
            {bookingOptions.length > 0 ? (
              <select
                id="totalBid"
                className="input"
                value={bid}
                onChange={(e) => setBid(e.target.value)}
              >
                <option value="">Select Booking...</option>
                {bookingOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : (
              <input
                id="totalBid"
                className="input"
                type="number"
                value={bid}
                onChange={(e) => setBid(e.target.value)}
                placeholder="1"
              />
            )}
          </div>
        </div>
        <button className="btn btn-primary" type="button" onClick={loadTotal}>View Total</button>
        {totalErr && <div className="error-box" style={{ marginTop: 12 }}>{totalErr}</div>}
        {total && (
          <div className="modal-bill-breakdown" style={{ marginTop: 16, maxWidth: 420 }}>
            <div className="row">
              <span>Booking ID</span>
              <strong>#{total.bookingId}</strong>
            </div>
            <div className="row">
              <span>Stay Duration</span>
              <strong>{total.nights} Night(s)</strong>
            </div>
            <div className="row">
              <span>Room Charge</span>
              <span>৳{Number(total.roomCharge || 0).toLocaleString()}</span>
            </div>
            <div className="row">
              <span>Extra Services Charge</span>
              <span>৳{Number(total.serviceCharge || 0).toLocaleString()}</span>
            </div>
            <div className="row total">
              <span>Grand Total Bill</span>
              <span>৳{Number(total.total || 0).toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
