'use client';

import { useEffect, useState } from 'react';
import {
  AddressFields,
  EMPTY_ADDRESS,
  addressFromRecord,
  type AddressValue,
} from '@/components/management/address-fields';
import { Field, inputClass } from '@/components/management/ui';
import { postalCodeError } from '@/lib/location';

interface Profile extends AddressValue {
  email: string;
  name: string | null;
  hourlyRate: number | null;
  taxId?: string | null;
  phone?: string | null;
  socialNetworks?: string | null;
}

export function AccountProfileForm() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [socialNetworks, setSocialNetworks] = useState('');
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS);
  const [addressErrors, setAddressErrors] = useState<Partial<Record<keyof AddressValue, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/account/profile', { cache: 'no-store', credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setProfile(data);
        setName(data.name ?? '');
        setRate(data.hourlyRate === null || data.hourlyRate === undefined ? '' : (data.hourlyRate / 100).toString().replace('.', ','));
        setTaxId(data.taxId ?? '');
        setPhone(data.phone ?? '');
        setSocialNetworks(data.socialNetworks ?? '');
        setAddress(addressFromRecord(data));
      })
      .catch(() => setError('Não foi possível carregar o perfil.'));
  }, []);

  const save = async () => {
    setError(null);
    setSaved(false);
    setAddressErrors({});
    setBusy(true);
    try {
      if (rate.trim() !== '' && !/^\d+(?:[.,]\d{1,2})?$/.test(rate.trim())) {
        setError('Valor/hora inválido (ex.: 25 ou 25,50).');
        return;
      }
      const postalError = postalCodeError(address.country, address.postalCode);
      if (postalError) {
        setAddressErrors({ postalCode: postalError });
        setError(postalError);
        return;
      }
      const cents = rate.trim() === '' ? null : Math.round(Number(rate.trim().replace(',', '.')) * 100);
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: name.trim() === '' ? null : name.trim(),
          hourlyRate: cents,
          taxId: taxId.trim(),
          phone: phone.trim(),
          socialNetworks: socialNetworks.trim(),
          addressLine1: address.addressLine1.trim(),
          addressLine2: address.addressLine2.trim(),
          postalCode: address.postalCode.trim(),
          locality: address.locality.trim(),
          city: address.city.trim(),
          district: address.district.trim(),
          country: address.country.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível guardar.');
        return;
      }
      setProfile(body);
      setAddress(addressFromRecord(body));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl">
      <div>
        <h2 className="font-title text-title-md">Perfil</h2>
        <p className="font-body text-body-sm text-muted">
          O valor/hora do utilizador é opcional e, quando definido, sobrepõe-se aos valores de
          cliente, projeto, tarefa e equipa nos relatórios. Os dados fiscais, contactos e morada
          são opcionais e ficam guardados na tua conta.
        </p>
      </div>
      {profile && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Email">
              <input
                value={profile.email}
                readOnly
                className={`${inputClass} opacity-70`}
              />
            </Field>
            <Field label="Nome">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                className={inputClass}
              />
            </Field>
            <Field label="Valor/hora (€ por hora, opcional)">
              <input
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                placeholder="ex.: 25,00"
                className={inputClass}
              />
            </Field>
            <Field label="Identificação fiscal (NIF/NIPC/VAT)">
              <input
                value={taxId}
                onChange={(event) => setTaxId(event.target.value)}
                placeholder="Opcional"
                maxLength={100}
                className={inputClass}
              />
            </Field>
            <Field label="Telefone">
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Opcional"
                maxLength={80}
                className={inputClass}
              />
            </Field>
            <Field label="Redes sociais">
              <input
                value={socialNetworks}
                onChange={(event) => setSocialNetworks(event.target.value)}
                placeholder="Opcional (Instagram, LinkedIn, …)"
                maxLength={1000}
                className={inputClass}
              />
            </Field>
          </div>

          <AddressFields
            idPrefix="profile-address"
            value={address}
            errors={addressErrors}
            onChange={(patch) => {
              setAddress((prev) => ({ ...prev, ...patch }));
              if (patch.postalCode !== undefined || patch.country !== undefined) {
                setAddressErrors({});
              }
            }}
          />

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60"
            >
              {busy ? 'A guardar…' : 'Guardar perfil'}
            </button>
            {saved && <span className="font-body text-body-sm text-accent">Guardado</span>}
          </div>
        </div>
      )}
      {error && <p className="font-body text-body-sm text-[color:var(--accent)]">{error}</p>}
    </section>
  );
}
