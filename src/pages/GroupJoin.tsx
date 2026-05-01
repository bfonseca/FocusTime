
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Camera, ArrowRight, ArrowLeft, Loader2, RefreshCw, User, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { isTouchDevice } from '../lib/imageUtils';
import { MainLayout } from '../components/MainLayout';

import { EditableText } from '../components/EditableText';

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
        setError(t('join_err_group_data'));
        return;
      }
      setStep('PROFILE');
      return;
    }

    if (!name) {
      setError(t('join_err_name_required'));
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
      if (!res.ok) throw new Error(data.error || t('join_err_failed'));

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
      setError(t('join_err_camera'));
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
    <MainLayout showSidebar={false}>
      <div className="min-h-[80vh] flex items-center justify-center p-6 relative overflow-hidden">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-black/40 border border-white/5 backdrop-blur-xl rounded-[40px] p-10 shadow-2xl relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-neon-purple/5 blur-[50px] pointer-events-none group-hover:bg-neon-purple/10 transition-colors" />
          
          <button 
            onClick={() => step === 'PROFILE' ? setStep('IDENTIFY') : navigate('/')}
            className="absolute top-8 left-8 text-zinc-500 hover:text-white transition-colors"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="flex flex-col items-center mb-10 relative z-10">
            <div className="w-16 h-16 bg-neon-flow rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-purple-500/20">
              <Users size={32} className="text-white" />
            </div>
            <h2 className="text-3xl font-black italic tracking-tighter uppercase text-center text-white">
              {step === 'IDENTIFY' ? <EditableText tKey="join_title_identify" /> : <EditableText tKey="join_title_profile" />}
            </h2>
            <p className="text-zinc-500 font-bold uppercase tracking-widest text-[10px] text-center mt-2 italic">
              {step === 'IDENTIFY' ? <EditableText tKey="join_desc_identify" /> : <EditableText tKey="join_desc_profile" />}
            </p>
          </div>

          {error && (
            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 italic">
               <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
               {error}
            </div>
          )}

          <form onSubmit={handleJoin} className="space-y-6 relative z-10">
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
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 px-1 italic"><EditableText tKey="join_label_group_id" /></label>
                    <input 
                      type="text" 
                      value={groupId}
                      onChange={(e) => setGroupId(e.target.value.toUpperCase())}
                      className="w-full bg-black border border-white/5 rounded-2xl px-6 py-5 text-white font-black text-lg tracking-[0.3em] placeholder:text-zinc-800 placeholder:tracking-normal placeholder:font-medium outline-none focus:border-neon-flow transition-colors"
                      placeholder={t('join_placeholder_group_id')}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 px-1 italic"><EditableText tKey="join_label_password" /></label>
                    <input 
                      type="password" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-black border border-white/5 rounded-2xl px-6 py-5 text-white font-bold placeholder:text-zinc-800 outline-none focus:border-neon-purple transition-colors"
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
                    <div className="relative group/avatar">
                      <div className="w-32 h-32 rounded-[32px] border-4 border-white/5 bg-black overflow-hidden flex items-center justify-center relative shadow-2xl">
                        {cameraActive ? (
                          <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover scale-x-[-1]" />
                        ) : photoUrl ? (
                          <img src={photoUrl} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <User size={48} className="text-zinc-800 group-hover/avatar:text-zinc-600 transition-colors" />
                        )}

                        {loading && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10 transition-all">
                            <Loader2 className="w-8 h-8 text-neon-blue animate-spin" />
                          </div>
                        )}
                      </div>

                      {!cameraActive ? (
                        <button 
                          type="button"
                          onClick={startCamera}
                          className="absolute -bottom-3 -right-3 w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center shadow-2xl hover:scale-110 transition-transform cursor-pointer border-4 border-abyss"
                        >
                          <Camera size={20} />
                        </button>
                      ) : (
                        <button 
                          type="button"
                          onClick={takePhoto}
                          className="absolute -bottom-6 right-1/2 translate-x-1/2 w-14 h-14 bg-red-600 border-4 border-abyss text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-105 transition-transform active:scale-95 z-20"
                        >
                           <div className="w-4 h-4 bg-white rounded-full animate-pulse" />
                        </button>
                      )}
                    </div>
                    
                    {showSelfiePrompt && !cameraActive && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-8 bg-zinc-900 border border-white/5 text-white p-5 rounded-2xl relative shadow-2xl"
                      >
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-zinc-900 rotate-45 border-l border-t border-white/5" />
                        <p className="text-[9px] font-black uppercase tracking-[0.3em] text-center mb-2 italic"><EditableText tKey="join_selfie_title" /></p>
                        <p className="text-[10px] font-medium text-zinc-500 text-center leading-relaxed"><EditableText tKey="join_selfie_desc" /></p>
                        <button 
                          type="button"
                          onClick={startCamera}
                          className="w-full mt-4 py-2.5 bg-white text-black rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-zinc-100 transition-colors italic"
                        >
                          <EditableText tKey="join_selfie_action" />
                        </button>
                      </motion.div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 px-1 italic"><EditableText tKey="join_label_name" /></label>
                    <input 
                      type="text" 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-black border border-white/5 rounded-2xl px-6 py-5 text-white font-bold placeholder:text-zinc-800 outline-none focus:border-neon-blue transition-colors"
                      placeholder={t('join_placeholder_name')}
                      autoFocus
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button 
              type="submit"
              disabled={loading}
              className="btn-mission w-full"
            >
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <>
                  {step === 'IDENTIFY' ? <EditableText tKey="join_btn_next" /> : <EditableText tKey="join_btn_stabilize" />}
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          <canvas ref={canvasRef} className="hidden" />

          <div className="mt-10 flex items-center justify-center gap-3 text-zinc-800 italic">
            <ShieldCheck size={14} />
            <span className="text-[9px] font-black uppercase tracking-widest leading-none">Access_Gateway: Secure</span>
          </div>
        </motion.div>
      </div>
    </MainLayout>
  );
}
