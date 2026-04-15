import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { borderRadius } from '@/lib/theme';

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string | null;
  cover_image_url: string | null;
  published_at: string | null;
  tags: string[] | null;
  views_count: number;
}

// Very simple HTML-to-plain-text strip for blog content display
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default function BlogPostScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('blog_posts')
        .select('*')
        .eq('slug', slug)
        .eq('is_published', true)
        .single();

      if (!data) {
        setNotFound(true);
      } else {
        setPost(data);
        // Increment views (fire and forget)
        supabase
          .from('blog_posts')
          .update({ views_count: (data.views_count || 0) + 1 })
          .eq('id', data.id)
          .then(() => {});
      }
      setLoading(false);
    }
    load();
  }, [slug]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (notFound || !post) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('blog.title')}</Text>
        </View>
        <View style={styles.center}>
          <Text style={[styles.notFoundText, { color: colors.textMuted }]}>Post not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const plainContent = post.content ? stripHtml(post.content) : '';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/blog')} style={styles.blogLink}>
          <Text style={[styles.blogLinkText, { color: colors.primary }]}>{t('blog.title')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover image */}
        {post.cover_image_url ? (
          <Image source={{ uri: post.cover_image_url }} style={styles.cover} resizeMode="cover" />
        ) : null}

        <View style={styles.body}>
          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <View style={styles.tags}>
              {post.tags.map((tag) => (
                <View key={tag} style={[styles.tag, { backgroundColor: colors.borderLight }]}>
                  <Text style={[styles.tagText, { color: colors.primary }]}>{tag}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]}>{post.title}</Text>

          {/* Meta */}
          <View style={styles.meta}>
            {post.published_at ? (
              <Text style={[styles.metaText, { color: colors.textMuted }]}>
                {new Date(post.published_at).toLocaleDateString()}
              </Text>
            ) : null}
            <Text style={[styles.metaText, { color: colors.textMuted }]}>
              {post.views_count} {t('blog.views')}
            </Text>
          </View>

          {/* Excerpt */}
          {post.excerpt ? (
            <Text style={[styles.excerpt, { color: colors.textMuted }]}>{post.excerpt}</Text>
          ) : null}

          {/* Content */}
          {plainContent ? (
            <Text style={[styles.content, { color: colors.text }]}>{plainContent}</Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  blogLink: { paddingHorizontal: 4 },
  blogLinkText: { fontSize: 14, fontWeight: '600' },
  scrollContent: { paddingBottom: 40 },
  cover: { width: '100%', height: 220 },
  body: { padding: 20 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  tagText: { fontSize: 12, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '800', lineHeight: 30, marginBottom: 10 },
  meta: { flexDirection: 'row', gap: 16, marginBottom: 14 },
  metaText: { fontSize: 13 },
  excerpt: { fontSize: 15, lineHeight: 22, marginBottom: 16, fontStyle: 'italic' },
  content: { fontSize: 15, lineHeight: 24 },
  notFoundText: { fontSize: 16 },
});
