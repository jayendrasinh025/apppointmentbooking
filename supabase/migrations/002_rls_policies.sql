-- =============================================================================
-- 002_rls_policies.sql
-- Strict Row Level Security & Privilege Escalation Guards for Supabase PostgreSQL
-- =============================================================================

ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_breaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Trusted helper functions (SECURITY DEFINER to avoid recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.current_staff_clinic_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT clinic_id
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_clinic_staff(target_clinic UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND clinic_id = target_clinic
      AND is_active = TRUE
      AND role IN ('clinic_admin', 'receptionist')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_clinic_admin(target_clinic UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND clinic_id = target_clinic
      AND is_active = TRUE
      AND role = 'clinic_admin'
  );
$$;

-- Prevent self-escalation on profiles even if an UPDATE policy were misconfigured
CREATE OR REPLACE FUNCTION public.guard_profile_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NOT public.is_active_clinic_admin(OLD.clinic_id) THEN
      IF NEW.role <> OLD.role OR NEW.clinic_id <> OLD.clinic_id OR NEW.is_active <> OLD.is_active THEN
        RAISE EXCEPTION 'Forbidden: staff cannot modify their own role, clinic_id, or active status';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_escalation ON public.profiles;
CREATE TRIGGER trg_guard_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_escalation();

-- ---------------------------------------------------------------------------
-- 1. Clinics: Public reads active clinics; only active clinic_admin updates
-- ---------------------------------------------------------------------------
CREATE POLICY clinics_public_read ON public.clinics
  FOR SELECT USING (is_active = TRUE OR public.is_active_clinic_staff(id));

CREATE POLICY clinics_admin_update ON public.clinics
  FOR UPDATE USING (public.is_active_clinic_admin(id))
  WITH CHECK (public.is_active_clinic_admin(id));

-- ---------------------------------------------------------------------------
-- 2. Profiles: Strictly private (anonymous denied); admins manage own clinic
-- ---------------------------------------------------------------------------
CREATE POLICY profiles_self_or_admin_read ON public.profiles
  FOR SELECT USING (
    auth.uid() = id
    OR public.is_active_clinic_admin(clinic_id)
  );

CREATE POLICY profiles_admin_insert ON public.profiles
  FOR INSERT WITH CHECK (public.is_active_clinic_admin(clinic_id));

CREATE POLICY profiles_admin_update ON public.profiles
  FOR UPDATE USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

-- ---------------------------------------------------------------------------
-- 3. Doctors: Public reads active doctors; active clinic_admin manages
-- ---------------------------------------------------------------------------
CREATE POLICY doctors_public_read ON public.doctors
  FOR SELECT USING (is_active = TRUE OR public.is_active_clinic_staff(clinic_id));

CREATE POLICY doctors_admin_all ON public.doctors
  FOR ALL USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

-- ---------------------------------------------------------------------------
-- 4. Services: Public reads active services; active clinic_admin manages
-- ---------------------------------------------------------------------------
CREATE POLICY services_public_read ON public.services
  FOR SELECT USING (is_active = TRUE OR public.is_active_clinic_staff(clinic_id));

CREATE POLICY services_admin_all ON public.services
  FOR ALL USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

-- ---------------------------------------------------------------------------
-- 5. Doctor Services: Public read; active clinic_admin manages
-- ---------------------------------------------------------------------------
CREATE POLICY doctor_services_public_read ON public.doctor_services
  FOR SELECT USING (TRUE);

CREATE POLICY doctor_services_admin_all ON public.doctor_services
  FOR ALL USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

-- ---------------------------------------------------------------------------
-- 6. Availability, Breaks & Holidays: Public read for scheduling; admin write
-- ---------------------------------------------------------------------------
CREATE POLICY doctor_availability_public_read ON public.doctor_availability
  FOR SELECT USING (TRUE);

CREATE POLICY doctor_availability_admin_all ON public.doctor_availability
  FOR ALL USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

CREATE POLICY doctor_breaks_public_read ON public.doctor_breaks
  FOR SELECT USING (TRUE);

CREATE POLICY doctor_breaks_admin_all ON public.doctor_breaks
  FOR ALL USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

CREATE POLICY clinic_holidays_public_read ON public.clinic_holidays
  FOR SELECT USING (TRUE);

CREATE POLICY clinic_holidays_admin_all ON public.clinic_holidays
  FOR ALL USING (public.is_active_clinic_admin(clinic_id))
  WITH CHECK (public.is_active_clinic_admin(clinic_id));

-- ---------------------------------------------------------------------------
-- 7. Appointments: STRICT PII ISOLATION
--    - Anonymous users CANNOT SELECT, INSERT directly, UPDATE, or DELETE.
--    - Public booking happens EXCLUSIVELY through SECURITY DEFINER RPC `create_appointment`.
--    - Public availability happens EXCLUSIVELY through SECURITY DEFINER RPC `get_available_slots`.
--    - Active clinic staff (clinic_admin & receptionist) can read/update own clinic only.
-- ---------------------------------------------------------------------------
CREATE POLICY appointments_staff_select ON public.appointments
  FOR SELECT USING (public.is_active_clinic_staff(clinic_id));

CREATE POLICY appointments_staff_update ON public.appointments
  FOR UPDATE USING (public.is_active_clinic_staff(clinic_id))
  WITH CHECK (public.is_active_clinic_staff(clinic_id));
