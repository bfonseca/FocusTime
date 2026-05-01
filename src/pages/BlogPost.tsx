import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import { motion } from 'motion/react';
import { 
  ArrowLeft, 
  Calendar, 
  User, 
  Share2, 
  Clock, 
  ChevronLeft,
  ArrowUpRight,
  Target
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { SEOHelmet } from '../components/SEOHelmet';
import { MainLayout } from '../components/MainLayout';
import { ProgressiveImage } from '../components/ProgressiveImage';
import { normalizeUrl } from '../lib/media';

interface BlogPost {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  content: string;
  image_url: string;
  slug: string;
  published_at: string;
  content_images?: {
    url: string;
    thumb: string;
    placeholder: string;
    alignment?: 'left' | 'center' | 'right' | 'full';
  }[];
}

export function BlogPost() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    if (!slug) return;
    
    fetch(`/api/blog/${slug}`)
      .then(res => res.json())
      .then(data => {
        setPost(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching blog post:', err);
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <MainLayout showSidebar={false}>
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <div className="w-12 h-12 border-2 border-white/5 border-t-neon-blue rounded-full animate-spin" />
          <p className="text-[9px] font-mono font-black uppercase tracking-widest text-zinc-600">{t('blog_loading_protocol')}</p>
        </div>
      </MainLayout>
    );
  }

  if (!post) {
    return (
      <MainLayout showSidebar={false}>
        <div className="glass-card flex flex-col items-center justify-center py-32 text-center">
           <Target size={48} className="text-zinc-800 mb-6" strokeWidth={1} />
           <p className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-8 italic">{t('blog_post_not_found')}</p>
           <button onClick={() => navigate('/blog')} className="btn-control">{t('blog_back_to_archive')}</button>
        </div>
      </MainLayout>
    );
  }

  const renderedContent = post.content.replace('<!--more-->', '\n\n');

  return (
    <MainLayout showSidebar={false}>
      <SEOHelmet 
        title={post.title}
        description={post.subtitle || post.content.substring(0, 160)}
        image={normalizeUrl(post.image_url)}
        type="article"
      />

      <article className="pb-32">
        {/* Navigation / Header */}
        <div className="flex items-center justify-between mb-12">
          <button 
            onClick={() => navigate('/blog')}
            className="group flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-white transition-colors"
          >
            <div className="w-8 h-8 rounded-full border border-white/5 flex items-center justify-center group-hover:border-neon-blue group-hover:bg-neon-blue/10 transition-all">
               <ChevronLeft size={16} />
            </div>
            Protocol_Index
          </button>
          
          <button className="w-10 h-10 rounded-full border border-white/5 flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/5 transition-all">
            <Share2 size={16} />
          </button>
        </div>

        {/* Hero Section */}
        <header className="max-w-4xl mx-auto mb-16 text-center lg:text-left">
           <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
              <div className="space-y-4 flex-1">
                 <div className="flex items-center justify-center lg:justify-start gap-4 mb-2">
                    <span className="px-3 py-1 bg-neon-flow/10 border border-neon-flow/20 rounded-lg text-[8px] font-black text-neon-flow uppercase tracking-widest">
                      LOG_ALPHA_PROTOCOL
                    </span>
                    <span className="text-[10px] font-mono font-bold text-zinc-600 uppercase tracking-widest">
                      {new Date(post.published_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                 </div>
                 <h1 className="text-4xl lg:text-7xl font-black italic tracking-tighter uppercase leading-[0.9] text-white">
                   {post.title}
                 </h1>
                 <p className="text-zinc-500 text-xl lg:text-2xl italic font-medium leading-relaxed max-w-3xl">
                   {post.subtitle}
                 </p>
              </div>

              <div className="flex items-center justify-center lg:justify-end gap-6 shrink-0 lg:pb-2">
                <div className="text-center lg:text-right">
                  <p className="text-[8px] font-black uppercase tracking-[0.2em] text-zinc-600 mb-1">{t('blog_author_id')}</p>
                  <p className="text-[10px] font-black uppercase italic text-zinc-300">{post.author || 'FocusTime Team'}</p>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neon-flow shadow-xl overflow-hidden relative group">
                   <div className="absolute inset-0 bg-neon-flow/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                   <User size={24} />
                </div>
              </div>
           </div>

           {(post as any).is_hero && post.image_url && (
             <div className="aspect-[21/9] rounded-[48px] overflow-hidden border border-white/5 shadow-2xl relative">
                <ProgressiveImage 
                  src={normalizeUrl(post.image_url)} 
                  placeholder={post.content_images?.[0]?.placeholder}
                  className="w-full h-full object-cover"
                  alt={post.title}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-abyss/80 via-transparent to-transparent opacity-40" />
             </div>
           )}
        </header>

        {/* Content Section */}
        <div className="max-w-4xl mx-auto">
          <div className="markdown-body">
            <ReactMarkdown 
              rehypePlugins={[rehypeRaw]}
              components={{
                img: ({ node, ...props }) => {
                  const imgData = post.content_images?.find(i => i.url === props.src);
                  return (
                    <span className="block my-12">
                      <ProgressiveImage 
                        src={normalizeUrl(props.src || '')} 
                        placeholder={imgData?.placeholder}
                        className={props.className}
                        alt={props.alt || ''}
                      />
                      {props.alt && (
                        <span className="block text-center text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-700 mt-4 leading-none">
                          &gt; SYNC_LOG: {props.alt}
                        </span>
                      )}
                    </span>
                  );
                }
              }}
            >
              {renderedContent}
            </ReactMarkdown>
          </div>

          <div className="mt-20 pt-10 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-8">
             <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                   <Clock size={16} className="text-neon-blue" />
                   <span className="text-[10px] font-mono font-black text-zinc-500 uppercase tracking-widest">{t('blog_reading_time', { time: 5 })}</span>
                </div>
                <div className="flex items-center gap-2">
                   <Target size={16} className="text-neon-emerald" />
                   <span className="text-[10px] font-mono font-black text-zinc-500 uppercase tracking-widest">{t('blog_tags_label', { tags: 'Deep Work, Protocol' })}</span>
                </div>
             </div>
             
             <button 
               onClick={() => navigate('/blog')}
               className="btn-control group"
             >
                Explorar Mais Protocolos <ArrowUpRight size={14} className="ml-2 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
             </button>
          </div>
        </div>
      </article>
    </MainLayout>
  );
}
