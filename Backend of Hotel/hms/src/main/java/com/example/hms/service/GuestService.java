package com.example.hms.service;

import com.example.hms.entity.Guest;
import com.example.hms.repository.GuestRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class GuestService {

    private final GuestRepository guestRepository;

    public GuestService(GuestRepository guestRepository) {
        this.guestRepository = guestRepository;
    }

    public Guest saveGuest(Guest guest) {
        if (guest.getName() == null || guest.getName().isBlank()) {
            throw new IllegalArgumentException("Guest name is required.");
        }
        if (guest.getIdNumber() == null || guest.getIdNumber().isBlank()) {
            guest.setIdNumber("GUEST-" + System.currentTimeMillis());
        }
        return guestRepository.save(guest);
    }

    public List<Guest> getAllGuests() {
        return guestRepository.findAll();
    }

    public Optional<Guest> getGuestById(Integer id) {
        return guestRepository.findById(id);
    }

    public Guest updateGuest(Integer id, Guest updatedGuest) {
        return guestRepository.findById(id).map(guest -> {
            guest.setName(updatedGuest.getName());
            guest.setPhone(updatedGuest.getPhone());
            guest.setEmail(updatedGuest.getEmail());
            guest.setAddress(updatedGuest.getAddress());
            guest.setNationality(updatedGuest.getNationality());
            if (updatedGuest.getIdNumber() != null && !updatedGuest.getIdNumber().isBlank()) {
                guest.setIdNumber(updatedGuest.getIdNumber());
            }
            return guestRepository.save(guest);
        }).orElseThrow(() -> new IllegalArgumentException("Guest not found with ID: " + id));
    }

    public void deleteGuest(Integer id) {
        guestRepository.deleteById(id);
    }
}
