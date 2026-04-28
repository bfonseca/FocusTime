import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Calendar, Clock, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { SEOHelmet } from '../components/SEOHelmet';
import { UserNav } from '../components/UserNav';

interface BlogPost {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  content: string;
  image_url: string;
  slug: string;
  published_at: string;
  is_hero?: boolean;
  content_images?: any[];
}

export function Blog() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    fetch('/api/blog')
      .then(res => res.json())
      .then(data => {
        setPosts(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching blog posts:', err);
        setLoading(false);
      });
  }, []);

  const truncateContent = (content: string) => {
    const moreIndex = content.indexOf('<!--more-->');
    let textChunk = '';
    if (moreIndex !== -1) {
      textChunk = content.substring(0, moreIndex);
    } else {
      // Fallback: take first 150 characters of text (excluding html)
      textChunk = content.substring(0, 300);
    }
    
    // Remove images from the preview
    return textChunk.replace(/<img[^>]*>/g, '').replace(/<[^>]*>/g, ' ').substring(0, 180) + '...';
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      <SEOHelmet 
        titleKey="blog_seo_title" 
        descriptionKey="blog_seo_desc" 
        defaultTitle="Blog - FocusTime"
      />
      
      <header className="h-24 px-6 lg:px-12 flex items-center justify-between border-b border-border-subtle bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-4 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-10 h-10 bg-black rounded-2xl flex items-center justify-center font-black text-2xl italic tracking-tight text-white shadow-lg">F</div>
          <div>
            <h1 className="font-black text-xl italic tracking-tight leading-none text-zinc-900">Focus<span className="text-zinc-400">Time</span></h1>
            <p className="heading-caps leading-none mt-1">iLeve Insights</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/')} 
            className="hidden md:flex items-center gap-2 px-6 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-[10px] font-black uppercase tracking-widest hover:bg-zinc-100 transition-all"
          >
            Voltar ao Início
          </button>
          {user && <UserNav />}
        </div>
      </header>

      <main className="max-w-5xl mx-auto py-16 px-6 lg:py-24">
        <div className="mb-20 text-center">
           <h2 className="heading-1 !text-center mb-6">Expertise em Foco</h2>
           <p className="text-zinc-500 font-medium text-lg lg:text-xl max-w-2xl mx-auto italic">Exploramos a ciência da alta performance, gestão de tempo e neuroplasticidade.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-zinc-100 border-t-black rounded-full animate-spin" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-32 bg-zinc-50 rounded-[40px] border border-zinc-100">
             <p className="heading-caps mb-4">Nenhum artigo publicado</p>
             <button onClick={() => navigate('/')} className="btn-primary !py-3 !px-6 !text-[10px]">Voltar</button>
          </div>
        ) : (
          <div className="space-y-20">
            {/* Hero Section */}
            {posts.filter(p => p.is_hero).map((post, idx) => (
              <motion.article 
                key={post.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="group cursor-pointer relative rounded-[48px] overflow-hidden bg-zinc-900 border border-zinc-800 shadow-2xl min-h-[500px] flex flex-col justify-end p-8 md:p-16"
                onClick={() => navigate(`/blog/${post.slug}`)}
              >
                <div className="absolute inset-0 z-0">
                  <img 
                    src={post.image_url} 
                    alt={post.title} 
                    className="w-full h-full object-cover opacity-40 transition-transform duration-1000 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                </div>
                
                <div className="relative z-10 max-w-3xl">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="px-5 py-2 bg-primary text-black text-[10px] font-black uppercase tracking-[0.2em] rounded-full shadow-lg transform -rotate-1">
                       Destaque Hero
                    </div>
                    <div className="text-[10px] font-black uppercase text-zinc-400 tracking-widest bg-white/5 backdrop-blur-sm px-4 py-2 rounded-full border border-white/5">
                       {new Date(post.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </div>
                  </div>
                  
                  <h3 className="text-4xl md:text-7xl font-black italic tracking-tighter text-white mb-6 leading-[0.9] group-hover:text-primary transition-colors">{post.title}</h3>
                  <p className="text-zinc-300 text-lg md:text-xl font-medium mb-8 max-w-xl italic line-clamp-2">{post.subtitle || truncateContent(post.content)}</p>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center font-black italic text-black">
                         {post.author?.charAt(0) || 'F'}
                       </div>
                       <div className="text-[11px] font-black uppercase tracking-widest text-white">
                         {post.author || 'FocusTime Team'}
                       </div>
                    </div>
                    <div className="h-4 w-px bg-white/20 mx-2" />
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary group-hover:translate-x-2 transition-transform">
                      Abrir Artigo <ChevronRight size={16} />
                    </div>
                  </div>
                </div>
              </motion.article>
            ))}

            {/* Standard Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              {posts.filter(p => !p.is_hero).map((post, idx) => (
                <motion.article 
                  key={post.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="group cursor-pointer flex flex-col h-full bg-white rounded-[40px] border border-zinc-100 p-4 hover:shadow-2xl transition-all duration-500 hover:-translate-y-1"
                  onClick={() => navigate(`/blog/${post.slug}`)}
                >
                  <div className="relative aspect-[4/3] rounded-[32px] overflow-hidden bg-zinc-100 mb-6 flex items-center justify-center">
                    {post.image_url ? (
                      <img 
                        src={post.content_images?.[0]?.thumb || post.image_url} 
                        alt={post.title} 
                        className="w-full h-full object-contain p-2 transition-transform duration-700 group-hover:scale-110"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-300 bg-zinc-50">
                         <Clock size={48} strokeWidth={1} />
                      </div>
                    )}
                    <div className="absolute top-4 left-4">
                       <div className="px-3 py-1.5 bg-black/80 backdrop-blur-md text-white text-[8px] font-black uppercase tracking-widest rounded-lg border border-white/10 shadow-xl">
                          {new Date(post.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}
                       </div>
                    </div>
                  </div>
                  
                  <div className="px-4 flex flex-col flex-1">
                    <h3 className="font-black text-xl italic tracking-tight leading-tight mb-3 group-hover:text-primary transition-colors line-clamp-2">{post.title}</h3>
                    <p className="text-zinc-500 text-sm font-medium line-clamp-3 mb-6 italic">{post.subtitle || truncateContent(post.content)}</p>
                    
                    <div className="mt-auto pt-6 border-t border-zinc-50 flex items-center justify-between">
                       <div className="text-[9px] font-black uppercase tracking-widest text-zinc-400">
                         Por <span className="text-zinc-900">{post.author || 'Redação'}</span>
                       </div>
                       <div className="w-8 h-8 rounded-full bg-zinc-950 flex items-center justify-center text-white group-hover:bg-primary group-hover:text-black transition-all">
                          <ChevronRight size={14} />
                       </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="py-20 border-t border-border-subtle bg-zinc-50 mt-20">
        <div className="max-w-5xl mx-auto px-6 text-center">
           <div className="w-12 h-12 bg-black rounded-2xl flex items-center justify-center font-black text-2xl italic tracking-tight text-white shadow-lg mx-auto mb-8">F</div>
           <p className="heading-caps mb-4 italic">Alta Performance é uma Estrela do Norte</p>
           <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-widest">© {new Date().getFullYear()} FocusTime by iLeve. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
