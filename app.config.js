const APP_GROUP_IDENTIFIER = 'group.com.codybontecou.voicekeyboard.shared';

export default {
  expo: {
    name: 'Voice Keyboard',
    slug: 'voice-keyboard',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    scheme: 'voicekeyboard',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#1a1a2e',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.codybontecou.voicekeyboard',
      infoPlist: {
        NSMicrophoneUsageDescription:
          'Voice Keyboard needs microphone access to transcribe your speech to text using on-device AI.',
        NSSpeechRecognitionUsageDescription:
          'Voice Keyboard uses speech recognition to convert your voice to text.',
        UIBackgroundModes: ['audio'],
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#1a1a2e',
      },
      package: 'com.codybontecou.voicekeyboard',
      permissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MICROPHONE',
      ],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      [
        'expo-router',
        {
          root: './src/app',
        },
      ],
      [
        'expo-av',
        {
          microphonePermission:
            'Voice Keyboard needs microphone access to transcribe your speech to text.',
        },
      ],
      './plugins/withAppGroups.js',
      [
        './plugins/withKeyboardExtension.js',
        {
          extensionName: 'VoiceKeyboardExtension',
          appGroupId: APP_GROUP_IDENTIFIER,
        },
      ],
    ],
    extra: {
      eas: {
        projectId: '2ffd7881-810c-4e9d-9e22-81aa90eb5b8c',
      },
      appGroupIdentifier: APP_GROUP_IDENTIFIER,
      whisperModels: {
        'tiny-q5_1': {
          name: 'Tiny (Quantized)',
          description: 'Fastest, smallest. Good for quick notes.',
          size: 31_000_000,
          url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en-q5_1.bin',
        },
        tiny: {
          name: 'Tiny',
          description: 'Fast with slightly better accuracy.',
          size: 75_000_000,
          url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin',
        },
        base: {
          name: 'Base',
          description: 'Better accuracy, moderate speed.',
          size: 142_000_000,
          url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin',
        },
        'small-q5_1': {
          name: 'Small (Quantized)',
          description: 'Good balance of speed and accuracy.',
          size: 190_000_000,
          url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en-q5_1.bin',
        },
      },
    },
    experiments: {
      typedRoutes: true,
    },
  },
};
