package com.example.hms.service;

import com.example.hms.entity.Staff;
import com.example.hms.repository.StaffRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class StaffService {
    private final StaffRepository staffRepository;

    public StaffService(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    public Staff saveStaff(Staff staff) {
        if (staff.getName() == null || staff.getName().isBlank()) {
            throw new IllegalArgumentException("Staff name is required.");
        }
        if (staff.getUsername() == null || staff.getUsername().isBlank()) {
            throw new IllegalArgumentException("Username is required.");
        }
        if (staff.getPassword() == null || staff.getPassword().isBlank()) {
            throw new IllegalArgumentException("Password is required.");
        }
        if (staff.getRoleId() == null) {
            throw new IllegalArgumentException("Role is required.");
        }
        if (staff.getSalary() == null || staff.getSalary() <= 0) {
            throw new IllegalArgumentException("Salary must be greater than 0.");
        }
        if (staff.getJoinDate() == null) {
            staff.setJoinDate(LocalDate.now());
        }
        if (staff.getIsActive() == null) {
            staff.setIsActive(true);
        }
        staff.setPasswordHash(staff.getPassword());
        return staffRepository.save(staff);
    }

    public List<Staff> getAllStaff() {
        return staffRepository.findAll();
    }

    public Staff getStaffById(Integer id) {
        return staffRepository.findById(id).orElse(null);
    }

    public Staff updateStaff(Integer id, Staff staff) {
        Staff existing = getStaffById(id);
        if (existing == null) {
            return null;
        }
        existing.setName(staff.getName());
        existing.setPhone(staff.getPhone());
        existing.setEmail(staff.getEmail());
        existing.setUsername(staff.getUsername());
        if (staff.getPassword() != null && !staff.getPassword().isBlank()) {
            existing.setPassword(staff.getPassword());
            existing.setPasswordHash(staff.getPassword());
        }
        existing.setRoleId(staff.getRoleId());
        existing.setSalary(staff.getSalary());
        if (staff.getJoinDate() != null) {
            existing.setJoinDate(staff.getJoinDate());
        }
        existing.setShift(staff.getShift());
        if (staff.getIsActive() != null) {
            existing.setIsActive(staff.getIsActive());
        }
        return staffRepository.save(existing);
    }

    public void deleteStaff(Integer id) {
        staffRepository.deleteById(id);
    }
}
