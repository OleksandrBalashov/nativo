import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius } from '@/lib/theme';
import { formatRelativeTime } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme-context';
import { supabase } from '@/lib/supabase';
import { Avatar } from '../ui/Avatar';
import { RatingDisplay } from '../ui/Rating';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import type { ReviewWithUser } from '@/lib/types';

interface ReviewCardProps {
  review: ReviewWithUser;
  providerId?: string;
  isProviderOwner?: boolean;
  onUpdate?: () => void;
}

function canEditReview(review: ReviewWithUser): boolean {
  if (review.provider_response) return false;
  const createdAt = new Date(review.created_at).getTime();
  const now = Date.now();
  const hoursElapsed = (now - createdAt) / (1000 * 60 * 60);
  return hoursElapsed < 24;
}

const REPORT_REASONS = ['spam', 'inappropriate', 'fake', 'harassment', 'personal_info', 'other'] as const;

export function ReviewCard({ review, providerId, isProviderOwner, onUpdate }: ReviewCardProps) {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const authorName = review.users?.full_name || t('reviews.defaultUser') || 'User';
  const isOwnReview = user?.id === review.user_id;

  const [showEditForm, setShowEditForm] = useState(false);
  const [editComment, setEditComment] = useState(review.comment || '');
  const [editRating, setEditRating] = useState(review.rating);
  const [editLoading, setEditLoading] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportLoading, setReportLoading] = useState(false);

  const [showResponseForm, setShowResponseForm] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [responseLoading, setResponseLoading] = useState(false);

  async function handleSaveEdit() {
    setEditLoading(true);
    try {
      const { error } = await supabase
        .from('reviews')
        .update({ comment: editComment, rating: editRating })
        .eq('id', review.id);
      if (error) throw error;
      setShowEditForm(false);
      onUpdate?.();
    } catch {
      Alert.alert(t('common.error') || 'Error', t('reviews.edit.updateError') || 'Error updating review');
    }
    setEditLoading(false);
  }

  async function handleReport() {
    if (!reportReason) {
      Alert.alert(t('common.error') || 'Error', t('reviews.report.reasonRequired') || 'Please select a reason');
      return;
    }
    setReportLoading(true);
    try {
      const { error } = await (supabase as any).from('reports').insert({
        review_id: review.id,
        reporter_id: user?.id,
        reason: reportReason,
        description: reportDescription || null,
        type: 'review',
      });
      if (error) throw error;
      setShowReportModal(false);
      setReportReason('');
      setReportDescription('');
      Alert.alert(
        t('reviews.report.successTitle') || 'Report Submitted',
        t('reviews.report.successMessage') || 'Thank you! We will review your report shortly.'
      );
    } catch {
      Alert.alert(t('common.error') || 'Error', t('reviews.report.submitError') || 'Error submitting report');
    }
    setReportLoading(false);
  }

  async function handleProviderResponse() {
    if (!responseText.trim()) return;
    setResponseLoading(true);
    try {
      const { error } = await supabase
        .from('reviews')
        .update({ provider_response: responseText.trim() })
        .eq('id', review.id);
      if (error) throw error;
      setShowResponseForm(false);
      setResponseText('');
      onUpdate?.();
    } catch {
      Alert.alert(t('common.error') || 'Error');
    }
    setResponseLoading(false);
  }

  // Time remaining for edit
  const editTimeLeft = () => {
    const createdAt = new Date(review.created_at).getTime();
    const msLeft = 24 * 60 * 60 * 1000 - (Date.now() - createdAt);
    const hours = Math.floor(msLeft / (1000 * 60 * 60));
    const minutes = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}${t('reviews.edit.hoursShort') || 'hrs'} ${minutes}${t('reviews.edit.minutesShort') || 'min'}`;
    return `${minutes}${t('reviews.edit.minutesShort') || 'min'}`;
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
      <View style={styles.header}>
        <Avatar uri={review.users?.avatar_url} name={authorName} size={36} />
        <View style={styles.headerInfo}>
          <Text style={[styles.authorName, { color: colors.text }]}>{authorName}</Text>
          <Text style={[styles.date, { color: colors.textMuted }]}>{formatRelativeTime(review.created_at, language)}</Text>
        </View>
        <RatingDisplay rating={review.rating} size={14} showCount={false} />
      </View>

      {/* Action buttons row */}
      <View style={styles.actionsRow}>
        {isOwnReview && canEditReview(review) && !showEditForm && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => setShowEditForm(true)}>
            <Ionicons name="create-outline" size={14} color={colors.primary} />
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>{t('common.edit') || 'Edit'}</Text>
          </TouchableOpacity>
        )}
        {user && !isOwnReview && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => setShowReportModal(true)}>
            <Ionicons name="flag-outline" size={14} color={colors.warning} />
          </TouchableOpacity>
        )}
      </View>

      {/* Edit Form */}
      {showEditForm ? (
        <View style={styles.editForm}>
          <Text style={[styles.editTimeHint, { color: colors.warning }]}>
            {(t('reviews.edit.timeLeft') || '{time} left to edit').replace('{time}', editTimeLeft())}
          </Text>
          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => setEditRating(star)}>
                <Ionicons
                  name={star <= editRating ? 'star' : 'star-outline'}
                  size={24}
                  color={colors.warning}
                  style={{ marginRight: 4 }}
                />
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={[styles.editInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
            value={editComment}
            onChangeText={setEditComment}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            placeholderTextColor={colors.textMuted}
          />
          <View style={styles.editButtons}>
            <Button
              title={t('reviews.edit.saveChanges') || 'Save'}
              onPress={handleSaveEdit}
              loading={editLoading}
              size="sm"
              style={{ flex: 1, marginRight: 8 }}
            />
            <Button
              title={t('common.cancel') || 'Cancel'}
              onPress={() => setShowEditForm(false)}
              variant="outline"
              size="sm"
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : (
        <>
          {review.comment && <Text style={[styles.comment, { color: colors.textSecondary }]}>{review.comment}</Text>}
        </>
      )}

      {review.tags && review.tags.length > 0 && (
        <View style={styles.tagRow}>
          {review.tags.map((tag, i) => (
            <Badge
              key={i}
              label={tag}
              backgroundColor={colors.borderLight}
              color={colors.textSecondary}
              size="sm"
              style={{ marginRight: 4, marginBottom: 4 }}
            />
          ))}
        </View>
      )}

      {/* Provider response */}
      {review.provider_response && (
        <View style={[styles.response, { backgroundColor: colors.borderLight }]}>
          <Text style={[styles.responseLabel, { color: colors.textSecondary }]}>{t('reviews.providerResponse') || 'Provider response:'}</Text>
          <Text style={[styles.responseText, { color: colors.text }]}>{review.provider_response}</Text>
        </View>
      )}

      {/* Provider can respond */}
      {isProviderOwner && !review.provider_response && !showResponseForm && (
        <TouchableOpacity style={styles.respondBtn} onPress={() => setShowResponseForm(true)}>
          <Ionicons name="chatbubble-outline" size={14} color={colors.primary} />
          <Text style={[styles.respondBtnText, { color: colors.primary }]}>{t('reviews.respondToReview') || 'Respond to review'}</Text>
        </TouchableOpacity>
      )}

      {showResponseForm && (
        <View style={styles.responseForm}>
          <TextInput
            style={[styles.editInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
            value={responseText}
            onChangeText={setResponseText}
            placeholder={t('reviews.responsePlaceholder') || 'Write your response...'}
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
          <View style={styles.editButtons}>
            <Button
              title={t('reviews.respond') || 'Respond'}
              onPress={handleProviderResponse}
              loading={responseLoading}
              size="sm"
              disabled={!responseText.trim()}
              style={{ flex: 1, marginRight: 8 }}
            />
            <Button
              title={t('common.cancel') || 'Cancel'}
              onPress={() => setShowResponseForm(false)}
              variant="outline"
              size="sm"
              style={{ flex: 1 }}
            />
          </View>
        </View>
      )}

      {/* Report Modal */}
      <Modal visible={showReportModal} transparent animationType="fade" onRequestClose={() => setShowReportModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t('reviews.report.title') || 'Report Review'}</Text>
            <Text style={[styles.modalLabel, { color: colors.text }]}>{t('reviews.report.reasonLabel') || 'Reason for report'}</Text>
            {REPORT_REASONS.map((reason) => (
              <TouchableOpacity
                key={reason}
                style={[styles.reasonOption, { borderBottomColor: colors.borderLight }, reportReason === reason && [styles.reasonOptionActive, { backgroundColor: colors.infoBg }]]}
                onPress={() => setReportReason(reason)}
              >
                <View style={[styles.radioCircle, { borderColor: colors.border }, reportReason === reason && { borderColor: colors.primary, backgroundColor: colors.primary }]} />
                <Text style={[styles.reasonText, { color: colors.text }, reportReason === reason && { fontWeight: '600', color: colors.primary }]}>
                  {t(`reviews.report.reasons.${reason === 'personal_info' ? 'personalInfo' : reason}`) || reason}
                </Text>
              </TouchableOpacity>
            ))}
            <TextInput
              style={[styles.editInput, { marginTop: 12, color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
              value={reportDescription}
              onChangeText={setReportDescription}
              placeholder={t('reviews.report.commentsPlaceholder') || 'Additional details (optional)...'}
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={2}
              textAlignVertical="top"
            />
            <View style={styles.editButtons}>
              <Button
                title={t('reviews.report.submit') || 'Submit Report'}
                onPress={handleReport}
                loading={reportLoading}
                size="sm"
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                title={t('reviews.report.cancel') || 'Cancel'}
                onPress={() => setShowReportModal(false)}
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerInfo: {
    flex: 1,
    marginLeft: 10,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
  },
  date: {
    fontSize: 12,
    marginTop: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '500',
  },
  comment: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  response: {
    marginTop: 8,
    borderRadius: borderRadius.md,
    padding: 10,
  },
  responseLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  responseText: {
    fontSize: 13,
    lineHeight: 18,
  },
  editForm: {
    marginVertical: 8,
  },
  editTimeHint: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  editInput: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: 10,
    fontSize: 14,
    minHeight: 60,
  },
  editButtons: {
    flexDirection: 'row',
    marginTop: 10,
  },
  respondBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 6,
  },
  respondBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },
  responseForm: {
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    borderRadius: borderRadius.xl,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  reasonOptionActive: {
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: borderRadius.md,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  reasonText: {
    fontSize: 14,
  },
});
