import { Metadata } from 'next';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { T } from '@/components/T';

export const metadata: Metadata = {
  title: 'Blog - Nativo',
  description: 'Tips, guides, and stories about finding and working with service providers in Europe',
};

export default async function BlogPage() {
  const supabase = createAdminClient();

  const { data: posts } = await supabase
    .from('blog_posts')
    .select('id, slug, title, excerpt, cover_image_url, published_at, tags, views_count')
    .eq('is_published', true)
    .order('published_at', { ascending: false })
    .limit(20);

  return (
    <div className="min-h-screen">
      {/* Hero Header - dark */}
      <div className="relative overflow-hidden border-b border-white/50 bg-white/72 backdrop-blur-xl">
        <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,_rgba(108,138,255,0.04)_0%,_transparent_65%)] pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
          <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#6c8aff]/8 text-[#5b7eff] text-sm font-medium mb-4 border border-[#6c8aff]/12">
            <T k="blog.title" />
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"><T k="blog.title" /></h1>
          <p className="text-gray-500 mt-2 text-lg"><T k="blog.subtitle" /></p>
        </div>
      </div>

      {/* Blog grid - light */}
      <div className="">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {posts && posts.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post: any) => (
                <Link key={post.id} href={`/blog/${post.slug}`}>
                  <div className="bg-white/75 backdrop-blur-xl border border-white/65 shadow-glass rounded-2xl overflow-hidden hover:shadow-md hover:-translate-y-1 transition-all duration-500 h-full">
                    {post.cover_image_url && (
                      <div className="aspect-video bg-gray-100">
                        <img src={post.cover_image_url} alt={post.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-5">
                      <h2 className="font-semibold text-[#111827] mb-2 line-clamp-2">{post.title}</h2>
                      {post.excerpt && (
                        <p className="text-sm text-gray-600 line-clamp-3 mb-3">{post.excerpt}</p>
                      )}
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>{post.published_at ? new Date(post.published_at).toLocaleDateString() : ''}</span>
                        <span>{post.views_count} <T k="blog.views" /></span>
                      </div>
                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {post.tags.slice(0, 3).map((tag: string) => (
                            <span key={tag} className="text-xs px-2 py-0.5 bg-[#f0f4ff] text-gray-500 rounded-xl">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-12"><T k="blog.noPosts" /></p>
          )}
        </div>
      </div>
    </div>
  );
}
