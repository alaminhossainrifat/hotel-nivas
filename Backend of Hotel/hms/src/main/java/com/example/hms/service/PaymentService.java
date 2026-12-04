package com.example.hms.service;

import com.example.hms.entity.Payment;
import com.example.hms.repository.PaymentRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class PaymentService {
    private final PaymentRepository paymentRepository;

    public PaymentService(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    private void normalizeAndValidate(Payment payment) {
        if (payment.getBookingId() == null) {
            throw new IllegalArgumentException("Booking is required.");
        }
        if (payment.getReceivedBy() == null || payment.getReceivedBy().isBlank()) {
            payment.setReceivedBy("1");
        }
        if (payment.getAmount() == null || payment.getAmount() <= 0) {
            throw new IllegalArgumentException("Payment amount must be greater than 0.");
        }
        if (payment.getPaymentDate() == null) {
            payment.setPaymentDate(LocalDate.now());
        }
        if (payment.getMethod() != null) {
            String m = payment.getMethod().trim();
            if (m.equalsIgnoreCase("bkash") || m.equalsIgnoreCase("mobile banking")) payment.setMethod("Bkash");
            else if (m.equalsIgnoreCase("cash")) payment.setMethod("Cash");
            else if (m.equalsIgnoreCase("card")) payment.setMethod("Card");
            else if (m.equalsIgnoreCase("bank transfer")) payment.setMethod("Bank Transfer");
        }
        if (payment.getStatus() != null) {
            String s = payment.getStatus().trim().toUpperCase();
            if (s.equals("PAID") || s.equals("COMPLETED")) payment.setStatus("COMPLETED");
            else if (s.equals("PARTIAL") || s.equals("PENDING")) payment.setStatus("PENDING");
            else if (s.equals("REFUNDED")) payment.setStatus("REFUNDED");
        } else {
            payment.setStatus("COMPLETED");
        }
    }

    public Payment savePayment(Payment payment) {
        normalizeAndValidate(payment);
        return paymentRepository.save(payment);
    }

    public List<Payment> getAllPayments() {
        return paymentRepository.findAll();
    }

    public Payment getPaymentById(Integer id) {
        return paymentRepository.findById(id).orElse(null);
    }

    public Payment updatePayment(Integer id, Payment payment) {
        Payment existing = getPaymentById(id);
        if (existing == null) {
            return null;
        }
        normalizeAndValidate(payment);
        existing.setBookingId(payment.getBookingId());
        existing.setReceivedBy(payment.getReceivedBy());
        existing.setAmount(payment.getAmount());
        existing.setPaymentDate(payment.getPaymentDate());
        existing.setMethod(payment.getMethod());
        existing.setStatus(payment.getStatus());
        return paymentRepository.save(existing);
    }

    public void deletePayment(Integer id) {
        paymentRepository.deleteById(id);
    }
}
