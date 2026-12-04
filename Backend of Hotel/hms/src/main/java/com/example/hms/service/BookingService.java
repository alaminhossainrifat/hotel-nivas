package com.example.hms.service;

import com.example.hms.entity.Booking;
import com.example.hms.repository.BookingRepository;
import com.example.hms.repository.BookingServiceRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class BookingService {
    private final BookingRepository bookingRepository;
    private final BookingServiceRepository bookingServiceRepository;

    public BookingService(
            BookingRepository bookingRepository,
            BookingServiceRepository bookingServiceRepository
    ) {
        this.bookingRepository = bookingRepository;
        this.bookingServiceRepository = bookingServiceRepository;
    }

    private void validateBooking(Booking booking) {
        if (booking.getGuestId() == null) {
            throw new IllegalArgumentException("Guest is required.");
        }
        if (booking.getRoomId() == null) {
            throw new IllegalArgumentException("Room is required.");
        }
        if (booking.getStaffId() == null) {
            throw new IllegalArgumentException("Staff is required.");
        }
        if (booking.getCheckIn() == null || booking.getCheckOut() == null) {
            throw new IllegalArgumentException("Check-in and check-out dates are required.");
        }
        if (!booking.getCheckOut().isAfter(booking.getCheckIn())) {
            throw new IllegalArgumentException("Check-out date must be after check-in date.");
        }
        if (booking.getNightlyRate() == null || booking.getNightlyRate() <= 0) {
            throw new IllegalArgumentException("Nightly rate must be greater than 0.");
        }
        if (booking.getStatus() == null || booking.getStatus().isBlank()) {
            booking.setStatus("BOOKED");
        } else {
            booking.setStatus(booking.getStatus().trim().toUpperCase());
        }
    }

    private void checkOverlap(Booking booking, Integer ignoreId) {
        if ("CANCELLED".equalsIgnoreCase(booking.getStatus())) {
            return;
        }
        List<Booking> others = bookingRepository.findByRoomIdAndStatusNot(booking.getRoomId(), "CANCELLED");
        for (Booking other : others) {
            if (ignoreId != null && other.getBookingId().equals(ignoreId)) {
                continue;
            }
            if (booking.getCheckIn().isBefore(other.getCheckOut()) && booking.getCheckOut().isAfter(other.getCheckIn())) {
                throw new IllegalArgumentException("Room is already booked for overlapping dates (" + other.getCheckIn() + " to " + other.getCheckOut() + ").");
            }
        }
    }

    public Booking saveBooking(Booking booking) {
        validateBooking(booking);
        if (booking.getCheckIn().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Check-in date cannot be in the past.");
        }
        checkOverlap(booking, null);
        return bookingRepository.save(booking);
    }

    public List<Booking> getAllBookings() {
        return bookingRepository.findAll();
    }

    public Booking getBookingById(Integer id) {
        return bookingRepository.findById(id).orElse(null);
    }

    public Booking updateBooking(Integer id, Booking booking) {
        Booking existing = getBookingById(id);
        if (existing == null) {
            return null;
        }
        validateBooking(booking);
        if (!booking.getCheckIn().equals(existing.getCheckIn()) && booking.getCheckIn().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Check-in date cannot be moved to the past.");
        }
        checkOverlap(booking, id);
        existing.setGuestId(booking.getGuestId());
        existing.setRoomId(booking.getRoomId());
        existing.setStaffId(booking.getStaffId());
        existing.setCheckIn(booking.getCheckIn());
        existing.setCheckOut(booking.getCheckOut());
        existing.setNightlyRate(booking.getNightlyRate());
        existing.setStatus(booking.getStatus());
        existing.setNotes(booking.getNotes());
        return bookingRepository.save(existing);
    }

    public void deleteBooking(Integer id) {
        bookingRepository.deleteById(id);
    }

    public Map<String, Object> getBookingTotal(Integer id) {
        Booking booking = getBookingById(id);
        if (booking == null) {
            throw new IllegalArgumentException("Booking not found with ID: " + id);
        }
        long nights = 0;
        if (booking.getCheckIn() != null && booking.getCheckOut() != null) {
            nights = Math.max(0, ChronoUnit.DAYS.between(booking.getCheckIn(), booking.getCheckOut()));
        }
        double rate = booking.getNightlyRate() != null ? booking.getNightlyRate() : 0.0;
        double roomCharge = nights * rate;

        double serviceCharge = 0.0;
        List<com.example.hms.entity.BookingService> services = bookingServiceRepository.findByBookingId(id);
        for (com.example.hms.entity.BookingService bs : services) {
            int qty = bs.getQuantity() != null ? bs.getQuantity() : 0;
            double unit = bs.getUnitPrice() != null ? bs.getUnitPrice() : 0.0;
            serviceCharge += qty * unit;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("bookingId", id);
        result.put("nights", nights);
        result.put("roomCharge", roomCharge);
        result.put("serviceCharge", serviceCharge);
        result.put("total", roomCharge + serviceCharge);
        return result;
    }
}
