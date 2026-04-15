import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, borderRadius, spacing } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';

interface RatingBreakdownProps {
  averageRating: number;
  totalReviews: number;
  distribution: { [key: number]: number }; // e.g. { 5: 45, 4: 20, 3: 10, 2: 3, 1: 2 }
}

const BAR_COLORS: { [key: number]: string } = {
  5: colors.success,
  4: colors.success,
  3: colors.warning,
  2: colors.error,
  1: colors.error,
};

function StarRow({ stars }: { stars: number }) {
  const fullStars = Math.floor(stars);
  const hasHalf = stars % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);

  return (
    <View style={starStyles.row}>
      {Array.from({ length: fullStars }).map((_, i) => (
        <Ionicons key={`full-${i}`} name="star" size={16} color={colors.accent} />
      ))}
      {hasHalf && <Ionicons name="star-half" size={16} color={colors.accent} />}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <Ionicons key={`empty-${i}`} name="star-outline" size={16} color={colors.accent} />
      ))}
    </View>
  );
}

const starStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
});

function DistributionBar({
  starCount,
  count,
  total,
  index,
  barBg,
  labelColor,
  percentageColor,
}: {
  starCount: number;
  count: number;
  total: number;
  index: number;
  barBg: string;
  labelColor: string;
  percentageColor: string;
}) {
  const percentage = total > 0 ? (count / total) * 100 : 0;
  const animatedWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedWidth, {
      toValue: percentage,
      duration: 600,
      delay: index * 80,
      useNativeDriver: false,
    }).start();
  }, [percentage, index]);

  const widthInterpolated = animatedWidth.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={barStyles.row}>
      <Text style={[barStyles.label, { color: labelColor }]}>{starCount} <Ionicons name="star" size={11} color={colors.accent} /></Text>
      <View style={[barStyles.barBackground, { backgroundColor: barBg }]}>
        <Animated.View
          style={[
            barStyles.barFill,
            {
              width: widthInterpolated,
              backgroundColor: BAR_COLORS[starCount],
            },
          ]}
        />
      </View>
      <Text style={[barStyles.percentage, { color: percentageColor }]}>
        {total > 0 ? `${Math.round(percentage)}%` : '0%'}
      </Text>
    </View>
  );
}

const barStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    width: 36,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
    marginRight: 8,
  },
  barBackground: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  percentage: {
    width: 38,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    marginLeft: 8,
  },
});

export function RatingBreakdown({ averageRating, totalReviews, distribution }: RatingBreakdownProps) {
  const { colors: themeColors } = useTheme();

  if (totalReviews === 0) {
    return null;
  }

  return (
    <View style={[styles.container, { backgroundColor: themeColors.surface, borderColor: themeColors.borderLight }]}>
      {/* Left side: overall rating */}
      <View style={[styles.overallSection, { borderRightColor: themeColors.borderLight }]}>
        <Text style={[styles.averageNumber, { color: themeColors.text }]}>{averageRating.toFixed(1)}</Text>
        <StarRow stars={averageRating} />
        <Text style={[styles.totalReviews, { color: themeColors.textMuted }]}>
          {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
        </Text>
      </View>

      {/* Right side: distribution bars */}
      <View style={styles.distributionSection}>
        {[5, 4, 3, 2, 1].map((starCount, index) => (
          <DistributionBar
            key={starCount}
            starCount={starCount}
            count={distribution[starCount] || 0}
            total={totalReviews}
            index={index}
            barBg={themeColors.borderLight}
            labelColor={themeColors.textSecondary}
            percentageColor={themeColors.textMuted}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: borderRadius.xl,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
  },
  overallSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: spacing.base,
    borderRightWidth: 1,
    minWidth: 100,
  },
  averageNumber: {
    fontSize: 42,
    fontWeight: '800',
    lineHeight: 48,
  },
  totalReviews: {
    fontSize: 12,
    marginTop: 4,
  },
  distributionSection: {
    flex: 1,
    paddingLeft: spacing.base,
    justifyContent: 'center',
  },
});
