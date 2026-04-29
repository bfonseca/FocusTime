import React, { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Trash2, Calendar, Image as ImageIcon, Save, X, Search, Check, AlertCircle, FileEdit, ExternalLink, Loader2, Bold, Italic, Star, ArrowLeft, ArrowRight, Type, Scissors, Type as TypeIcon, Clipboard, User, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';

interface BlogImage {
  url: string;
  thumb?: string;
  placeholder?: string;
  isFeatured: boolean;
  alignment: 'left' | 'right' | 'center';
}

function ProgressiveImage({ src, placeholder, className, alt }: { src: string, placeholder?: string, className?: string, alt?: string }) {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <div className={cn("relative overflow-hidden bg-zinc-900", className)}>
      {placeholder && !isLoaded && (
        <img 
          src={placeholder} 
          className="absolute inset-0 w-full h-full object-cover blur-lg scale-110" 
          alt="" 
        />
      )}
      <img
        src={src}
        onLoad={() => setIsLoaded(true)}
        className={cn("w-full h-full object-cover transition-opacity duration-500", isLoaded ? "opacity-100" : "opacity-0")}
        alt={alt}
        referrerPolicy="no-referrer"
      />
    </div>
  );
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
    return html.replace(/<hr class="truncate-marker" [^>]*>/g, '<!--more-->');
  };

  const handleToolAction = (command: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    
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
    syncContent();
  };

  const syncContent = () => {
    if (editorRef.current && editingPost) {
      const currentHtml = editorRef.current.innerHTML;
      if (currentHtml !== editingPost.content) {
        setEditingPost(prev => ({ ...prev!, content: currentHtml }));
      }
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

  const insertImageAtCursor = (imgUrl: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const img = editingPost?.content_images?.find(i => i.url === imgUrl);
    const alignment = img?.alignment || 'center';
    
    // We create a wrapper that matches the public site's layout
    let alignmentClasses = "block mx-auto my-8 rounded-[32px] shadow-xl max-w-full";
    if (alignment === 'left') alignmentClasses = "float-left mr-8 mb-4 rounded-[32px] shadow-xl max-w-[300px] w-full";
    if (alignment === 'right') alignmentClasses = "float-right ml-8 mb-4 rounded-[32px] shadow-xl max-w-[300px] w-full";

    const html = `<img src="${imgUrl}" class="${alignmentClasses}" alt="" />`;
    document.execCommand('insertHTML', false, html);
    syncContent();
    setIsSelectorOpen(false);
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
      if (editingPost.slug) formData.append('slug', editingPost.slug);
      else if (editingPost.title) formData.append('slug', editingPost.title.toLowerCase().replace(/\s+/g, '-'));

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();

      if (data.url) {
        const newImage: BlogImage = {
          url: data.url,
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
    if (!editingPost?.title || !editingPost?.content) {
      alert('Título e conteúdo são obrigatórios');
      return;
    }
    setSaving(true);
    try {
      const isNew = !editingPost.id;
      const url = isNew ? '/api/admin/blog' : `/api/admin/blog/${editingPost.id}`;

      const postToSave = {
        ...editingPost,
        content: processContentForSave(editingPost.content || '')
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
          border-top: 2px dashed #D1FF00;
          height: 0;
          margin: 40px 0;
          position: relative;
          opacity: 0.8;
          overflow: visible;
        }
        .truncate-marker::after {
          content: 'CÓDIGO TRUNCAR';
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          background: #D1FF00;
          color: black;
          font-family: 'Inter', sans-serif;
          font-weight: 900;
          font-size: 8px;
          padding: 2px 10px;
          border-radius: 4px;
          letter-spacing: 0.1em;
        }
      `}</style>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <h2 className="heading-2 !text-white mb-2">Editorial Hub</h2>
           <p className="heading-caps !text-zinc-500">Gestão estratégica de conteúdos.</p>
        </div>
        <button 
          onClick={() => setEditingPost({ title: '', subtitle: '', author: '', content: '', content_images: [], image_url: '', is_published: true, published_at: new Date().toISOString() })}
          className="btn-primary !px-6 !py-3 !text-[10px]"
        >
          <Plus size={16} /> Novo Artigo
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {posts.map((post) => (
          <div key={post.id} className="card-premium !bg-zinc-900/40 !p-6 flex items-center justify-between gap-6">
            <div className="flex items-center gap-6 flex-1 min-w-0">
               <div className="w-16 h-16 rounded-2xl bg-zinc-950 overflow-hidden">
                 {post.image_url && <img src={post.image_url} className="w-full h-full object-cover" alt="" />}
               </div>
               <div className="truncate">
                 <h4 className="font-black italic uppercase tracking-widest text-zinc-100 truncate">{post.title}</h4>
                 <div className="flex items-center gap-4 text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                    <span className="flex items-center gap-1.5"><Calendar size={12}/>{new Date(post.published_at).toLocaleDateString()}</span>
                    <span className="flex items-center gap-1.5 text-zinc-400"><User size={12}/>{post.author || 'Padrão'}</span>
                 </div>
               </div>
            </div>
            <div className="flex gap-2">
               <button onClick={() => setPreviewPost(post)} className="p-3 bg-zinc-950 text-zinc-500 rounded-xl hover:text-white transition-all" title="Pré-visualizar"><Eye size={18} /></button>
               <button onClick={() => setEditingPost(post)} className="p-3 bg-zinc-950 text-primary rounded-xl hover:bg-zinc-900 transition-all"><Edit2 size={18} /></button>
               <button onClick={() => handleDelete(post.id)} className="p-3 bg-zinc-950 text-red-500/30 rounded-xl hover:text-red-500 transition-all"><Trash2 size={18} /></button>
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {editingPost && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 backdrop-blur-sm bg-black/80">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-zinc-950 border border-zinc-800 rounded-[40px] w-full max-w-7xl max-h-[95vh] overflow-hidden flex flex-col shadow-2xl"
            >
              <div className="p-8 border-b border-zinc-900 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-primary/20 text-primary rounded-2xl flex items-center justify-center"><FileEdit size={24} /></div>
                  <h3 className="text-xl font-black italic uppercase tracking-widest text-zinc-100">
                    {editingPost.id ? 'Editar Artigo' : 'Novo Artigo'}
                  </h3>
                </div>
                <button onClick={() => setEditingPost(null)} className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center hover:text-white transition-all"><X size={24} /></button>
              </div>

              <div className="p-10 overflow-y-auto flex-1 grid grid-cols-12 gap-10 custom-scrollbar">
                <div className="col-span-12 lg:col-span-4 space-y-2">
                  <div>
                    <input 
                      value={editingPost.title || ''} 
                      onChange={e => setEditingPost({...editingPost, title: e.target.value})} 
                      className="form-input !text-zinc-100 !font-black !uppercase !tracking-widest !h-12 !px-3" 
                      placeholder="TÍTULO DO ARTIGO" 
                    />
                  </div>
                  <div>
                    <input 
                      value={editingPost.subtitle || ''} 
                      onChange={e => setEditingPost({...editingPost, subtitle: e.target.value})} 
                      className="form-input !text-zinc-100 !h-12 !px-3" 
                      placeholder="SUBTÍTULO" 
                    />
                  </div>
                  <div>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={14} />
                      <input 
                        value={editingPost.author || ''} 
                        onChange={e => setEditingPost({...editingPost, author: e.target.value})} 
                        className="form-input !pl-10 !text-zinc-100 !h-12 !px-3" 
                        placeholder="NOME DO AUTOR" 
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 pb-4">
                    <div className="flex-1">
                      <input 
                        type="datetime-local" 
                        className="form-input !text-[9px] !h-8 !px-2 !font-bold italic !rounded-lg" 
                        value={editingPost.published_at?.slice(0, 16)} 
                        onChange={e => setEditingPost({...editingPost, published_at: e.target.value})} 
                      />
                    </div>
                    <div className="flex items-center gap-2 bg-zinc-900 px-2 rounded-lg h-8 border border-zinc-800">
                      <span className="text-[6px] font-black uppercase text-zinc-500 tracking-tighter">Live</span>
                      <div 
                        className={cn(
                          "w-6 h-3 rounded-full p-0.5 flex cursor-pointer transition-all duration-300 relative bg-zinc-950 border border-zinc-800", 
                          editingPost.is_published ? "border-emerald-500/50" : "border-red-500/30"
                        )}
                        onClick={() => setEditingPost({...editingPost, is_published: !editingPost.is_published})}
                      >
                        <div className={cn(
                          "w-2 h-2 rounded-full flex items-center justify-center transition-all duration-300 transform", 
                          editingPost.is_published ? "translate-x-3 bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.5)]" : "translate-x-0 bg-red-500"
                        )}>
                          {editingPost.is_published ? <Check size={4} className="text-black font-bold"/> : <X size={4} className="text-white font-bold"/>}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <label className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-600 block px-1">Media_Grid</label>
                    <div className="grid grid-cols-2 gap-2">
                      {editingPost.content_images?.map((img, idx) => (
                        <div key={idx} className="relative group rounded-lg overflow-hidden aspect-square border border-zinc-800 bg-zinc-900 shadow-xl">
                          <ProgressiveImage src={img.thumb || img.url} placeholder={img.placeholder} className="w-full h-full" />
                          <div className="absolute top-1 left-1 right-1 flex justify-between">
                            <div className="flex gap-1">
                              <button 
                                onClick={() => {
                                  const newImgs = editingPost.content_images!.map((m, i) => ({...m, isFeatured: i === idx}));
                                  setEditingPost({...editingPost, content_images: newImgs, image_url: img.url});
                                }} 
                                className={cn(
                                  "w-5 h-5 rounded-full flex items-center justify-center transition-all border", 
                                  img.isFeatured ? "bg-neon-blue border-white/20 text-white" : "bg-black/60 border-white/10 text-white/40 hover:text-white"
                                )}
                              >
                                <Star size={10} fill={img.isFeatured ? "currentColor" : "none"}/>
                              </button>
                              
                              {img.isFeatured && (
                                <button 
                                  onClick={() => setEditingPost({...editingPost, is_hero: !editingPost.is_hero})}
                                  className={cn(
                                    "w-5 h-5 rounded-full flex items-center justify-center transition-all border", 
                                    editingPost.is_hero ? "bg-neon-purple border-neon-purple/40 text-white shadow-[0_0_10px_rgba(147,51,234,0.5)]" : "bg-black/60 border-white/10 text-white/40 hover:text-white"
                                  )}
                                  title="Destaque Hero"
                                >
                                  <Eye size={10} strokeWidth={3} />
                                </button>
                              )}
                            </div>
                            
                            <button 
                              onClick={() => setEditingPost({...editingPost, content_images: editingPost.content_images!.filter((_, i) => i !== idx)})} 
                              className="w-5 h-5 bg-red-500/80 hover:bg-red-500 text-white rounded-full flex items-center justify-center transition-all border border-white/10"
                            >
                              <Trash2 size={10}/>
                            </button>
                          </div>
                        </div>
                      ))}
                      {(editingPost.content_images?.length || 0) < 4 && (
                        <label className="border border-dashed border-zinc-800 rounded-lg aspect-square flex flex-col items-center justify-center cursor-pointer hover:bg-zinc-900 border-white/5 hover:border-white/10 transition-all group">
                          <Plus size={16} className="text-zinc-800 group-hover:text-white transition-colors" />
                          <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-8 flex flex-col min-h-[600px]">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-600 px-1">Deep_Content_Editor</label>
                    <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5 backdrop-blur-sm">
                      <button onClick={() => handleToolAction('bold')} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all" title="Bold"><Bold size={14}/></button>
                      <button onClick={() => handleToolAction('italic')} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all" title="Italic"><Italic size={14}/></button>
                      <div className="w-px h-4 bg-white/5 mx-1" />
                      <button onClick={() => handleToolAction('fontSize', 'up')} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all flex items-center gap-0.5" title="Text+"><TypeIcon size={14}/><Plus size={8}/></button>
                      <button onClick={() => handleToolAction('fontSize', 'down')} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all flex items-center gap-0.5" title="Text-"><TypeIcon size={14}/><X size={8}/></button>
                      <div className="w-px h-4 bg-white/5 mx-1" />
                      <button onClick={() => setIsSelectorOpen(true)} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all" title="Media"><ImageIcon size={14}/></button>
                      <button onClick={() => handleToolAction('truncate')} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all" title="Truncate"><Scissors size={14}/></button>
                      <button onClick={handlePaste} className="p-2 hover:bg-white/5 text-zinc-500 hover:text-white rounded-lg transition-all" title="Colar Texto Limpo"><Clipboard size={14}/></button>
                    </div>
                  </div>
                  
                  <div 
                    key={editingPost.id || 'new'}
                    ref={editorRef}
                    contentEditable
                    onBlur={syncContent}
                    onPaste={(e) => { e.preventDefault(); }}
                    className="flex-1 bg-black/40 border border-white/5 rounded-[32px] p-8 outline-none overflow-y-auto custom-scrollbar prose prose-invert max-w-none text-zinc-400 text-base leading-relaxed selection:bg-neon-blue/20"
                    dangerouslySetInnerHTML={{ __html: processContentForEditor(editingPost.content || '') }}
                    style={{ minHeight: '600px' }}
                  />
                </div>
              </div>

              <div className="p-10 border-t border-zinc-900 flex justify-end gap-5 bg-zinc-950/50">
                <button onClick={() => setEditingPost(null)} className="px-10 py-4 font-black uppercase text-[10px] tracking-widest text-zinc-500 hover:text-white transition-all">Cancelar</button>
                <button onClick={handleSave} disabled={saving} className="px-14 py-4 bg-white text-black rounded-2xl font-black uppercase text-[11px] tracking-widest hover:scale-105 active:scale-95 transition-all flex items-center gap-3">
                  {saving ? <Loader2 className="animate-spin" size={18}/> : <Save size={18}/>}
                  Finalizar e Guardar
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
                      src={previewPost.image_url} 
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
                                  src={props.src!} 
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
                      <p className="heading-caps leading-none mb-1 text-zinc-400">Autor do Artigo</p>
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
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-6 backdrop-blur-md bg-black/70">
             <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} exit={{opacity:0, y:20}} className="bg-zinc-950 border border-zinc-800 rounded-[40px] p-10 w-full max-w-xl shadow-2xl">
                <div className="flex justify-between items-center mb-10">
                  <div>
                    <h4 className="text-lg font-black italic uppercase tracking-widest text-white leading-none mb-1">Galeria do Artigo</h4>
                    <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">Seleccionar para inserir no texto</p>
                  </div>
                  <button onClick={() => setIsSelectorOpen(false)} className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center text-zinc-500 hover:text-white transition-all"><X size={20}/></button>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  {editingPost?.content_images?.map((img, i) => (
                    <button key={i} onClick={() => insertImageAtCursor(img.url)} className="group relative rounded-[24px] overflow-hidden aspect-video border border-zinc-900 hover:border-primary transition-all bg-zinc-900">
                      <ProgressiveImage src={img.thumb || img.url} placeholder={img.placeholder} className="w-full h-full opacity-80 group-hover:opacity-100 transition-all" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                         <div className="px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest rounded-lg">Inserir</div>
                      </div>
                    </button>
                  ))}
                  {(!editingPost?.content_images || editingPost.content_images.length === 0) && (
                    <div className="col-span-2 py-16 text-center border-2 border-dashed border-zinc-900 rounded-3xl">
                       <ImageIcon size={32} className="mx-auto mb-4 text-zinc-800" />
                       <p className="heading-caps text-zinc-600 text-[9px]">Nenhuma imagem disponível. Faça upload primeiro.</p>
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
