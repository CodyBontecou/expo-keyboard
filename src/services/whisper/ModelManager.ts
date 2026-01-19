import {
  documentDirectory,
  getInfoAsync,
  makeDirectoryAsync,
  deleteAsync,
  createDownloadResumable,
} from 'expo-file-system/legacy';
import Constants from 'expo-constants';
import type { WhisperModel, WhisperModels, DownloadProgress, ModelState } from './types';

const MODEL_DIR = `${documentDirectory}whisper-models/`;

export class ModelManager {
  private downloadResumables: Map<string, ReturnType<typeof createDownloadResumable>> = new Map();

  getModels(): WhisperModels {
    return (Constants.expoConfig?.extra?.whisperModels as WhisperModels) || {};
  }

  getModelDir(): string {
    return MODEL_DIR;
  }

  getModelPath(modelId: string): string {
    return `${MODEL_DIR}${modelId}.bin`;
  }

  async ensureModelDirExists(): Promise<void> {
    const dirInfo = await getInfoAsync(MODEL_DIR);
    if (!dirInfo.exists) {
      await makeDirectoryAsync(MODEL_DIR, { intermediates: true });
    }
  }

  async getModelState(modelId: string): Promise<ModelState> {
    const modelPath = this.getModelPath(modelId);

    try {
      const info = await getInfoAsync(modelPath);

      if (info.exists && info.size && info.size > 0) {
        const models = this.getModels();
        const expectedSize = models[modelId]?.size || 0;

        // Check if file is complete (within 1% tolerance for compression variations)
        if (info.size >= expectedSize * 0.99) {
          return {
            status: 'downloaded',
            localPath: modelPath,
          };
        } else {
          // Partial download
          return {
            status: 'downloading',
            progress: info.size / expectedSize,
          };
        }
      }

      return { status: 'not_downloaded' };
    } catch (error) {
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async downloadModel(
    modelId: string,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<string> {
    const models = this.getModels();
    const model = models[modelId];

    if (!model) {
      throw new Error(`Unknown model: ${modelId}`);
    }

    await this.ensureModelDirExists();

    const targetPath = this.getModelPath(modelId);

    // Check if already downloaded
    const state = await this.getModelState(modelId);
    if (state.status === 'downloaded' && state.localPath) {
      return state.localPath;
    }

    // Cancel any existing download for this model
    await this.cancelDownload(modelId);

    const downloadResumable = createDownloadResumable(
      model.url,
      targetPath,
      {},
      (downloadProgress) => {
        const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
        onProgress?.({
          modelId,
          bytesWritten: downloadProgress.totalBytesWritten,
          totalBytes: downloadProgress.totalBytesExpectedToWrite,
          progress,
        });
      }
    );

    this.downloadResumables.set(modelId, downloadResumable);

    try {
      const result = await downloadResumable.downloadAsync();

      if (!result?.uri) {
        throw new Error('Download failed: no URI returned');
      }

      this.downloadResumables.delete(modelId);
      return result.uri;
    } catch (error) {
      this.downloadResumables.delete(modelId);

      // Clean up partial download on error
      try {
        await deleteAsync(targetPath, { idempotent: true });
      } catch {
        // Ignore cleanup errors
      }

      throw error;
    }
  }

  async cancelDownload(modelId: string): Promise<void> {
    const resumable = this.downloadResumables.get(modelId);
    if (resumable) {
      try {
        await resumable.pauseAsync();
      } catch {
        // Ignore pause errors
      }
      this.downloadResumables.delete(modelId);
    }
  }

  async deleteModel(modelId: string): Promise<void> {
    // Cancel any ongoing download first
    await this.cancelDownload(modelId);

    const modelPath = this.getModelPath(modelId);
    await deleteAsync(modelPath, { idempotent: true });
  }

  async getDownloadedModels(): Promise<string[]> {
    const models = this.getModels();
    const downloadedModels: string[] = [];

    for (const modelId of Object.keys(models)) {
      const state = await this.getModelState(modelId);
      if (state.status === 'downloaded') {
        downloadedModels.push(modelId);
      }
    }

    return downloadedModels;
  }

  async getTotalStorageUsed(): Promise<number> {
    const models = this.getModels();
    let totalSize = 0;

    for (const modelId of Object.keys(models)) {
      const modelPath = this.getModelPath(modelId);
      try {
        const info = await getInfoAsync(modelPath);
        if (info.exists && info.size) {
          totalSize += info.size;
        }
      } catch {
        // Ignore errors
      }
    }

    return totalSize;
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  }
}

export const modelManager = new ModelManager();
