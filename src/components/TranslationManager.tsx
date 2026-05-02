
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, Plus, Save, Trash2, Globe, AlertCircle, 
  Check, Loader2, X, Languages, Edit3, ChevronRight 
} from 'lucide-react';
import { useI18n, Language } from '../lib/i18n';
import { cn } from '../lib/utils';

interface TranslationRow {
  key: string;
  pt: string;
  en: string;
  fr: string;
  es: string;
  de: string;
  isNew?: boolean;
}

export function TranslationManager() {
  const { translations, refreshTranslations, isLoading: isI18nLoading, t } = useI18n();
  const [search, setSearch] = React.useState('');
  const [rows, setRows] = React.useState<TranslationRow[]>([]);
  const [editingRow, setEditingRow] = React.useState<TranslationRow | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isAdding, setIsAdding] = React.useState(false);
  const [newKey, setNewKey] = React.useState('');

  React.useEffect(() => {
    if (translations) {
      const formatted = Object.entries(translations).map(([key, langs]) => {
        const l = langs as Record<string, string>;
        return {
          key,
          pt: l.pt || '',
          en: l.en || '',
          fr: l.fr || '',
          es: l.es || '',
          de: l.de || ''
        };
      });
      setRows(formatted);
    }
  }, [translations]);

  const filteredRows = rows.filter(r => 
    r.key.toLowerCase().includes(search.toLowerCase()) ||
    r.pt.toLowerCase().includes(search.toLowerCase()) ||
    r.en.toLowerCase().includes(search.toLowerCase())
  );

  const handleEdit = (row: TranslationRow) => {
    setEditingRow({ ...row });
  };

  const handleSave = async () => {
    if (!editingRow) return;
    setIsSaving(true);
    try {
      const method = editingRow.isNew ? 'POST' : 'PUT';
      const url = editingRow.isNew ? '/api/translations' : `/api/translations/${editingRow.key}`;
      
      const res = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        },
        body: JSON.stringify(editingRow)
      });

      if (res.ok) {
        await refreshTranslations();
        setEditingRow(null);
        setIsAdding(false);
      } else {
        const data = await res.json().catch(() => ({}));
        console.error('Server error saving translation:', data);
        alert(data.error || `Erro ${res.status}: Não foi possível guardar a tradução. Verifique se tem permissões de administrador.`);
      }
    } catch (err: any) {
      console.error('Connection error saving translation:', err);
      alert(`Erro de ligação: ${err.message || 'Verifique a sua internet'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (key: string) => {
    if (!confirm(`Tem a certeza que deseja eliminar a chave "${key}"?`)) return;
    
    try {
      const res = await fetch(`/api/translations/${key}`, {
        method: 'DELETE',
        headers: { 
          'Authorization': `Bearer ${localStorage.getItem('focustime_token')}`
        }
      });

      if (res.ok) {
        await refreshTranslations();
      } else {
        alert('Erro ao eliminar tradução');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddNew = () => {
    setEditingRow({
      key: '',
      pt: '',
      en: '',
      fr: '',
      es: '',
      de: '',
      isNew: true
    });
    setIsAdding(true);
  };

  if (isI18nLoading && rows.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="glass-card border border-white/5 overflow-hidden">
        <div className="p-10 border-b border-white/5 bg-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center gap-4 mb-2">
              <div className="p-3 bg-white/5 rounded-2xl border border-white/10 shadow-inner">
                <Languages className="text-neon-blue drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]" size={24} />
              </div>
              <h3 className="font-black text-white uppercase tracking-[0.3em] text-xl italic">{t('admin_tab_localization')}</h3>
            </div>
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest italic ml-1">{t('admin_translation_matrix_active')}</p>
          </div>
          
      <div className="flex items-center gap-4 w-full md:w-auto">
            <button 
              onClick={async () => {
                if (!confirm('Esta ação irá sobrepor as traduções na base de dados com os valores base do sistema. Continuar?')) return;
                try {
                  const res = await fetch('/api/admin/translations/sync', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${localStorage.getItem('focustime_token')}` }
                  });
                  if (res.ok) {
                    alert('Sincronização concluída com sucesso!');
                    await refreshTranslations();
                  } else {
                    alert('Erro na sincronização. Verifique se é SuperAdmin.');
                  }
                } catch (err) {
                  console.error(err);
                }
              }}
              className="p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 text-zinc-500 hover:text-white transition-all flex items-center gap-3 group"
              title="Sincronizar com base de dados"
            >
              <Loader2 size={20} className="group-hover:rotate-180 transition-transform duration-500" />
              <span className="text-[9px] font-black uppercase tracking-widest hidden lg:inline">{t('admin_repair_matrix')}</span>
            </button>

            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-600" size={18} />
              <input 
                type="text"
                placeholder="FILTRAR CHAVES E TERMOS..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-14 pr-6 py-4 bg-black/40 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white focus:border-neon-blue outline-none transition-all placeholder:text-zinc-700 italic"
              />
            </div>
            <button 
              onClick={handleAddNew}
              className="w-14 h-14 bg-neon-flow text-white rounded-2xl flex items-center justify-center hover:scale-105 transition-all shadow-[0_0_20px_rgba(147,51,234,0.3)] border border-white/10 group"
            >
              <Plus size={24} className="group-hover:rotate-90 transition-transform duration-300" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-black/40 text-[9px] uppercase tracking-[0.3em] text-zinc-600 font-black border-b border-white/5 italic">
              <tr>
                <th className="px-10 py-6">{t('admin_table_key')}</th>
                <th className="px-10 py-6">{t('admin_table_native')}</th>
                <th className="px-10 py-6">{t('admin_table_global')}</th>
                <th className="px-10 py-6 text-right">{t('admin_table_control')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredRows.map((row) => (
                <tr key={row.key} className="hover:bg-white/5 transition-all group">
                  <td className="px-10 py-7">
                    <p className="text-[10px] font-black text-neon-purple uppercase tracking-[0.1em] font-mono bg-neon-purple/5 border border-neon-purple/20 px-3 py-1.5 rounded-lg inline-block italic">
                      {row.key}
                    </p>
                  </td>
                  <td className="px-10 py-7 max-w-sm">
                    <p className="text-xs font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors line-clamp-2 italic leading-relaxed">{row.pt}</p>
                  </td>
                  <td className="px-10 py-7 max-w-sm">
                    <p className="text-xs font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors line-clamp-2 italic leading-relaxed">{row.en}</p>
                  </td>
                  <td className="px-10 py-7 text-right">
                    <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all transform group-hover:translate-x-0 translate-x-4">
                      <button 
                        onClick={() => handleEdit(row)}
                        className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl text-zinc-500 hover:text-white transition-all border border-white/10 shadow-inner"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(row.key)}
                        className="p-3 bg-white/5 hover:bg-red-500/10 rounded-2xl text-zinc-500 hover:text-red-500 transition-all border border-white/10 shadow-inner"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-8 bg-black/40 border-t border-white/5 flex items-center justify-between">
           <div className="flex items-center gap-4 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-700 italic">
              <span>Nodes: {filteredRows.length}</span>
              <span className="w-1 h-1 rounded-full bg-zinc-800" />
              <span>{t('admin_translation_matrix_active')}</span>
           </div>
           <div className="flex items-center gap-2 text-neon-emerald animate-pulse">
              <div className="w-1.5 h-1.5 rounded-full bg-neon-emerald shadow-[0_0_8px_currentColor]" />
              <span className="text-[9px] font-black uppercase tracking-[0.4em] italic">{t('admin_encrypted_connection')}</span>
           </div>
        </div>
      </div>

      <AnimatePresence>
        {(editingRow || isAdding) && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-abyss/80 backdrop-blur-2xl"
              onClick={() => { setEditingRow(null); setIsAdding(false); }}
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              className="relative w-full max-w-4xl glass-surface border border-white/10 rounded-[48px] overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.6)] flex flex-col max-h-[90vh]"
            >
              <div className="p-12 border-b border-white/5 flex justify-between items-center bg-white/5">
                <div className="flex items-center gap-6">
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/10 shadow-inner">
                    <Globe className="text-neon-blue drop-shadow-[0_0_10px_rgba(59,130,246,0.6)]" size={28} />
                  </div>
                  <div>
                    <h3 className="font-black text-white uppercase tracking-[0.4em] text-xl italic leading-none">
                      {isAdding ? 'Expandir Matriz' : 'Rearranjar Tradução'}
                    </h3>
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] italic mt-3">
                      {isAdding ? 'Defina as coordenadas e as variantes linguísticas' : `MODIFICANDO NODE: ${editingRow?.key}`}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => { setEditingRow(null); setIsAdding(false); }}
                  className="w-14 h-14 flex items-center justify-center hover:bg-white/10 rounded-2xl text-zinc-600 hover:text-white transition-all border border-white/10 shadow-inner group"
                >
                  <X size={24} className="group-hover:rotate-90 transition-transform duration-300" />
                </button>
              </div>

              <div className="p-12 space-y-10 overflow-y-auto custom-scrollbar bg-black/20">
                {isAdding && (
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">Protocol ID (KEY_SNAKE_CASE)</label>
                    <input 
                      type="text"
                      value={editingRow?.key}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, key: e.target.value }) : null)}
                      placeholder="ex: GLOBAL_UI_MESSAGE"
                      className="w-full bg-black/60 border border-white/10 rounded-2xl px-6 py-5 text-sm font-black text-neon-purple uppercase tracking-[0.1em] outline-none focus:border-neon-purple transition-all italic placeholder:text-zinc-800"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">Nativo (PT)</label>
                    <textarea 
                      rows={3}
                      value={editingRow?.pt}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, pt: e.target.value }) : null)}
                      className="w-full bg-black/40 border border-white/10 rounded-3xl px-6 py-5 text-sm font-medium text-zinc-300 focus:border-white/30 outline-none transition-all italic leading-relaxed resize-none"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">English Core (EN)</label>
                    <textarea 
                      rows={3}
                      value={editingRow?.en}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, en: e.target.value }) : null)}
                      className="w-full bg-black/40 border border-white/10 rounded-3xl px-6 py-5 text-sm font-medium text-zinc-300 focus:border-white/30 outline-none transition-all italic leading-relaxed resize-none"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">Français (FR)</label>
                    <textarea 
                      rows={2}
                      value={editingRow?.fr}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, fr: e.target.value }) : null)}
                      className="w-full bg-black/40 border border-white/10 rounded-3xl px-6 py-5 text-sm font-medium text-zinc-400 focus:border-white/30 outline-none transition-all italic leading-relaxed resize-none"
                    />
                  </div>
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">Español (ES)</label>
                    <textarea 
                      rows={2}
                      value={editingRow?.es}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, es: e.target.value }) : null)}
                      className="w-full bg-black/40 border border-white/10 rounded-3xl px-6 py-5 text-sm font-medium text-zinc-400 focus:border-white/30 outline-none transition-all italic leading-relaxed resize-none"
                    />
                  </div>
                  <div className="space-y-3 md:col-span-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 ml-1 italic">Deutsch (DE)</label>
                    <textarea 
                      rows={2}
                      value={editingRow?.de}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, de: e.target.value }) : null)}
                      className="w-full bg-black/40 border border-white/10 rounded-3xl px-6 py-5 text-sm font-medium text-zinc-400 focus:border-white/30 outline-none transition-all italic leading-relaxed resize-none"
                    />
                  </div>
                </div>
              </div>

              <div className="p-12 bg-white/5 border-t border-white/5 flex justify-end gap-6 shadow-inner">
                <button 
                  onClick={() => { setEditingRow(null); setIsAdding(false); }}
                  className="px-10 h-16 bg-white/5 text-zinc-500 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] hover:text-white hover:bg-white/10 transition-all border border-white/10 italic"
                >
                  Abortar Protocolo
                </button>
                <button 
                  onClick={handleSave}
                  disabled={isSaving || !editingRow?.key}
                  className="px-12 h-16 bg-neon-flow text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] hover:scale-[1.02] transition-all shadow-[0_0_50px_rgba(147,51,234,0.3)] disabled:opacity-50 flex items-center justify-center gap-4 italic border border-white/10"
                >
                  {isSaving ? <Loader2 size={24} className="animate-spin" /> : <Save size={24} />}
                  Confirmar Persistência
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
