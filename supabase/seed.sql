-- =============================================================================
-- supabase/seed.sql
-- Fictional Demonstration Data for Aarogyam Skin & Laser Clinic
-- NOTE: No admin password or auth credentials are included in this seed file.
-- Create the initial admin user securely in Supabase Auth Dashboard, then insert
-- their UUID into public.profiles as role = 'clinic_admin'.
-- =============================================================================

DO $$
DECLARE
  v_clinic_id UUID := '11111111-1111-4111-8111-111111111111';
  v_dr_priya UUID  := '22222222-2222-4222-8222-222222222201';
  v_dr_ravi UUID   := '22222222-2222-4222-8222-222222222202';
  v_dr_kavita UUID := '22222222-2222-4222-8222-222222222203';

  v_svc_general UUID := '33333333-3333-4333-8333-333333333301';
  v_svc_acne UUID    := '33333333-3333-4333-8333-333333333302';
  v_svc_hair UUID    := '33333333-3333-4333-8333-333333333303';
  v_svc_laser UUID   := '33333333-3333-4333-8333-333333333304';
  v_svc_review UUID  := '33333333-3333-4333-8333-333333333305';

  v_tomorrow DATE := (now() AT TIME ZONE 'Asia/Kolkata')::DATE + 1;
BEGIN
  -- 1. Demo Clinic
  INSERT INTO public.clinics (id, name, slug, timezone, phone, email, address, hours_summary, is_active)
  VALUES (
    v_clinic_id,
    'Aarogyam Skin & Laser Clinic',
    'aarogyam-skin-laser',
    'Asia/Kolkata',
    '+91 261 248 9104',
    'care@aarogyamskin.demo',
    'Suite 304, Meridian Medical Square, Ring Road, Surat, Gujarat 395002 (Demonstration Address)',
    'Monday – Saturday, 09:30 AM – 06:30 PM IST (Sunday Closed)',
    TRUE
  ) ON CONFLICT (id) DO NOTHING;

  -- 2. Fictional Demonstration Doctors
  INSERT INTO public.doctors (id, clinic_id, name, qualifications, specialty, description, image_url, is_active) VALUES
  (
    v_dr_priya, v_clinic_id, 'Dr. Priya Sharma',
    'MBBS, MD (Dermatology, Venereology & Leprology)',
    'Chief Dermatologist & Laser Specialist',
    'Fictional demonstration clinician specializing in medical dermatology, pigmentation disorders, and safe energy-based laser protocols.',
    '/images/doctor-priya.jpg', TRUE
  ),
  (
    v_dr_ravi, v_clinic_id, 'Dr. Ravi Sharma',
    'MBBS, MD (Dermatology), DDVL',
    'Clinical Dermatology & Acne Management',
    'Fictional demonstration physician focused on chronic inflammatory skin disorders, acne therapy, and barrier restoration.',
    '/images/doctor-ravi.jpg', TRUE
  ),
  (
    v_dr_kavita, v_clinic_id, 'Dr. Kavita Kulkarni',
    'MBBS, MD (Dermatology), Fellowship in Trichology',
    'Hair, Scalp & Aesthetic Dermatology',
    'Fictional demonstration specialist combining diagnostic trichoscopy with medical aesthetics and scalp health care.',
    '/images/doctor-kavita.jpg', TRUE
  ) ON CONFLICT (id) DO NOTHING;

  -- 3. Dermatology Services
  INSERT INTO public.services (id, clinic_id, name, description, duration_minutes, buffer_minutes, price, is_active) VALUES
  (v_svc_general, v_clinic_id, 'General Dermatology Consultation', 'Comprehensive evaluation for rashes, eczema, psoriasis, and preventive skin health.', 30, 10, 700, TRUE),
  (v_svc_acne, v_clinic_id, 'Acne & Scar Consultation', 'Targeted clinical diagnosis for persistent acne and post-acne scar grading.', 30, 15, 850, TRUE),
  (v_svc_hair, v_clinic_id, 'Hair and Scalp Consultation', 'Trichoscopy-guided assessment for hair thinning, dandruff, and scalp conditions.', 45, 15, 1000, TRUE),
  (v_svc_laser, v_clinic_id, 'Skin Treatment & Laser Assessment', 'Pre-procedure clinical skin mapping for Q-switch laser toning and peels.', 45, 15, 1200, TRUE),
  (v_svc_review, v_clinic_id, 'Follow-Up Skin Review', 'Focused progress review for existing patients adjusting treatment plans.', 15, 5, 450, TRUE)
  ON CONFLICT (id) DO NOTHING;

  -- 4. Doctor-Service Capability Matrix
  INSERT INTO public.doctor_services (clinic_id, doctor_id, service_id) VALUES
  (v_clinic_id, v_dr_priya, v_svc_general),
  (v_clinic_id, v_dr_priya, v_svc_acne),
  (v_clinic_id, v_dr_priya, v_svc_laser),
  (v_clinic_id, v_dr_priya, v_svc_review),
  (v_clinic_id, v_dr_ravi, v_svc_general),
  (v_clinic_id, v_dr_ravi, v_svc_acne),
  (v_clinic_id, v_dr_ravi, v_svc_review),
  (v_clinic_id, v_dr_kavita, v_svc_general),
  (v_clinic_id, v_dr_kavita, v_svc_hair),
  (v_clinic_id, v_dr_kavita, v_svc_laser),
  (v_clinic_id, v_dr_kavita, v_svc_review)
  ON CONFLICT DO NOTHING;

  -- 5. Weekly Working Hours (Mon=1 .. Sat=6)
  INSERT INTO public.doctor_availability (clinic_id, doctor_id, day_of_week, start_time, end_time)
  SELECT v_clinic_id, v_dr_priya, d, '09:30'::TIME, '17:30'::TIME FROM generate_series(1, 5) AS d
  UNION ALL SELECT v_clinic_id, v_dr_priya, 6, '10:00'::TIME, '14:30'::TIME
  UNION ALL SELECT v_clinic_id, v_dr_ravi, d, '10:30'::TIME, '18:30'::TIME FROM generate_series(1, 5) AS d
  UNION ALL SELECT v_clinic_id, v_dr_ravi, 6, '10:00'::TIME, '15:00'::TIME
  UNION ALL SELECT v_clinic_id, v_dr_kavita, d, '10:00'::TIME, '17:00'::TIME FROM unnest(ARRAY[1,2,4,5]) AS d
  UNION ALL SELECT v_clinic_id, v_dr_kavita, 6, '10:00'::TIME, '16:00'::TIME
  ON CONFLICT DO NOTHING;

  -- 6. Sample Doctor Break & Clinic Holiday
  INSERT INTO public.doctor_breaks (clinic_id, doctor_id, date, start_time, end_time, reason)
  VALUES (v_clinic_id, v_dr_priya, v_tomorrow, '13:00', '14:00', 'Scheduled lunch & laser calibration');

  INSERT INTO public.clinic_holidays (clinic_id, date, reason)
  VALUES (v_clinic_id, v_tomorrow + 13, 'Annual laser equipment calibration & staff training')
  ON CONFLICT DO NOTHING;
END $$;
