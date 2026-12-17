'use client';

import { AdminField } from '@/components/admin/ui/AdminField';
import { Select } from '@/components/ui/Select';
import { RichEditor } from '@/components/admin/editor/RichEditor';

export function ContentField({
  field,
  value,
  onChange,
  idPrefix = 'content',
  richTextarea = false,
  spanClass,
}: {
  field: import('@/components/admin/content/contentTypes').FieldSpec;
  value: unknown;
  onChange: (value: unknown) => void;
  idPrefix?: string;
  richTextarea?: boolean;
  spanClass?: string;
}) {
  const id = `${idPrefix}-${field.name.replace(/[^a-z0-9]+/gi, '-')}`;
  const useRichEditor = field.type === 'richtext' || (richTextarea && field.type === 'textarea');
  const wrapperClass = spanClass ? `min-w-0 ${spanClass}` : 'min-w-0';

  return (
    <div className={wrapperClass}>
      <AdminField
        label={field.label}
        htmlFor={useRichEditor ? undefined : id}
        hint={field.help}
      >
        {useRichEditor && (
          <RichEditor
            value={String(value ?? '')}
            onChange={(html) => onChange(html)}
          />
        )}
        {field.type === 'textarea' && !useRichEditor && (
          <textarea
            id={id}
            rows={field.rows ?? 3}
            value={String(value ?? '')}
            onChange={(event) => onChange(event.target.value)}
            className="admin-textarea"
          />
        )}
        {field.type === 'lines' && (
          <textarea
            id={id}
            rows={4}
            value={Array.isArray(value) ? (value as string[]).join('\n') : String(value ?? '')}
            onChange={(event) =>
              onChange(
                event.target.value
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
              )
            }
            className="admin-textarea"
          />
        )}
        {field.type === 'number' && (
          <input
            id={id}
            type="number"
            step={field.step ?? 0.01}
            min={field.min ?? 0}
            value={Number(value ?? 0)}
            onChange={(event) => onChange(Number(event.target.value))}
            className="admin-input"
          />
        )}
        {field.type === 'boolean' && (
          <span className="inline-flex items-center gap-2 min-h-[44px] font-body text-body-sm">
            <input
              id={id}
              type="checkbox"
              checked={Boolean(value)}
              onChange={(event) => onChange(event.target.checked)}
              className="w-4 h-4 accent-[color:var(--accent)]"
            />
            <span>Sim</span>
          </span>
        )}
        {field.type === 'select' && (
          <Select
            id={id}
            value={String(value ?? '')}
            onChange={(next) => onChange(next)}
            options={[
              { value: '', label: '—' },
              ...(field.options?.map((option) => ({ value: option.value, label: option.label })) ?? []),
            ]}
          />
        )}
        {field.type === 'text' && (
          <input
            id={id}
            value={String(value ?? '')}
            placeholder={field.placeholder}
            onChange={(event) => onChange(event.target.value)}
            className="admin-input"
          />
        )}
      </AdminField>
    </div>
  );
}
