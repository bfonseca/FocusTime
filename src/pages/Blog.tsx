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
          <div className="grid grid-cols-1 gap-12 md:gap-20">
            {posts.map((post, idx) => (
              <motion.article 
                key={post.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="group cursor-pointer grid grid-cols-1 md:grid-cols-12 gap-8 items-start"
                onClick={() => navigate(`/blog/${post.slug}`)}
              >
                <div className="md:col-span-4 h-[180px] md:h-[220px] rounded-[32px] overflow-hidden bg-zinc-100 border border-zinc-200">
                  {post.image_url ? (
                    <img 
                      src={post.image_url} 
                      alt={post.title} 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-300">
                       <Clock size={48} />
                    </div>
                  )}
                </div>
                
                <div className="md:col-span-8 flex flex-col justify-center h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-zinc-400 tracking-widest">
                       <Calendar size={12} />
                       {new Date(post.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </div>
                    {post.author && (
                      <>
                        <span className="w-1 h-1 rounded-full bg-zinc-200" />
                        <div className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">
                          {post.author}
                        </div>
                      </>
                    )}
                    <span className="w-1 h-1 rounded-full bg-zinc-200" />
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-primary tracking-widest bg-black px-3 py-1 rounded-full">
                       iLeve Premium
                    </div>
                  </div>

                  <h3 className="heading-2 !text-2xl lg:!text-4xl mb-4 group-hover:text-primary transition-colors">{post.title}</h3>
                  <div 
                    className="text-zinc-500 font-medium text-base mb-8 line-clamp-3 italic prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: truncateContent(post.content) }}
                  />
                  
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-900 group-hover:translate-x-2 transition-transform">
                    Ler Artigo Completo <ChevronRight size={14} className="text-primary" />
                  </div>
                </div>
              </motion.article>
            ))}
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
