'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Pencil, Plus, X } from 'lucide-react';
import { useClinic } from '@/components/providers/ClinicProvider';
import { formatInr } from '@/lib/availability';
import { saveDoctor, saveService } from '@/lib/clinic-service';
import type { Doctor, Service, WeeklySchedule } from '@/lib/types';

const DEFAULT_SCHEDULE: WeeklySchedule = {
  '0': { enabled: false, startTime: '09:30', endTime: '17:30' },
  '1': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '2': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '3': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '4': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '5': { enabled: true, startTime: '09:30', endTime: '17:30' },
  '6': { enabled: true, startTime: '10:00', endTime: '14:00' },
};

export function DoctorsPanel({ canEdit }: { canEdit: boolean }) {
  const { clinic, allDoctors, allServices } = useClinic();
  const [editing, setEditing] = useState<Doctor | 'new' | null>(null);

  const [name, setName] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('/images/doctor-priya.jpg');
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openNew() {
    setEditing('new');
    setName('');
    setQualifications('');
    setSpecialty('');
    setDescription('');
    setImageUrl('/images/doctor-priya.jpg');
    setServiceIds(allServices.filter((s) => s.isActive).slice(0, 2).map((s) => s.id));
    setIsActive(true);
    setError(null);
  }

  function openEdit(doc: Doctor) {
    setEditing(doc);
    setName(doc.name);
    setQualifications(doc.qualifications);
    setSpecialty(doc.specialty);
    setDescription(doc.description);
    setImageUrl(doc.imageUrl);
    setServiceIds(doc.serviceIds);
    setIsActive(doc.isActive);
    setError(null);
  }

  function toggleServiceSelection(id: string) {
    setServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !editing) return;
    setError(null);
    setSaving(true);
    try {
      await saveDoctor(clinic.id, {
        id: editing === 'new' ? undefined : editing.id,
        name,
        qualifications,
        specialty,
        description,
        imageUrl,
        serviceIds,
        weeklySchedule: editing === 'new' ? DEFAULT_SCHEDULE : editing.weeklySchedule,
        isActive,
      });
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save doctor.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickToggle(doc: Doctor) {
    if (!canEdit) return;
    await saveDoctor(clinic.id, { ...doc, isActive: !doc.isActive });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#182631]">Clinic Physicians</h2>
          <p className="text-xs text-[#526472]">
            Inactive doctors are automatically hidden from public patient booking.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458]"
          >
            <Plus className="w-4 h-4" /> Add Doctor
          </button>
        )}
      </div>

      <div className="bg-white border border-[#D8E1E7] divide-y divide-[#EEF2F5]">
        {allDoctors.map((doc) => (
          <div
            key={doc.id}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-4">
              <div className="relative w-14 h-16 shrink-0 bg-[#DCE3E8] overflow-hidden">
                <Image
                  src={doc.imageUrl}
                  alt={doc.name}
                  fill
                  sizes="56px"
                  className="object-cover object-top"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <p className="font-display text-base font-semibold text-[#182631]">{doc.name}</p>
                <p className="text-xs text-[#1F6E73] font-medium">{doc.specialty}</p>
                <p className="text-xs text-[#526472] mt-0.5">{doc.qualifications}</p>
                <p className="text-xs font-mono tabular-nums text-[#8293A1] mt-1">
                  {doc.serviceIds.length} assigned service{doc.serviceIds.length === 1 ? '' : 's'} ·{' '}
                  <span className={doc.isActive ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                    {doc.isActive ? 'Active' : 'Inactive'}
                  </span>
                </p>
              </div>
            </div>

            {canEdit && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(doc)}
                  className="inline-flex items-center gap-1 border border-[#CBD5DC] px-3 py-1.5 text-xs font-medium text-[#182631] hover:bg-[#F2F5F7]"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleQuickToggle(doc)}
                  className="border border-[#CBD5DC] px-3 py-1.5 text-xs font-medium text-[#4E6170] hover:bg-[#F2F5F7]"
                >
                  {doc.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing === 'new' ? 'Add Doctor' : 'Edit Doctor'}
          className="fixed inset-0 z-50 bg-[#182631]/45 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#D8E1E7] w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#D8E1E7]">
              <h3 className="font-display text-lg font-semibold text-[#182631]">
                {editing === 'new' ? 'Add Physician' : `Edit ${editing.name}`}
              </h3>
              <button
                type="button"
                aria-label="Close doctor form"
                onClick={() => setEditing(null)}
                className="p-1 text-[#526472]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#182631] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-[#CBD5DC] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#182631] mb-1">Specialty *</label>
                <input
                  type="text"
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full border border-[#CBD5DC] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#182631] mb-1">
                Qualifications *
              </label>
              <input
                type="text"
                required
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#182631] mb-1">
                Profile Image Path *
              </label>
              <input
                type="text"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#182631] mb-1">
                Bio / Description *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#182631] mb-2">Services Offered</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto border border-[#E6ECEF] p-3">
                {allServices.map((svc) => (
                  <label key={svc.id} className="flex items-center gap-2 text-xs text-[#182631]">
                    <input
                      type="checkbox"
                      checked={serviceIds.includes(svc.id)}
                      onChange={() => toggleServiceSelection(svc.id)}
                      className="accent-[#1F6E73]"
                    />
                    <span>{svc.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#182631]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#1F6E73]"
              />
              <span>Active and bookable online</span>
            </label>

            {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

            <div className="pt-3 border-t border-[#D8E1E7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border border-[#CBD5DC] px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Doctor'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function ServicesPanel({ canEdit }: { canEdit: boolean }) {
  const { clinic, allServices } = useClinic();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [bufferMinutes, setBufferMinutes] = useState(10);
  const [priceInr, setPriceInr] = useState(700);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openNew() {
    setEditing('new');
    setName('');
    setDescription('');
    setDurationMinutes(30);
    setBufferMinutes(10);
    setPriceInr(800);
    setIsActive(true);
    setError(null);
  }

  function openEdit(svc: Service) {
    setEditing(svc);
    setName(svc.name);
    setDescription(svc.description);
    setDurationMinutes(svc.durationMinutes);
    setBufferMinutes(svc.bufferMinutes);
    setPriceInr(svc.priceInr);
    setIsActive(svc.isActive);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !editing) return;
    setError(null);
    setSaving(true);
    try {
      await saveService(clinic.id, {
        id: editing === 'new' ? undefined : editing.id,
        name,
        description,
        durationMinutes: Number(durationMinutes),
        bufferMinutes: Number(bufferMinutes),
        priceInr: Number(priceInr),
        isActive,
      });
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save service.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickToggle(svc: Service) {
    if (!canEdit) return;
    await saveService(clinic.id, { ...svc, isActive: !svc.isActive });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#182631]">
            Consultation Services
          </h2>
          <p className="text-xs text-[#526472]">
            Configure consultation length, post-visit buffer time, and INR fee.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458]"
          >
            <Plus className="w-4 h-4" /> Add Service
          </button>
        )}
      </div>

      <div className="bg-white border border-[#D8E1E7] divide-y divide-[#EEF2F5]">
        {allServices.map((svc) => (
          <div
            key={svc.id}
            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <p className="font-display text-base font-semibold text-[#182631]">{svc.name}</p>
              <p className="text-xs text-[#4E6170] mt-1 max-w-2xl">{svc.description}</p>
              <p className="font-mono text-xs tabular-nums text-[#526472] mt-2">
                {svc.durationMinutes} min consult · {svc.bufferMinutes} min buffer ·{' '}
                <span className="text-[#182631] font-medium">{formatInr(svc.priceInr)}</span> ·{' '}
                <span className={svc.isActive ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                  {svc.isActive ? 'Active' : 'Inactive'}
                </span>
              </p>
            </div>

            {canEdit && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(svc)}
                  className="inline-flex items-center gap-1 border border-[#CBD5DC] px-3 py-1.5 text-xs font-medium text-[#182631] hover:bg-[#F2F5F7]"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleQuickToggle(svc)}
                  className="border border-[#CBD5DC] px-3 py-1.5 text-xs font-medium text-[#4E6170] hover:bg-[#F2F5F7]"
                >
                  {svc.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing === 'new' ? 'Add Service' : 'Edit Service'}
          className="fixed inset-0 z-50 bg-[#182631]/45 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#D8E1E7] w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#D8E1E7]">
              <h3 className="font-display text-lg font-semibold text-[#182631]">
                {editing === 'new' ? 'Add Service' : `Edit ${editing.name}`}
              </h3>
              <button
                type="button"
                aria-label="Close service form"
                onClick={() => setEditing(null)}
                className="p-1 text-[#526472]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#182631] mb-1">
                Service Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#182631] mb-1">Description *</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-[#CBD5DC] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#182631] mb-1">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  step={5}
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full border border-[#CBD5DC] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#182631] mb-1">
                  Buffer (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  step={5}
                  required
                  value={bufferMinutes}
                  onChange={(e) => setBufferMinutes(Number(e.target.value))}
                  className="w-full border border-[#CBD5DC] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#182631] mb-1">Fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  step={50}
                  required
                  value={priceInr}
                  onChange={(e) => setPriceInr(Number(e.target.value))}
                  className="w-full border border-[#CBD5DC] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#182631]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#1F6E73]"
              />
              <span>Active and bookable online</span>
            </label>

            {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

            <div className="pt-3 border-t border-[#D8E1E7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border border-[#CBD5DC] px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-[#1F6E73] px-4 py-2 text-xs font-medium text-white hover:bg-[#165458] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Service'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
