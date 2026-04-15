import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, Image, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { colors, borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { REVIEW_TAGS } from '@/lib/constants';
import { pickImages, uploadImages } from '@/lib/storage';
import { Textarea } from '../ui/Textarea';
import { Button } from '../ui/Button';
import { RatingPicker } from '../ui/Rating';
import { Badge } from '../ui/Badge';

interface ReviewFormProps {
  providerId: string;
  requestId?: string;
  onSuccess: () => void;
}

export function ReviewForm({ providerId, requestId, onSuccess }: ReviewFormProps) {
  const { colors: themeColors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleAddImages() {
    const uris = await pickImages(5 - images.length);
    if (uris.length > 0) setImages([...images, ...uris]);
  }

  async function handleSubmit() {
    if (!user || rating === 0) {
      Alert.alert('Error', t('reviews.selectRating') || 'Please select a rating');
      return;
    }

    setLoading(true);
    try {
      let imageUrls: string[] = [];
      if (images.length > 0) {
        const results = await uploadImages(images, 'reviews', user.id);
        imageUrls = results.filter((r) => r.url).map((r) => r.url);
      }

      const { error } = await supabase.from('reviews').insert({
        provider_id: providerId,
        user_id: user.id,
        request_id: requestId || null,
        rating,
        comment: comment.trim() || null,
        tags: selectedTags.length > 0 ? selectedTags : null,
        images: imageUrls.length > 0 ? imageUrls : null,
      });

      if (error) throw error;

      Alert.alert(
        t('reviews.success') || 'Thank you!',
        t('reviews.submitted') || 'Your review has been submitted',
        [{ text: 'OK', onPress: onSuccess }]
      );
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: themeColors.text }]}>{t('reviews.writeReview') || 'Write a Review'}</Text>

      {/* Rating */}
      <Text style={[styles.label, { color: themeColors.text }]}>{t('reviews.rating') || 'Rating'}</Text>
      <View style={styles.ratingRow}>
        <RatingPicker value={rating} onChange={setRating} size={36} />
      </View>

      {/* Comment */}
      <Textarea
        label={t('reviews.comment') || 'Comment'}
        placeholder={t('reviews.commentPlaceholder') || 'Share your experience...'}
        value={comment}
        onChangeText={setComment}
        maxLength={1000}
      />

      {/* Tags */}
      <Text style={[styles.label, { color: themeColors.text }]}>{t('reviews.tags') || 'Tags'}</Text>
      <View style={styles.tagRow}>
        {REVIEW_TAGS.map((tag) => {
          const active = selectedTags.includes(tag);
          return (
            <TouchableOpacity key={tag} onPress={() => toggleTag(tag)}>
              <Badge
                label={t(`reviews.tag.${tag}`) || tag}
                backgroundColor={active ? colors.primary : themeColors.borderLight}
                color={active ? '#fff' : themeColors.textSecondary}
                size="md"
                style={{ marginRight: 6, marginBottom: 6 }}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Images */}
      <Text style={[styles.label, { color: themeColors.text }]}>{t('reviews.images') || 'Photos (optional)'}</Text>
      <View style={styles.imageRow}>
        {images.map((uri, i) => (
          <View key={i} style={styles.imgThumb}>
            <Image source={{ uri }} style={styles.thumbImg} />
            <TouchableOpacity style={styles.removeImg} onPress={() => setImages(images.filter((_, j) => j !== i))}>
              <Ionicons name="close-circle" size={20} color={colors.error} />
            </TouchableOpacity>
          </View>
        ))}
        {images.length < 5 && (
          <TouchableOpacity
            style={[styles.addImgBtn, { borderColor: themeColors.border }]}
            onPress={handleAddImages}
          >
            <Ionicons name="camera-outline" size={24} color={themeColors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <Button
        title={t('reviews.submit') || 'Submit Review'}
        onPress={handleSubmit}
        loading={loading}
        fullWidth
        size="lg"
        disabled={rating === 0}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 20, fontWeight: '800', marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  ratingRow: { marginBottom: 16, alignItems: 'center' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  imgThumb: { width: 72, height: 72, borderRadius: borderRadius.md },
  thumbImg: { width: 72, height: 72, borderRadius: borderRadius.md },
  removeImg: { position: 'absolute', top: -6, right: -6 },
  addImgBtn: {
    width: 72, height: 72, borderRadius: borderRadius.md,
    borderWidth: 2, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center',
  },
});
