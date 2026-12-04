package com.example.hms.service;

import com.example.hms.entity.Booking;
import com.example.hms.repository.BookingRepository;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class BookingService {
    private final BookingRepository bookingRepository;

    public BookingService(BookingRepository bookingRepository) {
        this.bookingRepository = bookingRepository;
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
}
