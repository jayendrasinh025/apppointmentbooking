-- =============================================================================
-- 003_booking_functions.sql
-- Secure Transactional PostgreSQL RPC Functions for Nexbot Clinic Platform
-- Implements:
--   1. get_available_slots
--   2. create_appointment (atomic + advisory lock + exclusion constraint)
--   3. confirm_appointment
--   4. cancel_appointment
--   5. reschedule_appointment (atomic + advisory lock + exclusion constraint)
--   6. update_doctor_availability
--   7. update_doctor_services
-- =============================================================================

-- 1. GET AVAILABLE SLOTS (Public-safe, zero PII returned)
CREATE OR REPLACE FUNCTION public.get_available_slots(
  p_clinic_id UUID,
  p_doctor_id UUID,
  p_service_id UUID,
  p_date DATE
)
RETURNS TABLE (
  start_time TIME,
  end_time TIME,
  buffer_end_time TIME
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic RECORD;
  v_doctor RECORD;
  v_service RECORD;
  v_dow SMALLINT;
  v_now_local TIMESTAMP;
  v_window RECORD;
  v_slot_start TIME;
  v_slot_end TIME;
  v_slot_buf_end TIME;
  v_slot_range TSTZRANGE;
BEGIN
  SELECT * INTO v_clinic FROM public.clinics WHERE id = p_clinic_id AND is_active = TRUE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT * INTO v_doctor FROM public.doctors WHERE id = p_doctor_id AND clinic_id = p_clinic_id AND is_active = TRUE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND clinic_id = p_clinic_id AND is_active = TRUE;
  IF NOT FOUND THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.doctor_services
    WHERE clinic_id = p_clinic_id AND doctor_id = p_doctor_id AND service_id = p_service_id
  ) THEN
    RETURN;
  END IF;

  -- Check holiday
  IF EXISTS (SELECT 1 FROM public.clinic_holidays WHERE clinic_id = p_clinic_id AND date = p_date) THEN
    RETURN;
  END IF;

  v_now_local := now() AT TIME ZONE v_clinic.timezone;
  IF p_date < v_now_local::DATE THEN
    RETURN;
  END IF;

  v_dow := EXTRACT(DOW FROM p_date)::SMALLINT;

  FOR v_window IN
    SELECT da.start_time AS w_start, da.end_time AS w_end
    FROM public.doctor_availability da
    WHERE da.clinic_id = p_clinic_id
      AND da.doctor_id = p_doctor_id
      AND da.day_of_week = v_dow
    ORDER BY da.start_time
  LOOP
    v_slot_start := v_window.w_start;
    WHILE (v_slot_start + make_interval(mins => v_service.duration_minutes)) <= v_window.w_end LOOP
      v_slot_end := v_slot_start + make_interval(mins => v_service.duration_minutes);
      v_slot_buf_end := v_slot_end + make_interval(mins => v_service.buffer_minutes);

      -- Must be strictly in the future (+15 min lead for same day)
      IF (p_date > v_now_local::DATE) OR ((p_date + v_slot_start) > (v_now_local + interval '15 minutes')) THEN
        -- Exclude doctor breaks overlapping consult + buffer
        IF NOT EXISTS (
          SELECT 1 FROM public.doctor_breaks b
          WHERE b.clinic_id = p_clinic_id
            AND b.doctor_id = p_doctor_id
            AND b.date = p_date
            AND v_slot_start < b.end_time
            AND b.start_time < v_slot_buf_end
        ) THEN
          v_slot_range := tstzrange(
            (p_date + v_slot_start) AT TIME ZONE v_clinic.timezone,
            (p_date + v_slot_buf_end) AT TIME ZONE v_clinic.timezone,
            '[)'
          );

          -- Exclude overlapping pending/confirmed appointments
          IF NOT EXISTS (
            SELECT 1 FROM public.appointments a
            WHERE a.doctor_id = p_doctor_id
              AND a.status IN ('pending', 'confirmed')
              AND a.occupied_range && v_slot_range
          ) THEN
            start_time := v_slot_start;
            end_time := v_slot_end;
            buffer_end_time := v_slot_buf_end;
            RETURN NEXT;
          END IF;
        END IF;
      END IF;

      v_slot_start := v_slot_start + interval '15 minutes';
    END LOOP;
  END LOOP;
END;
$$;

-- 2. CREATE APPOINTMENT (Atomic, Double-Booking Proof, Zero Trust in Client Price/Duration)
CREATE OR REPLACE FUNCTION public.create_appointment(
  p_clinic_id UUID,
  p_doctor_id UUID,
  p_service_id UUID,
  p_appointment_date DATE,
  p_start_time TIME,
  p_patient_name TEXT,
  p_patient_phone TEXT,
  p_patient_email TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clinic RECORD;
  v_doctor RECORD;
  v_service RECORD;
  v_now_local TIMESTAMP;
  v_end_time TIME;
  v_buf_end_time TIME;
  v_range TSTZRANGE;
  v_ref TEXT;
  v_id UUID;
BEGIN
  -- Basic input validation
  IF char_length(trim(COALESCE(p_patient_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Invalid patient name';
  END IF;
  IF char_length(trim(COALESCE(p_patient_phone, ''))) < 7 THEN
    RAISE EXCEPTION 'Invalid patient phone number';
  END IF;

  -- Serialize concurrent bookings for the same doctor + date inside this transaction
  PERFORM pg_advisory_xact_lock(hashtext(p_doctor_id::TEXT || ':' || p_appointment_date::TEXT));

  -- Independently verify clinic, doctor, service, and doctor_services
  SELECT * INTO v_clinic FROM public.clinics WHERE id = p_clinic_id AND is_active = TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Clinic is inactive or not found'; END IF;

  SELECT * INTO v_doctor FROM public.doctors WHERE id = p_doctor_id AND clinic_id = p_clinic_id AND is_active = TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Doctor is inactive or not found'; END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND clinic_id = p_clinic_id AND is_active = TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Service is inactive or not found'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.doctor_services
    WHERE clinic_id = p_clinic_id AND doctor_id = p_doctor_id AND service_id = p_service_id
  ) THEN
    RAISE EXCEPTION 'Selected doctor does not provide this service';
  END IF;

  -- Validate future time in clinic timezone
  v_now_local := now() AT TIME ZONE v_clinic.timezone;
  IF (p_appointment_date + p_start_time) <= (v_now_local + interval '15 minutes') THEN
    RAISE EXCEPTION 'Appointment must be booked in the future';
  END IF;

  -- Validate holiday
  IF EXISTS (SELECT 1 FROM public.clinic_holidays WHERE clinic_id = p_clinic_id AND date = p_appointment_date) THEN
    RAISE EXCEPTION 'Clinic is closed on this holiday date';
  END IF;

  v_end_time := p_start_time + make_interval(mins => v_service.duration_minutes);
  v_buf_end_time := v_end_time + make_interval(mins => v_service.buffer_minutes);

  -- Validate working hours
  IF NOT EXISTS (
    SELECT 1 FROM public.doctor_availability da
    WHERE da.clinic_id = p_clinic_id
      AND da.doctor_id = p_doctor_id
      AND da.day_of_week = EXTRACT(DOW FROM p_appointment_date)::SMALLINT
      AND p_start_time >= da.start_time
      AND v_end_time <= da.end_time
  ) THEN
    RAISE EXCEPTION 'Requested time falls outside doctor working hours';
  END IF;

  -- Validate doctor breaks
  IF EXISTS (
    SELECT 1 FROM public.doctor_breaks b
    WHERE b.clinic_id = p_clinic_id
      AND b.doctor_id = p_doctor_id
      AND b.date = p_appointment_date
      AND p_start_time < b.end_time
      AND b.start_time < v_buf_end_time
  ) THEN
    RAISE EXCEPTION 'Requested time overlaps a doctor break';
  END IF;

  v_range := tstzrange(
    (p_appointment_date + p_start_time) AT TIME ZONE v_clinic.timezone,
    (p_appointment_date + v_buf_end_time) AT TIME ZONE v_clinic.timezone,
    '[)'
  );

  v_ref := 'ARG-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6));

  -- Atomic INSERT backed by PostgreSQL EXCLUDE USING gist constraint
  BEGIN
    INSERT INTO public.appointments (
      booking_reference, clinic_id, doctor_id, service_id,
      patient_name, patient_phone, patient_email,
      appointment_date, start_time, end_time, buffer_end_time,
      occupied_range, duration_minutes, buffer_minutes, price,
      status, notes
    ) VALUES (
      v_ref, p_clinic_id, p_doctor_id, p_service_id,
      trim(p_patient_name), trim(p_patient_phone), trim(COALESCE(p_patient_email, '')),
      p_appointment_date, p_start_time, v_end_time, v_buf_end_time,
      v_range, v_service.duration_minutes, v_service.buffer_minutes, v_service.price,
      'pending', left(trim(COALESCE(p_notes, '')), 500)
    )
    RETURNING id INTO v_id;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION 'SLOT_UNAVAILABLE: This time slot was just booked by another patient.';
  END;

  RETURN jsonb_build_object(
    'id', v_id,
    'booking_reference', v_ref,
    'appointment_date', p_appointment_date,
    'start_time', p_start_time,
    'end_time', v_end_time,
    'duration_minutes', v_service.duration_minutes,
    'price', v_service.price,
    'status', 'pending'
  );
END;
$$;

-- 3. CONFIRM APPOINTMENT (Active clinic staff only)
CREATE OR REPLACE FUNCTION public.confirm_appointment(p_appointment_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt RECORD;
BEGIN
  SELECT * INTO v_apt FROM public.appointments WHERE id = p_appointment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found'; END IF;
  IF NOT public.is_active_clinic_staff(v_apt.clinic_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF v_apt.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending appointments can be confirmed';
  END IF;
  UPDATE public.appointments SET status = 'confirmed' WHERE id = p_appointment_id;
END;
$$;

-- 4. CANCEL APPOINTMENT (Active clinic staff only — releases slot immediately)
CREATE OR REPLACE FUNCTION public.cancel_appointment(p_appointment_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt RECORD;
BEGIN
  SELECT * INTO v_apt FROM public.appointments WHERE id = p_appointment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found'; END IF;
  IF NOT public.is_active_clinic_staff(v_apt.clinic_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF v_apt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Appointment cannot be cancelled in its current status';
  END IF;
  UPDATE public.appointments SET status = 'cancelled' WHERE id = p_appointment_id;
END;
$$;

-- 5. RESCHEDULE APPOINTMENT (Atomic with full lock & overlap exclusion)
CREATE OR REPLACE FUNCTION public.reschedule_appointment(
  p_appointment_id UUID,
  p_new_doctor_id UUID,
  p_new_date DATE,
  p_new_start_time TIME
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt RECORD;
  v_clinic RECORD;
  v_end_time TIME;
  v_buf_end_time TIME;
  v_range TSTZRANGE;
BEGIN
  SELECT * INTO v_apt FROM public.appointments WHERE id = p_appointment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found'; END IF;
  IF NOT public.is_active_clinic_staff(v_apt.clinic_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF v_apt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Only pending or confirmed appointments can be rescheduled';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_new_doctor_id::TEXT || ':' || p_new_date::TEXT));

  SELECT * INTO v_clinic FROM public.clinics WHERE id = v_apt.clinic_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.doctors d
    JOIN public.doctor_services ds ON ds.doctor_id = d.id AND ds.service_id = v_apt.service_id
    WHERE d.id = p_new_doctor_id AND d.clinic_id = v_apt.clinic_id AND d.is_active = TRUE
  ) THEN
    RAISE EXCEPTION 'Selected doctor is inactive or does not offer this service';
  END IF;

  IF EXISTS (SELECT 1 FROM public.clinic_holidays WHERE clinic_id = v_apt.clinic_id AND date = p_new_date) THEN
    RAISE EXCEPTION 'Clinic is closed on this holiday';
  END IF;

  v_end_time := p_new_start_time + make_interval(mins => v_apt.duration_minutes);
  v_buf_end_time := v_end_time + make_interval(mins => v_apt.buffer_minutes);

  IF NOT EXISTS (
    SELECT 1 FROM public.doctor_availability da
    WHERE da.clinic_id = v_apt.clinic_id
      AND da.doctor_id = p_new_doctor_id
      AND da.day_of_week = EXTRACT(DOW FROM p_new_date)::SMALLINT
      AND p_new_start_time >= da.start_time
      AND v_end_time <= da.end_time
  ) THEN
    RAISE EXCEPTION 'New time is outside working hours';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.doctor_breaks b
    WHERE b.clinic_id = v_apt.clinic_id
      AND b.doctor_id = p_new_doctor_id
      AND b.date = p_new_date
      AND p_new_start_time < b.end_time
      AND b.start_time < v_buf_end_time
  ) THEN
    RAISE EXCEPTION 'New time overlaps a doctor break';
  END IF;

  v_range := tstzrange(
    (p_new_date + p_new_start_time) AT TIME ZONE v_clinic.timezone,
    (p_new_date + v_buf_end_time) AT TIME ZONE v_clinic.timezone,
    '[)'
  );

  BEGIN
    UPDATE public.appointments
    SET doctor_id = p_new_doctor_id,
        appointment_date = p_new_date,
        start_time = p_new_start_time,
        end_time = v_end_time,
        buffer_end_time = v_buf_end_time,
        occupied_range = v_range
    WHERE id = p_appointment_id;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION 'SLOT_UNAVAILABLE: Target reschedule slot overlaps another active appointment.';
  END;
END;
$$;

-- 6. UPDATE DOCTOR AVAILABILITY (clinic_admin only)
CREATE OR REPLACE FUNCTION public.update_doctor_availability(
  p_clinic_id UUID,
  p_doctor_id UUID,
  p_windows JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row JSONB;
BEGIN
  IF NOT public.is_active_clinic_admin(p_clinic_id) THEN
    RAISE EXCEPTION 'Unauthorized: clinic_admin role required';
  END IF;

  DELETE FROM public.doctor_availability
  WHERE clinic_id = p_clinic_id AND doctor_id = p_doctor_id;

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_windows)
  LOOP
    INSERT INTO public.doctor_availability (clinic_id, doctor_id, day_of_week, start_time, end_time)
    VALUES (
      p_clinic_id,
      p_doctor_id,
      (v_row->>'day_of_week')::SMALLINT,
      (v_row->>'start_time')::TIME,
      (v_row->>'end_time')::TIME
    );
  END LOOP;
END;
$$;

-- 7. UPDATE DOCTOR SERVICES (clinic_admin only)
CREATE OR REPLACE FUNCTION public.update_doctor_services(
  p_clinic_id UUID,
  p_doctor_id UUID,
  p_service_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sid UUID;
BEGIN
  IF NOT public.is_active_clinic_admin(p_clinic_id) THEN
    RAISE EXCEPTION 'Unauthorized: clinic_admin role required';
  END IF;

  DELETE FROM public.doctor_services
  WHERE clinic_id = p_clinic_id AND doctor_id = p_doctor_id;

  FOREACH v_sid IN ARRAY p_service_ids
  LOOP
    INSERT INTO public.doctor_services (clinic_id, doctor_id, service_id)
    VALUES (p_clinic_id, p_doctor_id, v_sid)
    ON CONFLICT DO NOTHING;
  END LOOP;
END;
$$;

-- Explicit execute permissions (public gets ONLY get_available_slots & create_appointment)
REVOKE ALL ON FUNCTION public.get_available_slots(UUID, UUID, UUID, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_available_slots(UUID, UUID, UUID, DATE) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.create_appointment(UUID, UUID, UUID, DATE, TIME, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_appointment(UUID, UUID, UUID, DATE, TIME, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.confirm_appointment(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_appointment(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_appointment(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_appointment(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.reschedule_appointment(UUID, UUID, DATE, TIME) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reschedule_appointment(UUID, UUID, DATE, TIME) TO authenticated;

REVOKE ALL ON FUNCTION public.update_doctor_availability(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_doctor_availability(UUID, UUID, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION public.update_doctor_services(UUID, UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_doctor_services(UUID, UUID, UUID[]) TO authenticated;
