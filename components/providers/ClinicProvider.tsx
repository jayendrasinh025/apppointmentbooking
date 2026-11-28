'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  buildDemoBreaks,
  buildDemoHolidays,
  DEMO_CLINIC,
  DEMO_CLINIC_ID,
  DEMO_DOCTORS,
  DEMO_SERVICES,
} from '@/lib/demo-data';
import {
  ensureDemoClinicSeeded,
  fetchOrBootstrapStaffProfile,
  subscribeClinicCatalog,
} from '@/lib/clinic-service';
import { auth, googleProvider, testFirestoreConnection } from '@/lib/firebase';
import type { Clinic, ClinicHoliday, Doctor, DoctorBreak, Service, StaffProfile } from '@/lib/types';

interface ClinicContextValue {
  clinic: Clinic;
  doctors: Doctor[];
  allDoctors: Doctor[];
  services: Service[];
  allServices: Service[];
  breaks: DoctorBreak[];
  holidays: ClinicHoliday[];
  isDatabaseSeeded: boolean;
  catalogLoading: boolean;
  catalogError: string | null;
  authUser: User | null;
  authReady: boolean;
  staffProfile: StaffProfile | null;
  staffLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  initializeDemoDatabase: () => Promise<void>;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const [liveClinic, setLiveClinic] = useState<Clinic | null>(null);
  const [liveDoctors, setLiveDoctors] = useState<Doctor[]>([]);
  const [liveServices, setLiveServices] = useState<Service[]>([]);
  const [liveBreaks, setLiveBreaks] = useState<DoctorBreak[]>([]);
  const [liveHolidays, setLiveHolidays] = useState<ClinicHoliday[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [staffLoading, setStaffLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Startup connection validation required by Firebase integration guidelines
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Auth listener & staff profile resolution
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError(null);
      if (!user) {
        setStaffProfile(null);
        setAuthReady(true);
        return;
      }

      setStaffLoading(true);
      try {
        const profile = await fetchOrBootstrapStaffProfile({
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          displayName: user.displayName,
        });
        setStaffProfile(profile);
        if (!profile) {
          setAuthError(
            'This account is not registered as active clinic staff. Contact your clinic administrator.'
          );
        } else if (!profile.isActive) {
          setAuthError('Your staff account is currently deactivated. Contact your clinic administrator.');
        }
      } catch {
        setStaffProfile(null);
        setAuthError('Unable to verify staff permissions. Please try signing in again.');
      } finally {
        setStaffLoading(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const isStaff = Boolean(staffProfile?.isActive);

  // Real-time catalog subscription
  useEffect(() => {
    let settled = false;
    const markSettled = () => {
      if (!settled) {
        settled = true;
        setCatalogLoading(false);
      }
    };

    const unsub = subscribeClinicCatalog(
      DEMO_CLINIC_ID,
      {
        onClinic: (c) => {
          setLiveClinic(c);
          setCatalogError(null);
          markSettled();
        },
        onDoctors: (docs) => {
          setLiveDoctors(docs);
          setCatalogError(null);
          markSettled();
        },
        onServices: (svcs) => {
          setLiveServices(svcs);
          setCatalogError(null);
          markSettled();
        },
        onBreaks: (brks) => setLiveBreaks(brks),
        onHolidays: (hols) => setLiveHolidays(hols),
        onError: () => {
          setCatalogError('Live schedule connection interrupted. Showing clinic information.');
          markSettled();
        },
      },
      isStaff
    );

    const timer = setTimeout(markSettled, 2500);
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, [isStaff]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') return;
      setAuthError('Sign-in could not be completed. Please allow popups and try again.');
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
    setStaffProfile(null);
  }, []);

  const initializeDemoDatabase = useCallback(async () => {
    await ensureDemoClinicSeeded();
  }, []);

  const isDatabaseSeeded = Boolean(liveClinic);

  const value = useMemo<ClinicContextValue>(() => {
    const clinic = liveClinic ?? DEMO_CLINIC;
    const allDoctors = isDatabaseSeeded ? liveDoctors : DEMO_DOCTORS;
    const allServices = isDatabaseSeeded ? liveServices : DEMO_SERVICES;
    const doctors = allDoctors.filter((d) => d.isActive);
    const services = allServices.filter((s) => s.isActive);
    const breaks = isDatabaseSeeded ? liveBreaks : buildDemoBreaks();
    const holidays = isDatabaseSeeded ? liveHolidays : buildDemoHolidays();

    return {
      clinic,
      doctors,
      allDoctors,
      services,
      allServices,
      breaks,
      holidays,
      isDatabaseSeeded,
      catalogLoading,
      catalogError,
      authUser,
      authReady,
      staffProfile,
      staffLoading,
      authError,
      signInWithGoogle,
      signOut,
      initializeDemoDatabase,
    };
  }, [
    liveClinic,
    liveDoctors,
    liveServices,
    liveBreaks,
    liveHolidays,
    isDatabaseSeeded,
    catalogLoading,
    catalogError,
    authUser,
    authReady,
    staffProfile,
    staffLoading,
    authError,
    signInWithGoogle,
    signOut,
    initializeDemoDatabase,
  ]);

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error('useClinic must be used within ClinicProvider');
  return ctx;
}
