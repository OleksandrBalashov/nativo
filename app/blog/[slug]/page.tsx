import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { T } from '@/components/T';
import { sanitizeHtml } from '@/lib/sanitize-html';

interface BlogPostPageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const supabase = createAdminClient();
  const { data: post } = await supabase
    .from('blog_posts')
    .select('title, excerpt')
    .eq('slug', params.slug)
    .eq('is_published', true)
    .single();

  if (!post) return { title: 'Post Not Found' };

  return {
    title: `${post.title} - Nativo Blog`,
    description: post.excerpt || undefined,
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const supabase = createAdminClient();

  const { data: post } = await supabase
    .from('blog_posts')
    .select('*')
    .eq('slug', params.slug)
    .eq('is_published', true)
    .single();

  if (!post) notFound();

  // Increment views
  await supabase
    .from('blog_posts')
    .update({ views_count: (post.views_count || 0) + 1 })
    .eq('id', post.id);

  return (
    <div className="min-h-screen">
      {/* Hero Header - dark */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          {/* Breadcrumbs */}
          <nav className="inline-flex items-center gap-1.5 text-sm text-gray-500 mb-4 leading-none">
            <Link href="/" className="inline-flex items-center hover:text-[#5b7eff] transition-colors"><T k="nav.home" /></Link>
            <span className="text-gray-400" aria-hidden>/</span>
            <Link href="/blog" className="inline-flex items-center hover:text-[#5b7eff] transition-colors"><T k="blog.title" /></Link>
            <span className="text-gray-400" aria-hidden>/</span>
            <span className="line-clamp-1">{post.title}</span>
          </nav>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <T k="blog.title" />
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">{post.title}</h1>
          <div className="flex items-center gap-4 text-sm text-gray-500 mt-3">
            {post.published_at && (
              <time dateTime={post.published_at}>{new Date(post.published_at).toLocaleDateString()}</time>
            )}
            <span>{post.views_count} <T k="blog.views" /></span>
          </div>
        </div>
      </div>

      {/* Article content - light */}
      <div className="">
        <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Cover */}
          {post.cover_image_url && (
            <div className="aspect-video rounded-2xl overflow-hidden mb-8">
              <img src={post.cover_image_url} alt={post.title} className="w-full h-full object-cover" />
            </div>
          )}

          {/* Content */}
          <div className="prose prose-lg max-w-none prose-headings:text-[#111827] prose-p:text-[#374151] prose-a:text-[#6c8aff] prose-strong:text-[#111827]" dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content) }} />

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-8 pt-8 border-t border-white/50">
              {post.tags.map((tag: string) => (
                <span key={tag} className="text-sm px-3 py-1 bg-[#f0f4ff] text-gray-600 rounded-xl">{tag}</span>
              ))}
            </div>
          )}

          {/* Back */}
          <div className="mt-8">
            <Link href="/blog" className="text-[#6c8aff] hover:text-[#5b7eff] text-sm font-medium transition-colors">
              &larr; <T k="blog.backToBlog" />
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
