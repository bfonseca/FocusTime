
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { User, Mail, Phone, MapPin, FileText, Camera, Save, ArrowLeft, Loader2, CheckCircle2, Upload, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { processImage } from '../lib/imageUtils';

export function Profile() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    address: '',
    bio: '',
    avatarUrl: ''
  });

  const [loading, setLoading] = useState(true);
  const [processingImage, setProcessingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          const meta = data.profile_meta || {};
          setFormData({
            fullName: data.fullName || '',
            phone: meta.phone || '',
            address: meta.address || '',
            bio: meta.bio || '',
            avatarUrl: meta.avatarUrl || ''
          });
        }
      } catch (err) {
        console.error("Erro ao carregar perfil:", err);
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchProfile();
  }, [token]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessingImage(true);
    try {
      const base64 = await processImage(file);
      setFormData(prev => ({ ...prev, avatarUrl: base64 }));
    } catch (err) {
      console.error("Erro ao processar imagem:", err);
      setError("Falha ao processar a imagem.");
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    setError(null);

    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (!res.ok) throw new Error('Falha ao atualizar perfil');
      
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-black animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary p-6 md:p-12 font-sans">
      <div className="max-w-3xl mx-auto">
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-text-secondary hover:text-black transition-colors mb-8 group"
        >
          <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm font-bold uppercase tracking-widest">{t('back')}</span>
        </button>

        <header className="mb-12">
          <h1 className="text-4xl font-black tracking-tighter uppercase mb-2">Meu Perfil</h1>
          <p className="text-text-secondary font-medium">Gere os teus dados e informações públicas.</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="bg-white border border-border-subtle rounded-3xl p-8 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Avatar Section */}
              <div className="md:col-span-2 flex items-center gap-6 mb-4">
                <div className="relative group">
                  <div className="w-24 h-24 rounded-2xl bg-bg-primary flex items-center justify-center overflow-hidden border border-border-subtle group-hover:border-black transition-colors relative">
                    {processingImage ? (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                        <RefreshCw className="w-8 h-8 text-black animate-spin" />
                      </div>
                    ) : null}
                    
                    {formData.avatarUrl ? (
                      <img src={formData.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <Camera size={32} className="text-text-secondary" />
                        <span className="text-[8px] font-bold uppercase tracking-tighter text-text-secondary">Vazio</span>
                      </div>
                    )}
                  </div>
                  <label className="absolute -bottom-2 -right-2 w-8 h-8 bg-black text-white rounded-lg flex items-center justify-center shadow-lg hover:scale-110 transition-transform cursor-pointer">
                    <Upload size={16} />
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageChange} 
                      className="hidden" 
                    />
                  </label>
                </div>
                <div>
                  <h3 className="font-bold text-lg mb-1">Foto de Perfil</h3>
                  <p className="text-xs text-text-secondary font-medium">Avatar inteligente: Redimensionado automaticamente (Max 200px).</p>
                </div>
              </div>

              {/* Form Fields */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">
                  <User size={12} /> {t('full_name')}
                </label>
                <input 
                  type="text" 
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full px-5 py-4 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all text-sm font-bold"
                  placeholder="Seu nome completo"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">
                  <Mail size={12} /> Email
                </label>
                <input 
                  type="email" 
                  value={user?.email || ''} 
                  disabled
                  className="w-full px-5 py-4 bg-bg-primary/50 border border-transparent rounded-2xl cursor-not-allowed text-sm font-bold text-text-secondary"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">
                  <Phone size={12} /> Telemóvel
                </label>
                <input 
                  type="text" 
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-5 py-4 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all text-sm font-bold"
                  placeholder="+351 912 345 678"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">
                  <MapPin size={12} /> Morada
                </label>
                <input 
                  type="text" 
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-5 py-4 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all text-sm font-bold"
                  placeholder="Rua Exemplo, 123"
                />
              </div>

              <div className="md:col-span-2 space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">
                  <FileText size={12} /> Biografia
                </label>
                <textarea 
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  rows={4}
                  className="w-full px-5 py-4 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all text-sm font-bold resize-none"
                  placeholder="Conta-nos um pouco sobre ti..."
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {success && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-2 text-emerald-600 font-bold text-sm"
                >
                  <CheckCircle2 size={18} /> Perfil guardado com sucesso!
                </motion.div>
              )}
              {error && (
                <div className="text-red-500 font-bold text-sm">{error}</div>
              )}
            </div>

            <button 
              type="submit"
              disabled={saving}
              className="flex items-center gap-3 px-10 py-5 bg-black text-white rounded-2xl font-black uppercase text-sm hover:bg-zinc-800 transition-all transform hover:-translate-y-1 disabled:opacity-50 disabled:transform-none shadow-xl"
            >
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save size={20} />}
              Guardar Alterações
            </button>
          </div>
        </form>

        <section className="mt-20 pt-10 border-t border-border-subtle">
          <div className="flex flex-col md:flex-row justify-between gap-10">
            <div className="max-w-sm">
              <h3 className="text-xl font-black tracking-tight uppercase mb-2">Conta FocusTime</h3>
              <p className="text-text-secondary text-sm font-medium">Gere as tuas subscrições, métodos de pagamento e segurança da conta.</p>
            </div>
            <div className="space-y-4">
              <div className="p-4 bg-bg-secondary border border-border-subtle rounded-2xl flex items-center justify-between gap-10">
                <div>
                  <p className="text-[10px] font-black text-text-secondary uppercase tracking-widest leading-none mb-1">Plano Atual</p>
                  <p className="text-sm font-black text-black">{user?.tier}</p>
                </div>
                <button className="text-xs font-black text-black hover:underline uppercase">Mudar Plano</button>
              </div>
              <div className="p-4 bg-bg-secondary border border-border-subtle rounded-2xl flex items-center justify-between gap-10">
                <div>
                  <p className="text-[10px] font-black text-text-secondary uppercase tracking-widest leading-none mb-1">Segurança</p>
                  <p className="text-sm font-black text-black">Autenticação</p>
                </div>
                <button className="text-xs font-black text-red-600 hover:scale-105 transition-transform uppercase">Alterar Password</button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Plus({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}
