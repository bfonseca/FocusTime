
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Mail, Phone, MapPin, FileText, Camera, Save, ChevronLeft, Loader2, CheckCircle2, Upload, RefreshCw, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { processImage, getCroppedImg } from '../lib/imageUtils';
import Cropper from 'react-easy-crop';
import { UserNav } from '../components/UserNav';
import { cn } from '../lib/utils';

export function Profile() {
  const { user, token, updateUser } = useAuth();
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
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans selection:bg-primary/30">
      <header className="fixed top-0 left-0 right-0 h-24 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 z-[100] px-12 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => navigate(-1)}
            className="p-3 bg-zinc-900 rounded-2xl hover:bg-zinc-800 transition-colors text-zinc-400 hover:text-white"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-sm font-black uppercase tracking-widest italic text-white flex items-center gap-3">
              Perfil <span className="text-[10px] text-zinc-500 font-bold tracking-tighter not-italic">CENTRO DE IDENTIDADE</span>
            </h1>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Informações Pessoais e Biográficas</p>
          </div>
        </div>
        <UserNav />
      </header>

      <main className="pt-36 pb-20 px-6 md:px-12 max-w-4xl mx-auto">
        <form onSubmit={handleSubmit} className="space-y-12">
          <section className="bg-zinc-900/30 border border-zinc-800 rounded-[40px] p-8 md:p-12 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-12 opacity-[0.02] pointer-events-none group-hover:scale-110 transition-transform duration-1000">
              <User size={240} />
            </div>

            <div className="flex flex-col md:flex-row items-center gap-10 mb-12">
              <div className="relative">
                <div className="w-32 h-32 rounded-[32px] bg-zinc-950 border-2 border-zinc-800 p-1 flex items-center justify-center overflow-hidden group/avatar">
                  {processingImage ? (
                    <div className="absolute inset-0 bg-zinc-950/80 flex items-center justify-center z-10 transition-all">
                      <RefreshCw className="w-8 h-8 text-primary animate-spin" />
                    </div>
                  ) : null}
                  
                  {formData.avatarUrl ? (
                    <img src={formData.avatarUrl} alt="Avatar" className="w-full h-full object-cover rounded-[24px]" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-zinc-700 group-hover/avatar:text-zinc-400 transition-colors">
                      <Camera size={40} />
                      <span className="text-[8px] font-black uppercase tracking-widest">A aguardar fOTOGRAFIA</span>
                    </div>
                  )}
                </div>
                <label className="absolute -bottom-2 -right-2 w-10 h-10 bg-white text-black rounded-xl flex items-center justify-center shadow-2xl hover:scale-110 transition-transform cursor-pointer ring-4 ring-zinc-950">
                  <Upload size={18} />
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleImageChange} 
                    className="hidden" 
                  />
                </label>
              </div>

              <div className="text-center md:text-left">
                <h3 className="font-black text-2xl uppercase italic tracking-widest mb-1 leading-none text-white">{formData.fullName || 'Utilizador FocusTime'}</h3>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-4">Membro de Nível {user?.tier}</p>
                <div className="flex flex-wrap justify-center md:justify-start gap-4">
                  <span className="px-3 py-1 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">ROLE: {user?.role}</span>
                  <span className="px-3 py-1 bg-zinc-950 border border-zinc-800 rounded-lg text-[9px] font-black text-emerald-500 uppercase tracking-widest leading-none">VERIFICADO</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <InputGroup label="Nome Completo" icon={<User size={12} />} value={formData.fullName} onChange={(val) => setFormData({...formData, fullName: val})} />
              <InputGroup label="E-mail de Acesso" icon={<Mail size={12} />} value={user?.email || ''} disabled />
              <InputGroup label="Telemóvel" icon={<Phone size={12} />} value={formData.phone} onChange={(val) => setFormData({...formData, phone: val})} placeholder="+351 9XX XXX XXX" />
              <InputGroup label="Morada / Sede" icon={<MapPin size={12} />} value={formData.address} onChange={(val) => setFormData({...formData, address: val})} />
              
              <div className="md:col-span-2 space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">
                  <FileText size={12} /> Nota Biográfica
                </label>
                <textarea 
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-[24px] focus:border-white focus:ring-4 focus:ring-white/5 outline-none transition-all text-xs font-bold resize-none leading-relaxed"
                  placeholder="Conta-nos um pouco sobre ti ou sobre a tua empresa..."
                />
              </div>
            </div>
          </section>

          <footer className="flex items-center justify-between pt-4">
            <div className="flex items-center gap-4">
              <AnimatePresence>
                {success && (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="flex items-center gap-3 px-6 py-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-500 text-xs font-black uppercase tracking-widest"
                  >
                    <CheckCircle2 size={18} /> Sistema Atualizado
                  </motion.div>
                )}
              </AnimatePresence>
              {error && (
                <div className="px-6 py-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-xs font-black uppercase tracking-widest">{error}</div>
              )}
            </div>

            <button 
              type="submit"
              disabled={saving}
              className="flex items-center gap-4 px-12 py-6 bg-white text-black rounded-[24px] font-black uppercase text-xs tracking-[0.2em] hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shadow-2xl shadow-white/5"
            >
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save size={18} />}
              Confirmar Alterações
            </button>
          </footer>
        </form>
      </main>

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
                  <h3 className="font-black text-white uppercase tracking-widest text-sm italic mb-1">Ajuste de Fotografia</h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest leading-none">Defina o enquadramento ideal para o seu perfil</p>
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
                  shape="round"
                  onCropChange={setCrop}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                />
              </div>

              <div className="p-10 space-y-8 bg-zinc-900/50">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest italic">Zoom Enquadramento</label>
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
                    Descartar
                  </button>
                  <button 
                    onClick={handleApplyCrop}
                    className="flex-1 px-8 py-5 bg-white text-black rounded-[24px] font-black uppercase text-[10px] tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl shadow-white/5"
                  >
                    Aplicar Corte
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function InputGroup({ label, icon, value, onChange, disabled, placeholder }: { label: string, icon: React.ReactNode, value: string, onChange?: (v: string) => void, disabled?: boolean, placeholder?: string }) {
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1">
        {icon} {label}
      </label>
      <input 
        type="text" 
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          "w-full px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-[20px] outline-none transition-all text-xs font-bold",
          disabled ? "opacity-50 cursor-not-allowed italic" : "focus:border-white focus:ring-4 focus:ring-white/5 focus:bg-zinc-900/50"
        )}
        placeholder={placeholder}
      />
    </div>
  );
}
