import React, { useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Text,
  ViewStyle,
} from 'react-native';

interface RecordButtonProps {
  isRecording: boolean;
  level?: number;
  disabled?: boolean;
  size?: number;
  onPress: () => void;
  style?: ViewStyle;
}

export function RecordButton({
  isRecording,
  level = 0,
  disabled = false,
  size = 80,
  onPress,
  style,
}: RecordButtonProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const levelAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation when recording
  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isRecording, pulseAnim]);

  // Animate level changes
  useEffect(() => {
    Animated.timing(levelAnim, {
      toValue: level,
      duration: 50,
      useNativeDriver: true,
    }).start();
  }, [level, levelAnim]);

  const buttonSize = {
    width: size,
    height: size,
    borderRadius: size / 2,
  };

  const innerSize = isRecording ? size * 0.35 : size * 0.85;
  const innerRadius = isRecording ? 8 : size / 2;

  // Scale ring based on audio level
  const ringScale = levelAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.5],
  });

  const ringOpacity = levelAnim.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0, 0.3, 0.6],
  });

  return (
    <View style={[styles.container, style]}>
      {/* Level indicator ring */}
      {isRecording && (
        <Animated.View
          style={[
            styles.levelRing,
            buttonSize,
            {
              transform: [{ scale: ringScale }],
              opacity: ringOpacity,
            },
          ]}
        />
      )}

      {/* Outer ring */}
      <Animated.View
        style={[
          styles.outerRing,
          buttonSize,
          {
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.button, buttonSize]}
          onPress={onPress}
          disabled={disabled}
          activeOpacity={0.7}
        >
          <Animated.View
            style={[
              styles.innerButton,
              {
                width: innerSize,
                height: innerSize,
                borderRadius: innerRadius,
                backgroundColor: isRecording ? '#ff4757' : '#ff6b6b',
              },
            ]}
          />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

interface RecordButtonWithLabelProps extends RecordButtonProps {
  label?: string;
  sublabel?: string;
}

export function RecordButtonWithLabel({
  label,
  sublabel,
  ...props
}: RecordButtonWithLabelProps) {
  return (
    <View style={styles.labelContainer}>
      <RecordButton {...props} />
      {label && (
        <Text style={styles.label}>{label}</Text>
      )}
      {sublabel && (
        <Text style={styles.sublabel}>{sublabel}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRing: {
    borderWidth: 4,
    borderColor: 'rgba(255, 107, 107, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerButton: {
    shadowColor: '#ff6b6b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  levelRing: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#ff6b6b',
  },
  labelContainer: {
    alignItems: 'center',
  },
  label: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  sublabel: {
    marginTop: 4,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.6)',
  },
});
