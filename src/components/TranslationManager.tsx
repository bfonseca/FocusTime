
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
  const { translations, refreshTranslations, isLoading: isI18nLoading } = useI18n();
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
        const data = await res.json();
        alert(data.error || 'Erro ao guardar tradução');
      }
    } catch (err) {
      console.error(err);
      alert('Erro de conexão ao guardar tradução');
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
    <div className="space-y-8">
      <div className="bg-zinc-900 border border-zinc-800 rounded-[40px] overflow-hidden">
        <div className="p-10 border-b border-zinc-800 bg-zinc-900/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2 bg-primary/10 rounded-xl">
                <Languages className="text-primary" size={20} />
              </div>
              <h3 className="font-black text-white uppercase tracking-widest text-lg italic">Centro de Localização</h3>
            </div>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Gere todas as traduções da plataforma em tempo real</p>
          </div>
          
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
              <input 
                type="text"
                placeholder="Procurar chave ou texto..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-4 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              />
            </div>
            <button 
              onClick={handleAddNew}
              className="p-4 bg-white text-black rounded-2xl hover:scale-105 transition-all active:scale-95 shadow-xl shadow-white/5"
            >
              <Plus size={20} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-950/50 text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-black border-b border-zinc-800">
              <tr>
                <th className="px-10 py-6">ID da Chave</th>
                <th className="px-10 py-6">Português (PT)</th>
                <th className="px-10 py-6">Inglês (EN)</th>
                <th className="px-10 py-6 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {filteredRows.map((row) => (
                <tr key={row.key} className="hover:bg-zinc-800/30 transition-all group">
                  <td className="px-10 py-6">
                    <p className="text-[10px] font-black text-white uppercase tracking-widest font-mono bg-zinc-800/50 px-2 py-1 rounded inline-block">
                      {row.key}
                    </p>
                  </td>
                  <td className="px-10 py-6 max-w-xs">
                    <p className="text-sm font-medium text-zinc-300 line-clamp-2 italic">{row.pt}</p>
                  </td>
                  <td className="px-10 py-6 max-w-xs">
                    <p className="text-sm font-medium text-zinc-300 line-clamp-2 italic">{row.en}</p>
                  </td>
                  <td className="px-10 py-6 text-right">
                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEdit(row)}
                        className="p-2 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-colors"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(row.key)}
                        className="p-2 hover:bg-red-500/10 rounded-xl text-zinc-400 hover:text-red-500 transition-colors"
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
      </div>

      <AnimatePresence>
        {(editingRow || isAdding) && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
              onClick={() => { setEditingRow(null); setIsAdding(false); }}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-3xl bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden shadow-2xl"
            >
              <div className="p-10 border-b border-zinc-900 flex justify-between items-center bg-zinc-900/20">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-primary/10 rounded-2xl">
                    <Globe className="text-primary" size={24} />
                  </div>
                  <div>
                    <h3 className="font-black text-white uppercase tracking-widest text-xl italic">
                      {isAdding ? 'Nova Tradução' : 'Editar Tradução'}
                    </h3>
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                      {isAdding ? 'Defina a chave e as versões de idioma' : `Chave: ${editingRow?.key}`}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => { setEditingRow(null); setIsAdding(false); }}
                  className="p-3 hover:bg-white/5 rounded-2xl text-zinc-500 hover:text-white transition-all"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="p-10 space-y-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                {isAdding && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest ml-1">ID da Chave (Snake Case)</label>
                    <input 
                      type="text"
                      value={editingRow?.key}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, key: e.target.value }) : null)}
                      placeholder="ex: home_welcome_message"
                      className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all italic"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest ml-1">Português (PT)</label>
                    <textarea 
                      rows={3}
                      value={editingRow?.pt}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, pt: e.target.value }) : null)}
                      className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all italic resize-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest ml-1">Inglês (EN)</label>
                    <textarea 
                      rows={3}
                      value={editingRow?.en}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, en: e.target.value }) : null)}
                      className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all italic resize-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest ml-1">Francês (FR)</label>
                    <textarea 
                      rows={2}
                      value={editingRow?.fr}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, fr: e.target.value }) : null)}
                      className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all italic resize-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest ml-1">Espanhol (ES)</label>
                    <textarea 
                      rows={2}
                      value={editingRow?.es}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, es: e.target.value }) : null)}
                      className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all italic resize-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest ml-1">Alemão (DE)</label>
                    <textarea 
                      rows={2}
                      value={editingRow?.de}
                      onChange={(e) => setEditingRow(prev => prev ? ({ ...prev, de: e.target.value }) : null)}
                      className="w-full px-6 py-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-white text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all italic resize-none"
                    />
                  </div>
                </div>
              </div>

              <div className="p-10 bg-zinc-900/30 border-t border-zinc-900 flex justify-end gap-4">
                <button 
                  onClick={() => { setEditingRow(null); setIsAdding(false); }}
                  className="px-8 py-4 bg-zinc-900 text-zinc-400 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:text-white hover:bg-zinc-800 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSave}
                  disabled={isSaving || !editingRow?.key}
                  className="px-10 py-4 bg-white text-black rounded-2xl font-black uppercase text-[10px] tracking-widest hover:scale-105 transition-all shadow-xl shadow-white/5 disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  Guardar Alterações
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
