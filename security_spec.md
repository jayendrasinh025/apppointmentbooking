# Security Specification — Aarogyam Skin & Laser Clinic (Nexbot Platform)

## Data Invariants
1. **Strict PII Isolation**: Anonymous users can never read `appointments`, `profiles`, or `contact_inquiries`. Public real-time availability reads strictly from PII-free `slot_locks`, `doctors`, `services`, `doctor_breaks`, and `clinic_holidays`.
2. **No Self-Privilege Escalation**: Users cannot create or mutate their own `profiles/{uid}` role (`clinic_admin` vs `receptionist`) or switch `clinicId`. Only a verified `clinic_admin` (or verified bootstrapped owner) may manage staff roles.
3. **Clinic Isolation**: Active staff (`clinic_admin` or `receptionist`) can only read or mutate `appointments` belonging to their own `clinicId`. Inactive staff (`isActive == false`) are denied all administrative access.
4. **Atomic Booking & Double-Booking Guard**: Creating an appointment requires creating its corresponding `slot_locks/{lockId}` atomically in the same transaction (`existsAfter`), verifying active clinic, active doctor, active service, and initial status `pending`. Duplicate `slot_locks` creation fails atomically.
5. **Terminal State & Action Allowlists**: Cancelled and completed appointments are locked against receptionist edits; every update uses strict `affectedKeys().hasOnly(...)` allowlists wrapped in `isValidAppointment(incoming())`.
6. **Temporal & Structural Integrity**: `createdAt` and `updatedAt` are validated against `request.time`; all IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars); every string and array enforces explicit `.size()` bounds.

## The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Anonymous Patient PII Read**: Unauthenticated `get`/`list` on `/appointments/{id}` -> `PERMISSION_DENIED`.
2. **Anonymous Staff Profile Scrape**: Unauthenticated `get`/`list` on `/profiles/{uid}` -> `PERMISSION_DENIED`.
3. **Self-Assigned Clinic Admin**: Signed-in non-admin creates `/profiles/{selfUid}` with `role: "clinic_admin"` -> `PERMISSION_DENIED`.
4. **Cross-Clinic Role/Tenant Hop**: Receptionist updates `/profiles/{selfUid}` changing `clinicId` or `role` -> `PERMISSION_DENIED`.
5. **Inactive Staff Access**: Staff profile with `isActive: false` reads `/appointments/{id}` -> `PERMISSION_DENIED`.
6. **Public Appointment Cancellation**: Anonymous user sends `update` setting `status: "cancelled"` on `/appointments/{id}` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Booking creation payload includes extra ghost key `isApproved: true` -> `PERMISSION_DENIED`.
8. **Booking Inactive Doctor**: Patient attempts to create appointment referencing a doctor with `isActive: false` -> `PERMISSION_DENIED`.
9. **Orphaned Slot Lock Without Appointment**: Anonymous client creates `/slot_locks/{lockId}` without atomically creating `/appointments/{appointmentId}` -> `PERMISSION_DENIED`.
10. **Status Shortcutting on Create**: Patient creates appointment with `status: "confirmed"` instead of `"pending"` -> `PERMISSION_DENIED`.
11. **Receptionist Doctor Deletion / Admin Escalation**: Receptionist attempts to modify `/doctors/{doctorId}` or `/services/{serviceId}` -> `PERMISSION_DENIED`.
12. **ID Poisoning & Payload Bloat**: Document ID > 128 chars or `notes` > 500 chars -> `PERMISSION_DENIED`.
