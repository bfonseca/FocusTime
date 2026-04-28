import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Calendar, Image as ImageIcon, Save, X, Search, Check, AlertCircle, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';

interface BlogPost {
  id: string;
  title: string;
  subtitle: string;
  content: string;
  image_url: string;
  slug: string;
  published_at: string;
  is_published: boolean;
}

export function BlogManager() {
  const { token } = useAuth();
  const { t } = useI18n();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPost, setEditingPost] = useState<Partial<BlogPost> | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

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

  const handleSave = async () => {
    if (!editingPost?.title || !editingPost?.content) {
      alert('Título e conteúdo são obrigatórios');
      return;
    }

    setSaving(true);
    try {
      const isNew = !editingPost.id;
      const url = isNew ? '/api/admin/blog' : `/api/admin/blog/${editingPost.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(editingPost)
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
    if (!confirm('Tem a certeza que deseja eliminar este post?')) return;

    try {
      const response = await fetch(`/api/admin/blog/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setPosts(posts.filter(p => p.id !== id));
      }
    } catch (err) {
      console.error('Failed to delete post:', err);
    }
  };

  const filteredPosts = posts.filter(p => 
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.slug.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <h2 className="heading-2 !text-white mb-2">Editorial Hub</h2>
           <p className="heading-caps !text-zinc-500">Gestão de conteúdo estratégico e insights de performance.</p>
        </div>
        
        <button 
          onClick={() => setEditingPost({ title: '', subtitle: '', content: '', image_url: '', is_published: true, published_at: new Date().toISOString() })}
          className="btn-primary !px-6 !py-3 !text-[10px] !bg-primary !text-black !shadow-none"
        >
          <Plus size={16} />
          Novo Artigo
        </button>
      </div>

      <div className="flex items-center gap-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl px-6 py-4">
        <Search className="text-zinc-500" size={18} />
        <input 
          type="text" 
          placeholder="Pesquisar por título ou slug..."
          className="bg-transparent border-none outline-none text-zinc-100 placeholder:text-zinc-500 text-sm flex-1"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <div className="w-10 h-10 border-2 border-zinc-800 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredPosts.map((post) => (
              <motion.div 
                key={post.id}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="card-premium !bg-zinc-900/40 !p-6 flex flex-col md:flex-row items-center justify-between gap-6 group hover:!bg-zinc-900/60"
              >
                <div className="flex items-center gap-6 flex-1 min-w-0">
                  <div className="w-16 h-16 rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex-shrink-0">
                    {post.image_url ? (
                      <img src={post.image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-800">
                        <ImageIcon size={24} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h4 className="font-black italic uppercase tracking-widest text-zinc-100 truncate">{post.title}</h4>
                      {!post.is_published && (
                        <span className="px-2 py-0.5 bg-zinc-800 text-zinc-500 text-[8px] font-black uppercase rounded">Rascunho</span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                       <span className="flex items-center gap-1.5">
                         <Calendar size={12} />
                         {new Date(post.published_at).toLocaleDateString('pt-PT')}
                       </span>
                       <span className="w-1 h-1 rounded-full bg-zinc-800" />
                       <span className="truncate max-w-[200px]">{post.slug}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                  <a 
                    href={`/blog/${post.slug}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex-1 md:flex-none p-3 bg-zinc-950 border border-zinc-900 text-zinc-500 rounded-xl hover:text-white hover:border-zinc-700 transition-all text-center flex justify-center"
                  >
                    <ExternalLink size={18} />
                  </a>
                  <button 
                    onClick={() => setEditingPost(post)}
                    className="flex-1 md:flex-none p-3 bg-zinc-950 border border-zinc-900 text-primary rounded-xl hover:bg-zinc-900 transition-all text-center flex justify-center"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button 
                    onClick={() => handleDelete(post.id)}
                    className="flex-1 md:flex-none p-3 bg-zinc-950 border border-zinc-900 text-red-500/50 rounded-xl hover:text-red-500 hover:bg-red-500/5 transition-all text-center flex justify-center"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredPosts.length === 0 && !loading && (
             <div className="py-20 text-center border-2 border-dashed border-zinc-900 rounded-[40px] opacity-40">
                <FileText size={48} className="mx-auto mb-4 text-zinc-700" />
                <p className="heading-caps">Nenhum artigo encontrado</p>
             </div>
          )}
        </div>
      )}

      {/* Editor Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 backdrop-blur-sm bg-black/60 overflow-y-auto ignore-edit">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-zinc-950 border border-zinc-800 rounded-[40px] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl mt-auto mb-auto"
          >
            <div className="p-8 border-b border-zinc-900 flex items-center justify-between sticky top-0 bg-zinc-950 z-10">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/20 text-primary rounded-2xl flex items-center justify-center">
                  <Edit2 size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black italic uppercase tracking-widest text-zinc-100 leading-none mb-1">
                    {editingPost.id ? 'Editar Artigo' : 'Novo Artigo'}
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                    {editingPost.id ? `ID: ${editingPost.id}` : 'Draft iLeve Engine'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setEditingPost(null)}
                className="w-12 h-12 rounded-2xl bg-zinc-900 text-zinc-500 flex items-center justify-center hover:text-white transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-10 overflow-y-auto flex-1 custom-scrollbar">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="space-y-8">
                  <div>
                    <label className="heading-caps mb-3 block">Título do Artigo</label>
                    <input 
                      type="text" 
                      className="form-input !text-zinc-100"
                      value={editingPost.title}
                      onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                      placeholder="Ex: A Ciência do Foco Radical"
                    />
                  </div>

                  <div>
                    <label className="heading-caps mb-3 block">Subtítulo (Meta Desc)</label>
                    <textarea 
                      className="form-input !text-zinc-100 !min-h-[100px]"
                      value={editingPost.subtitle}
                      onChange={(e) => setEditingPost({ ...editingPost, subtitle: e.target.value })}
                      placeholder="Breve resumo para a listagem..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="heading-caps mb-3 block">URL da Imagem</label>
                      <input 
                        type="text" 
                        className="form-input !text-zinc-100"
                        value={editingPost.image_url}
                        onChange={(e) => setEditingPost({ ...editingPost, image_url: e.target.value })}
                        placeholder="https://images.unsplash..."
                      />
                    </div>
                    <div>
                      <label className="heading-caps mb-3 block">Slug (URL)</label>
                      <input 
                        type="text" 
                        className="form-input !text-zinc-100"
                        value={editingPost.slug}
                        onChange={(e) => setEditingPost({ ...editingPost, slug: e.target.value })}
                        placeholder="ciencia-foco-radical"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="heading-caps mb-3 block">Data Publicação</label>
                      <input 
                        type="datetime-local" 
                        className="form-input !text-zinc-100"
                        value={editingPost.published_at ? new Date(editingPost.published_at).toISOString().slice(0, 16) : ''}
                        onChange={(e) => setEditingPost({ ...editingPost, published_at: e.target.value })}
                      />
                    </div>
                    <div className="flex items-end h-full mb-2">
                       <button 
                         onClick={() => setEditingPost({ ...editingPost, is_published: !editingPost.is_published })}
                         className={`w-full py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all ${editingPost.is_published ? 'bg-primary text-black' : 'bg-zinc-800 text-zinc-500'}`}
                       >
                         {editingPost.is_published ? 'Publicado' : 'Como Rascunho'}
                       </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-6 flex flex-col h-full">
                  <div className="flex-1 flex flex-col min-h-[400px]">
                    <div className="flex items-center justify-between mb-3">
                       <label className="heading-caps block">Corpo do Texto (Markdown)</label>
                       <span className="text-[9px] text-zinc-600 font-bold uppercase italic">Use &lt;!--more--&gt; para truncar</span>
                    </div>
                    <textarea 
                      className="form-input !text-zinc-100 flex-1 !p-6 font-mono text-sm leading-relaxed"
                      value={editingPost.content}
                      onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
                      placeholder="# O teu artigo começa aqui... "
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8 border-t border-zinc-900 flex items-center justify-end gap-4 bg-zinc-950">
               <button 
                 onClick={() => setEditingPost(null)}
                 className="btn-secondary !bg-transparent !border-zinc-900 !text-zinc-500 !px-8 hover:!text-white"
               >
                 Cancelar
               </button>
               <button 
                 onClick={handleSave}
                 disabled={saving}
                 className="btn-primary !bg-white !text-black !px-12 flex items-center gap-2"
               >
                 {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                 Guardar Artigo
               </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
