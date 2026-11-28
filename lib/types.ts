export type StaffRole = 'clinic_admin' | 'receptionist';

export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export type DayKey = '0' | '1' | '2' | '3' | '4' | '5' | '6';

export interface DaySchedule {
  enabled: boolean;
  startTime: string; // HH:MM (24h)
  endTime: string;   // HH:MM (24h)
}

export type WeeklySchedule = Record<DayKey, DaySchedule>;

export interface Clinic {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  phone: string;
  email: string;
  address: string;
  hoursSummary: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffProfile {
  uid: string;
  clinicId: string;
  fullName: string;
  email: string;
  role: StaffRole;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Doctor {
  id: string;
  clinicId: string;
  name: string;
  qualifications: string;
  specialty: string;
  description: string;
  imageUrl: string;
  serviceIds: string[];
  weeklySchedule: WeeklySchedule;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Service {
  id: string;
  clinicId: string;
  name: string;
  description: string;
  durationMinutes: number;
  bufferMinutes: number;
  priceInr: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface DoctorBreak {
  id: string;
  clinicId: string;
  doctorId: string;
  date: string;      // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  reason: string;
  createdAt?: string;
}

export interface ClinicHoliday {
  id: string;
  clinicId: string;
  date: string;      // YYYY-MM-DD
  reason: string;
  createdAt?: string;
}

export interface SlotLock {
  id: string;
  clinicId: string;
  doctorId: string;
  date: string;      // YYYY-MM-DD
  slotTime: string;  // HH:MM
  slotCode: string;  // HHMM
  appointmentId: string;
  createdAt?: string;
}

export interface Appointment {
  id: string;
  bookingReference: string;
  clinicId: string;
  doctorId: string;
  serviceId: string;
  doctorName: string;
  serviceName: string;
  durationMinutes: number;
  bufferMinutes: number;
  priceInr: number;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  appointmentDate: string; // YYYY-MM-DD
  startTime: string;       // HH:MM
  startCode: string;       // HHMM
  endTime: string;         // HH:MM
  bufferEndTime: string;   // HH:MM
  lockIds: string[];
  status: AppointmentStatus;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContactInquiry {
  id: string;
  clinicId: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  createdAt?: string;
}

export interface AvailableSlot {
  startTime: string;
  startCode: string;
  endTime: string;
  bufferEndTime: string;
  label: string;
  lockIds: string[];
}

export interface BookingInput {
  clinicId: string;
  doctorId: string;
  serviceId: string;
  appointmentDate: string;
  startTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  notes: string;
}

export interface AvailabilityResult {
  slots: AvailableSlot[];
  reason?: string;
}
