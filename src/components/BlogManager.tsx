import React, { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Trash2, Calendar, Image as ImageIcon, Save, X, Search, Check, AlertCircle, FileEdit, ExternalLink, Loader2, Bold, Italic, Star, ArrowLeft, ArrowRight, Type, Scissors, Type as TypeIcon, Clipboard, User, Eye, Target } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import { ProgressiveImage } from './ProgressiveImage';
import { normalizeUrl } from '../lib/media';

interface BlogImage {
  url: string;
  thumb?: string;
  placeholder?: string;
  isFeatured: boolean;
  alignment: 'left' | 'right' | 'center';
}

interface BlogPost {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  content: string;
  image_url: string; 
  content_images: BlogImage[];
  slug: string;
  published_at: string;
  is_published: boolean;
  is_hero: boolean;
}

export function BlogManager() {
  const { token } = useAuth();
  const { t } = useI18n();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPost, setEditingPost] = useState<Partial<BlogPost> | null>(null);
  const [previewPost, setPreviewPost] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [isCodeView, setIsCodeView] = useState(false);
  const lastSelectionRef = useRef<Range | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const res = await fetch('/api/blog?admin=true', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch posts:', err);
    } finally {
      setLoading(false);
    }
  };

  const processContentForEditor = (content: string) => {
    // Convert <!--more--> to visible marker
    return content.replace(/<!--more-->/g, '<hr class="truncate-marker" contenteditable="false" data-marker="<!--more-->" />');
  };

  const processContentForSave = (html: string) => {
    // Convert visible marker back to <!--more-->
    return html.replace(/<hr[^>]*truncate-marker[^>]*>/g, '<!--more-->');
  };

  const handleToolAction = (command: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    restoreSelection();
    
    if (command === 'truncate') {
      const html = '<hr class="truncate-marker" contenteditable="false" data-marker="<!--more-->" />';
      document.execCommand('insertHTML', false, html);
    } else if (command === 'fontSize') {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const span = document.createElement('span');
        if (value === 'up') span.style.fontSize = '1.2em';
        else if (value === 'down') span.style.fontSize = '0.8em';
        else span.style.fontSize = '1em';
        
        span.appendChild(range.extractContents());
        range.insertNode(span);
      }
    } else {
      document.execCommand(command, false, value);
    }
  };

  const syncContent = () => {
    if (isCodeView) return; // Sync happens on textarea change in code view
    if (editorRef.current && editingPost) {
      const currentHtml = editorRef.current.innerHTML;
      if (currentHtml !== editingPost.content) {
        setEditingPost(prev => ({ ...prev!, content: currentHtml }));
      }
    }
  };

  const saveSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      let node = range.commonAncestorContainer;
      while (node) {
        if (node === editorRef.current) {
          lastSelectionRef.current = range.cloneRange();
          return;
        }
        node = node.parentNode as Node;
      }
    }
  };

  const restoreSelection = () => {
    if (lastSelectionRef.current && editorRef.current) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(lastSelectionRef.current);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleanText = text.replace(/<[^>]*>/g, '');
      document.execCommand('insertText', false, cleanText);
      syncContent();
    } catch (err) {
      console.error('Falha ao colar:', err);
    }
  };

  const toggleCodeView = () => {
    if (isCodeView) {
      // Switching back to Visual
      setIsCodeView(false);
      // Content will be updated from textarea value automatically because editingPost.content is bound to it
    } else {
      // Switching to Code
      syncContent();
      setIsCodeView(true);
    }
  };

  const removeImageCodes = () => {
    if (!editingPost) return;
    const cleanContent = (editingPost.content || '').replace(/<img[^>]*>/g, '');
    setEditingPost({ ...editingPost, content: cleanContent });
    // If editor is visible, update it too
    if (editorRef.current && !isCodeView) {
      editorRef.current.innerHTML = processContentForEditor(cleanContent);
    }
  };

  const cycleAlignment = (idx: number, direction: 'prev' | 'next') => {
    if (!editingPost?.content_images) return;
    const alignments: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
    const newImgs = [...editingPost.content_images];
    const current = newImgs[idx].alignment || 'center';
    const currentIndex = alignments.indexOf(current);
    let nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (nextIndex > 2) nextIndex = 0;
    if (nextIndex < 0) nextIndex = 2;
    newImgs[idx].alignment = alignments[nextIndex];
    setEditingPost({ ...editingPost, content_images: newImgs });
  };

  const insertImageAtCursor = (imgUrl: string, isHeroMode: boolean = false) => {
    if (!editingPost) return;
    
    if (isCodeView) {
      alert("Please switch to Visual View to insert images.");
      return;
    }

    if (!editorRef.current) return;

    editorRef.current.focus();
    restoreSelection();

    const img = editingPost.content_images?.find(i => i.url === imgUrl);
    const alignment = isHeroMode ? 'center' : (img?.alignment || 'center');
    
    // Normalize URL
    const normalizedUrl = normalizeUrl(imgUrl);
    
    // Classes based on mode and alignment
    let alignmentClasses = "block mx-auto my-8 rounded-[32px] shadow-xl max-w-full";
    
    if (!isHeroMode) {
      if (alignment === 'left') alignmentClasses = "float-left mr-8 mb-4 rounded-[32px] shadow-xl max-w-[300px] w-full";
      else if (alignment === 'right') alignmentClasses = "float-right ml-8 mb-4 rounded-[32px] shadow-xl max-w-[300px] w-full";
      else alignmentClasses = "block mx-auto my-8 rounded-[32px] shadow-xl max-w-[400px] w-full";
    } else {
      // Hero mode is always centered and large
      alignmentClasses = "block mx-auto my-12 rounded-[40px] shadow-2xl max-w-full w-full border-4 border-white/10";
    }

    const html = `<img src="${normalizedUrl}" class="${alignmentClasses}" alt="" />`;
    document.execCommand('insertHTML', false, html);
    
    // If it's Hero mode, also update post metadata
    if (isHeroMode) {
      setEditingPost(prev => ({ 
        ...prev!, 
        is_hero: true, 
        image_url: imgUrl
      }));
    }
    
    setIsSelectorOpen(false);
  };

  const slugify = (text: string) => {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^\w-]+/g, '')
      .replace(/--+/g, '-');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !editingPost) return;
    const currentImages = editingPost.content_images || [];
    if (currentImages.length >= 4) return alert('Máximo de 4 imagens');

    const file = files[0];
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const currentSlug = editingPost.slug || (editingPost.title ? slugify(editingPost.title) : 'temp');
      formData.append('slug', currentSlug);

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      
      const data = await res.json();

      if (data.url) {
        const newImage: BlogImage = {
          url: data.url, // Already absolute path from root
          thumb: data.thumb,
          placeholder: data.placeholder,
          isFeatured: currentImages.length === 0,
          alignment: 'center'
        };
        setEditingPost({
          ...editingPost,
          content_images: [...currentImages, newImage],
          image_url: currentImages.length === 0 ? data.url : editingPost.image_url
        });
      }
    } catch (err) {
      console.error('Upload failed:', err);
    }
  };

  const handleSave = async () => {
    let finalContent = editingPost?.content || '';
    if (!isCodeView && editorRef.current) {
      finalContent = editorRef.current.innerHTML;
    }

    if (!editingPost?.title || !finalContent) {
      alert('Título e conteúdo são obrigatórios');
      return;
    }
    setSaving(true);
    try {
      const isNew = !editingPost.id;
      const url = isNew ? '/api/admin/blog' : `/api/admin/blog/${editingPost.id}`;

      const postToSave = {
        ...editingPost,
        content: processContentForSave(finalContent)
      };

      const response = await fetch(url, {
        method: isNew ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(postToSave)
      });
      if (response.ok) {
        await fetchPosts();
        setEditingPost(null);
      }
    } catch (err) {
      console.error('Failed to save post:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Eliminar post?')) return;
    try {
      const response = await fetch(`/api/admin/blog/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) setPosts(posts.filter(p => p.id !== id));
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  return (
    <div className="space-y-12">
      <style>{`
        .truncate-marker {
          border: none;
          border-top: 2px dashed #6366f1;
          height: 0;
          margin: 40px 0;
          position: relative;
          opacity: 0.8;
          overflow: visible;
        }
        .truncate-marker::after {
          content: 'PROTOCOL_BREAK';
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          background: #6366f1;
          color: white;
          font-family: 'JetBrains Mono', monospace;
          font-weight: 900;
          font-size: 8px;
          padding: 2px 12px;
          border-radius: 4px;
          letter-spacing: 0.2em;
        }
      `}</style>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
           <div className="flex items-center gap-2 mb-2">
             <div className="w-1.5 h-1.5 bg-neon-blue rounded-full animate-pulse" />
             <p className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-zinc-500">{t('blog_orchestrator_version')}</p>
           </div>
           <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Editorial <span className="text-neon-flow">Matrix</span></h2>
        </div>
        <button 
          onClick={() => setEditingPost({ title: '', subtitle: '', author: '', content: '', content_images: [], image_url: '', is_published: true, published_at: new Date().toISOString() })}
          className="btn-mission !px-6 !py-3 !text-[10px]"
        >
          <Plus size={16} /> {t('blog_deploy_new')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {posts.map((post) => (
          <div key={post.id} className="glass-surface !bg-zinc-900/20 !rounded-2xl !p-5 flex items-center justify-between gap-6 hover:bg-zinc-900/40 transition-all border-white/5">
            <div className="flex items-center gap-6 flex-1 min-w-0">
               <div className="w-16 h-16 rounded-xl bg-black border border-white/5 overflow-hidden p-1">
                 {post.image_url && <ProgressiveImage src={normalizeUrl(post.image_url)} className="w-full h-full rounded-lg" />}
               </div>
               <div className="truncate">
                 <h4 className="font-black italic uppercase tracking-widest text-zinc-100 truncate mb-1">{post.title}</h4>
                 <div className="flex items-center gap-4 text-[9px] text-zinc-500 font-bold uppercase tracking-widest">
                    <span className="flex items-center gap-1.5"><Calendar size={12} className="text-neon-blue"/>{new Date(post.published_at).toLocaleDateString()}</span>
                    <span className="flex items-center gap-1.5 text-zinc-400"><User size={12} className="text-neon-purple"/>{post.author || 'ROOT'}</span>
                    {post.is_published ? (
                      <span className="flex items-center gap-1.5 text-neon-emerald"><div className="w-1 h-1 rounded-full bg-neon-emerald" /> {t('blog_live')}</span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-zinc-600">{t('blog_draft')}</span>
                    )}
                 </div>
               </div>
            </div>
            <div className="flex gap-2">
               <button onClick={() => setPreviewPost(post)} className="w-10 h-10 bg-zinc-950 border border-white/5 text-zinc-500 rounded-xl hover:text-white transition-all flex items-center justify-center" title={t('blog_telemetry')}><Eye size={16} /></button>
               <button onClick={() => setEditingPost(post)} className="w-10 h-10 bg-zinc-950 border border-white/5 text-neon-blue rounded-xl hover:bg-neon-blue/10 transition-all flex items-center justify-center"><Edit2 size={16} /></button>
               <button onClick={() => handleDelete(post.id)} className="w-10 h-10 bg-zinc-950 border border-zinc-900/50 text-red-500/20 rounded-xl hover:text-red-500 transition-all flex items-center justify-center"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {editingPost && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 backdrop-blur-md bg-black/90">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-abyss border border-white/10 rounded-[40px] w-full max-w-7xl max-h-[95vh] overflow-hidden flex flex-col shadow-2xl relative"
            >
              {/* Animated Scan Line for Editor */}
              <div className="absolute top-0 left-0 right-0 h-px bg-neon-blue opacity-20 animate-scan pointer-events-none" />

              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-zinc-950/20">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-neon-blue/10 border border-neon-blue/20 text-neon-blue rounded-2xl flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.2)]"><FileEdit size={24} /></div>
                  <div>
                    <h3 className="text-xl font-black italic uppercase tracking-widest text-zinc-100 leading-none mb-1">
                      {editingPost.id ? t('blog_refactor_content') : t('blog_initialize_node')}
                    </h3>
                    <p className="text-[8px] font-mono font-bold text-zinc-500 uppercase tracking-widest">{t('blog_protocol_revision')}{editingPost.id ? '1.2' : '1.0'}</p>
                  </div>
                </div>
                <button onClick={() => setEditingPost(null)} className="w-12 h-12 bg-zinc-900 border border-white/5 rounded-2xl flex items-center justify-center hover:text-white hover:bg-zinc-800 transition-all shadow-lg"><X size={24} /></button>
              </div>

              <div className="p-10 overflow-y-auto flex-1 grid grid-cols-12 gap-10 custom-scrollbar bg-abyss">
                <div className="col-span-12 lg:col-span-4 space-y-4">
                  <div className="space-y-4">
                    <label className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-600 block px-1">{t('blog_logic_headers')}</label>
                    <div className="space-y-3">
                      <input 
                        value={editingPost.title || ''} 
                        onChange={e => setEditingPost({...editingPost, title: e.target.value})} 
                        className="w-full bg-zinc-900/50 border border-white/5 rounded-xl px-4 py-3 text-zinc-100 font-black uppercase tracking-widest focus:border-neon-blue outline-none transition-all placeholder:text-zinc-700" 
                        placeholder={t('blog_placeholder_title')}
                      />
                      <textarea 
                        value={editingPost.subtitle || ''} 
                        onChange={e => setEditingPost({...editingPost, subtitle: e.target.value})} 
                        className="w-full bg-zinc-900/50 border border-white/5 rounded-xl px-4 py-3 text-zinc-300 font-medium italic focus:border-neon-blue outline-none transition-all placeholder:text-zinc-700 resize-none h-24" 
                        placeholder={t('blog_placeholder_abstract')}
                      />
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" size={14} />
                        <input 
                          value={editingPost.author || ''} 
                          onChange={e => setEditingPost({...editingPost, author: e.target.value})} 
                          className="w-full bg-zinc-900/50 border border-white/5 rounded-xl pl-10 pr-4 py-3 text-zinc-100 font-bold uppercase italic tracking-widest focus:border-neon-blue outline-none transition-all placeholder:text-zinc-700" 
                          placeholder={t('blog_author_id')}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 pt-4">
                    <label className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-600 block px-1">{t('blog_media_buffers')}</label>
                    <div className="grid grid-cols-3 gap-3">
                      {editingPost.content_images?.map((img, idx) => (
                        <div key={idx} className="relative group rounded-2xl overflow-hidden aspect-square border border-white/5 bg-zinc-900/40 shadow-xl p-1">
                          <ProgressiveImage src={normalizeUrl(img.thumb || img.url)} placeholder={img.placeholder} className="w-full h-full rounded-xl" />
                          
                          {/* Top Action Bar (Featured & Delete) */}
                          <div className="absolute inset-x-2 top-2 flex justify-between z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button 
                               onClick={() => {
                                 const isAlreadyFeatured = img.isFeatured;
                                 const newImgs = editingPost.content_images!.map((m, i) => ({
                                   ...m, 
                                   isFeatured: !isAlreadyFeatured && i === idx
                                 }));
                                 setEditingPost({
                                   ...editingPost, 
                                   content_images: newImgs, 
                                   image_url: !isAlreadyFeatured ? img.url : ''
                                 });
                               }} 
                               className={cn(
                                 "w-6 h-6 rounded-lg flex items-center justify-center transition-all bg-black/60 backdrop-blur-md border", 
                                 img.isFeatured ? "border-neon-blue text-neon-blue" : "border-white/10 text-white/40 hover:text-white"
                               )}
                               title="Destaque Principal"
                             >
                               <Star size={10} fill={img.isFeatured ? "currentColor" : "none"}/>
                             </button>

                             <button 
                               onClick={() => setEditingPost({...editingPost, content_images: editingPost.content_images!.filter((i, n) => n !== idx)})} 
                               className="w-6 h-6 bg-red-500/80 hover:bg-red-500 text-white rounded-lg flex items-center justify-center transition-all border border-white/10 backdrop-blur-md"
                             >
                               <Trash2 size={10}/>
                             </button>
                          </div>

                          {/* Bottom Alignment Bar */}
                          <div className="absolute inset-x-2 bottom-2 flex justify-center z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                             <div className="flex gap-1">
                                <button 
                                  onClick={() => cycleAlignment(idx, 'prev')}
                                  className="w-6 h-6 rounded-lg flex items-center justify-center bg-black/60 backdrop-blur-md border border-white/10 text-white/40 hover:text-white"
                                  title="Align Left/Prev"
                                >
                                  <ArrowLeft size={10} />
                                </button>

                                <div className="w-6 h-6 rounded-lg flex items-center justify-center bg-neon-blue/20 backdrop-blur-md border border-neon-blue/40 text-neon-blue text-[8px] font-black uppercase">
                                  {img.alignment?.charAt(0) || 'C'}
                                </div>

                                <button 
                                  onClick={() => cycleAlignment(idx, 'next')}
                                  className="w-6 h-6 rounded-lg flex items-center justify-center bg-black/60 backdrop-blur-md border border-white/10 text-white/40 hover:text-white"
                                  title="Align Right/Next"
                                >
                                  <ArrowRight size={10} />
                                </button>
                             </div>
                          </div>
                        </div>
                      ))}
                      {(editingPost.content_images?.length || 0) < 4 && (
                        <label className="border-2 border-dashed border-white/5 rounded-2xl aspect-square flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-900 hover:border-neon-blue transition-all group">
                          <ImageIcon size={20} className="text-zinc-800 group-hover:text-neon-blue transition-colors mb-2" />
                          <span className="text-[7px] font-black uppercase text-zinc-500 tracking-widest">{t('blog_buffer_upload')}</span>
                          <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-8 flex flex-col min-h-[600px] space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Moved status and date select here */}
                      <div className="flex items-center gap-2">
                         <button 
                            onClick={() => setEditingPost({...editingPost, is_published: !editingPost.is_published})}
                            className={cn(
                              "px-3 py-1.5 rounded-lg border transition-all duration-300 font-black text-[9px] uppercase tracking-widest flex items-center gap-2",
                              editingPost.is_published 
                                ? "bg-neon-emerald/5 border-neon-emerald/20 text-neon-emerald shadow-[0_0_15px_rgba(16,185,129,0.1)]" 
                                : "bg-zinc-900 border-white/5 text-zinc-500"
                            )}
                          >
                            {editingPost.is_published ? t('blog_public_live') : t('blog_draft_stdby')}
                            <div className={cn(
                              "w-1.5 h-1.5 rounded-full",
                              editingPost.is_published ? "bg-neon-emerald animate-pulse" : "bg-zinc-700"
                            )} />
                         </button>
                         <button 
                            onClick={() => setEditingPost({...editingPost, is_hero: !editingPost.is_hero})}
                            className={cn(
                              "px-3 py-1.5 rounded-lg border transition-all duration-300 font-black text-[9px] uppercase tracking-widest flex items-center gap-2",
                              editingPost.is_hero 
                                ? "bg-neon-purple/20 border-neon-purple text-neon-purple shadow-[0_0_15px_rgba(147,51,234,0.3)]" 
                                : "bg-zinc-900 border-white/5 text-zinc-500"
                            )}
                            title="Tornar este post o Hero/Destaque do Blog"
                          >
                            <Star size={12} fill={editingPost.is_hero ? "currentColor" : "none"} />
                            Hero
                         </button>
                         <input 
                            type="datetime-local" 
                            className="bg-zinc-900/50 border border-white/5 rounded-lg px-2 py-1.5 text-[9px] font-mono font-black text-neon-blue outline-none flex-1 max-w-[140px]" 
                            value={editingPost.published_at?.slice(0, 16) || ''} 
                            onChange={e => setEditingPost({...editingPost, published_at: e.target.value})} 
                          />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 bg-zinc-900/50 p-1.5 rounded-2xl border border-white/5 backdrop-blur-md shadow-xl">
                      <button onClick={() => handleToolAction('bold')} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-neon-blue rounded-xl transition-all" title={t('blog_bold')}><Bold size={14}/></button>
                      <button onClick={() => handleToolAction('italic')} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-neon-blue rounded-xl transition-all" title={t('blog_italic')}><Italic size={14}/></button>
                      <div className="w-px h-4 bg-white/5 mx-1" />
                      <button onClick={() => handleToolAction('fontSize', 'up')} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-neon-blue rounded-xl transition-all flex items-center gap-0.5" title={t('blog_scale_up')}><TypeIcon size={14}/><Plus size={8}/></button>
                      <button onClick={() => handleToolAction('fontSize', 'down')} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-neon-blue rounded-xl transition-all flex items-center gap-0.5" title={t('blog_scale_down')}><TypeIcon size={14}/><X size={8}/></button>
                      <div className="w-px h-4 bg-white/5 mx-1" />
                      <button onClick={() => { saveSelection(); setIsSelectorOpen(true); }} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-neon-blue rounded-xl transition-all" title={t('blog_media_library')}><ImageIcon size={14}/></button>
                      <button onClick={() => handleToolAction('truncate')} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-neon-flow-from rounded-xl transition-all" title={t('blog_protocol_break')}><Scissors size={14}/></button>
                      <button onClick={handlePaste} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-white rounded-xl transition-all" title={t('blog_sanitize_paste')}><Clipboard size={14}/></button>
                      <button onClick={toggleCodeView} className={cn("p-2.5 rounded-xl transition-all", isCodeView ? "bg-neon-amber/20 text-neon-amber" : "hover:bg-white/5 text-zinc-500 hover:text-neon-amber")} title={t('blog_toggle_code_view')}><Type size={14}/></button>
                      <button onClick={removeImageCodes} className="p-2.5 hover:bg-white/5 text-zinc-500 hover:text-red-500 rounded-xl transition-all" title={t('blog_clean_images')}><Scissors size={14}/></button>
                    </div>
                  </div>
                  
                  {isCodeView ? (
                    <textarea
                      value={editingPost.content || ''}
                      onChange={e => setEditingPost({ ...editingPost, content: e.target.value })}
                      className="flex-1 bg-zinc-950/60 border border-white/5 rounded-[40px] p-6 outline-none overflow-y-auto custom-scrollbar font-mono text-sm text-zinc-400 max-w-none resize-none"
                      style={{ minHeight: '650px' }}
                      placeholder={t('blog_raw_html_placeholder')}
                    />
                  ) : (
                    <div 
                      key={editingPost.id || 'new'}
                      ref={editorRef}
                      contentEditable
                      onBlur={saveSelection}
                      onKeyUp={saveSelection}
                      onClick={saveSelection}
                      onPaste={(e) => { e.preventDefault(); }}
                      className="flex-1 bg-zinc-950/40 border border-white/5 rounded-[40px] p-6 outline-none overflow-y-auto custom-scrollbar prose prose-invert max-w-none text-zinc-400 text-lg leading-relaxed selection:bg-neon-blue/20 italic font-medium"
                      dangerouslySetInnerHTML={{ __html: processContentForEditor(editingPost.content || '') }}
                      style={{ minHeight: '650px' }}
                    />
                  )}
                </div>
              </div>

              <div className="p-10 border-t border-white/5 flex justify-end gap-6 bg-zinc-950/40 backdrop-blur-md">
                <button onClick={() => setEditingPost(null)} className="px-6 py-3 font-black uppercase text-[10px] tracking-widest bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-2xl transition-all">{t('blog_cancel_abort')}</button>
                <button onClick={handleSave} disabled={saving} className="btn-mission !rounded-2xl shadow-neon-blue">
                   {saving ? <Loader2 className="animate-spin" size={18}/> : <Save size={18}/>}
                   {t('blog_deploy_changes')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewPost && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-6 bg-white overflow-y-auto">
             <button onClick={() => setPreviewPost(null)} className="fixed top-8 right-8 w-12 h-12 bg-black text-white rounded-2xl flex items-center justify-center z-[310] hover:scale-110 transition-transform"><X size={24}/></button>
             <div className="w-full max-w-4xl py-20 px-8 mx-auto min-h-screen">
                <div className="flex flex-col items-center text-center mb-16">
                  <div className="flex items-center gap-6 mb-8">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-zinc-400 tracking-widest">
                       <Calendar size={12} />
                       {new Date(previewPost.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </div>
                    {previewPost.author && (
                      <>
                        <span className="w-1 h-1 rounded-full bg-zinc-200" />
                        <div className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">
                          {previewPost.author}
                        </div>
                      </>
                    )}
                  </div>
                  <h1 className="text-4xl md:text-6xl font-black italic uppercase tracking-tighter text-zinc-900 leading-[1.1] mb-8">{previewPost.title}</h1>
                  <p className="text-xl text-zinc-500 font-medium italic max-w-2xl">{previewPost.subtitle}</p>
                </div>

                {previewPost.image_url && (
                  <div className="aspect-[21/9] rounded-[40px] overflow-hidden mb-20 shadow-2xl">
                    <ProgressiveImage 
                      src={normalizeUrl(previewPost.image_url)} 
                      placeholder={previewPost.content_images?.find(i => i.url === previewPost.image_url)?.placeholder}
                      className="w-full h-full" 
                    />
                  </div>
                )}

                <div className="prose prose-zinc prose-lg max-w-none prose-headings:font-black prose-headings:italic prose-headings:uppercase prose-headings:tracking-widest prose-headings:text-zinc-900 prose-p:text-zinc-600 prose-p:leading-8 prose-p:font-medium prose-strong:font-black prose-img:rounded-[32px] prose-img:shadow-2xl prose-a:text-primary prose-a:no-underline hover:prose-a:underline">
                   <div className="markdown-body">
                      <ReactMarkdown 
                        rehypePlugins={[rehypeRaw]}
                        components={{
                          img: (props) => {
                            const imgInfo = previewPost.content_images?.find(i => i.url === props.src);
                            const alignment = imgInfo?.alignment || 'center';
                            let className = "rounded-[32px] shadow-2xl mx-auto my-8 block max-w-full";
                            
                            if (alignment === 'left') {
                              className = "rounded-[32px] shadow-2xl float-left mr-8 mb-4 max-w-[300px] w-full";
                            } else if (alignment === 'right') {
                              className = "rounded-[32px] shadow-2xl float-right ml-8 mb-4 max-w-[300px] w-full";
                            }

                            return (
                              <div className={cn("relative group", alignment !== 'center' && "inline-block")}>
                                <ProgressiveImage 
                                  src={normalizeUrl(props.src!)} 
                                  placeholder={imgInfo?.placeholder}
                                  className={className}
                                  alt={props.alt}
                                />
                              </div>
                            );
                          }
                        }}
                      >
                        {previewPost.content}
                      </ReactMarkdown>
                   </div>
                </div>

                <div className="mt-20 pt-12 border-t border-zinc-100 items-center justify-between text-zinc-400 hidden md:flex">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-zinc-900 rounded-full flex items-center justify-center text-zinc-700">
                      <User size={24} />
                    </div>
                    <div>
                      <p className="heading-caps leading-none mb-1 text-zinc-400">{t('blog_author_of_article')}</p>
                      <p className="text-zinc-900 font-black italic">{previewPost.author || 'Bruno Fonseca'}</p>
                    </div>
                  </div>
                </div>
             </div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSelectorOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-6 backdrop-blur-md bg-black/85">
             <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} exit={{opacity:0, y:20}} className="glass-card shadow-2xl p-10 w-full max-w-xl relative overflow-hidden bg-abyss border-white/10">
                <div className="absolute top-0 left-0 right-0 h-1 bg-neon-flow opacity-30" />
                
                <div className="flex justify-between items-center mb-10">
                  <div>
                    <h4 className="text-lg font-black italic uppercase tracking-widest text-white leading-none mb-1">{t('blog_media_node_explorer')}</h4>
                    <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">{t('blog_transmit_selection')}</p>
                  </div>
                  <button onClick={() => setIsSelectorOpen(false)} className="w-10 h-10 bg-zinc-900 border border-white/5 rounded-xl flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-800 transition-all shadow-lg"><X size={20}/></button>
                </div>
                
                <div className="grid grid-cols-2 gap-6">
                  {editingPost?.content_images?.map((img, i) => (
                    <div key={i} className="group relative rounded-[24px] overflow-hidden aspect-video border border-white/5 hover:border-neon-blue transition-all bg-black/40 ring-1 ring-white/5">
                      <ProgressiveImage src={normalizeUrl(img.thumb || img.url)} placeholder={img.placeholder} className="w-full h-full opacity-60 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700" />
                      <div className="absolute inset-0 bg-black/40 group-hover:bg-transparent transition-all flex items-center justify-center gap-3">
                         <button 
                           onClick={() => insertImageAtCursor(img.url, false)}
                           className="px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-[0.2em] rounded-lg shadow-2xl transform hover:scale-110 transition-all duration-300"
                         >
                           {t('blog_insert_small')}
                         </button>
                         <button 
                           onClick={() => insertImageAtCursor(img.url, true)}
                           className="w-10 h-10 bg-neon-blue text-white rounded-lg shadow-2xl flex items-center justify-center hover:scale-110 transition-all duration-300"
                           title={t('blog_insert_hero')}
                         >
                           <Eye size={18} />
                         </button>
                      </div>
                      <div className="absolute top-3 left-3 px-2 py-1 bg-black/60 backdrop-blur-sm rounded text-[7px] font-mono font-bold text-zinc-400 uppercase">
                        {t('blog_status')}: {img.alignment || 'center'}
                      </div>
                    </div>
                  ))}
                  {(!editingPost?.content_images || editingPost.content_images.length === 0) && (
                    <div className="col-span-2 py-16 text-center border-2 border-dashed border-white/5 rounded-3xl bg-zinc-950/20">
                       <ImageIcon size={32} className="mx-auto mb-4 text-zinc-800" />
                       <p className="text-[10px] font-mono font-black uppercase tracking-widest text-zinc-700">{t('blog_buffers_empty')}</p>
                    </div>
                  )}
                </div>
             </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
