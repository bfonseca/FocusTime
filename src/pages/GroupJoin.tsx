
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Camera, ArrowRight, ArrowLeft, Loader2, RefreshCw, User, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { isTouchDevice, processImage } from '../lib/imageUtils';
import { UserNav } from '../components/UserNav';

export function GroupJoin() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [step, setStep] = useState<'IDENTIFY' | 'PROFILE'>('IDENTIFY');
  const [groupId, setGroupId] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showSelfiePrompt, setShowSelfiePrompt] = useState(false);

  useEffect(() => {
    if (step === 'PROFILE' && isTouchDevice() && !photoUrl) {
      setShowSelfiePrompt(true);
    }
  }, [step, photoUrl]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (step === 'IDENTIFY') {
      if (!groupId || !password) {
        setError('Preencha os dados do grupo.');
        return;
      }
      setStep('PROFILE');
      return;
    }

    if (!name) {
      setError('O teu nome é obrigatório.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId, password, participantName: name, photoUrl })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao entrar no grupo');

      sessionStorage.setItem('participant_id', data.participantId);
      sessionStorage.setItem('timer_id', data.timerId);
      navigate(`/group/${groupId}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setShowSelfiePrompt(false);
    setCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user' }, 
        audio: false 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera error:", err);
      setError("Não foi possível aceder à câmara.");
      setCameraActive(false);
    }
  };

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      
      // Capture square from video
      const size = Math.min(video.videoWidth, video.videoHeight);
      canvas.width = 300;
      canvas.height = 300;
      
      if (context) {
        context.beginPath();
        context.arc(150, 150, 150, 0, Math.PI * 2);
        context.clip();
        
        context.drawImage(
          video,
          (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size,
          0, 0, 300, 300
        );
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        setPhotoUrl(dataUrl);
        stopCamera();
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center p-6 font-sans relative overflow-hidden">
      {/* Top Navigation */}
      <div className="absolute top-6 right-6 z-50">
        <UserNav />
      </div>
      {/* Background elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-zinc-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 -z-10" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-zinc-50 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 -z-10" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white border border-border-subtle rounded-[40px] p-10 shadow-2xl shadow-black/5 relative"
      >
        <button 
          onClick={() => step === 'PROFILE' ? setStep('IDENTIFY') : navigate('/login')}
          className="absolute top-8 left-8 text-text-secondary hover:text-black transition-colors"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 bg-black text-white rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-black/10">
            <Users size={32} />
          </div>
          <h2 className="text-3xl font-black tracking-tight uppercase text-center">
            {step === 'IDENTIFY' ? 'Entrar em Grupo' : 'Teu Perfil'}
          </h2>
          <p className="text-text-secondary font-medium text-center mt-2">
            {step === 'IDENTIFY' ? 'Insere o código e a password do treino.' : 'Como queres ser identificado?'}
          </p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-3">
             <div className="w-1.5 h-1.5 bg-red-600 rounded-full animate-pulse" />
             {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-6">
          <AnimatePresence mode="wait">
            {step === 'IDENTIFY' ? (
              <motion.div 
                key="id-step"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">Código do Grupo</label>
                  <input 
                    type="text" 
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value.toUpperCase())}
                    className="w-full px-6 py-5 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all font-black text-lg tracking-widest placeholder:font-medium placeholder:tracking-normal"
                    placeholder="ex: TR-A82B"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">Password</label>
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-6 py-5 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all font-bold"
                    placeholder="••••••••"
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="profile-step"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                {/* Photo Selection */}
                <div className="flex flex-col items-center">
                  <div className="relative group">
                    <div className="w-32 h-32 rounded-full border-4 border-white bg-bg-primary shadow-xl overflow-hidden flex items-center justify-center relative">
                      {cameraActive ? (
                        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover scale-x-[-1]" />
                      ) : photoUrl ? (
                        <img src={photoUrl} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <User size={48} className="text-text-secondary" />
                      )}

                      {loading && (
                        <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
                          <Loader2 className="w-8 h-8 text-black animate-spin" />
                        </div>
                      )}
                    </div>

                    {!cameraActive ? (
                      <button 
                        type="button"
                        onClick={startCamera}
                        className="absolute bottom-0 right-0 w-10 h-10 bg-black text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform active:scale-95"
                      >
                        <Camera size={18} />
                      </button>
                    ) : (
                      <button 
                        type="button"
                        onClick={takePhoto}
                        className="absolute bottom-0 right-1/2 translate-x-1/2 translate-y-1/2 w-14 h-14 bg-red-600 border-4 border-white text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-105 transition-transform active:scale-95 z-20"
                      >
                         <div className="w-4 h-4 bg-white rounded-full" />
                      </button>
                    )}
                  </div>
                  
                  {showSelfiePrompt && !cameraActive && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-6 bg-zinc-900 text-white p-4 rounded-2xl relative shadow-xl shadow-black/20"
                    >
                      <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-zinc-900 rotate-45" />
                      <p className="text-[10px] font-bold uppercase tracking-widest text-center mb-2">Identificação Inteligente</p>
                      <p className="text-xs font-medium text-zinc-400 text-center">Queres ser identificado rapidamente? Tira uma selfie!</p>
                      <button 
                        type="button"
                        onClick={startCamera}
                        className="w-full mt-3 py-2 bg-white text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-100 transition-colors"
                      >
                        Ativar Câmara
                      </button>
                    </motion.div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-text-secondary tracking-widest px-1">Teu Nome</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-6 py-5 bg-bg-primary border border-transparent rounded-2xl focus:border-black focus:bg-white outline-none transition-all font-bold placeholder:font-medium"
                    placeholder="Como te chamam?"
                    autoFocus
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button 
            type="submit"
            disabled={loading}
            className="w-full py-6 bg-black text-white rounded-3xl font-black uppercase tracking-widest transition-all hover:bg-zinc-800 shadow-xl shadow-black/20 flex items-center justify-center gap-4 group"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <>
                {step === 'IDENTIFY' ? 'Seguinte' : 'Entrar Agora'}
                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </form>

        <canvas ref={canvasRef} className="hidden" />

        <div className="mt-10 flex items-center justify-center gap-2 text-text-secondary">
          <ShieldCheck size={14} />
          <span className="text-[10px] font-bold uppercase tracking-widest">Acesso Seguro & Encriptado</span>
        </div>
      </motion.div>
    </div>
  );
}
