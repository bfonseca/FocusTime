import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Calendar, Share2, Printer, ChevronLeft, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../lib/i18n';
import { SEOHelmet } from '../components/SEOHelmet';
import { UserNav } from '../components/UserNav';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';

interface BlogImage {
  url: string;
  isFeatured: boolean;
  alignment: 'left' | 'right' | 'center';
}

interface BlogPost {
  title: string;
  subtitle: string;
  author?: string;
  content: string;
  image_url: string;
  published_at: string;
  content_images?: BlogImage[];
}

export function BlogPost() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    fetch(`/api/blog/${slug}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) throw new Error(data.error);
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
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-zinc-100 border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-6 text-center">
        <h2 className="heading-1 mb-4">Artigo Não Encontrado</h2>
        <p className="text-zinc-500 mb-8 font-medium">O artigo que procura pode ter sido removido ou o link está incorreto.</p>
        <button onClick={() => navigate('/blog')} className="btn-primary !px-8">Voltar ao Blog</button>
      </div>
    );
  }

  // Remove the more marker for rendering the full article
  const renderedContent = post.content.replace('<!--more-->', '\n\n');

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      <SEOHelmet 
        titleKey="blog_post_seo_title" 
        descriptionKey="blog_post_seo_desc" 
        defaultTitle={`${post.title} - Blog FocusTime`}
      />
      
      <header className="h-24 px-6 lg:px-12 flex items-center justify-between border-b border-border-subtle bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-6">
          <button onClick={() => navigate('/blog')} className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center hover:bg-zinc-100 transition-all text-zinc-400 hover:text-black">
             <ChevronLeft size={20} />
          </button>
          <div className="h-8 w-px bg-zinc-100 hidden md:block" />
          <div className="flex items-center gap-4 cursor-pointer" onClick={() => navigate('/')}>
            <div className="w-10 h-10 bg-black rounded-2xl flex items-center justify-center font-black text-2xl italic tracking-tight text-white shadow-lg">F</div>
            <div className="hidden sm:block">
              <h1 className="font-black text-xl italic tracking-tight leading-none text-zinc-900">Focus<span className="text-zinc-400">Time</span></h1>
              <p className="heading-caps leading-none mt-1">iLeve Insights</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
             onClick={() => navigate('/blog')} 
             className="hidden md:flex items-center gap-2 px-6 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-[10px] font-black uppercase tracking-widest hover:bg-zinc-100 transition-all"
          >
             Voltar ao Blog
          </button>
          {user && <UserNav />}
        </div>
      </header>

      <main className="max-w-3xl mx-auto py-16 px-6 lg:py-24">
        <article>
          <header className="mb-16 text-center">
            <div className="flex items-center justify-center gap-4 mb-8">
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
              <div className="text-[10px] font-black uppercase text-zinc-400 tracking-widest">
                 iLeve Insights
              </div>
            </div>

            <h1 className="heading-1 !text-center !text-4xl lg:!text-6xl mb-8 !normal-case tracking-tight">{post.title}</h1>
            <p className="text-xl lg:text-2xl text-zinc-500 font-medium italic leading-relaxed">{post.subtitle}</p>
          </header>

          <div className="prose prose-zinc prose-lg max-w-none prose-headings:font-black prose-headings:italic prose-headings:uppercase prose-headings:tracking-widest prose-headings:text-zinc-900 prose-p:text-zinc-600 prose-p:leading-8 prose-p:font-medium prose-strong:font-black prose-img:rounded-[32px] prose-img:shadow-2xl prose-a:text-primary prose-a:no-underline hover:prose-a:underline">
             {/* Simple renderer for markdown since we're using ReactMarkdown */}
             <div className="markdown-body">
                <ReactMarkdown
                  rehypePlugins={[rehypeRaw]}
                  components={{
                    img: (props) => {
                      const alignment = post.content_images?.find(i => i.url === props.src)?.alignment || 'center';
                      let className = "rounded-[32px] shadow-2xl mx-auto my-8 block max-w-full";
                      
                      if (alignment === 'left') {
                        className = "rounded-[32px] shadow-2xl float-left mr-8 mb-4 max-w-[300px] w-full";
                      } else if (alignment === 'right') {
                        className = "rounded-[32px] shadow-2xl float-right ml-8 mb-4 max-w-[300px] w-full";
                      }

                      return <img {...props} className={className} />;
                    }
                  }}
                >
                  {renderedContent}
                </ReactMarkdown>
             </div>
          </div>

          <footer className="mt-20 pt-12 border-t border-border-subtle flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
             <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-zinc-100 rounded-full flex items-center justify-center font-black text-xl italic tracking-tight text-zinc-400 overflow-hidden border border-zinc-200 shadow-sm">
                   <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-zinc-700">
                     <User size={24} />
                   </div>
                </div>
                <div>
                  <p className="heading-caps leading-none mb-1">Autor do Artigo</p>
                  <p className="text-zinc-900 font-black italic">{post.author || 'Bruno Fonseca'}</p>
                </div>
             </div>

             <div className="flex items-center gap-3">
                <button className="w-11 h-11 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center hover:bg-zinc-100 transition-all text-zinc-400 hover:text-black shadow-sm" title="Partilhar">
                   <Share2 size={18} />
                </button>
                <button className="w-11 h-11 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center hover:bg-zinc-100 transition-all text-zinc-400 hover:text-black shadow-sm" title="Imprimir" onClick={() => window.print()}>
                   <Printer size={18} />
                </button>
             </div>
          </footer>
        </article>
      </main>

      <footer className="py-20 border-t border-border-subtle bg-zinc-50 mt-20">
        <div className="max-w-5xl mx-auto px-6 text-center">
           <div className="w-12 h-12 bg-black rounded-2xl flex items-center justify-center font-black text-2xl italic tracking-tight text-white shadow-lg mx-auto mb-8">F</div>
           <p className="heading-caps mb-4 italic">Foco é uma habilidade treinável</p>
           <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-widest">© {new Date().getFullYear()} FocusTime by iLeve. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
