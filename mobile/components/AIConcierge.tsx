import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, TextInput,
  FlatList, KeyboardAvoidingView, Platform, Animated,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme-context';
import { borderRadius } from '@/lib/theme';
import { useAIConcierge, type ConciergeMessage, type ChatAction } from '@/hooks/useAIConcierge';
import { supabase } from '@/lib/supabase';

// Provider card inside chat
function ProviderChatCard({ provider, onPress }: { provider: any; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[provStyles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text style={[provStyles.name, { color: colors.text }]} numberOfLines={1}>{provider.name}</Text>
      <Text style={[provStyles.title, { color: colors.textMuted }]} numberOfLines={1}>{provider.title}</Text>
      <View style={provStyles.meta}>
        <Ionicons name="star" size={11} color="#f59e0b" />
        <Text style={[provStyles.metaText, { color: colors.textMuted }]}>
          {provider.rating.toFixed(1)} ({provider.reviews_count})
        </Text>
        <Ionicons name="location-outline" size={11} color={colors.textMuted} />
        <Text style={[provStyles.metaText, { color: colors.textMuted }]}>{provider.city}</Text>
        {provider.price_from ? (
          <Text style={[provStyles.metaText, { color: colors.textMuted }]}>{provider.price_from}€+</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const provStyles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: borderRadius.lg,
    padding: 10,
    marginTop: 6,
  },
  name: { fontSize: 13, fontWeight: '700' },
  title: { fontSize: 12, marginTop: 1 },
  meta: { flexDirection: 'row', gap: 4, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' },
  metaText: { fontSize: 11 },
});

// Typing indicator
function TypingDots() {
  const { colors } = useTheme();
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: -4, duration: 200, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.delay(400),
        ])
      );
    const a1 = anim(dot1, 0);
    const a2 = anim(dot2, 150);
    const a3 = anim(dot3, 300);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, [dot1, dot2, dot3]);

  return (
    <View style={[dotStyles.bubble, { backgroundColor: colors.borderLight }]}>
      {[dot1, dot2, dot3].map((dot, i) => (
        <Animated.View
          key={i}
          style={[dotStyles.dot, { backgroundColor: colors.textMuted, transform: [{ translateY: dot }] }]}
        />
      ))}
    </View>
  );
}

const dotStyles = StyleSheet.create({
  bubble: { flexDirection: 'row', gap: 4, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, alignSelf: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3 },
});

// Main component
export function AIConcierge() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [enabled, setEnabled] = useState(true);
  const [visible, setVisible] = useState(false);
  const [input, setInput] = useState('');
  const { messages, loading, wizardStep, draft, sendMessage, handleAction, clearMessages } = useAIConcierge();
  const flatRef = useRef<FlatList>(null);

  // Check if concierge is enabled in platform settings
  useEffect(() => {
    supabase
      .from('settings')
      .select('value')
      .eq('key', 'conciergeEnabled')
      .single()
      .then(({ data }) => {
        if (data?.value === 'false') setEnabled(false);
      })
      .catch(() => {}); // default to enabled on error
  }, []);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages]);

  // Pre-fill input from draft for relevant wizard steps
  useEffect(() => {
    if (wizardStep === 'title') {
      setInput(draft?.title || '');
    } else if (wizardStep === 'city') {
      setInput(draft?.city || '');
    } else if (wizardStep === 'description') {
      setInput(draft?.description?.slice(0, 200) || '');
    } else {
      setInput('');
    }
  }, [wizardStep]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    sendMessage(text);
  };

  const onActionPress = (action: ChatAction) => {
    if (action.type === 'link' && action.payload?.url) {
      setVisible(false);
      router.push(`/(tabs)/requests/${action.payload.url}` as any);
      return;
    }
    handleAction(action);
  };

  const isInWizard = wizardStep !== 'idle' && wizardStep !== 'done';
  const inputDisabled = loading || wizardStep === 'confirm' || wizardStep === 'publishing';

  const getPlaceholder = (): string => {
    switch (wizardStep) {
      case 'title': return t('concierge.wizard.titlePlaceholder');
      case 'category': return t('concierge.wizard.categoryPlaceholder');
      case 'city': return t('concierge.wizard.cityPlaceholder');
      case 'budget': return t('concierge.wizard.budgetPlaceholder');
      case 'description': return t('concierge.wizard.descriptionPlaceholder');
      default: return t('concierge.placeholder');
    }
  };

  const renderMessage = ({ item: msg, index }: { item: ConciergeMessage; index: number }) => (
    <View style={msgStyles.messageGroup}>
      {/* Bubble */}
      <View style={msg.role === 'user' ? msgStyles.userRow : msgStyles.assistantRow}>
        <View style={[
          msgStyles.bubble,
          msg.role === 'user'
            ? [msgStyles.userBubble, { backgroundColor: colors.primary }]
            : [msgStyles.assistantBubble, { backgroundColor: colors.borderLight }],
        ]}>
          <Text style={[msgStyles.bubbleText, { color: msg.role === 'user' ? '#fff' : colors.text }]}>
            {msg.content}
          </Text>
        </View>
      </View>

      {/* Provider cards */}
      {msg.providers && msg.providers.length > 0 && (
        <View style={msgStyles.providersContainer}>
          {msg.providers.slice(0, 3).map(p => (
            <ProviderChatCard
              key={p.id}
              provider={p}
              onPress={() => { setVisible(false); router.push(`/(tabs)/providers/${p.id}` as any); }}
            />
          ))}
        </View>
      )}

      {/* Confirmation card */}
      {msg.requestFormStep === 'confirm' && msg.requestFormData && (
        <View style={[msgStyles.confirmCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[msgStyles.confirmTitle, { color: colors.text }]}>{msg.requestFormData.title}</Text>
          {msg.requestFormData.category_name && (
            <Text style={[msgStyles.confirmLine, { color: colors.textMuted }]}>
              {t('concierge.wizard.fieldCategory')}: {msg.requestFormData.category_name}
            </Text>
          )}
          <Text style={[msgStyles.confirmLine, { color: colors.textMuted }]}>
            {t('concierge.wizard.fieldCity')}: {msg.requestFormData.city}
          </Text>
          {(msg.requestFormData.budget_from || msg.requestFormData.budget_to) && (
            <Text style={[msgStyles.confirmLine, { color: colors.textMuted }]}>
              {t('concierge.wizard.fieldBudget')}: {msg.requestFormData.budget_from || 0}–{msg.requestFormData.budget_to}€
            </Text>
          )}
          {msg.requestFormData.description && (
            <Text style={[msgStyles.confirmDesc, { color: colors.textMuted }]} numberOfLines={3}>
              {msg.requestFormData.description}
            </Text>
          )}
        </View>
      )}

      {/* Action buttons */}
      {msg.actions && msg.actions.length > 0 && (
        <View style={msgStyles.actionsRow}>
          {msg.actions.map((action, j) => {
            const isPrimary = action.type === 'create_request' || (action.type === 'step_button' && action.payload?.step === 'done');
            const isDanger = action.type === 'step_button' && action.payload?.step === 'idle';
            return (
              <TouchableOpacity
                key={j}
                onPress={() => onActionPress(action)}
                disabled={loading}
                style={[
                  msgStyles.actionBtn,
                  { borderColor: colors.border },
                  isPrimary && { backgroundColor: colors.primary, borderColor: colors.primary },
                  isDanger && { borderColor: colors.textMuted },
                ]}
                activeOpacity={0.7}
              >
                {action.type === 'step_button' && action.payload?.step === 'done' && (
                  <Ionicons name="checkmark-circle" size={13} color="#fff" />
                )}
                <Text style={[
                  msgStyles.actionBtnText,
                  { color: isPrimary ? '#fff' : colors.text },
                ]}>
                  {action.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );

  if (!enabled) return null;

  return (
    <>
      {/* Floating button */}
      <TouchableOpacity
        style={[fabStyles.fab, { backgroundColor: colors.primary }]}
        onPress={() => setVisible(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="sparkles" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Chat modal */}
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setVisible(false)}
      >
        <KeyboardAvoidingView
          style={[styles.container, { backgroundColor: colors.background }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          {/* Header */}
          <View style={[styles.header, { backgroundColor: colors.primary }]}>
            <Ionicons name="sparkles" size={18} color="#fff" />
            <Text style={styles.headerTitle}>{t('concierge.title')}</Text>
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={() => setVisible(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Wizard step indicator */}
          {isInWizard && (
            <View style={[styles.wizardBar, { backgroundColor: colors.infoBg, borderBottomColor: colors.borderLight }]}>
              <Ionicons name="document-text-outline" size={14} color={colors.primary} />
              <Text style={[styles.wizardBarText, { color: colors.primary }]}>
                {t('concierge.createRequest')}
              </Text>
              <View style={{ flex: 1 }} />
              <TouchableOpacity onPress={() => onActionPress({ type: 'step_button', label: '', payload: { step: 'idle' } })}>
                <Text style={[styles.wizardCancel, { color: colors.textMuted }]}>{t('concierge.wizard.cancel')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Messages */}
          <FlatList
            ref={flatRef}
            data={messages}
            keyExtractor={(_, i) => String(i)}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="sparkles" size={36} color={colors.primary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('concierge.welcome')}</Text>
                <Text style={[styles.emptyHint, { color: colors.textMuted }]}>{t('concierge.hint')}</Text>
              </View>
            }
            ListFooterComponent={loading ? <TypingDots /> : null}
          />

          {/* Input */}
          <View style={[styles.inputRow, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text }]}
              value={input}
              onChangeText={setInput}
              placeholder={getPlaceholder()}
              placeholderTextColor={colors.textMuted}
              returnKeyType="send"
              onSubmitEditing={handleSubmit}
              editable={!inputDisabled}
              multiline={false}
            />
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={inputDisabled || !input.trim()}
              style={[styles.sendBtn, { backgroundColor: colors.primary }, (inputDisabled || !input.trim()) && styles.sendBtnDisabled]}
              activeOpacity={0.8}
            >
              <Ionicons name="send" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const fabStyles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 100,
    right: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
  },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 16 : 12,
    paddingBottom: 12,
    gap: 8,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  closeBtn: { padding: 4 },
  wizardBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wizardBarText: { fontSize: 13, fontWeight: '600' },
  wizardCancel: { fontSize: 12 },
  messageList: { padding: 14, gap: 6, flexGrow: 1 },
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  emptyHint: { fontSize: 14, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
});

const msgStyles = StyleSheet.create({
  messageGroup: { marginBottom: 8 },
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  assistantRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  userBubble: { borderBottomRightRadius: 4 },
  assistantBubble: { borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  providersContainer: { marginTop: 4 },
  confirmCard: {
    marginTop: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: borderRadius.lg,
    padding: 12,
  },
  confirmTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  confirmLine: { fontSize: 12, marginTop: 2 },
  confirmDesc: { fontSize: 12, marginTop: 4, lineHeight: 18 },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  actionBtnText: { fontSize: 13, fontWeight: '500' },
});
