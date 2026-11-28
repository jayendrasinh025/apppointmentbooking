import { z } from 'zod';

export const bookingFormSchema = z.object({
  clinicId: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  doctorId: z.string().min(1, 'Please choose a doctor.').max(64).regex(/^[a-zA-Z0-9_-]+$/),
  serviceId: z.string().min(1, 'Please choose a service.').max(64).regex(/^[a-zA-Z0-9_-]+$/),
  appointmentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid appointment date.'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Please choose an available time slot.'),
  patientName: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(120, 'Name must be 120 characters or fewer.'),
  patientPhone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number.')
    .max(24, 'Phone number is too long.')
    .regex(/^[+\d\s()-]{7,24}$/, 'Phone number may contain digits, spaces, +, -, and parentheses.'),
  patientEmail: z
    .string()
    .trim()
    .max(120, 'Email must be 120 characters or fewer.')
    .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Please enter a valid email address or leave blank.',
    }),
  notes: z
    .string()
    .trim()
    .max(500, 'Appointment notes must be 500 characters or fewer.'),
});

export const contactInquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your name.')
    .max(120, 'Name must be 120 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number.')
    .max(24, 'Phone number is too long.')
    .regex(/^[+\d\s()-]{7,24}$/, 'Please enter a valid phone number.'),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Please enter a valid email address.',
    }),
  message: z
    .string()
    .trim()
    .min(5, 'Please include a short message (at least 5 characters).')
    .max(1000, 'Message must be 1000 characters or fewer.'),
});

export const doctorFormSchema = z.object({
  name: z.string().trim().min(2, 'Doctor name is required.').max(120),
  qualifications: z.string().trim().min(2, 'Qualifications are required.').max(160),
  specialty: z.string().trim().min(2, 'Specialty is required.').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(1200),
  imageUrl: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .refine((v) => v.startsWith('/') || v.startsWith('https://'), {
      message: 'Image URL must be a relative path or HTTPS URL.',
    }),
  serviceIds: z.array(z.string().min(1).max(64)).max(20),
  isActive: z.boolean(),
});

export const serviceFormSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required.').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(800),
  durationMinutes: z.number().int().min(5, 'Minimum 5 minutes.').max(240, 'Maximum 240 minutes.'),
  bufferMinutes: z.number().int().min(0, 'Cannot be negative.').max(120, 'Maximum 120 minutes.'),
  priceInr: z.number().int().min(0, 'Cannot be negative.').max(500000),
  isActive: z.boolean(),
});

export const breakFormSchema = z
  .object({
    doctorId: z.string().min(1, 'Select a doctor.').max(64),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date.'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Select a valid start time.'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Select a valid end time.'),
    reason: z.string().trim().min(1, 'Provide a short reason.').max(160),
  })
  .refine((d) => d.startTime < d.endTime, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

export const holidayFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date.'),
  reason: z.string().trim().min(1, 'Provide a holiday reason.').max(160),
});
