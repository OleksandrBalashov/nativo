import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation, languageNames } from '@/lib/i18n';
import { colors, borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import type { Language } from '@/lib/types';

const languages: Language[] = ['uk', 'ru', 'de', 'en', 'tr', 'pl', 'ar', 'ro'];

export function LanguageSwitcher() {
  const { colors: themeColors } = useTheme();
  const { t, language, setLanguage } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, { backgroundColor: themeColors.borderLight }]}
        onPress={() => setVisible(true)}
      >
        <Text style={[styles.langName, { color: themeColors.text }]}>{languageNames[language]}</Text>
        <Ionicons name="chevron-down" size={16} color={themeColors.textSecondary} />
      </TouchableOpacity>

      <Modal visible={visible} animationType="slide" transparent>
        <View style={styles.overlay}>
          <SafeAreaView style={[styles.modal, { backgroundColor: themeColors.surface }]}>
            <View style={[styles.header, { borderBottomColor: themeColors.border }]}>
              <Text style={[styles.title, { color: themeColors.text }]}>{t('profile.language') || 'Language'}</Text>
              <TouchableOpacity onPress={() => setVisible(false)}>
                <Ionicons name="close" size={24} color={themeColors.text} />
              </TouchableOpacity>
            </View>
            {languages.map((lang) => (
              <TouchableOpacity
                key={lang}
                style={[
                  styles.option,
                  { borderBottomColor: themeColors.borderLight },
                  lang === language && styles.optionActive,
                ]}
                onPress={() => {
                  setLanguage(lang);
                  setVisible(false);
                }}
              >
                <Text style={[styles.optionName, { color: themeColors.text }, lang === language && { fontWeight: '600', color: colors.primary }]}>
                  {languageNames[lang]}
                </Text>
                {lang === language && (
                  <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: borderRadius.lg,
  },
  langName: {
    fontSize: 14,
    fontWeight: '500',
    marginRight: 4,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionActive: {},
  optionName: {
    fontSize: 16,
    flex: 1,
  },
});
