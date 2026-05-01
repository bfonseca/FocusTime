
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Mail, Phone, MapPin, FileEdit, Camera, Save, ChevronLeft, Loader2, CheckCircle2, Upload, RefreshCw, X, Zap, Shield, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { processImage, getCroppedImg } from '../lib/imageUtils';
import Cropper from 'react-easy-crop';
import { EditableText } from '../components/EditableText';
import { cn } from '../lib/utils';

import { MainLayout } from '../components/MainLayout';

export function Profile() {
  const { user, token, updateUser, logout } = useAuth();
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
  
  // Cropper State
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          updateUser(data); // Sync local auth state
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

    const reader = new FileReader();
    reader.onload = () => {
      setImageToCrop(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const onCropComplete = (croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  const handleApplyCrop = async () => {
    if (!imageToCrop || !croppedAreaPixels) return;
    
    setProcessingImage(true);
    try {
      const croppedBase64 = await getCroppedImg(imageToCrop, croppedAreaPixels);
      setFormData(prev => ({ ...prev, avatarUrl: croppedBase64 }));
      setImageToCrop(null);
    } catch (err) {
      console.error("Erro ao processar imagem cortada:", err);
      setError("Falha ao processar o corte da imagem.");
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
      
      const updatedUser = await res.json();
      updateUser(updatedUser);
      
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
      <div className="min-h-screen bg-abyss flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-neon-blue animate-spin" />
      </div>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto pb-12">
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-2 rounded-full bg-neon-blue animate-pulse" />
            <span className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-neon-blue"><EditableText tKey="profile_sys_id" /></span>
          </div>
          <h1 className="text-4xl font-black italic tracking-tighter uppercase leading-none">
            <EditableText tKey="profile_title" /><br/><span className="text-neon-flow"><EditableText tKey="profile_subtitle" /></span>
          </h1>
        </header>

        <form onSubmit={handleSubmit} className="space-y-12">
          <section className="flow-card p-8 md:p-12 relative overflow-hidden group border-white/5 bg-black/40">
            <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none group-hover:scale-110 transition-transform duration-1000 rotate-12">
              <User size={240} />
            </div>

            <div className="flex flex-col md:flex-row items-center gap-10 mb-12 relative z-10">
              <div className="relative">
                <div className="w-40 h-40 rounded-[32px] bg-black border border-white/10 p-1.5 flex items-center justify-center overflow-hidden group/avatar shadow-2xl relative">
                  {processingImage ? (
                    <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-10 transition-all">
                      <RefreshCw className="w-8 h-8 text-neon-blue animate-spin" />
                    </div>
                  ) : null}
                  
                  {formData.avatarUrl ? (
                    <img src={formData.avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-[26px]" />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-zinc-800 group-hover/avatar:text-zinc-600 transition-colors">
                      <Camera size={48} strokeWidth={1.5} />
                      <span className="text-[8px] font-black uppercase tracking-widest text-center px-4 leading-tight"><EditableText tKey="profile_waiting_id" /></span>
                    </div>
                  )}
                </div>
                <label className="absolute -bottom-3 -right-3 w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center shadow-2xl hover:scale-110 transition-transform cursor-pointer border-4 border-abyss">
                  <Upload size={20} />
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleImageChange} 
                    className="hidden" 
                  />
                </label>
              </div>

              <div className="text-center md:text-left">
                <h3 className="font-black text-3xl uppercase italic tracking-tighter mb-2 leading-none text-white">{formData.fullName || <EditableText tKey="profile_unregistered" />}</h3>
                <div className="flex flex-wrap justify-center md:justify-start gap-3 items-center">
                   <div className="flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-lg">
                      <Zap size={12} className="text-neon-flow" />
                      <span className="text-[10px] font-mono font-black text-neon-flow uppercase tracking-widest">{user?.tier || 'FREE'}</span>
                   </div>
                   <div className="flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-lg">
                      <Shield size={12} className="text-neon-emerald" />
                      <span className="text-[10px] font-mono font-black text-neon-emerald uppercase tracking-widest"><EditableText tKey="profile_verified" /></span>
                   </div>
                   <span className="text-[9px] font-mono font-black text-[#94a3b8] uppercase tracking-widest ml-1">{user?.role}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
              <InputGroup label={t('profile_label_codename')} icon={<User size={12} />} value={formData.fullName} onChange={(val) => setFormData({...formData, fullName: val})} />
              <InputGroup label={t('profile_label_email')} icon={<Mail size={12} />} value={user?.email || ''} disabled />
              <InputGroup label={t('profile_label_phone')} icon={<Phone size={12} />} value={formData.phone} onChange={(val) => setFormData({...formData, phone: val})} placeholder="+351 9XX XXX XXX" />
              <InputGroup label={t('profile_label_base')} icon={<MapPin size={12} />} value={formData.address} onChange={(val) => setFormData({...formData, address: val})} />
              
              <div className="md:col-span-2 space-y-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 flex items-center gap-2">
                  <FileEdit size={12} className="text-neon-blue" /> <EditableText tKey="profile_label_biometric" />
                </label>
                <textarea 
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  rows={4}
                  className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-white placeholder:text-zinc-700 font-mono text-sm focus:border-neon-blue outline-none transition-all shadow-inner min-h-[120px]"
                  placeholder={t('profile_placeholder_bio')}
                />
              </div>
            </div>
          </section>

          <footer className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-4">
            <div className="flex items-center gap-4 w-full sm:w-auto">
              <AnimatePresence>
                {success && (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="flex items-center gap-3 px-6 py-4 bg-neon-emerald/10 border border-neon-emerald/20 rounded-xl text-neon-emerald text-[10px] font-black uppercase tracking-widest w-full justify-center lg:justify-start"
                  >
                    <CheckCircle2 size={18} /> <EditableText tKey="profile_records_updated" />
                  </motion.div>
                )}
              </AnimatePresence>
              {error && (
                <div className="px-6 py-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-[10px] font-black uppercase tracking-widest w-full text-center animate-pulse">{error}</div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
              <button 
                type="button"
                onClick={() => {
                   logout();
                   navigate('/');
                }}
                className="btn-control px-8 h-16 flex items-center gap-3 border-red-500/20 text-red-500 hover:bg-red-500/10"
              >
                <LogOut size={18} />
                <EditableText tKey="profile_logout" />
              </button>

              <button 
                type="submit"
                disabled={saving}
                className="btn-mission w-full sm:w-auto min-w-[280px] h-16 shadow-lg shadow-purple-500/20"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save size={18} />}
                <EditableText tKey="profile_commit" />
              </button>
            </div>
          </footer>
        </form>
      </div>

      {/* Cropper Overlay */}
      <AnimatePresence>
        {imageToCrop && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/95 backdrop-blur-md"
              onClick={() => setImageToCrop(null)}
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-[40px] overflow-hidden flex flex-col h-[85vh] shadow-[0_0_100px_rgba(255,255,255,0.05)]"
            >
              <div className="p-10 flex justify-between items-center border-b border-zinc-900">
                <div>
                  <h3 className="font-black text-white uppercase tracking-widest text-sm italic mb-1"><EditableText tKey="profile_cropper_title" /></h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest leading-none"><EditableText tKey="profile_cropper_desc" /></p>
                </div>
                <button onClick={() => setImageToCrop(null)} className="p-3 hover:bg-white/10 rounded-2xl transition-colors text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="relative flex-1 bg-zinc-950">
                <Cropper
                  image={imageToCrop}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  onCropChange={setCrop}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                />
              </div>

              <div className="p-10 space-y-8 bg-zinc-900/50">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest italic"><EditableText tKey="profile_cropper_zoom" /></label>
                    <span className="text-[10px] font-mono text-primary font-bold">{zoom.toFixed(1)}X</span>
                  </div>
                  <input 
                    type="range" 
                    min={1} 
                    max={5} 
                    step={0.1}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
                <div className="flex gap-6">
                  <button 
                    onClick={() => setImageToCrop(null)}
                    className="flex-1 px-8 py-5 bg-zinc-900 text-white rounded-[24px] font-black uppercase text-[10px] tracking-widest hover:bg-zinc-800 transition-all border border-zinc-800"
                  >
                    <EditableText tKey="profile_cropper_discard" />
                  </button>
                  <button 
                    onClick={handleApplyCrop}
                    className="flex-1 px-8 py-5 bg-white text-black rounded-[24px] font-black uppercase text-[10px] tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl shadow-white/5"
                  >
                    <EditableText tKey="profile_cropper_apply" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MainLayout>
  );
}

function InputGroup({ label, icon, value, onChange, disabled, placeholder }: { label: string, icon: React.ReactNode, value: string, onChange?: (v: string) => void, disabled?: boolean, placeholder?: string }) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] px-1 flex items-center gap-2">
        {icon} {label}
      </label>
      <input 
        type="text" 
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          "w-full bg-black border border-white/10 rounded-xl px-5 py-3 text-white placeholder:text-zinc-700 font-mono text-xs focus:border-neon-blue outline-none transition-all shadow-inner",
          disabled ? "opacity-50 cursor-not-allowed italic" : ""
        )}
        placeholder={placeholder}
      />
    </div>
  );
}
