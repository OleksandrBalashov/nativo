import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
  ActionSheetIOS, Image,
} from 'react-native';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { formatRelativeTime, formatTime } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { pickImage, takePhoto, uploadImage } from '@/lib/storage';
import type { Message, User, Conversation } from '@/lib/types';

// Resolves a Supabase Storage URL to a signed URL (works for both public & private buckets)
function ChatImage({ url }: { url: string }) {
  const [imageUri, setImageUri] = useState<string | null>(null);

  useEffect(() => {
    // Extract bucket + path from Supabase Storage URL
    // Handles: /storage/v1/object/public/{bucket}/{path}
    //      and: /storage/v1/object/{bucket}/{path}
    const match = url.match(/\/storage\/v1\/object\/(?:public\/)?([^/?#]+)\/(.+)/);
    if (!match) {
      setImageUri(url);
      return;
    }
    const [, bucket, path] = match;
    supabase.storage
      .from(bucket)
      .createSignedUrl(path, 3600)
      .then(({ data }) => setImageUri(data?.signedUrl ?? url));
  }, [url]);

  if (!imageUri) return <View style={chatImageStyles.placeholder} />;

  return (
    <Image
      source={{ uri: imageUri }}
      style={chatImageStyles.image}
      resizeMode="cover"
    />
  );
}

const chatImageStyles = StyleSheet.create({
  placeholder: { width: 220, height: 220 },
  image: { width: 220, height: 220, borderRadius: 12, marginBottom: 4 },
});

export default function ChatScreen() {
  const { colors } = useTheme();
  const { id: conversationId } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const [messages, setMessages] = useState<(Message & { senderUser?: User })[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [otherUser, setOtherUser] = useState<User | null>(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  const fetchMessages = useCallback(async () => {
    if (!user) return;

    const { data: conv } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .single();

    if (conv) {
      setConversation(conv);
      const otherId = conv.participant_1 === user.id ? conv.participant_2 : conv.participant_1;
      const { data: otherData } = await supabase
        .from('users')
        .select('*')
        .eq('id', otherId)
        .single();
      if (otherData) setOtherUser(otherData);
    }

    const { data: msgs } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (msgs) setMessages(msgs);
    setLoading(false);

    // Mark as read
    if (conv && user) {
      const updateField = conv.participant_1 === user.id ? 'unread_count_1' : 'unread_count_2';
      await supabase
        .from('conversations')
        .update({ [updateField]: 0 })
        .eq('id', conversationId);

      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversationId)
        .neq('sender_id', user.id)
        .eq('is_read', false);
    }
  }, [conversationId, user]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  // Auto-scroll to the last message whenever the list grows
  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: messages.length > 1 });
    }, 100);
    return () => clearTimeout(timer);
  }, [messages.length]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newMsg = payload.new as Message;
            setMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
            if (user && newMsg.sender_id !== user.id) {
              supabase.from('messages').update({ is_read: true }).eq('id', newMsg.id);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Message;
            setMessages((prev) => prev.map((m) => m.id === updated.id ? updated : m));
          } else if (payload.eventType === 'DELETE') {
            const deleted = payload.old as { id: string };
            setMessages((prev) => prev.filter((m) => m.id !== deleted.id));
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [conversationId, user]);

  async function sendMessage() {
    if (!text.trim() || !user || !conversation) return;
    setSending(true);
    const content = text.trim();
    setText('');

    // If editing an existing message
    if (editingMessage) {
      await supabase.from('messages').update({ content }).eq('id', editingMessage.id);
      setEditingMessage(null);
      setSending(false);
      return;
    }

    const otherUnreadField = conversation.participant_1 === user.id
      ? 'unread_count_2'
      : 'unread_count_1';

    const { data: newMsg } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content,
      ...(replyToMessage ? { reply_to_id: replyToMessage.id } : {}),
    }).select().single();

    // Immediately add to state — don't wait for realtime
    if (newMsg) {
      setMessages((prev) => prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]);
    }

    setReplyToMessage(null);

    await supabase
      .from('conversations')
      .update({
        last_message: content,
        last_message_at: new Date().toISOString(),
        [otherUnreadField]: (conversation[otherUnreadField as keyof Conversation] as number || 0) + 1,
      })
      .eq('id', conversationId);

    setSending(false);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
  }

  function sendImage() {
    Alert.alert(
      t('photoRequest.chooseSource') || 'Choose Photo Source',
      '',
      [
        {
          text: t('photoRequest.takePhoto') || 'Take Photo',
          onPress: () => uploadImageFromSource('camera'),
        },
        {
          text: t('photoRequest.chooseFromGallery') || 'Choose from Gallery',
          onPress: () => uploadImageFromSource('gallery'),
        },
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
      ]
    );
  }

  async function uploadImageFromSource(source: 'camera' | 'gallery') {
    if (!user || !conversation) return;
    const uri = source === 'camera' ? await takePhoto() : await pickImage();
    if (!uri) return;

    setSending(true);
    try {
      const result = await uploadImage(uri, 'messages', user.id);
      if (result.error || !result.url) {
        Alert.alert(
          t('common.error') || 'Error',
          result.error || t('messages.photoUploadError') || 'Failed to upload photo. Please try again.'
        );
        setSending(false);
        return;
      }

      const { data: newMsg, error: insertError } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: '📷',
        images: [result.url],
      }).select().single();

      if (insertError) {
        Alert.alert(t('common.error') || 'Error', insertError.message);
        setSending(false);
        return;
      }

      // Immediately add to state — don't wait for realtime
      if (newMsg) {
        setMessages((prev) => prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
      }

      const otherUnreadField = conversation.participant_1 === user.id
        ? 'unread_count_2'
        : 'unread_count_1';

      await supabase
        .from('conversations')
        .update({
          last_message: '📷',
          last_message_at: new Date().toISOString(),
          [otherUnreadField]: (conversation[otherUnreadField as keyof Conversation] as number || 0) + 1,
        })
        .eq('id', conversationId);
    } catch (err: any) {
      Alert.alert(t('common.error') || 'Error', err.message || 'Unknown error');
    }
    setSending(false);
  }

  function handleMessageLongPress(msg: Message) {
    const isOwn = msg.sender_id === user?.id;
    const hasImage = msg.images && msg.images.length > 0;

    const replyLabel = t('messages.replyToMessage') || 'Reply';
    const editLabel = t('messages.editMessage') || 'Edit';
    const deleteLabel = t('messages.deleteMessage') || 'Delete';
    const cancelLabel = t('common.cancel') || 'Cancel';

    if (Platform.OS === 'ios') {
      const options: string[] = [replyLabel];
      if (isOwn && !hasImage) options.push(editLabel);
      if (isOwn) options.push(deleteLabel);
      options.push(cancelLabel);

      const destructiveIndex = isOwn ? options.indexOf(deleteLabel) : -1;
      const cancelIndex = options.length - 1;

      ActionSheetIOS.showActionSheetWithOptions(
        { options, destructiveButtonIndex: destructiveIndex, cancelButtonIndex: cancelIndex },
        (idx) => {
          if (options[idx] === replyLabel) startReply(msg);
          else if (options[idx] === editLabel) startEdit(msg);
          else if (options[idx] === deleteLabel) confirmDelete(msg);
        }
      );
    } else {
      const buttons: any[] = [
        { text: replyLabel, onPress: () => startReply(msg) },
      ];
      if (isOwn && !hasImage) {
        buttons.push({ text: editLabel, onPress: () => startEdit(msg) });
      }
      if (isOwn) {
        buttons.push({ text: deleteLabel, style: 'destructive', onPress: () => confirmDelete(msg) });
      }
      buttons.push({ text: cancelLabel, style: 'cancel' });
      Alert.alert('', '', buttons);
    }
  }

  function startReply(msg: Message) {
    setEditingMessage(null);
    setReplyToMessage(msg);
    inputRef.current?.focus();
  }

  function cancelReply() {
    setReplyToMessage(null);
  }

  function startEdit(msg: Message) {
    setEditingMessage(msg);
    setText(msg.content);
    inputRef.current?.focus();
  }

  function cancelEdit() {
    setEditingMessage(null);
    setText('');
  }

  function confirmDelete(msg: Message) {
    const title = t('messages.deleteMessageTitle');
    const body = t('messages.deleteMessageConfirm');
    Alert.alert(
      title.includes('.') ? 'Delete message' : title,
      body.includes('.') ? 'This message will be deleted for everyone.' : body,
      [
        { text: t('common.no') || 'No', style: 'cancel' },
        {
          text: t('common.yes') || 'Yes',
          style: 'destructive',
          onPress: async () => {
            // Optimistic removal from UI
            setMessages((prev) => prev.filter((m) => m.id !== msg.id));
            const { error } = await supabase.from('messages').delete().eq('id', msg.id);
            if (error) {
              // Restore on failure
              fetchMessages();
              Alert.alert(t('common.error') || 'Error', error.message);
            }
          },
        },
      ]
    );
  }

  if (loading) return <LoadingScreen />;

  const otherName = otherUser?.full_name || 'User';

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          title: otherName,
          headerBackTitle: t('common.back') || 'Back',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}>
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
          ),
        }}
      />

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messageList}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const isOwn = item.sender_id === user?.id;
          return (
            <TouchableOpacity
              activeOpacity={0.7}
              onLongPress={() => handleMessageLongPress(item)}
              delayLongPress={400}
            >
              <View style={[
                styles.bubble,
                isOwn ? styles.bubbleOwn : [styles.bubbleOther, { backgroundColor: colors.surface, borderColor: colors.borderLight }],
              ]}>
                {(item as any).reply_to_id && (() => {
                  const replyMsg = messages.find((m) => m.id === (item as any).reply_to_id);
                  if (!replyMsg) return null;
                  return (
                    <View style={[styles.replyQuote, isOwn ? styles.replyQuoteOwn : [styles.replyQuoteOther, { borderLeftColor: colors.primary }]]}>
                      <Text style={[styles.replyQuoteText, isOwn && styles.replyQuoteTextOwn, !isOwn && { color: colors.textMuted }]} numberOfLines={1}>
                        {replyMsg.content?.slice(0, 60)}
                      </Text>
                    </View>
                  );
                })()}
                {item.images && item.images.length > 0 && (
                  <ChatImage url={item.images[0]} />
                )}
                {!(item.images && item.images.length > 0) && (
                  <Text style={[styles.bubbleText, isOwn ? styles.bubbleTextOwn : [styles.bubbleTextOther, { color: colors.text }]]}>
                    {item.content}
                  </Text>
                )}
                <View style={styles.bubbleMeta}>
                  <Text style={[styles.bubbleTime, isOwn ? styles.bubbleTimeOwn : { color: colors.textMuted }]}>
                    {formatTime(item.created_at)}
                  </Text>
                  {isOwn && (
                    <Ionicons
                      name={item.is_read ? 'checkmark-done' : 'checkmark'}
                      size={14}
                      color={isOwn ? 'rgba(255,255,255,0.7)' : colors.textMuted}
                      style={{ marginLeft: 4 }}
                    />
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {replyToMessage && (
          <View style={[styles.editBanner, { backgroundColor: colors.infoBg }]}>
            <Ionicons name="arrow-undo" size={16} color={colors.primary} />
            <Text style={[styles.editBannerText, { color: colors.primary }]} numberOfLines={1}>
              {t('messages.replyTo') || 'Reply to:'} {replyToMessage.content?.slice(0, 50)}
            </Text>
            <TouchableOpacity onPress={cancelReply}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}
        {editingMessage && (
          <View style={[styles.editBanner, { backgroundColor: colors.infoBg }]}>
            <Ionicons name="pencil" size={16} color={colors.primary} />
            <Text style={[styles.editBannerText, { color: colors.primary }]} numberOfLines={1}>
              {t('messages.editing') || 'Editing message'}
            </Text>
            <TouchableOpacity onPress={cancelEdit}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}
        <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
          <TouchableOpacity onPress={sendImage} style={styles.attachBtn} disabled={sending || !!editingMessage}>
            {sending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="camera-outline" size={24} color={editingMessage ? colors.textMuted : colors.textSecondary} />
            )}
          </TouchableOpacity>
          <TextInput
            ref={inputRef}
            style={[styles.input, { color: colors.text, backgroundColor: colors.borderLight }]}
            value={text}
            onChangeText={setText}
            placeholder={t('messages.placeholder') || 'Type a message...'}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={2000}
          />
          <TouchableOpacity
            onPress={sendMessage}
            disabled={!text.trim() || sending}
            style={[styles.sendBtn, { backgroundColor: colors.borderLight }, text.trim() ? styles.sendBtnActive : undefined]}
          >
            <Ionicons name={editingMessage ? 'checkmark' : 'send'} size={20} color={text.trim() ? '#fff' : colors.textMuted} />
          </TouchableOpacity>
        </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  messageList: { padding: 16, paddingBottom: 8 },
  bubble: {
    maxWidth: '78%',
    padding: 10,
    borderRadius: borderRadius.lg,
    marginBottom: 6,
  },
  bubbleOwn: {
    backgroundColor: '#3B82F6',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
  },
  bubbleTextOwn: { color: '#fff' },
  bubbleTextOther: {},
  bubbleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  bubbleTime: {
    fontSize: 11,
  },
  bubbleTimeOwn: {
    color: 'rgba(255,255,255,0.65)',
  },
  messageImage: {
    width: 220,
    height: 220,
    borderRadius: borderRadius.md,
    marginBottom: 4,
  },
  editBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  editBannerText: {
    flex: 1,
    fontSize: 13,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 8,
    paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    borderTopWidth: 1,
  },
  attachBtn: {
    padding: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    maxHeight: 100,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: borderRadius.xl,
    marginHorizontal: 8,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnActive: {
    backgroundColor: '#3B82F6',
  },
  replyQuote: {
    borderLeftWidth: 3,
    paddingLeft: 8,
    marginBottom: 6,
    paddingVertical: 2,
  },
  replyQuoteOwn: {
    borderLeftColor: 'rgba(255,255,255,0.5)',
  },
  replyQuoteOther: {},
  replyQuoteText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  replyQuoteTextOwn: {
    color: 'rgba(255,255,255,0.7)',
  },
});
