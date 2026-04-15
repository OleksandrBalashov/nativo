import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert,
  TouchableOpacity, Image, ActivityIndicator,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { COUNTRY_VERIFICATION } from '@/lib/constants';
import { pickImage, uploadImage } from '@/lib/storage';
import { Button } from '@/components/ui/Button';

type VerificationState = 'none' | 'pending' | 'approved' | 'rejected';

const STEPS = [
  { key: 'gewerbe', icon: 'document-text-outline' as const },
  { key: 'id', icon: 'card-outline' as const },
  { key: 'review', icon: 'time-outline' as const },
  { key: 'verified', icon: 'checkmark-circle-outline' as const },
];

function getActiveStep(status: VerificationState, hasGewerbe: boolean, hasId: boolean): number {
  if (status === 'approved') return 4;
  if (status === 'pending') return 3;
  if (hasId) return 2;
  if (hasGewerbe) return 1;
  return 0;
}

export default function VerificationScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingGewerbe, setUploadingGewerbe] = useState(false);
  const [uploadingId, setUploadingId] = useState(false);
  const [error, setError] = useState('');

  const [providerId, setProviderId] = useState<string | null>(null);
  const [providerCountry, setProviderCountry] = useState('DE');
  const [status, setStatus] = useState<VerificationState>('none');
  const [gewerbeUrl, setGewerbeUrl] = useState('');
  const [idUrl, setIdUrl] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittedAt, setSubmittedAt] = useState('');

  useEffect(() => {
    loadVerificationStatus();
  }, []);

  async function loadVerificationStatus() {
    try {
      if (!user) return;

      const { data: provider } = await supabase
        .from('providers')
        .select('id, country, is_verified, verification_status, gewerbe_url, id_url, verification_submitted_at, verification_rejection_reason')
        .eq('user_id', user.id)
        .single();

      if (!provider) {
        Alert.alert(
          t('verification.noProfile') || 'No Provider Profile',
          t('verification.createFirst') || 'Please create a provider profile first',
          [{ text: 'OK', onPress: () => router.back() }]
        );
        return;
      }

      setProviderId(provider.id);
      setProviderCountry(provider.country || 'DE');
      setGewerbeUrl(provider.gewerbe_url || '');
      setIdUrl(provider.id_url || '');
      setSubmittedAt(provider.verification_submitted_at || '');
      setRejectionReason(provider.verification_rejection_reason || '');

      if (provider.is_verified) {
        setStatus('approved');
      } else if (provider.verification_status === 'pending') {
        setStatus('pending');
      } else if (provider.verification_status === 'rejected') {
        setStatus('rejected');
      } else {
        setStatus('none');
      }
    } catch (err) {
      console.error('Error loading verification:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handlePickGewerbe() {
    if (!user) return;
    setUploadingGewerbe(true);
    try {
      const uri = await pickImage({ allowsEditing: false });
      if (!uri) { setUploadingGewerbe(false); return; }

      const result = await uploadImage(uri, 'documents', user.id);
      if (result.error) {
        Alert.alert(t('common.error') || 'Error', result.error);
      } else if (result.url) {
        setGewerbeUrl(result.url);
      }
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message);
    } finally {
      setUploadingGewerbe(false);
    }
  }

  async function handlePickId() {
    if (!user) return;
    setUploadingId(true);
    try {
      const uri = await pickImage({ allowsEditing: false });
      if (!uri) { setUploadingId(false); return; }

      const result = await uploadImage(uri, 'documents', user.id);
      if (result.error) {
        Alert.alert(t('common.error') || 'Error', result.error);
      } else if (result.url) {
        setIdUrl(result.url);
      }
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message);
    } finally {
      setUploadingId(false);
    }
  }

  async function handleSubmit() {
    if (!user || !providerId) return;
    setError('');

    if (!idUrl) {
      setError(t('verification.idRequired') || 'Please upload your ID document');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase
        .from('providers')
        .update({
          gewerbe_url: gewerbeUrl || null,
          id_url: idUrl,
          verification_status: 'pending',
          verification_submitted_at: new Date().toISOString(),
          verification_rejection_reason: null,
        })
        .eq('id', providerId);

      if (updateError) throw updateError;

      setStatus('pending');
      setSubmittedAt(new Date().toISOString());

      Alert.alert(
        t('verification.submitted') || 'Submitted',
        t('verification.pendingText') || 'Your verification is under review. We will notify you once approved.',
      );
    } catch (err: any) {
      setError(err.message || t('verification.submitError') || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  }

  const countryVerif = COUNTRY_VERIFICATION[providerCountry];
  const gewerbeLabel = countryVerif?.label || t('verification.gewerbescheinLabel') || 'Business Registration';
  const activeStep = getActiveStep(status, !!gewerbeUrl, !!idUrl);

  const stepLabels = [
    gewerbeLabel,
    t('verification.uploadId') || 'Upload ID',
    t('verification.underReview') || 'Under Review',
    t('verification.verified') || 'Verified',
  ];

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('verification.title') || 'Verification', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('verification.title') || 'Verification', headerBackTitle: t('common.back') || 'Back' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Step Indicator */}
        <View style={[styles.stepsContainer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {STEPS.map((step, i) => {
            const isActive = i < activeStep;
            const isCurrent = i === activeStep;
            return (
              <View key={step.key} style={styles.stepItem}>
                <View style={[styles.stepCircle, isActive && styles.stepCircleActive, isCurrent && [styles.stepCircleCurrent, { backgroundColor: colors.surface, borderColor: colors.primary }], { backgroundColor: colors.borderLight }]}>
                  {isActive ? (
                    <Ionicons name="checkmark" size={18} color="#fff" />
                  ) : (
                    <Ionicons name={step.icon} size={18} color={isCurrent ? colors.primary : colors.textMuted} />
                  )}
                </View>
                <Text style={[styles.stepLabel, { color: colors.textMuted }, (isActive || isCurrent) && { color: colors.text, fontWeight: '600' }]} numberOfLines={2}>
                  {stepLabels[i]}
                </Text>
                {i < STEPS.length - 1 && (
                  <View style={[styles.stepLine, { backgroundColor: colors.borderLight }, isActive && styles.stepLineActive]} />
                )}
              </View>
            );
          })}
        </View>

        {/* Status Messages */}
        {status === 'approved' && (
          <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={styles.statusIconCircle}>
              <Ionicons name="checkmark-circle" size={48} color={colors.success} />
            </View>
            <Text style={[styles.statusTitle, { color: colors.text }]}>{t('verification.statusApproved') || 'Verified'}</Text>
            <Text style={[styles.statusText, { color: colors.textSecondary }]}>
              {t('verification.approvedText') || 'Your profile is verified. Clients can see your verification badge.'}
            </Text>
            <Button
              title={t('verification.toProfile') || 'Go to Profile'}
              onPress={() => router.back()}
              style={{ marginTop: 16 }}
            />
          </View>
        )}

        {status === 'pending' && (
          <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={[styles.statusIconCircle, { backgroundColor: colors.warningBg }]}>
              <Ionicons name="time" size={48} color={colors.warning} />
            </View>
            <Text style={[styles.statusTitle, { color: colors.text }]}>{t('verification.statusPending') || 'Under Review'}</Text>
            <Text style={[styles.statusText, { color: colors.textSecondary }]}>
              {t('verification.pendingText') || 'Your verification is under review. We will notify you once approved.'}
            </Text>
            {submittedAt ? (
              <Text style={[styles.submittedDate, { color: colors.textMuted }]}>
                {t('verification.submittedAt') || 'Submitted'}: {new Date(submittedAt).toLocaleDateString()}
              </Text>
            ) : null}
          </View>
        )}

        {status === 'rejected' && (
          <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={[styles.statusIconCircle, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="close-circle" size={48} color={colors.error} />
            </View>
            <Text style={[styles.statusTitle, { color: colors.text }]}>{t('verification.statusRejected') || 'Rejected'}</Text>
            {rejectionReason ? (
              <View style={[styles.rejectionBox, { backgroundColor: colors.errorBg }]}>
                <Text style={styles.rejectionLabel}>{t('verification.rejectionReason') || 'Reason'}:</Text>
                <Text style={styles.rejectionText}>{rejectionReason}</Text>
              </View>
            ) : null}
            <Text style={[styles.statusText, { color: colors.textSecondary }]}>
              {t('verification.resubmitText') || 'Please fix the issues and resubmit your documents.'}
            </Text>
          </View>
        )}

        {/* Upload Form */}
        {(status === 'none' || status === 'rejected') && (
          <>
            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.errorBg }]}>
                <Ionicons name="alert-circle" size={18} color={colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Info Box */}
            <View style={[styles.infoBox, { backgroundColor: colors.infoBg, borderColor: colors.primary + '20' }]}>
              <Ionicons name="information-circle" size={20} color={colors.primary} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[styles.infoTitle, { color: colors.primary }]}>{t('verification.whatNeeded') || 'What do you need?'}</Text>
                <Text style={[styles.infoText, { color: colors.textSecondary }]}>{'\u2022'} {gewerbeLabel} ({t('common.optional') || 'optional'})</Text>
                <Text style={[styles.infoText, { color: colors.textSecondary }]}>{'\u2022'} {t('verification.idDocumentInfo') || 'ID document or passport (required)'}</Text>
                <Text style={[styles.infoText, { color: colors.textSecondary }]}>{'\u2022'} {t('verification.documentsClarity') || 'Clear, readable photos'}</Text>
              </View>
            </View>

            {/* Country-specific info */}
            {countryVerif && (
              <Text style={[styles.countryHint, { color: colors.textMuted }]}>{countryVerif.description}</Text>
            )}

            {/* Gewerbeschein Upload */}
            <Text style={[styles.uploadLabel, { color: colors.text }]}>{gewerbeLabel} ({t('common.optional') || 'optional'})</Text>
            <TouchableOpacity
              style={[styles.uploadArea, { borderColor: colors.border }]}
              onPress={handlePickGewerbe}
              activeOpacity={0.7}
              disabled={uploadingGewerbe}
            >
              {uploadingGewerbe ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : gewerbeUrl ? (
                <View style={styles.uploadedContainer}>
                  <Image source={{ uri: gewerbeUrl }} style={styles.uploadedImage} />
                  <View style={styles.uploadedOverlay}>
                    <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                    <Text style={[styles.uploadedText, { color: colors.success }]}>{t('verification.uploaded') || 'Uploaded'}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.removeUpload}
                    onPress={() => setGewerbeUrl('')}
                  >
                    <Ionicons name="close-circle" size={24} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <Ionicons name="cloud-upload-outline" size={36} color={colors.textMuted} />
                  <Text style={[styles.uploadPlaceholderText, { color: colors.textMuted }]}>
                    {t('verification.tapToUpload') || 'Tap to upload'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* ID Document Upload */}
            <Text style={[styles.uploadLabel, { color: colors.text }]}>
              {t('verification.idDocumentLabel') || 'ID Document / Passport'} *
            </Text>
            <TouchableOpacity
              style={[styles.uploadArea, { borderColor: colors.border }]}
              onPress={handlePickId}
              activeOpacity={0.7}
              disabled={uploadingId}
            >
              {uploadingId ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : idUrl ? (
                <View style={styles.uploadedContainer}>
                  <Image source={{ uri: idUrl }} style={styles.uploadedImage} />
                  <View style={styles.uploadedOverlay}>
                    <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                    <Text style={[styles.uploadedText, { color: colors.success }]}>{t('verification.uploaded') || 'Uploaded'}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.removeUpload}
                    onPress={() => setIdUrl('')}
                  >
                    <Ionicons name="close-circle" size={24} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <Ionicons name="cloud-upload-outline" size={36} color={colors.textMuted} />
                  <Text style={[styles.uploadPlaceholderText, { color: colors.textMuted }]}>
                    {t('verification.tapToUpload') || 'Tap to upload'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Privacy Note */}
            <Text style={[styles.privacyNote, { color: colors.textMuted }]}>
              {t('verification.privacyNote') || 'Your documents are stored securely and only used for verification purposes.'}
            </Text>

            {/* Submit */}
            <Button
              title={t('verification.submit') || 'Submit for Review'}
              onPress={handleSubmit}
              loading={submitting}
              disabled={!idUrl}
              fullWidth
              size="lg"
              style={{ marginTop: 8 }}
            />
          </>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16 },
  stepsContainer: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    borderRadius: borderRadius.xl, padding: 16,
    marginBottom: 20, borderWidth: 1,
  },
  stepItem: { alignItems: 'center', flex: 1, position: 'relative' },
  stepCircle: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 6,
  },
  stepCircleActive: { backgroundColor: '#22c55e' },
  stepCircleCurrent: {
    borderWidth: 2,
  },
  stepLabel: {
    fontSize: 11, textAlign: 'center',
    paddingHorizontal: 2,
  },
  stepLine: {
    position: 'absolute', top: 20, left: '60%', right: '-40%',
    height: 2,
  },
  stepLineActive: { backgroundColor: '#22c55e' },
  statusCard: {
    borderRadius: borderRadius.xl, padding: 24,
    alignItems: 'center', marginBottom: 20,
    borderWidth: 1,
  },
  statusIconCircle: {
    width: 72, height: 72, borderRadius: 36,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  statusTitle: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  statusText: { fontSize: 15, textAlign: 'center', lineHeight: 22 },
  submittedDate: { fontSize: 13, marginTop: 8 },
  rejectionBox: {
    borderRadius: borderRadius.lg, padding: 12,
    marginBottom: 12, width: '100%',
  },
  rejectionLabel: { fontSize: 13, fontWeight: '600', color: '#ef4444', marginBottom: 4 },
  rejectionText: { fontSize: 14, color: '#ef4444' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: borderRadius.lg, marginBottom: 16,
  },
  errorText: { fontSize: 14, color: '#ef4444', marginLeft: 8, flex: 1 },
  infoBox: {
    flexDirection: 'row',
    borderRadius: borderRadius.lg, padding: 14, marginBottom: 20,
    borderWidth: 1,
  },
  infoTitle: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  infoText: { fontSize: 13, lineHeight: 20 },
  countryHint: { fontSize: 13, marginBottom: 16 },
  uploadLabel: {
    fontSize: 14, fontWeight: '600', marginBottom: 8,
  },
  uploadArea: {
    borderWidth: 2, borderStyle: 'dashed',
    borderRadius: borderRadius.xl, overflow: 'hidden', marginBottom: 20,
    minHeight: 140,
  },
  uploadPlaceholder: {
    alignItems: 'center', justifyContent: 'center', paddingVertical: 36,
  },
  uploadPlaceholderText: {
    fontSize: 14, marginTop: 8,
  },
  uploadedContainer: { position: 'relative' },
  uploadedImage: { width: '100%', height: 180, resizeMode: 'cover' },
  uploadedOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)', paddingVertical: 8, gap: 6,
  },
  uploadedText: { fontSize: 14, fontWeight: '600' },
  removeUpload: { position: 'absolute', top: 8, right: 8 },
  privacyNote: {
    fontSize: 12, textAlign: 'center',
    marginBottom: 8, lineHeight: 18,
  },
});
