import { addDaysToDateStr, getNowInTimezone } from './availability';
import type {
  Clinic,
  ClinicHoliday,
  Doctor,
  DoctorBreak,
  Service,
  WeeklySchedule,
} from './types';

export const DEMO_CLINIC_ID = 'aarogyam-skin-laser';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'vaghelajayendra031@gmail.com';

export const DEMO_CLINIC: Clinic = {
  id: DEMO_CLINIC_ID,
  name: 'Aarogyam Skin & Laser Clinic',
  slug: 'aarogyam-skin-laser',
  timezone: 'Asia/Kolkata',
  phone: '+91 261 248 9104',
  email: 'care@aarogyamskin.demo',
  address: 'Suite 304, Meridian Medical Square, Ring Road, Surat, Gujarat 395002 (Demonstration Address)',
  hoursSummary: 'Monday – Saturday, 09:30 AM – 06:30 PM IST (Sunday Closed)',
  isActive: true,
};

const WEEKDAY_MORNING_EVENING: WeeklySchedule = {
  '0': { enabled: false, startTime: '09:30', endTime: '17:30' },
  '1': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '2': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '3': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '4': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '5': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '6': { enabled: true, startTime: '10:00', endTime: '14:30' },
};

const SHIFT_B_SCHEDULE: WeeklySchedule = {
  '0': { enabled: false, startTime: '10:00', endTime: '18:00' },
  '1': { enabled: true, startTime: '10:30', endTime: '18:30' },
  '2': { enabled: true, startTime: '10:30', endTime: '18:30' },
  '3': { enabled: true, startTime: '10:30', endTime: '18:30' },
  '4': { enabled: true, startTime: '10:30', endTime: '18:30' },
  '5': { enabled: true, startTime: '10:30', endTime: '18:30' },
  '6': { enabled: true, startTime: '10:00', endTime: '15:00' },
};

const TRICHOLOGY_SCHEDULE: WeeklySchedule = {
  '0': { enabled: false, startTime: '10:00', endTime: '17:00' },
  '1': { enabled: true, startTime: '10:00', endTime: '17:00' },
  '2': { enabled: true, startTime: '10:00', endTime: '17:00' },
  '3': { enabled: false, startTime: '10:00', endTime: '17:00' },
  '4': { enabled: true, startTime: '10:00', endTime: '17:00' },
  '5': { enabled: true, startTime: '10:00', endTime: '17:00' },
  '6': { enabled: true, startTime: '10:00', endTime: '16:00' },
};

export const DEMO_SERVICES: Service[] = [
  {
    id: 'svc-general-derm',
    clinicId: DEMO_CLINIC_ID,
    name: 'General Dermatology Consultation',
    description:
      'Comprehensive evaluation for rashes, eczema, psoriasis, fungal infections, pigmentation concerns, and preventive skin health planning.',
    durationMinutes: 30,
    bufferMinutes: 10,
    priceInr: 700,
    isActive: true,
  },
  {
    id: 'svc-acne-care',
    clinicId: DEMO_CLINIC_ID,
    name: 'Acne & Scar Consultation',
    description:
      'Targeted clinical diagnosis for hormonal, nodular, and persistent acne along with post-acne scar grading and evidence-based regimen planning.',
    durationMinutes: 30,
    bufferMinutes: 15,
    priceInr: 850,
    isActive: true,
  },
  {
    id: 'svc-hair-scalp',
    clinicId: DEMO_CLINIC_ID,
    name: 'Hair and Scalp Consultation',
    description:
      'Trichoscopy-guided assessment for hair thinning, pattern hair loss, dandruff, and scalp sensitivity with personalized medical protocols.',
    durationMinutes: 45,
    bufferMinutes: 15,
    priceInr: 1000,
    isActive: true,
  },
  {
    id: 'svc-skin-treatment',
    clinicId: DEMO_CLINIC_ID,
    name: 'Skin Treatment & Laser Assessment',
    description:
      'Pre-procedure clinical skin mapping for Q-switch laser toning, chemical peels, melasma care, and safe Fitzpatrick IV–V laser calibration.',
    durationMinutes: 45,
    bufferMinutes: 15,
    priceInr: 1200,
    isActive: true,
  },
  {
    id: 'svc-followup-review',
    clinicId: DEMO_CLINIC_ID,
    name: 'Follow-Up Skin Review',
    description:
      'Focused progress review for existing patients adjusting topical prescriptions, laser intervals, or maintenance care.',
    durationMinutes: 15,
    bufferMinutes: 5,
    priceInr: 450,
    isActive: true,
  },
];

export const DEMO_DOCTORS: Doctor[] = [
  {
    id: 'dr-priya-sharma',
    clinicId: DEMO_CLINIC_ID,
    name: 'Dr. Priya Sharma',
    qualifications: 'MBBS, MD (Dermatology, Venereology & Leprology)',
    specialty: 'Chief Dermatologist & Laser Specialist',
    description:
      'Fictional demonstration clinician specializing in medical dermatology, pigmentation disorders, and safe energy-based laser protocols for Indian skin types. Over 12 years of simulated clinical practice.',
    imageUrl: '/images/doctor-priya.jpg',
    serviceIds: [
      'svc-general-derm',
      'svc-acne-care',
      'svc-skin-treatment',
      'svc-followup-review',
    ],
    weeklySchedule: WEEKDAY_MORNING_EVENING,
    isActive: true,
  },
  {
    id: 'dr-ravi-sharma',
    clinicId: DEMO_CLINIC_ID,
    name: 'Dr. Ravi Sharma',
    qualifications: 'MBBS, MD (Dermatology), DDVL',
    specialty: 'Clinical Dermatology & Acne Management',
    description:
      'Fictional demonstration physician focused on chronic inflammatory skin disorders, adolescent and adult acne therapy, allergy patch evaluation, and long-term barrier restoration.',
    imageUrl: '/images/doctor-ravi.jpg',
    serviceIds: [
      'svc-general-derm',
      'svc-acne-care',
      'svc-followup-review',
    ],
    weeklySchedule: SHIFT_B_SCHEDULE,
    isActive: true,
  },
  {
    id: 'dr-kavita-kulkarni',
    clinicId: DEMO_CLINIC_ID,
    name: 'Dr. Kavita Kulkarni',
    qualifications: 'MBBS, MD (Dermatology), Fellowship in Trichology',
    specialty: 'Hair, Scalp & Aesthetic Dermatology',
    description:
      'Fictional demonstration specialist combining diagnostic trichoscopy with gentle medical aesthetics, chemical peel planning, and holistic scalp health consultations.',
    imageUrl: '/images/doctor-kavita.jpg',
    serviceIds: [
      'svc-general-derm',
      'svc-hair-scalp',
      'svc-skin-treatment',
      'svc-followup-review',
    ],
    weeklySchedule: TRICHOLOGY_SCHEDULE,
    isActive: true,
  },
];

export function buildDemoBreaks(): DoctorBreak[] {
  const { dateStr: today } = getNowInTimezone(DEMO_CLINIC.timezone);
  const tomorrow = addDaysToDateStr(today, 1);
  return [
    {
      id: `brk-priya-lunch-${tomorrow}`,
      clinicId: DEMO_CLINIC_ID,
      doctorId: 'dr-priya-sharma',
      date: tomorrow,
      startTime: '13:00',
      endTime: '14:00',
      reason: 'Scheduled lunch & laser calibration',
    },
    {
      id: `brk-ravi-rounds-${tomorrow}`,
      clinicId: DEMO_CLINIC_ID,
      doctorId: 'dr-ravi-sharma',
      date: tomorrow,
      startTime: '13:30',
      endTime: '14:30',
      reason: 'Midday clinical review',
    },
  ];
}

export function buildDemoHolidays(): ClinicHoliday[] {
  const { dateStr: today } = getNowInTimezone(DEMO_CLINIC.timezone);
  const futureHoliday = addDaysToDateStr(today, 14);
  return [
    {
      id: `hol-clinic-maintenance-${futureHoliday}`,
      clinicId: DEMO_CLINIC_ID,
      date: futureHoliday,
      reason: 'Annual laser equipment calibration & staff training',
    },
  ];
}

export interface DemoAppointmentSeed {
  doctorId: string;
  serviceId: string;
  daysFromToday: number;
  startTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  status: 'pending' | 'confirmed';
  notes: string;
}

export const DEMO_APPOINTMENT_SEEDS: DemoAppointmentSeed[] = [
  {
    doctorId: 'dr-priya-sharma',
    serviceId: 'svc-general-derm',
    daysFromToday: 1,
    startTime: '10:00',
    patientName: 'Ananya Patel (Demo)',
    patientPhone: '+91 98250 11021',
    patientEmail: 'ananya.demo@example.com',
    status: 'confirmed',
    notes: 'Seasonal facial dryness and redness check.',
  },
  {
    doctorId: 'dr-priya-sharma',
    serviceId: 'svc-skin-treatment',
    daysFromToday: 1,
    startTime: '11:30',
    patientName: 'Rohan Mehta (Demo)',
    patientPhone: '+91 98250 11022',
    patientEmail: 'rohan.demo@example.com',
    status: 'pending',
    notes: 'First-time laser pigmentation assessment.',
  },
  {
    doctorId: 'dr-ravi-sharma',
    serviceId: 'svc-acne-care',
    daysFromToday: 1,
    startTime: '11:00',
    patientName: 'Sneha Joshi (Demo)',
    patientPhone: '+91 98250 11023',
    patientEmail: '',
    status: 'confirmed',
    notes: 'Recurring jawline acne consultation.',
  },
  {
    doctorId: 'dr-kavita-kulkarni',
    serviceId: 'svc-hair-scalp',
    daysFromToday: 2,
    startTime: '10:30',
    patientName: 'Vikram Desai (Demo)',
    patientPhone: '+91 98250 11024',
    patientEmail: 'vikram.demo@example.com',
    status: 'pending',
    notes: 'Diffuse hair thinning evaluation over past 6 months.',
  },
];
