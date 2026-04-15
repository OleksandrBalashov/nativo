import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { useTranslation } from '@/lib/i18n';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://nativo.de';

interface AutoTranslateProps {
  text: string;
  targetLanguage?: string;
  /** Pre-translated text keyed by language code. When available, avoids an API round-trip. */
  preTranslated?: Record<string, string>;
}

export function AutoTranslate({ text, targetLanguage, preTranslated }: AutoTranslateProps) {
  const { colors: themeColors } = useTheme();
  const { t, language } = useTranslation();

  const target = targetLanguage || language;
  const cached = preTranslated?.[target] || null;

  const [translated, setTranslated] = useState<string | null>(cached);
  const [loading, setLoading] = useState(false);
  // Show translation immediately if we have a pre-translated version
  const [showOriginal, setShowOriginal] = useState(!cached);
  const [error, setError] = useState(false);

  async function handleTranslate() {
    if (translated) {
      setShowOriginal(!showOriginal);
      return;
    }

    setLoading(true);
    setError(false);
    try {
      const response = await fetch(`${API_URL}/api/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, targetLang: target }),
      });
      if (!response.ok) throw new Error('Translation failed');
      const data = await response.json();
      setTranslated(data.translatedText || data.translation || text);
      setShowOriginal(false);
    } catch {
      setError(true);
    }
    setLoading(false);
  }

  if (!text) return null;

  return (
    <View>
      <Text style={[styles.text, { color: themeColors.textSecondary }]}>{showOriginal || !translated ? text : translated}</Text>
      <TouchableOpacity style={styles.translateBtn} onPress={handleTranslate} disabled={loading}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <>
            <Ionicons name="language-outline" size={14} color={colors.primary} />
            <Text style={styles.translateText}>
              {error
                ? (t('providers.profile.translationError') || 'Translation failed')
                : translated
                  ? (showOriginal
                    ? (t('providers.profile.retranslate') || 'Show translation')
                    : (t('providers.profile.showOriginal') || 'Show original'))
                  : (t('providers.profile.translate') || 'Translate')}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 15,
    lineHeight: 22,
  },
  translateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    paddingVertical: 4,
  },
  translateText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '500',
  },
});
