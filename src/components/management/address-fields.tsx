'use client';

import { Field, inputClass } from '@/components/management/ui';
import { Select } from '@/components/ui/Select';
import {
  COUNTRY_OPTIONS,
  PT_COUNTRY_CODE,
  PT_DISTRICT_OPTIONS,
  normalizePostalCode,
} from '@/lib/location';

export interface AddressValue {
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  locality: string;
  city: string;
  district: string;
  country: string;
}

export const EMPTY_ADDRESS: AddressValue = {
  addressLine1: '',
  addressLine2: '',
  postalCode: '',
  locality: '',
  city: '',
  district: '',
  country: PT_COUNTRY_CODE,
};

export type AddressRecord = {
  [K in keyof AddressValue]?: string | null;
};

export function addressFromRecord(
  record: AddressRecord | null | undefined,
): AddressValue {
  return {
    ...EMPTY_ADDRESS,
    addressLine1: record?.addressLine1 ?? '',
    addressLine2: record?.addressLine2 ?? '',
    postalCode: record?.postalCode ?? '',
    locality: record?.locality ?? '',
    city: record?.city ?? '',
    district: record?.district ?? '',
    country: record?.country || PT_COUNTRY_CODE,
  };
}

/** inputmode="textual" renderizado tal qual; React não tem o literal nos tipos. */
const TEXTUAL = 'textual' as unknown as 'text';

export function AddressFields({
  value,
  onChange,
  errors = {},
  idPrefix,
  disabled = false,
}: {
  value: AddressValue;
  onChange: (patch: Partial<AddressValue>) => void;
  errors?: Partial<Record<keyof AddressValue, string>>;
  idPrefix: string;
  disabled?: boolean;
}) {
  const isPortugal = value.country === PT_COUNTRY_CODE;
  const fieldError = (key: keyof AddressValue) => {
    const message = errors[key];
    return message ? (
      <span className="text-[11px] text-[color:var(--accent)]">{message}</span>
    ) : null;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <Field label="Endereço (linha 1)" className="md:col-span-2">
        <input
          id={`${idPrefix}-line1`}
          type="text"
          value={value.addressLine1 ?? ''}
          onChange={(event) => onChange({ addressLine1: event.target.value })}
          placeholder="Opcional"
          maxLength={200}
          autoComplete="address-line1"
          disabled={disabled}
          className={inputClass}
        />
      </Field>

      <Field label="Endereço (linha 2)" className="md:col-span-2">
        <input
          id={`${idPrefix}-line2`}
          type="text"
          value={value.addressLine2 ?? ''}
          onChange={(event) => onChange({ addressLine2: event.target.value })}
          placeholder="Opcional (apartamento, piso, …)"
          maxLength={200}
          autoComplete="address-line2"
          disabled={disabled}
          className={inputClass}
        />
      </Field>

      <Field label="Código postal">
        <input
          id={`${idPrefix}-postal`}
          type="text"
          inputMode={TEXTUAL}
          value={value.postalCode ?? ''}
          onChange={(event) => onChange({ postalCode: event.target.value })}
          onBlur={() => {
            if (value.postalCode?.trim()) {
              onChange({
                postalCode: normalizePostalCode(value.country, value.postalCode),
              });
            }
          }}
          placeholder={isPortugal ? '0000-000' : 'Opcional'}
          maxLength={20}
          autoComplete="postal-code"
          disabled={disabled}
          className={inputClass}
        />
        {fieldError('postalCode')}
      </Field>

      <Field label="Localidade">
        <input
          id={`${idPrefix}-locality`}
          type="text"
          value={value.locality ?? ''}
          onChange={(event) => onChange({ locality: event.target.value })}
          placeholder="Opcional"
          maxLength={120}
          disabled={disabled}
          className={inputClass}
        />
      </Field>

      <Field label="Cidade">
        <input
          id={`${idPrefix}-city`}
          type="text"
          value={value.city ?? ''}
          onChange={(event) => onChange({ city: event.target.value })}
          placeholder="Opcional"
          maxLength={120}
          autoComplete="address-level2"
          disabled={disabled}
          className={inputClass}
        />
      </Field>

      <Field label="País">
        <Select
          id={`${idPrefix}-country`}
          aria-label="País"
          value={value.country ?? ''}
          onChange={(code) => onChange({ country: code, district: '' })}
          options={[{ value: '', label: '—' }, ...COUNTRY_OPTIONS]}
          placeholder="—"
          disabled={disabled}
        />
      </Field>

      {isPortugal ? (
        <Field label="Distrito">
          <Select
            id={`${idPrefix}-district`}
            aria-label="Distrito"
            value={value.district ?? ''}
            onChange={(district) => onChange({ district })}
            options={PT_DISTRICT_OPTIONS}
            placeholder="—"
            disabled={disabled}
          />
        </Field>
      ) : (
        <Field label="Estado/distrito">
          <input
            id={`${idPrefix}-district`}
            type="text"
            value={value.district ?? ''}
            onChange={(event) => onChange({ district: event.target.value })}
            placeholder="Opcional"
            maxLength={120}
            autoComplete="address-level1"
            disabled={disabled}
            className={inputClass}
          />
        </Field>
      )}
    </div>
  );
}
