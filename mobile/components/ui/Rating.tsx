import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

interface RatingDisplayProps {
  rating: number;
  count?: number;
  size?: number;
  showCount?: boolean;
}

export function RatingDisplay({ rating, count, size = 16, showCount = true }: RatingDisplayProps) {
  const { colors: themeColors } = useTheme();
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);

  return (
    <View style={styles.container}>
      {Array.from({ length: fullStars }).map((_, i) => (
        <Ionicons key={`full-${i}`} name="star" size={size} color={colors.accent} />
      ))}
      {hasHalf && <Ionicons name="star-half" size={size} color={colors.accent} />}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <Ionicons key={`empty-${i}`} name="star-outline" size={size} color={colors.accent} />
      ))}
      <Text style={[styles.ratingText, { fontSize: size - 2, color: themeColors.text }]}>{rating.toFixed(1)}</Text>
      {showCount && count !== undefined && (
        <Text style={[styles.countText, { fontSize: size - 3, color: themeColors.textSecondary }]}>({count})</Text>
      )}
    </View>
  );
}

interface RatingPickerProps {
  value: number;
  onChange: (rating: number) => void;
  size?: number;
}

export function RatingPicker({ value, onChange, size = 32 }: RatingPickerProps) {
  return (
    <View style={styles.pickerContainer}>
      {[1, 2, 3, 4, 5].map((star) => (
        <TouchableOpacity key={star} onPress={() => onChange(star)} activeOpacity={0.7}>
          <Ionicons
            name={star <= value ? 'star' : 'star-outline'}
            size={size}
            color={colors.accent}
            style={{ marginHorizontal: 4 }}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontWeight: '700',
    marginLeft: 6,
  },
  countText: {
    marginLeft: 2,
  },
  pickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
