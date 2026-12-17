'use client';

import { useEffect, type ReactNode } from 'react';
import { useAdminOptional } from '@/components/admin/ui/AdminShell';

export function SaveBar({
  onCancel,
  onSave,
  formId,
  saving = false,
  disabled = false,
  saveLabel = 'Guardar alterações',
  cancelLabel = 'Cancelar',
  status,
  hideDockOnMobile = true,
}: {
  onCancel: () => void;
  onSave?: () => void;
  formId?: string;
  saving?: boolean;
  disabled?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  status?: ReactNode;
  hideDockOnMobile?: boolean;
}) {
  const admin = useAdminOptional();
  const setMobileDockHidden = admin?.setMobileDockHidden;

  useEffect(() => {
    if (!hideDockOnMobile || !setMobileDockHidden) return;
    setMobileDockHidden(true);
    return () => setMobileDockHidden(false);
  }, [hideDockOnMobile, setMobileDockHidden]);

  const pending = saving || disabled;

  return (
    <div className="admin-savebar" role="group" aria-label="Ações do formulário">
      <div className="min-w-0 font-body text-body-sm text-muted">{status}</div>
      <div className="flex flex-wrap items-center gap-2 ml-auto">
        <button type="button" onClick={onCancel} disabled={saving} className="admin-btn">
          {cancelLabel}
        </button>
        {formId ? (
          <button type="submit" form={formId} disabled={pending} className="admin-btn admin-btn--primary">
            {saving ? 'A guardar…' : saveLabel}
          </button>
        ) : (
          <button type="button" onClick={onSave} disabled={pending} className="admin-btn admin-btn--primary">
            {saving ? 'A guardar…' : saveLabel}
          </button>
        )}
      </div>
    </div>
  );
}
