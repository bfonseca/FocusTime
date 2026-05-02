import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Calendar, Clock, ChevronRight, Target, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { SEOHelmet } from '../components/SEOHelmet';
import { MainLayout } from '../components/MainLayout';
import { normalizeUrl } from '../lib/media';
import { ProgressiveImage } from '../components/ProgressiveImage';
import { EditableText } from '../components/EditableText';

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
    let moreIndex = content.indexOf('<!--more-->');
    if (moreIndex === -1) {
      moreIndex = content.indexOf('truncate-marker');
      if (moreIndex !== -1) {
        moreIndex = content.lastIndexOf('<hr', moreIndex);
      }
    }

    if (moreIndex !== -1 && moreIndex > 0) {
      const textChunk = content.substring(0, moreIndex);
      return textChunk.replace(/<img[^>]*>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() + '...';
    } else {
      const textChunk = content.substring(0, 300);
      return textChunk.replace(/<img[^>]*>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 180) + '...';
    }
  };

  const heroPost = posts.find(p => p.is_hero);
  const gridPosts = heroPost ? posts.filter(p => p.id !== heroPost.id) : posts;

  return (
    <MainLayout showSidebar={false}>
      <SEOHelmet 
        titleKey="blog_seo_title" 
        descriptionKey="blog_seo_desc" 
        defaultTitle="Blog - FocusTime"
      />
      
      <div className="pb-24">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <div className="w-12 h-12 border-2 border-white/5 border-t-neon-blue rounded-full animate-spin" />
            <p className="text-[9px] font-mono font-black uppercase tracking-widest text-zinc-600"><EditableText tKey="blog_initializing" /></p>
          </div>
        ) : posts.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center py-32 text-center">
             <Target size={48} className="text-zinc-800 mb-6" strokeWidth={1} />
             <p className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-8 italic"><EditableText tKey="blog_no_posts" /></p>
             <button onClick={() => navigate('/dashboard')} className="btn-control"><EditableText tKey="blog_back_terminal" /></button>
          </div>
        ) : (
          <div className="space-y-24">
            {/* Hero Post */}
            {heroPost && (
              <motion.article 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="group relative cursor-pointer"
                onClick={() => navigate(`/blog/${heroPost.slug}`)}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                  <div className="lg:col-span-12 space-y-6">
                    <div className="flex flex-col gap-6">
                      {heroPost.image_url && (
                        <div className="aspect-[21/9] rounded-[32px] overflow-hidden border border-white/10 ring-1 ring-white/5 shadow-2xl relative mb-6">
                           <ProgressiveImage 
                              src={normalizeUrl(heroPost.image_url)} 
                              className="w-full h-full group-hover:scale-105 transition-transform duration-1000 object-cover"
                              alt={heroPost.title}
                           />
                           <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />
                           {/* Floating Badge */}
                           <div className="absolute top-6 right-6 bg-neon-flow p-4 rounded-2xl rotate-3 shadow-[0_0_20px_rgba(168,85,247,0.4)] group-hover:rotate-0 transition-transform hidden lg:block">
                              <ArrowUpRight className="text-white" size={24} />
                           </div>
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-4 mb-6">
                       <span className="px-3 py-1 bg-neon-blue/10 border border-neon-blue/20 rounded-lg text-[8px] font-black text-neon-blue uppercase tracking-widest">
                         <EditableText tKey="blog_featured" />
                       </span>
                       <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest">
                         {new Date(heroPost.published_at).toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' })}
                       </span>
                    </div>

                    <h2 className="text-3xl lg:text-5xl font-black italic tracking-tighter uppercase leading-[0.9] group-hover:text-neon-blue transition-colors">
                      {heroPost.title}
                    </h2>
                    
                    <p className="text-zinc-500 text-lg italic font-medium leading-relaxed line-clamp-3">
                      {heroPost.subtitle || truncateContent(heroPost.content)}
                    </p>

                    <div className="flex items-center gap-4 pt-4">
                       <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center font-black italic uppercase text-neon-purple shadow-lg">
                            {heroPost.author?.charAt(0) || 'F'}
                          </div>
                          <div>
                            <p className="text-[8px] font-black uppercase tracking-[0.2em] text-zinc-600 leading-none mb-1"><EditableText tKey="blog_written_by" /></p>
                            <p className="text-[10px] font-black uppercase italic text-zinc-300">{heroPost.author || 'FocusTime Team'}</p>
                          </div>
                       </div>
                       <div className="h-8 w-px bg-white/5 mx-2" />
                       <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-neon-blue group-hover:translate-x-2 transition-transform">
                         <EditableText tKey="blog_start_reading" /> <ChevronRight size={14} />
                       </div>
                    </div>
                  </div>
                 </div>
                </div>
               </div>
              </motion.article>
            )}

            {/* Grid Posts */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-12">
              {gridPosts.map((post, idx) => (
                <motion.article 
                  key={post.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="group cursor-pointer flex flex-col h-full glass-card hover:bg-white/5 transition-all"
                  onClick={() => navigate(`/blog/${post.slug}`)}
                >
                  <div className="flex flex-col h-full">
                    {post.image_url && (
                      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden mb-6 shrink-0">
                        <ProgressiveImage 
                          src={normalizeUrl(post.image_url)} 
                          className="w-full h-full group-hover:scale-110 transition-transform duration-700 object-cover"
                          alt={post.title}
                        />
                        <div className="absolute top-4 left-4">
                           <div className="px-2 py-1 bg-black/60 backdrop-blur-md border border-white/10 rounded-md text-[8px] font-black uppercase text-white tracking-widest">
                             {new Date(post.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}
                           </div>
                        </div>
                      </div>
                    )}
                    
                    <div className="flex flex-col flex-1">
                      {!post.image_url && (
                        <div className="mb-4">
                           <div className="inline-block px-2 py-1 bg-zinc-900 border border-white/10 rounded-md text-[8px] font-black uppercase text-zinc-400 tracking-widest">
                             {new Date(post.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}
                           </div>
                        </div>
                      )}
                      <h3 className="text-xl font-black italic tracking-tight leading-tight uppercase mb-4 group-hover:text-neon-blue transition-colors line-clamp-2">
                         {post.title}
                      </h3>
                      <p className="text-zinc-500 text-xs italic font-medium leading-relaxed line-clamp-3 mb-6">
                      {post.subtitle || truncateContent(post.content)}
                    </p>
                    
                    <div className="mt-auto pt-6 border-t border-white/5 flex items-center justify-between">
                       <div className="flex items-center gap-2">
                          <UserIcon className="text-zinc-700" size={10} />
                          <span className="text-[8px] font-black uppercase tracking-widest text-zinc-500">
                             {post.author || t('blog_default_author')}
                          </span>
                       </div>
                       <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-500 group-hover:bg-neon-blue group-hover:text-white transition-all shadow-lg">
                          <ChevronRight size={14} />
                       </div>
                    </div>
                  </div>
                 </div>
                </motion.article>
              ))}
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}

function UserIcon({ className, size }: { className?: string, size?: number }) {
  return (
    <svg 
      className={className} 
      width={size || 16} 
      height={size || 16} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
