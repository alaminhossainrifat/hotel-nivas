package com.example.hms.service;

import com.example.hms.entity.HousekeepingTask;
import com.example.hms.repository.HousekeepingTaskRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class HousekeepingTaskService {
    private final HousekeepingTaskRepository housekeepingTaskRepository;

    public HousekeepingTaskService(HousekeepingTaskRepository housekeepingTaskRepository) {
        this.housekeepingTaskRepository = housekeepingTaskRepository;
    }

    private void normalizeAndValidate(HousekeepingTask task) {
        if (task.getRoomId() == null) {
            throw new IllegalArgumentException("Room is required.");
        }
        if (task.getStaffId() == null) {
            throw new IllegalArgumentException("Staff member is required.");
        }
        if (task.getTaskDate() == null) {
            task.setTaskDate(LocalDate.now());
        }
        if (task.getStatus() == null || task.getStatus().isBlank()) {
            task.setStatus("PENDING");
        } else {
            task.setStatus(task.getStatus().trim().toUpperCase().replace(" ", "_"));
        }
    }

    public HousekeepingTask saveHousekeepingTask(HousekeepingTask task) {
        normalizeAndValidate(task);
        return housekeepingTaskRepository.save(task);
    }

    public List<HousekeepingTask> getAllHousekeepingTasks() {
        return housekeepingTaskRepository.findAll();
    }

    public HousekeepingTask getHousekeepingTaskById(Integer id) {
        return housekeepingTaskRepository.findById(id).orElse(null);
    }

    public HousekeepingTask updateHousekeepingTask(Integer id, HousekeepingTask task) {
        HousekeepingTask existing = getHousekeepingTaskById(id);
        if (existing == null) {
            return null;
        }
        normalizeAndValidate(task);
        existing.setRoomId(task.getRoomId());
        existing.setStaffId(task.getStaffId());
        existing.setTaskDate(task.getTaskDate());
        existing.setStatus(task.getStatus());
        existing.setRemarks(task.getRemarks());
        return housekeepingTaskRepository.save(existing);
    }

    public void deleteHousekeepingTask(Integer id) {
        housekeepingTaskRepository.deleteById(id);
    }
}
