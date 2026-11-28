'use client';

import Link from 'next/link';
import { AlertCircle, ArrowLeft, Lock, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useClinic } from '@/components/providers/ClinicProvider';

export function AdminLoginGate() {
  const { clinic, authUser, staffLoading, authError, signInWithGoogle, signOut } = useClinic();

  return (
    <div className="min-h-screen bg-[#F7F9FA] flex flex-col justify-between">
      <header className="border-b border-[#D8E1E7] bg-white">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="font-display text-base font-semibold tracking-tight text-[#182631]"
          >
            {clinic.name}
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[#4E6170] hover:text-[#182631] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Public Clinic Website
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-md bg-white border border-[#D8E1E7] p-8 sm:p-10">
          <div className="flex items-center gap-2.5 text-[#1F6E73]">
            <Lock className="w-5 h-5" />
            <span className="text-xs font-medium tracking-wide">Protected Clinical Operations</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#182631]">
            Staff Portal Sign-In
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4E6170]">
            Access to patient appointments, clinical notes, and schedule controls is restricted to
            verified clinic administrators and receptionists.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="mt-7 space-y-4">
            {authUser ? (
              <div className="border border-[#D8E1E7] bg-[#F7F9FA] p-4 space-y-3">
                <p className="text-xs text-[#526472]">
                  Signed in as{' '}
                  <span className="font-medium text-[#182631]">{authUser.email}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full inline-flex items-center justify-center gap-2 border border-[#CBD5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#182631] hover:bg-[#EEF2F5] transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out &amp; switch account
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={staffLoading}
                onClick={() => void signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2.5 bg-[#1F6E73] px-5 py-3 text-sm font-medium text-white hover:bg-[#165458] disabled:opacity-60 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {staffLoading ? 'Verifying staff credentials...' : 'Sign in with Google'}
              </button>
            )}
          </div>

          <div className="mt-7 pt-6 border-t border-[#E6ECEF] space-y-2 text-xs text-[#526472]">
            <p className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1F6E73] shrink-0 mt-0.5" />
              <span>
                Public staff registration is disabled. New staff profiles are provisioned
                exclusively by an authorized clinic administrator and enforced via database security
                rules.
              </span>
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#D8E1E7] py-4 text-center text-xs text-[#526472]">
        Nexbot Solutions Clinic Platform · Role-Based Access Control Active
      </footer>
    </div>
  );
}
