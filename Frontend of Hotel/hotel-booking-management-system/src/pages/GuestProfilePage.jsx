import { useEffect, useState } from "react";
import { apiGet, apiPost, apiPut } from "../api/client.js";
import { getTodayStr, addDaysStr } from "../utils/date.js";

function nightsBetween(a, b) {
  if (!a || !b) return 0;
  const days = Math.round((new Date(b) - new Date(a)) / 86400000);
  return Number.isFinite(days) && days > 0 ? days : 0;
}

function formatDate(dStr) {
  if (!dStr) return "—";
  try {
    const d = new Date(dStr);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dStr;
  }
}

export default function GuestProfilePage({ guest, onBack, onLogout, onGuestUpdated, dark, onToggleTheme }) {
  const [tab, setTab] = useState("overview"); // overview | bookings | book | services | profile
  const [bookings, setBookings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Booking filters & search
  const [bookingFilter, setBookingFilter] = useState("ALL"); // ALL | BOOKED | CHECKED_IN | CHECKED_OUT | CANCELLED
  const [bookingSearch, setBookingSearch] = useState("");

  // Modals
  const [voucherBooking, setVoucherBooking] = useState(null);
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState(null);
  const [serviceOrderModal, setServiceOrderModal] = useState(null);

  // Direct Book Room State
  const todayStr = getTodayStr();
  const tomorrowStr = addDaysStr(todayStr, 1);
  const [newCheckIn, setNewCheckIn] = useState(todayStr);
  const [newCheckOut, setNewCheckOut] = useState(tomorrowStr);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [bookingNotes, setBookingNotes] = useState("");

  // Service Order State
  const [selectedBookingForService, setSelectedBookingForService] = useState("");
  const [serviceQty, setServiceQty] = useState(1);

  // Profile Form State
  const [profileForm, setProfileForm] = useState({
    name: guest.name || "",
    email: guest.email || "",
    phone: guest.phone || "",
    idNumber: guest.idNumber || "",
    address: guest.address || "",
    nationality: guest.nationality || "Bangladeshi",
  });
  const [profileSaving, setProfileSaving] = useState(false);

  // Helper map for room types & images
  const roomImageMap = {
    Single: "/images/single.jpg",
    Double: "/images/double.jpg",
    Deluxe: "/images/deluxe.jpg",
    Default: "/images/hero.jpg",
  };

  // Load guest data and all relevant backend records
  async function loadAllData() {
    setLoading(true);
    setMsg("");

    let gid = guest.guestId;
    // Attempt to link gid if not yet set
    try {
      const allGuests = await apiGet("/guests");
      if (Array.isArray(allGuests)) {
        const found = allGuests.find(
          (g) => (g.email || "").toLowerCase() === (guest.email || "").toLowerCase()
        );
        if (found) {
          gid = found.guestId || found.id;
          if (onGuestUpdated) {
            onGuestUpdated({
              ...guest,
              guestId: gid,
              name: found.name || guest.name,
              phone: found.phone || guest.phone,
              address: found.address || guest.address,
              nationality: found.nationality || guest.nationality,
              idNumber: found.idNumber || guest.idNumber,
            });
          }
          setProfileForm({
            name: found.name || guest.name,
            email: found.email || guest.email,
            phone: found.phone || guest.phone,
            idNumber: found.idNumber || guest.idNumber || "",
            address: found.address || "",
            nationality: found.nationality || "Bangladeshi",
          });
        }
      }
    } catch {}

    try {
      const [allBookings, allRooms, allTypes, allServices] = await Promise.all([
        apiGet("/bookings").catch(() => []),
        apiGet("/rooms").catch(() => []),
        apiGet("/room-types").catch(() => []),
        apiGet("/services").catch(() => []),
      ]);

      const roomList = Array.isArray(allRooms) ? allRooms : [];
      const typeList = Array.isArray(allTypes) ? allTypes : [];
      const servList = Array.isArray(allServices) ? allServices : [];

      setRooms(roomList);
      setRoomTypes(typeList);
      setServices(servList);

      const typeMap = {};
      typeList.forEach((t) => {
        typeMap[t.roomTypeId] = t;
      });

      const roomMap = {};
      roomList.forEach((r) => {
        const tObj = typeMap[r.roomTypeId] || {};
        roomMap[r.roomId] = {
          roomNumber: r.roomNumber,
          floorNo: r.floorNo,
          typeName: tObj.typeName || "Standard",
          basePrice: tObj.basePrice || 2500,
          capacity: tObj.capacity || 2,
        };
      });

      // Filter bookings for this guest
      const rawBookings = Array.isArray(allBookings) ? allBookings : [];
      const myBookings = rawBookings.filter(
        (b) => String(b.guestId) === String(gid) || String(b.guest?.guestId) === String(gid)
      );

      // Enhance bookings with totals and payments
      let pays = [];
      try {
        const pData = await apiGet("/payments");
        if (Array.isArray(pData)) pays = pData;
      } catch {}

      const withDetails = await Promise.all(
        myBookings.map(async (b) => {
          const rInfo = roomMap[b.roomId] || { roomNumber: b.roomId, typeName: "Standard", basePrice: 2500 };
          const nights = nightsBetween(b.checkIn, b.checkOut);
          const rate = Number(b.nightlyRate || rInfo.basePrice || 2000);
          let total = nights * rate;

          // Attempt to get backend total
          try {
            const t = await apiGet("/bookings/" + b.bookingId + "/total");
            if (t && (t.total !== undefined || t.roomCharge !== undefined)) {
              total = Number(t.total ?? t.roomCharge ?? total);
            }
          } catch {}

          const paid = pays
            .filter((p) => String(p.bookingId) === String(b.bookingId))
            .reduce((s, p) => s + Number(p.amount || 0), 0);

          return {
            ...b,
            roomNumber: rInfo.roomNumber,
            roomTypeName: rInfo.typeName,
            nights,
            nightlyRate: rate,
            total,
            paid,
            due: Math.max(0, total - paid),
          };
        })
      );

      // Sort recent first
      withDetails.sort((a, b) => (b.bookingId || 0) - (a.bookingId || 0));
      setBookings(withDetails);
    } catch (e) {
      setMsg("Could not load your records: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllData();
  }, [guest.guestId]);

  // Handle direct Room Booking inside Portal
  async function handleConfirmBooking() {
    if (!selectedRoomForBooking) return;
    if (!newCheckIn || !newCheckOut) {
      alert("Please select check-in and check-out dates.");
      return;
    }
    if (newCheckIn < todayStr) {
      alert("Check-in date cannot be in the past.");
      return;
    }
    if (new Date(newCheckOut) <= new Date(newCheckIn)) {
      alert("Check-out date must be after check-in date.");
      return;
    }

    let gid = guest.guestId;
    if (!gid) {
      // Create guest in DB first if missing
      try {
        const newG = await apiPost("/guests", {
          name: guest.name || "Valued Guest",
          phone: guest.phone || "01700000000",
          email: guest.email,
          idNumber: guest.idNumber || "GUEST-" + Date.now().toString().slice(-6),
        });
        gid = newG.guestId || newG.id;
        if (onGuestUpdated) onGuestUpdated({ ...guest, guestId: gid });
      } catch (err) {
        alert("Failed to create guest record in database: " + err.message);
        return;
      }
    }

    setActionLoading(true);
    try {
      const payload = {
        guestId: Number(gid),
        roomId: Number(selectedRoomForBooking.roomId),
        staffId: 1, // Default Reception / Tanvir Ahmed
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        nightlyRate: Number(selectedRoomForBooking.basePrice || 2500),
        status: "BOOKED",
        notes: bookingNotes.trim() || "Booked online via Guest Portal",
      };

      await apiPost("/bookings", payload);
      setSuccessMsg("Reservation confirmed successfully! Your booking is now active.");
      setSelectedRoomForBooking(null);
      setBookingNotes("");
      setTab("bookings");
      loadAllData();
      setTimeout(() => setSuccessMsg(""), 6000);
    } catch (err) {
      alert("Booking failed: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Cancel Booking
  async function handleCancelBooking(booking) {
    if (!window.confirm(`Are you sure you want to cancel Booking #${booking.bookingId}?`)) {
      return;
    }
    setActionLoading(true);
    try {
      const payload = {
        ...booking,
        status: "CANCELLED",
      };
      await apiPut("/bookings/" + booking.bookingId, payload);
      setSuccessMsg(`Booking #${booking.bookingId} has been cancelled.`);
      loadAllData();
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err) {
      alert("Could not cancel booking: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Order Service
  async function handleOrderService() {
    if (!serviceOrderModal || !selectedBookingForService) {
      alert("Please select a valid booking for this service.");
      return;
    }
    setActionLoading(true);
    try {
      const payload = {
        bookingId: Number(selectedBookingForService),
        serviceId: Number(serviceOrderModal.serviceId),
        quantity: Number(serviceQty || 1),
        unitPrice: Number(serviceOrderModal.unitPrice || 0),
        serviceDate: todayStr,
      };
      await apiPost("/booking-services", payload);
      setSuccessMsg(`"${serviceOrderModal.serviceName}" service requested successfully for Booking #${selectedBookingForService}!`);
      setServiceOrderModal(null);
      setServiceQty(1);
      loadAllData();
      setTimeout(() => setSuccessMsg(""), 6000);
    } catch (err) {
      alert("Could not order service: " + err.message);
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Profile Update
  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileSaving(true);
    try {
      let gid = guest.guestId;
      if (gid) {
        await apiPut("/guests/" + gid, {
          ...profileForm,
          guestId: gid,
        });
      } else {
        const created = await apiPost("/guests", {
          ...profileForm,
          idNumber: profileForm.idNumber || "GUEST-" + Date.now().toString().slice(-6),
        });
        gid = created.guestId || created.id;
      }

      const updated = { ...guest, ...profileForm, guestId: gid };
      if (onGuestUpdated) onGuestUpdated(updated);
      setSuccessMsg("Profile details updated successfully!");
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err) {
      alert("Failed to update profile: " + err.message);
    } finally {
      setProfileSaving(false);
    }
  }

  // Computed metrics
  const totalBookings = bookings.length;
  const activeBookings = bookings.filter((b) => b.status === "BOOKED" || b.status === "CHECKED_IN");
  const completedBookings = bookings.filter((b) => b.status === "CHECKED_OUT");
  const totalSpent = bookings.reduce((sum, b) => sum + (b.total || 0), 0);
  const totalPaid = bookings.reduce((sum, b) => sum + (b.paid || 0), 0);
  const totalDue = Math.max(0, totalSpent - totalPaid);
  const upcomingStay = activeBookings[0] || null;

  // Filtered Bookings for the bookings tab
  const filteredBookings = bookings.filter((b) => {
    if (bookingFilter !== "ALL" && b.status !== bookingFilter) return false;
    if (bookingSearch.trim()) {
      const q = bookingSearch.toLowerCase();
      const matchId = String(b.bookingId).includes(q);
      const matchRoom = String(b.roomNumber || "").toLowerCase().includes(q);
      const matchType = String(b.roomTypeName || "").toLowerCase().includes(q);
      return matchId || matchRoom || matchType;
    }
    return true;
  });

  // Available Rooms for Book tab
  const typeMap = {};
  roomTypes.forEach((t) => {
    typeMap[t.roomTypeId] = t;
  });

  const availableRoomsList = rooms
    .map((r) => {
      const tObj = typeMap[r.roomTypeId] || {};
      const typeName = tObj.typeName || "Single";
      return {
        ...r,
        typeName,
        basePrice: tObj.basePrice || (typeName === "Deluxe" ? 8500 : typeName === "Double" ? 4500 : 2500),
        capacity: tObj.capacity || (typeName === "Deluxe" ? 4 : typeName === "Double" ? 2 : 1),
        description: tObj.description || "Comfortable air-conditioned room with high-speed Wi-Fi and modern amenities.",
        image: roomImageMap[typeName] || roomImageMap.Default,
      };
    })
    .filter((r) => typeFilter === "ALL" || r.typeName.toUpperCase() === typeFilter.toUpperCase());

  return (
    <div className="guest-portal fade-up">
      {/* Top Luxury Guest Header */}
      <header className="portal-header">
        <div className="portal-header-left">
          <div className="portal-brand" onClick={onBack} title="Return to Hotel NIVAS homepage">
            <img src="/logo.png" alt="Hotel NIVAS" className="portal-logo" />
            <div>
              <div className="portal-brand-title">Hotel NIVAS</div>
              <div className="portal-brand-sub">Sylhet, Bangladesh · Guest Portal</div>
            </div>
          </div>
        </div>

        <div className="portal-header-right">
          <button
            type="button"
            className="theme-btn portal-theme-btn"
            onClick={onToggleTheme}
            title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {dark ? "☀️ Light" : "🌙 Dark"}
          </button>
          <button type="button" className="btn btn-outline btn-small" onClick={onBack}>
            ← Website
          </button>
          <div className="portal-user-chip">
            <div className="portal-avatar">
              {(guest.name || "G").slice(0, 2).toUpperCase()}
            </div>
            <div className="portal-user-text">
              <span className="portal-user-name">{guest.name}</span>
              <span className="portal-user-id">ID: #{guest.guestId || "—"}</span>
            </div>
          </div>
          <button type="button" className="btn btn-danger btn-small" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* Global Alerts */}
      {successMsg && (
        <div className="success-box portal-alert">
          <span>✅ {successMsg}</span>
          <button type="button" className="alert-close" onClick={() => setSuccessMsg("")}>✕</button>
        </div>
      )}
      {msg && (
        <div className="error-box portal-alert">
          <span>⚠️ {msg}</span>
          <button type="button" className="alert-close" onClick={() => setMsg("")}>✕</button>
        </div>
      )}

      {/* Modern Portal Navigation Tabs */}
      <nav className="portal-nav-bar">
        <button
          type="button"
          className={"portal-nav-item" + (tab === "overview" ? " active" : "")}
          onClick={() => setTab("overview")}
        >
          <span className="portal-nav-icon">📊</span> Overview
        </button>
        <button
          type="button"
          className={"portal-nav-item" + (tab === "bookings" ? " active" : "")}
          onClick={() => setTab("bookings")}
        >
          <span className="portal-nav-icon">🛏️</span> My Bookings
          {activeBookings.length > 0 && (
            <span className="portal-badge-count">{activeBookings.length}</span>
          )}
        </button>
        <button
          type="button"
          className={"portal-nav-item" + (tab === "book" ? " active" : "")}
          onClick={() => setTab("book")}
        >
          <span className="portal-nav-icon">🏨</span> Book a Room
        </button>
        <button
          type="button"
          className={"portal-nav-item" + (tab === "services" ? " active" : "")}
          onClick={() => setTab("services")}
        >
          <span className="portal-nav-icon">🍽️</span> Services & Dining
        </button>
        <button
          type="button"
          className={"portal-nav-item" + (tab === "profile" ? " active" : "")}
          onClick={() => setTab("profile")}
        >
          <span className="portal-nav-icon">👤</span> My Profile
        </button>
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="portal-body">
        {loading ? (
          <div className="portal-loading">
            <div className="spinner" />
            <p>Loading your hotel profile and reservations...</p>
          </div>
        ) : (
          <>
            {/* ===================== TAB 1: OVERVIEW ===================== */}
            {tab === "overview" && (
              <div className="portal-tab-content">
                {/* Welcome Hero Card */}
                <div className="portal-welcome-card card">
                  <div className="welcome-content">
                    <span className="welcome-tag">⭐ Verified Guest Account</span>
                    <h2 className="welcome-title">Welcome back, {guest.name}!</h2>
                    <p className="welcome-desc">
                      Manage your stays, view itemized billing receipts, reserve premium rooms, and request in-room hotel services with ease.
                    </p>
                    <div className="welcome-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setTab("book")}
                      >
                        🏨 Book a Room
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setTab("bookings")}
                        style={{ marginLeft: 10 }}
                      >
                        🛏️ View Reservations
                      </button>
                    </div>
                  </div>
                  <div className="welcome-meta-box">
                    <div className="meta-row">
                      <span className="meta-label">Member ID</span>
                      <span className="meta-val">#{guest.guestId || "1"}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">Email</span>
                      <span className="meta-val">{guest.email || "—"}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">Contact</span>
                      <span className="meta-val">{guest.phone || "—"}</span>
                    </div>
                    <div className="meta-row">
                      <span className="meta-label">Status</span>
                      <span className="badge badge-success">Active Member</span>
                    </div>
                  </div>
                </div>

                {/* 4 KPI Summary Cards */}
                <div className="portal-kpi-grid">
                  <div className="portal-kpi-card card">
                    <div className="kpi-icon-wrap bg-blue">🧳</div>
                    <div>
                      <div className="kpi-num">{totalBookings}</div>
                      <div className="kpi-lbl">Total Bookings</div>
                    </div>
                  </div>

                  <div className="portal-kpi-card card">
                    <div className="kpi-icon-wrap bg-green">🌟</div>
                    <div>
                      <div className="kpi-num">{activeBookings.length}</div>
                      <div className="kpi-lbl">Active / Upcoming</div>
                    </div>
                  </div>

                  <div className="portal-kpi-card card">
                    <div className="kpi-icon-wrap bg-gold">💳</div>
                    <div>
                      <div className="kpi-num">৳{totalPaid.toLocaleString()}</div>
                      <div className="kpi-lbl">Total Paid</div>
                    </div>
                  </div>

                  <div className="portal-kpi-card card">
                    <div className="kpi-icon-wrap bg-amber">🧾</div>
                    <div>
                      <div className="kpi-num" style={{ color: totalDue > 0 ? "var(--warning)" : "var(--success)" }}>
                        ৳{totalDue.toLocaleString()}
                      </div>
                      <div className="kpi-lbl">Balance Due</div>
                    </div>
                  </div>
                </div>

                {/* Spotlight: Current / Next Stay */}
                <div className="portal-section-header">
                  <h3>🌟 Current / Upcoming Reservation</h3>
                  <button type="button" className="link-btn" onClick={() => setTab("bookings")}>
                    See all ({bookings.length}) →
                  </button>
                </div>

                {upcomingStay ? (
                  <div className="spotlight-card card">
                    <div className="spotlight-img-wrap">
                      <img
                        src={roomImageMap[upcomingStay.roomTypeName] || roomImageMap.Default}
                        alt="Room"
                        className="spotlight-img"
                      />
                      <span className="spotlight-badge badge badge-success">
                        {upcomingStay.status}
                      </span>
                    </div>

                    <div className="spotlight-info">
                      <div className="spotlight-sub">
                        Booking #{upcomingStay.bookingId} · Room {upcomingStay.roomNumber} ({upcomingStay.roomTypeName})
                      </div>
                      <h3 className="spotlight-title">
                        {upcomingStay.nights} Night Stay at Hotel NIVAS
                      </h3>

                      <div className="spotlight-dates-grid">
                        <div className="date-block">
                          <span className="date-lbl">CHECK-IN</span>
                          <span className="date-val">{formatDate(upcomingStay.checkIn)}</span>
                          <span className="date-time">From 12:00 PM</span>
                        </div>
                        <div className="date-arrow">➔</div>
                        <div className="date-block">
                          <span className="date-lbl">CHECK-OUT</span>
                          <span className="date-val">{formatDate(upcomingStay.checkOut)}</span>
                          <span className="date-time">Until 11:00 AM</span>
                        </div>
                      </div>

                      <div className="spotlight-footer">
                        <div className="bill-snippet">
                          <span>Total Bill: <strong>৳{upcomingStay.total}</strong></span>
                          <span className="divider">·</span>
                          <span>Paid: <strong style={{ color: "var(--success)" }}>৳{upcomingStay.paid}</strong></span>
                          {upcomingStay.due > 0 && (
                            <>
                              <span className="divider">·</span>
                              <span>Due: <strong style={{ color: "var(--danger)" }}>৳{upcomingStay.due}</strong></span>
                            </>
                          )}
                        </div>

                        <div className="spotlight-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-small"
                            onClick={() => setVoucherBooking(upcomingStay)}
                          >
                            📄 View Voucher
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            onClick={() => {
                              setSelectedBookingForService(String(upcomingStay.bookingId));
                              setTab("services");
                            }}
                          >
                            🍽️ Order Service
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="card empty-banner">
                    <div className="empty-icon">🛏️</div>
                    <h4>No Active Reservations</h4>
                    <p>You don't have any upcoming stays booked. Explore our luxury rooms in Sylhet and reserve today.</p>
                    <button type="button" className="btn btn-primary" onClick={() => setTab("book")}>
                      Book Your Stay Now
                    </button>
                  </div>
                )}

                {/* Quick Shortcuts */}
                <div className="shortcuts-grid">
                  <div className="shortcut-card card" onClick={() => setTab("book")}>
                    <div className="shortcut-icon">🏨</div>
                    <h4>Reserve a Room</h4>
                    <p>Instant booking with real-time room availability and best price guarantee.</p>
                  </div>

                  <div className="shortcut-card card" onClick={() => setTab("services")}>
                    <div className="shortcut-icon">🍽️</div>
                    <h4>Room Service & Spa</h4>
                    <p>Order gourmet breakfast, laundry, and shuttle service directly to your stay.</p>
                  </div>

                  <div className="shortcut-card card" onClick={() => setTab("profile")}>
                    <div className="shortcut-icon">👤</div>
                    <h4>Profile & NID</h4>
                    <p>Keep your contact details, emergency phone, and ID information up to date.</p>
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 2: MY BOOKINGS ===================== */}
            {tab === "bookings" && (
              <div className="portal-tab-content">
                <div className="section-toolbar">
                  <div>
                    <h2 className="section-heading">My Reservations & Invoices</h2>
                    <p className="section-sub">
                      Review all past, current, and upcoming bookings at Hotel NIVAS.
                    </p>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => setTab("book")}>
                    + New Reservation
                  </button>
                </div>

                {/* Filters & Search */}
                <div className="filter-bar card">
                  <div className="filter-pills">
                    {["ALL", "BOOKED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"].map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={"filter-pill" + (bookingFilter === f ? " active" : "")}
                        onClick={() => setBookingFilter(f)}
                      >
                        {f.replace("_", " ")}
                      </button>
                    ))}
                  </div>

                  <div className="filter-search">
                    <input
                      type="text"
                      className="input"
                      placeholder="Search room # or booking ID..."
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                    />
                  </div>
                </div>

                {/* Bookings List */}
                {filteredBookings.length === 0 ? (
                  <div className="card empty-banner">
                    <div className="empty-icon">📂</div>
                    <h4>No reservations found</h4>
                    <p>No bookings match the selected filter criteria.</p>
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => { setBookingFilter("ALL"); setBookingSearch(""); }}
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div className="booking-cards-list">
                    {filteredBookings.map((b) => {
                      const isBooked = b.status === "BOOKED";
                      const isCheckedIn = b.status === "CHECKED_IN";
                      const isCancelled = b.status === "CANCELLED";

                      return (
                        <div key={b.bookingId} className="booking-item-card card">
                          <div className="booking-card-top">
                            <div className="booking-id-tag">
                              <span className="booking-hash">Booking #{b.bookingId}</span>
                              <span className="booking-type-chip">{b.roomTypeName} Room</span>
                            </div>
                            <span
                              className={
                                "badge " +
                                (isCancelled
                                  ? "badge-danger"
                                  : isCheckedIn
                                  ? "badge-success"
                                  : isBooked
                                  ? "badge-warning"
                                  : "")
                              }
                            >
                              {b.status}
                            </span>
                          </div>

                          <div className="booking-card-body">
                            <div className="booking-room-col">
                              <img
                                src={roomImageMap[b.roomTypeName] || roomImageMap.Default}
                                alt="Room"
                                className="booking-thumb"
                              />
                              <div>
                                <h4 className="booking-room-num">Room {b.roomNumber}</h4>
                                <span className="booking-rate">৳{b.nightlyRate} / night</span>
                              </div>
                            </div>

                            <div className="booking-dates-col">
                              <div className="date-cell">
                                <span className="cell-lbl">Check In</span>
                                <span className="cell-val">{formatDate(b.checkIn)}</span>
                              </div>
                              <span className="cell-arrow">➔</span>
                              <div className="date-cell">
                                <span className="cell-lbl">Check Out</span>
                                <span className="cell-val">{formatDate(b.checkOut)}</span>
                              </div>
                              <div className="nights-badge">
                                {b.nights} {b.nights === 1 ? "night" : "nights"}
                              </div>
                            </div>

                            <div className="booking-finance-col">
                              <div className="finance-row">
                                <span>Total:</span>
                                <strong>৳{b.total}</strong>
                              </div>
                              <div className="finance-row">
                                <span>Paid:</span>
                                <span style={{ color: "var(--success)" }}>৳{b.paid}</span>
                              </div>
                              <div className="finance-row">
                                <span>Due:</span>
                                <span style={{ color: b.due > 0 ? "var(--danger)" : "var(--success)" }}>
                                  ৳{b.due}
                                </span>
                              </div>
                            </div>
                          </div>

                          {b.notes && (
                            <div className="booking-notes-bar">
                              💬 <em>Notes:</em> {b.notes}
                            </div>
                          )}

                          <div className="booking-card-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-small"
                              onClick={() => setVoucherBooking(b)}
                            >
                              📄 Bill Receipt / Voucher
                            </button>

                            <button
                              type="button"
                              className="btn btn-outline btn-small"
                              onClick={() => {
                                setSelectedBookingForService(String(b.bookingId));
                                setTab("services");
                              }}
                            >
                              🍽️ Add Service
                            </button>

                            {isBooked && (
                              <button
                                type="button"
                                className="btn btn-danger btn-small"
                                disabled={actionLoading}
                                onClick={() => handleCancelBooking(b)}
                              >
                                Cancel Stay
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB 3: BOOK A ROOM ===================== */}
            {tab === "book" && (
              <div className="portal-tab-content">
                <div className="section-toolbar">
                  <div>
                    <h2 className="section-heading">Reserve a Luxury Room</h2>
                    <p className="section-sub">
                      Choose your travel dates and select from our high-comfort hotel rooms in Sylhet.
                    </p>
                  </div>
                </div>

                {/* Date selection bar */}
                <div className="room-dates-bar card">
                  <div className="dates-inputs-grid">
                    <div className="form-group">
                      <label className="form-label" htmlFor="portalCheckIn">
                        📅 Check In Date
                      </label>
                      <input
                        id="portalCheckIn"
                        type="date"
                        className="input"
                        value={newCheckIn}
                        min={todayStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewCheckIn(val);
                          if (val && (!newCheckOut || newCheckOut <= val)) {
                            setNewCheckOut(addDaysStr(val, 1));
                          }
                        }}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="portalCheckOut">
                        📅 Check Out Date
                      </label>
                      <input
                        id="portalCheckOut"
                        type="date"
                        className="input"
                        value={newCheckOut}
                        min={addDaysStr(newCheckIn || todayStr, 1)}
                        onChange={(e) => setNewCheckOut(e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="roomTypeSelect">
                        🏷️ Room Category
                      </label>
                      <select
                        id="roomTypeSelect"
                        className="input"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                      >
                        <option value="ALL">All Categories</option>
                        <option value="Single">Single Room (1 Guest)</option>
                        <option value="Double">Double Room (2 Guests)</option>
                        <option value="Deluxe">Deluxe Suite (Up to 4 Guests)</option>
                      </select>
                    </div>

                    <div className="duration-pill-wrap">
                      <span className="duration-pill">
                        🌙 {nightsBetween(newCheckIn, newCheckOut)} Nights Stay
                      </span>
                    </div>
                  </div>
                </div>

                {/* Available Rooms Grid */}
                <div className="rooms-catalog-grid">
                  {availableRoomsList.map((rm) => {
                    const nights = nightsBetween(newCheckIn, newCheckOut);
                    const totalEst = nights * rm.basePrice;

                    return (
                      <div key={rm.roomId} className="room-catalog-card card">
                        <div className="catalog-img-wrap">
                          <img src={rm.image} alt={rm.typeName} className="catalog-img" />
                          <span className="catalog-room-no">Room {rm.roomNumber}</span>
                          <span className="catalog-type-badge">{rm.typeName}</span>
                        </div>

                        <div className="catalog-content">
                          <div className="catalog-header">
                            <div>
                              <h3 className="catalog-title">{rm.typeName} Room</h3>
                              <span className="catalog-capacity">
                                👥 Up to {rm.capacity} {rm.capacity === 1 ? "Guest" : "Guests"} · Floor {rm.floorNo || 1}
                              </span>
                            </div>
                            <div className="catalog-price">
                              <span className="price-amount">৳{rm.basePrice}</span>
                              <span className="price-sub">/ night</span>
                            </div>
                          </div>

                          <p className="catalog-desc">{rm.description}</p>

                          <div className="amenity-tags">
                            <span className="tag">📶 Free High-speed Wi-Fi</span>
                            <span className="tag">❄️ AC Climate Control</span>
                            <span className="tag">📺 HD Smart TV</span>
                            <span className="tag">☕ Morning Tea & Water</span>
                          </div>

                          <div className="catalog-booking-summary">
                            <div className="calc-text">
                              <span>Estimated Total ({nights} {nights === 1 ? "night" : "nights"}):</span>
                              <strong>৳{totalEst}</strong>
                            </div>

                            <button
                              type="button"
                              className="btn btn-primary btn-block"
                              onClick={() => setSelectedRoomForBooking(rm)}
                            >
                              Reserve Room {rm.roomNumber} ➔
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===================== TAB 4: SERVICES & DINING ===================== */}
            {tab === "services" && (
              <div className="portal-tab-content">
                <div className="section-toolbar">
                  <div>
                    <h2 className="section-heading">Hotel Services & Dining</h2>
                    <p className="section-sub">
                      Add gourmet breakfasts, in-room amenities, and transportation to any of your active bookings.
                    </p>
                  </div>
                </div>

                {/* Target booking selector banner */}
                <div className="card booking-target-banner">
                  <div className="target-left">
                    <label className="form-label" htmlFor="activeBookingSelect" style={{ marginBottom: 4 }}>
                      Select which booking to charge services to:
                    </label>
                    <select
                      id="activeBookingSelect"
                      className="input"
                      value={selectedBookingForService}
                      onChange={(e) => setSelectedBookingForService(e.target.value)}
                    >
                      <option value="">-- Choose a booking --</option>
                      {bookings
                        .filter((b) => b.status !== "CANCELLED")
                        .map((b) => (
                          <option key={b.bookingId} value={b.bookingId}>
                            Booking #{b.bookingId} (Room {b.roomNumber} · {b.checkIn} to {b.checkOut})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="target-help">
                    {selectedBookingForService ? (
                      <span className="badge badge-success">
                        ✅ Charging to Booking #{selectedBookingForService}
                      </span>
                    ) : (
                      <span className="badge badge-warning">
                        ⚠️ Please choose a booking to request services
                      </span>
                    )}
                  </div>
                </div>

                {/* Services Grid */}
                <div className="services-portal-grid">
                  {services.length === 0 ? (
                    <div className="card empty-banner">
                      <h4>No services available right now.</h4>
                    </div>
                  ) : (
                    services.map((s) => (
                      <div key={s.serviceId} className="service-portal-card card">
                        <div className="service-top-row">
                          <div className="service-icon-box">
                            {s.serviceName.toLowerCase().includes("breakfast")
                              ? "🍳"
                              : s.serviceName.toLowerCase().includes("laundry")
                              ? "🧺"
                              : s.serviceName.toLowerCase().includes("shuttle") || s.serviceName.toLowerCase().includes("airport")
                              ? "🚗"
                              : s.serviceName.toLowerCase().includes("spa")
                              ? "💆"
                              : "🛎️"}
                          </div>
                          <div>
                            <h4 className="service-title">{s.serviceName}</h4>
                            <span className="service-price">৳{s.unitPrice} per order</span>
                          </div>
                        </div>

                        <p className="service-desc">{s.description || "Premium hotel service provided by Hotel NIVAS staff."}</p>

                        <button
                          type="button"
                          className="btn btn-outline btn-block"
                          onClick={() => {
                            if (!selectedBookingForService && bookings.length > 0) {
                              setSelectedBookingForService(String(bookings[0].bookingId));
                            }
                            setServiceOrderModal(s);
                          }}
                        >
                          Request Service ➔
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ===================== TAB 5: PROFILE & SECURITY ===================== */}
            {tab === "profile" && (
              <div className="portal-tab-content">
                <div className="section-toolbar">
                  <div>
                    <h2 className="section-heading">My Profile & Identification</h2>
                    <p className="section-sub">
                      Update your contact information, address, and national ID for seamless check-in.
                    </p>
                  </div>
                </div>

                <div className="profile-layout-grid">
                  {/* Profile Card Left */}
                  <div className="card profile-badge-card">
                    <div className="profile-large-avatar">
                      {(profileForm.name || "G").slice(0, 2).toUpperCase()}
                    </div>
                    <h3 className="profile-big-name">{profileForm.name || "Guest User"}</h3>
                    <p className="profile-big-email">{profileForm.email}</p>
                    <div className="profile-chip-list">
                      <span className="badge badge-success">Verified Guest</span>
                      <span className="badge">Guest ID #{guest.guestId || "1"}</span>
                    </div>

                    <div className="profile-facts">
                      <div className="fact-item">
                        <span>Total Stays:</span>
                        <strong>{totalBookings}</strong>
                      </div>
                      <div className="fact-item">
                        <span>Nationality:</span>
                        <strong>{profileForm.nationality || "Bangladeshi"}</strong>
                      </div>
                      <div className="fact-item">
                        <span>National ID / Passport:</span>
                        <strong>{profileForm.idNumber || "Recorded"}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Profile Form Right */}
                  <div className="card profile-form-card">
                    <h3>Edit Profile Details</h3>
                    <p className="guest-note" style={{ marginBottom: 16 }}>
                      Changes will be saved directly to your guest record in the hotel database.
                    </p>

                    <form onSubmit={handleSaveProfile}>
                      <div className="form-grid">
                        <div className="form-group">
                          <label className="form-label" htmlFor="editName">Full Name *</label>
                          <input
                            id="editName"
                            type="text"
                            className="input"
                            value={profileForm.name}
                            onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="editPhone">Phone Number *</label>
                          <input
                            id="editPhone"
                            type="text"
                            className="input"
                            value={profileForm.phone}
                            onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="editEmail">Email Address</label>
                          <input
                            id="editEmail"
                            type="email"
                            className="input"
                            value={profileForm.email}
                            onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                            disabled
                            title="Email cannot be changed directly"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="editIdNumber">National ID / Passport No *</label>
                          <input
                            id="editIdNumber"
                            type="text"
                            className="input"
                            value={profileForm.idNumber}
                            onChange={(e) => setProfileForm({ ...profileForm, idNumber: e.target.value })}
                            placeholder="NID or Passport number"
                            required
                          />
                        </div>

                        <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                          <label className="form-label" htmlFor="editAddress">Residential Address</label>
                          <input
                            id="editAddress"
                            type="text"
                            className="input"
                            value={profileForm.address}
                            onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                            placeholder="City, District, Country"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="editNationality">Nationality</label>
                          <input
                            id="editNationality"
                            type="text"
                            className="input"
                            value={profileForm.nationality}
                            onChange={(e) => setProfileForm({ ...profileForm, nationality: e.target.value })}
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: 20 }}>
                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={profileSaving}
                        >
                          {profileSaving ? "Saving to Database..." : "Save Changes"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ===================== MODAL: BOOK ROOM CONFIRMATION ===================== */}
      {selectedRoomForBooking && (
        <div className="modal-overlay" onClick={() => setSelectedRoomForBooking(null)}>
          <div className="modal-box card fade-up" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Confirm Room Reservation</h3>
              <button type="button" className="alert-close" onClick={() => setSelectedRoomForBooking(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="modal-room-summary">
                <img
                  src={selectedRoomForBooking.image}
                  alt={selectedRoomForBooking.typeName}
                  className="modal-room-img"
                />
                <div>
                  <h4>Room {selectedRoomForBooking.roomNumber} ({selectedRoomForBooking.typeName})</h4>
                  <p className="modal-meta">
                    Capacity: Up to {selectedRoomForBooking.capacity} Guests · Floor {selectedRoomForBooking.floorNo || 1}
                  </p>
                  <p className="modal-price">৳{selectedRoomForBooking.basePrice} per night</p>
                </div>
              </div>

              <div className="modal-dates-row">
                <div>
                  <span className="lbl">Check In:</span>
                  <strong>{formatDate(newCheckIn)}</strong>
                </div>
                <div>
                  <span className="lbl">Check Out:</span>
                  <strong>{formatDate(newCheckOut)}</strong>
                </div>
                <div>
                  <span className="lbl">Duration:</span>
                  <strong>{nightsBetween(newCheckIn, newCheckOut)} Nights</strong>
                </div>
              </div>

              <div className="modal-bill-breakdown">
                <div className="row">
                  <span>Room Charge ({nightsBetween(newCheckIn, newCheckOut)} × ৳{selectedRoomForBooking.basePrice})</span>
                  <span>৳{nightsBetween(newCheckIn, newCheckOut) * selectedRoomForBooking.basePrice}</span>
                </div>
                <div className="row total">
                  <span>Total Amount Due</span>
                  <span>৳{nightsBetween(newCheckIn, newCheckOut) * selectedRoomForBooking.basePrice}</span>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: 14 }}>
                <label className="form-label" htmlFor="modalNotes">Special Requests / Preferences</label>
                <textarea
                  id="modalNotes"
                  className="input"
                  rows={2}
                  placeholder="e.g. Quiet room, extra pillow, late arrival"
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                />
              </div>

              <p className="guest-note">
                Reservation will be registered under <strong>{guest.name}</strong> (Guest ID: #{guest.guestId || "1"}).
              </p>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setSelectedRoomForBooking(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={actionLoading}
                onClick={handleConfirmBooking}
              >
                {actionLoading ? "Confirming..." : "Confirm & Save Booking"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: ORDER SERVICE ===================== */}
      {serviceOrderModal && (
        <div className="modal-overlay" onClick={() => setServiceOrderModal(null)}>
          <div className="modal-box card fade-up" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Order {serviceOrderModal.serviceName}</h3>
              <button type="button" className="alert-close" onClick={() => setServiceOrderModal(null)}>✕</button>
            </div>

            <div className="modal-body">
              <p>{serviceOrderModal.description}</p>
              <p>Unit Price: <strong>৳{serviceOrderModal.unitPrice}</strong></p>

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label" htmlFor="serviceBookingTarget">Apply to Booking</label>
                <select
                  id="serviceBookingTarget"
                  className="input"
                  value={selectedBookingForService}
                  onChange={(e) => setSelectedBookingForService(e.target.value)}
                >
                  <option value="">-- Select Booking --</option>
                  {bookings
                    .filter((b) => b.status !== "CANCELLED")
                    .map((b) => (
                      <option key={b.bookingId} value={b.bookingId}>
                        Booking #{b.bookingId} · Room {b.roomNumber} ({b.checkIn} to {b.checkOut})
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="serviceQuantity">Quantity</label>
                <input
                  id="serviceQuantity"
                  type="number"
                  className="input"
                  min="1"
                  max="10"
                  value={serviceQty}
                  onChange={(e) => setServiceQty(Number(e.target.value) || 1)}
                />
              </div>

              <div className="modal-bill-breakdown">
                <div className="row total">
                  <span>Service Total</span>
                  <span>৳{serviceQty * serviceOrderModal.unitPrice}</span>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setServiceOrderModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={actionLoading || !selectedBookingForService}
                onClick={handleOrderService}
              >
                {actionLoading ? "Submitting..." : "Submit Order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: INVOICE / VOUCHER ===================== */}
      {voucherBooking && (
        <div className="modal-overlay" onClick={() => setVoucherBooking(null)}>
          <div className="modal-box card voucher-modal fade-up" onClick={(e) => e.stopPropagation()}>
            <div className="voucher-paper">
              {/* Hotel Header */}
              <div className="voucher-header">
                <div>
                  <h2 className="voucher-hotel-name">HOTEL NIVAS</h2>
                  <p className="voucher-hotel-address">
                    Mirabazar, Sylhet 3100, Bangladesh<br />
                    Phone: +880 1823-456789 · Email: reservations@hotelnivas.com
                  </p>
                </div>
                <div className="voucher-title-wrap">
                  <span className="voucher-doc-type">OFFICIAL RECEIPT & VOUCHER</span>
                  <span className="voucher-no">VOUCHER #{voucherBooking.bookingId}</span>
                  <span className={"badge " + (voucherBooking.status === "CANCELLED" ? "badge-danger" : "badge-success")}>
                    {voucherBooking.status}
                  </span>
                </div>
              </div>

              <div className="voucher-divider" />

              {/* Guest & Reservation Grid */}
              <div className="voucher-grid">
                <div>
                  <span className="v-lbl">GUEST INFORMATION</span>
                  <strong className="v-val">{guest.name}</strong>
                  <div className="v-sub">{guest.phone} · {guest.email}</div>
                  <div className="v-sub">ID: #{voucherBooking.guestId}</div>
                </div>

                <div>
                  <span className="v-lbl">RESERVATION DETAILS</span>
                  <strong className="v-val">Room {voucherBooking.roomNumber} ({voucherBooking.roomTypeName})</strong>
                  <div className="v-sub">Check In: {formatDate(voucherBooking.checkIn)} (12:00 PM)</div>
                  <div className="v-sub">Check Out: {formatDate(voucherBooking.checkOut)} (11:00 AM)</div>
                  <div className="v-sub">Duration: {voucherBooking.nights} Nights</div>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="voucher-table-wrap">
                <table className="voucher-table">
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Rate</th>
                      <th>Qty / Nights</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>Room Charge</strong> - {voucherBooking.roomTypeName} (Room {voucherBooking.roomNumber})
                      </td>
                      <td>৳{voucherBooking.nightlyRate}</td>
                      <td>{voucherBooking.nights} Nights</td>
                      <td>৳{voucherBooking.nightlyRate * voucherBooking.nights}</td>
                    </tr>
                    {voucherBooking.total > (voucherBooking.nightlyRate * voucherBooking.nights) && (
                      <tr>
                        <td><strong>Additional Services & In-Room Dining</strong></td>
                        <td>—</td>
                        <td>1</td>
                        <td>৳{voucherBooking.total - (voucherBooking.nightlyRate * voucherBooking.nights)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals Box */}
              <div className="voucher-totals">
                <div className="totals-table">
                  <div className="t-row">
                    <span>Subtotal:</span>
                    <span>৳{voucherBooking.total}</span>
                  </div>
                  <div className="t-row">
                    <span>Paid Amount:</span>
                    <span style={{ color: "var(--success)" }}>৳{voucherBooking.paid}</span>
                  </div>
                  <div className="t-row grand-total">
                    <span>Balance Due:</span>
                    <span style={{ color: voucherBooking.due > 0 ? "var(--danger)" : "var(--success)" }}>
                      ৳{voucherBooking.due}
                    </span>
                  </div>
                </div>
              </div>

              <div className="voucher-footer">
                <p>Thank you for choosing Hotel NIVAS. We hope you enjoy your luxurious stay in Sylhet.</p>
                <div className="voucher-notice">
                  24/7 Concierge: +880 1823-456789 · Free cancellation up to 24h prior to check-in.
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => window.print()}
              >
                🖨️ Print Voucher
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setVoucherBooking(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
