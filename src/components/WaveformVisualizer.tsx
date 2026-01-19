import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, ViewStyle } from 'react-native';

interface WaveformVisualizerProps {
  level: number;
  isActive: boolean;
  barCount?: number;
  barWidth?: number;
  barSpacing?: number;
  height?: number;
  color?: string;
  style?: ViewStyle;
}

export function WaveformVisualizer({
  level,
  isActive,
  barCount = 5,
  barWidth = 4,
  barSpacing = 4,
  height = 40,
  color = '#ff6b6b',
  style,
}: WaveformVisualizerProps) {
  const barAnims = useRef(
    Array.from({ length: barCount }, () => new Animated.Value(0.2))
  ).current;

  useEffect(() => {
    if (isActive) {
      // Animate bars based on level with some randomization for visual interest
      barAnims.forEach((anim, index) => {
        const delay = index * 30;
        const variance = Math.random() * 0.3;
        const targetValue = Math.min(1, Math.max(0.15, level + variance - 0.15));

        Animated.timing(anim, {
          toValue: targetValue,
          duration: 80,
          delay,
          useNativeDriver: true,
        }).start();
      });
    } else {
      // Reset to minimal height when not active
      barAnims.forEach((anim) => {
        Animated.timing(anim, {
          toValue: 0.15,
          duration: 300,
          useNativeDriver: true,
        }).start();
      });
    }
  }, [level, isActive, barAnims]);

  const totalWidth = barCount * barWidth + (barCount - 1) * barSpacing;

  return (
    <View style={[styles.container, { width: totalWidth, height }, style]}>
      {barAnims.map((anim, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            {
              width: barWidth,
              backgroundColor: color,
              transform: [
                {
                  scaleY: anim,
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

interface CircularWaveformProps {
  level: number;
  isActive: boolean;
  size?: number;
  color?: string;
  style?: ViewStyle;
}

export function CircularWaveform({
  level,
  isActive,
  size = 120,
  color = '#ff6b6b',
  style,
}: CircularWaveformProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isActive) {
      // Scale based on audio level
      const targetScale = 1 + level * 0.5;

      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: targetScale,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: Math.min(0.6, level),
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [level, isActive, scaleAnim, opacityAnim]);

  return (
    <View style={[styles.circularContainer, { width: size, height: size }, style]}>
      {/* Outer glow */}
      <Animated.View
        style={[
          styles.circularGlow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: color,
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      />
      {/* Inner ring */}
      <View
        style={[
          styles.circularInner,
          {
            width: size * 0.7,
            height: size * 0.7,
            borderRadius: size * 0.35,
            borderColor: isActive ? color : 'rgba(255, 255, 255, 0.2)',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    height: '100%',
    borderRadius: 2,
    marginHorizontal: 2,
  },
  circularContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularGlow: {
    position: 'absolute',
    borderWidth: 3,
  },
  circularInner: {
    borderWidth: 2,
  },
});
