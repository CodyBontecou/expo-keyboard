import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  modelManager,
  type WhisperModel,
  type ModelState,
  type DownloadProgress,
} from '../services/whisper';

const SELECTED_MODEL_KEY = 'selectedModel';

interface ModelInfo extends WhisperModel {
  id: string;
  state: ModelState;
  downloadProgress?: number;
}

export default function ModelsScreen() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [downloadingModels, setDownloadingModels] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadModels();
    loadSelectedModel();
  }, []);

  const loadModels = async () => {
    const modelConfigs = modelManager.getModels();
    const modelList: ModelInfo[] = [];

    for (const [id, config] of Object.entries(modelConfigs)) {
      const state = await modelManager.getModelState(id);
      modelList.push({
        id,
        ...config,
        state,
      });
    }

    setModels(modelList);
  };

  const loadSelectedModel = async () => {
    const model = await AsyncStorage.getItem(SELECTED_MODEL_KEY);
    setSelectedModel(model);
  };

  const handleDownload = async (modelId: string) => {
    if (downloadingModels.has(modelId)) return;

    setDownloadingModels((prev) => new Set(prev).add(modelId));

    // Update state to downloading
    setModels((prev) =>
      prev.map((m) =>
        m.id === modelId
          ? { ...m, state: { status: 'downloading', progress: 0 }, downloadProgress: 0 }
          : m
      )
    );

    try {
      await modelManager.downloadModel(modelId, (progress: DownloadProgress) => {
        setModels((prev) =>
          prev.map((m) =>
            m.id === modelId
              ? {
                  ...m,
                  state: { status: 'downloading', progress: progress.progress },
                  downloadProgress: progress.progress,
                }
              : m
          )
        );
      });

      // Update state to downloaded
      setModels((prev) =>
        prev.map((m) =>
          m.id === modelId
            ? {
                ...m,
                state: { status: 'downloaded', localPath: modelManager.getModelPath(modelId) },
                downloadProgress: undefined,
              }
            : m
        )
      );

      // If no model is selected, select this one
      if (!selectedModel) {
        await selectModel(modelId);
      }
    } catch (error) {
      console.error('Download error:', error);

      setModels((prev) =>
        prev.map((m) =>
          m.id === modelId
            ? {
                ...m,
                state: {
                  status: 'error',
                  error: error instanceof Error ? error.message : 'Download failed',
                },
                downloadProgress: undefined,
              }
            : m
        )
      );

      Alert.alert('Download Failed', 'Please check your internet connection and try again.');
    } finally {
      setDownloadingModels((prev) => {
        const next = new Set(prev);
        next.delete(modelId);
        return next;
      });
    }
  };

  const handleDelete = (modelId: string) => {
    const model = models.find((m) => m.id === modelId);
    if (!model) return;

    Alert.alert(
      'Delete Model',
      `Are you sure you want to delete ${model.name}? You can download it again later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await modelManager.deleteModel(modelId);

            // If this was the selected model, clear selection
            if (selectedModel === modelId) {
              await AsyncStorage.removeItem(SELECTED_MODEL_KEY);
              setSelectedModel(null);
            }

            // Reload models
            loadModels();
          },
        },
      ]
    );
  };

  const selectModel = async (modelId: string) => {
    await AsyncStorage.setItem(SELECTED_MODEL_KEY, modelId);
    setSelectedModel(modelId);
  };

  const formatSize = (bytes: number): string => {
    return modelManager.formatBytes(bytes);
  };

  const renderModelCard = (model: ModelInfo) => {
    const isDownloaded = model.state.status === 'downloaded';
    const isDownloading = model.state.status === 'downloading';
    const isSelected = selectedModel === model.id;

    return (
      <View
        key={model.id}
        style={[styles.modelCard, isSelected && styles.modelCardSelected]}
      >
        <View style={styles.modelHeader}>
          <View style={styles.modelInfo}>
            <Text style={styles.modelName}>{model.name}</Text>
            <Text style={styles.modelSize}>{formatSize(model.size)}</Text>
          </View>
          {isSelected && (
            <View style={styles.selectedBadge}>
              <Text style={styles.selectedBadgeText}>Active</Text>
            </View>
          )}
        </View>

        <Text style={styles.modelDescription}>{model.description}</Text>

        {/* Progress bar for downloading */}
        {isDownloading && model.downloadProgress !== undefined && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${model.downloadProgress * 100}%` },
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {Math.round(model.downloadProgress * 100)}%
            </Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.modelActions}>
          {isDownloaded ? (
            <>
              {!isSelected && (
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => selectModel(model.id)}
                >
                  <Text style={styles.actionButtonText}>Use Model</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => handleDelete(model.id)}
              >
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </>
          ) : isDownloading ? (
            <View style={styles.downloadingContainer}>
              <ActivityIndicator size="small" color="#ff6b6b" />
              <Text style={styles.downloadingText}>Downloading...</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.actionButton, styles.downloadButton]}
              onPress={() => handleDownload(model.id)}
            >
              <Text style={styles.downloadButtonText}>Download</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>On-Device AI Models</Text>
          <Text style={styles.infoText}>
            All speech recognition happens locally on your device.
            Larger models are more accurate but slower and use more storage.
          </Text>
        </View>

        {/* Models List */}
        <View style={styles.modelsList}>
          {models.map(renderModelCard)}
        </View>

        {/* Tips */}
        <View style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>Tips</Text>
          <Text style={styles.tipsText}>
            • Start with "Tiny (Quantized)" for fastest performance{'\n'}
            • Use "Base" for better accuracy with longer recordings{'\n'}
            • Models are English-optimized (.en versions)
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  infoCard: {
    backgroundColor: 'rgba(74, 144, 217, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(74, 144, 217, 0.2)',
  },
  infoTitle: {
    color: '#4a90d9',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  infoText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    lineHeight: 20,
  },
  modelsList: {
    gap: 12,
  },
  modelCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  modelCardSelected: {
    borderColor: '#ff6b6b',
  },
  modelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  modelInfo: {
    flex: 1,
  },
  modelName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  modelSize: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
    marginTop: 2,
  },
  selectedBadge: {
    backgroundColor: 'rgba(255, 107, 107, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  selectedBadgeText: {
    color: '#ff6b6b',
    fontSize: 12,
    fontWeight: '600',
  },
  modelDescription: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 2,
    overflow: 'hidden',
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#ff6b6b',
    borderRadius: 2,
  },
  progressText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    width: 40,
    textAlign: 'right',
  },
  modelActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  downloadButton: {
    backgroundColor: '#ff6b6b',
    flex: 1,
    alignItems: 'center',
  },
  downloadButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  deleteButtonText: {
    color: '#ff6b6b',
    fontSize: 14,
    fontWeight: '500',
  },
  downloadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  downloadingText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
  },
  tipsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
  },
  tipsTitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  tipsText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 13,
    lineHeight: 22,
  },
});
