package com.example.hms.service;

import com.example.hms.entity.BookingService;
import com.example.hms.repository.BookingServiceRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class BookingServiceService {
    private final BookingServiceRepository bookingServiceRepository;

    public BookingServiceService(BookingServiceRepository bookingServiceRepository) {
        this.bookingServiceRepository = bookingServiceRepository;
    }

    private void normalizeAndValidate(BookingService bs) {
        if (bs.getBookingId() == null) {
            throw new IllegalArgumentException("Booking is required.");
        }
        if (bs.getServiceId() == null) {
            throw new IllegalArgumentException("Service is required.");
        }
        if (bs.getQuantity() == null || bs.getQuantity() <= 0) {
            throw new IllegalArgumentException("Quantity must be greater than 0.");
        }
        if (bs.getUnitPrice() == null || bs.getUnitPrice() <= 0) {
            throw new IllegalArgumentException("Unit price must be greater than 0.");
        }
        if (bs.getServiceDate() == null) {
            bs.setServiceDate(LocalDate.now());
        }
    }

    public BookingService saveBookingService(BookingService bookingService) {
        normalizeAndValidate(bookingService);
        return bookingServiceRepository.save(bookingService);
    }

    public List<BookingService> getAllBookingServices() {
        return bookingServiceRepository.findAll();
    }

    public BookingService getBookingServiceById(Integer id) {
        return bookingServiceRepository.findById(id).orElse(null);
    }

    public BookingService updateBookingService(Integer id, BookingService bookingService) {
        BookingService existing = getBookingServiceById(id);
        if (existing == null) {
            return null;
        }
        normalizeAndValidate(bookingService);
        existing.setBookingId(bookingService.getBookingId());
        existing.setServiceId(bookingService.getServiceId());
        existing.setQuantity(bookingService.getQuantity());
        existing.setUnitPrice(bookingService.getUnitPrice());
        existing.setServiceDate(bookingService.getServiceDate());
        return bookingServiceRepository.save(existing);
    }

    public void deleteBookingService(Integer id) {
        bookingServiceRepository.deleteById(id);
    }
}
