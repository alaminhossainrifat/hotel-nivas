package com.example.hms.service;

import com.example.hms.entity.Maintenance;
import com.example.hms.repository.MaintenanceRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class MaintenanceService {
    private final MaintenanceRepository maintenanceRepository;

    public MaintenanceService(MaintenanceRepository maintenanceRepository) {
        this.maintenanceRepository = maintenanceRepository;
    }

    private void normalizeAndValidate(Maintenance m) {
        if (m.getRoomId() == null) {
            throw new IllegalArgumentException("Room is required.");
        }
        if (m.getReportedBy() == null || m.getReportedBy().isBlank()) {
            m.setReportedBy("1");
        }
        if (m.getIssueDescription() == null || m.getIssueDescription().isBlank()) {
            throw new IllegalArgumentException("Issue description is required.");
        }
        if (m.getReportedDate() == null) {
            m.setReportedDate(LocalDate.now());
        }
        if (m.getStatus() == null || m.getStatus().isBlank()) {
            m.setStatus("OPEN");
        } else {
            String s = m.getStatus().trim().toUpperCase().replace(" ", "_");
            m.setStatus(s);
        }
        if (m.getResolvedDate() != null && m.getResolvedDate().isBefore(m.getReportedDate())) {
            throw new IllegalArgumentException("Resolved date cannot be earlier than reported date.");
        }
    }

    public Maintenance saveMaintenance(Maintenance maintenance) {
        normalizeAndValidate(maintenance);
        return maintenanceRepository.save(maintenance);
    }

    public List<Maintenance> getAllMaintenance() {
        return maintenanceRepository.findAll();
    }

    public Maintenance getMaintenanceById(Integer id) {
        return maintenanceRepository.findById(id).orElse(null);
    }

    public Maintenance updateMaintenance(Integer id, Maintenance maintenance) {
        Maintenance existing = getMaintenanceById(id);
        if (existing == null) {
            return null;
        }
        normalizeAndValidate(maintenance);
        existing.setRoomId(maintenance.getRoomId());
        existing.setReportedBy(maintenance.getReportedBy());
        existing.setIssueDescription(maintenance.getIssueDescription());
        existing.setReportedDate(maintenance.getReportedDate());
        existing.setStatus(maintenance.getStatus());
        existing.setResolvedDate(maintenance.getResolvedDate());
        return maintenanceRepository.save(existing);
    }

    public void deleteMaintenance(Integer id) {
        maintenanceRepository.deleteById(id);
    }
}
