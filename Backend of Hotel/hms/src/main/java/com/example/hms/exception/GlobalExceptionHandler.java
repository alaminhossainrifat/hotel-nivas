package com.example.hms.exception;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private ResponseEntity<Map<String, Object>> buildError(HttpStatus status, String message) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        return ResponseEntity.status(status).body(body);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgument(IllegalArgumentException ex) {
        return buildError(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadableJson(HttpMessageNotReadableException ex) {
        return buildError(
                HttpStatus.BAD_REQUEST,
                "Invalid input format. Please check date (YYYY-MM-DD), number, and required fields."
        );
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        Throwable root = ex.getMostSpecificCause();
        String raw = root != null && root.getMessage() != null ? root.getMessage() : ex.getMessage();
        String lower = raw != null ? raw.toLowerCase() : "";

        String friendly = "Database constraint violation.";
        if (lower.contains("foreign key constraint fails")) {
            if (lower.contains("guest_id")) {
                friendly = "Invalid Guest ID: selected guest does not exist in database.";
            } else if (lower.contains("room_id")) {
                friendly = "Invalid Room ID: selected room does not exist in database.";
            } else if (lower.contains("staff_id") || lower.contains("received_by") || lower.contains("reported_by")) {
                friendly = "Invalid Staff ID: selected staff member does not exist in database.";
            } else if (lower.contains("booking_id")) {
                friendly = "Invalid Booking ID: selected booking does not exist in database.";
            } else if (lower.contains("service_id")) {
                friendly = "Invalid Service ID: selected service does not exist in database.";
            } else if (lower.contains("role_id")) {
                friendly = "Invalid Role ID: selected role does not exist in database.";
            } else if (lower.contains("room_type_id")) {
                friendly = "Invalid Room Type ID: selected room type does not exist.";
            } else if (lower.contains("status_id")) {
                friendly = "Invalid Room Status ID: selected status does not exist.";
            } else if (lower.contains("delete") || lower.contains("cannot delete or update a parent row")) {
                friendly = "Cannot delete this record because it is referenced by other records (bookings, payments, or tasks).";
            } else {
                friendly = "Referenced record does not exist (Foreign Key error).";
            }
        } else if (lower.contains("duplicate entry")) {
            if (lower.contains("type_name")) {
                friendly = "This room type name already exists in the database.";
            } else if (lower.contains("room_number")) {
                friendly = "This room number already exists.";
            } else if (lower.contains("username")) {
                friendly = "This username is already taken.";
            } else if (lower.contains("id_number")) {
                friendly = "A guest with this ID Number already exists.";
            } else if (lower.contains("service_name")) {
                friendly = "A service with this name already exists.";
            } else if (lower.contains("status_name")) {
                friendly = "This room status already exists.";
            } else if (lower.contains("role_name")) {
                friendly = "This role already exists.";
            } else {
                friendly = "A record with this unique value already exists.";
            }
        } else if (lower.contains("check constraint")) {
            if (lower.contains("chk_booking_dates")) {
                friendly = "Check-out date must be after check-in date.";
            } else if (lower.contains("chk_booking_rate") || lower.contains("chk_payment_amount") || lower.contains("chk_bs_price") || lower.contains("chk_staff_salary") || lower.contains("chk_service_price")) {
                friendly = "Amount, rate, price, or salary must be greater than 0.";
            } else if (lower.contains("chk_booking_status")) {
                friendly = "Booking status must be one of: BOOKED, CHECKED_IN, CHECKED_OUT, CANCELLED.";
            } else if (lower.contains("chk_payment_method")) {
                friendly = "Payment method must be one of: Cash, Card, Bkash, Bank Transfer.";
            } else if (lower.contains("chk_payment_status")) {
                friendly = "Payment status must be one of: COMPLETED, PENDING, REFUNDED.";
            } else if (lower.contains("chk_house_status")) {
                friendly = "Housekeeping status must be one of: PENDING, IN_PROGRESS, COMPLETED.";
            } else if (lower.contains("chk_maint_status")) {
                friendly = "Maintenance status must be one of: OPEN, IN_PROGRESS, RESOLVED.";
            } else if (lower.contains("chk_maint_dates")) {
                friendly = "Resolved date cannot be earlier than reported date.";
            } else if (lower.contains("chk_staff_shift")) {
                friendly = "Staff shift must be Day, Night, or Morning.";
            } else {
                friendly = "Value violates a database validation rule: " + raw;
            }
        } else if (lower.contains("cannot be null") || lower.contains("doesn't have a default value")) {
            friendly = "A required field is missing: " + raw;
        }

        return buildError(HttpStatus.BAD_REQUEST, friendly);
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleRuntime(RuntimeException ex) {
        return buildError(
                HttpStatus.BAD_REQUEST,
                ex.getMessage() != null ? ex.getMessage() : "Operation failed."
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGeneral(Exception ex) {
        return buildError(
                HttpStatus.INTERNAL_SERVER_ERROR,
                ex.getMessage() != null ? ex.getMessage() : "Unexpected server error."
        );
    }
}
