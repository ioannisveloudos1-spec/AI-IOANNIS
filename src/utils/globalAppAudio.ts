// Global App Audio Player Service
// Supports continuous background playback of the uploaded MP3 across all tabs
// with play, pause, progress tracking, and event listeners.

import {
  getLocalAudioBlob,
  checkServerAudioStatus,
  createAudioSourceUrl,
} from "./mobileAudioStorage";

export type AudioPlayState = "idle" | "playing" | "paused" | "ended";

type AudioListener = () => void;

class GlobalAppAudioManager {
  private audioElement: HTMLAudioElement | null = null;
  private currentUrl: string | null = null;
  private state: AudioPlayState = "idle";
  private currentTime: number = 0;
  private duration: number = 0;
  private listeners: Set<AudioListener> = new Set();
  private hasAudioLoaded: boolean = false;
  private volume: number = 1.0;
  private initCheckPromise: Promise<boolean> | null = null;
  private hasCheckedOnce: boolean = false;

  constructor() {
    this.initAudioCheck();
  }

  public async initAudioCheck(force = false): Promise<boolean> {
    if (!force && this.hasCheckedOnce) {
      return this.hasAudioLoaded;
    }
    if (!force && this.initCheckPromise) {
      return this.initCheckPromise;
    }
    this.initCheckPromise = (async () => {
      try {
        const local = await getLocalAudioBlob();
        if (local) {
          this.hasAudioLoaded = true;
          this.hasCheckedOnce = true;
          this.notifyListeners();
          return true;
        }
        const serverExists = await checkServerAudioStatus();
        if (serverExists) {
          this.hasAudioLoaded = true;
          this.hasCheckedOnce = true;
          this.notifyListeners();
          return true;
        }
      } catch (e) {
        console.warn("Global audio check error:", e);
      }
      this.hasAudioLoaded = false;
      this.hasCheckedOnce = true;
      this.notifyListeners();
      return false;
    })().finally(() => {
      this.initCheckPromise = null;
    });
    return this.initCheckPromise;
  }

  public subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        console.error("Audio listener error:", e);
      }
    });
  }

  public getState(): AudioPlayState {
    return this.state;
  }

  public isPlaying(): boolean {
    return this.state === "playing";
  }

  public hasAudio(): boolean {
    return this.hasAudioLoaded;
  }

  public getCurrentTime(): number {
    return this.currentTime;
  }

  public getDuration(): number {
    return this.duration;
  }

  public setHasAudio(hasAudio: boolean) {
    this.hasAudioLoaded = hasAudio;
    this.notifyListeners();
  }

  private async ensureAudioElement(): Promise<HTMLAudioElement> {
    if (!this.audioElement) {
      this.audioElement = new Audio();
      this.audioElement.volume = this.volume;

      this.audioElement.ontimeupdate = () => {
        if (this.audioElement) {
          this.currentTime = this.audioElement.currentTime || 0;
          this.duration = this.audioElement.duration || 0;
          this.notifyListeners();
        }
      };

      this.audioElement.onended = () => {
        this.state = "ended";
        this.currentTime = 0;
        this.notifyListeners();
      };

      this.audioElement.onpause = () => {
        if (this.state !== "ended") {
          this.state = "paused";
          this.notifyListeners();
        }
      };

      this.audioElement.onplay = () => {
        this.state = "playing";
        this.notifyListeners();
      };

      this.audioElement.onerror = (e) => {
        console.warn("Global audio element error:", e);
        this.state = "idle";
        this.notifyListeners();
      };
    }

    if (!this.currentUrl) {
      const url = await createAudioSourceUrl();
      this.currentUrl = url;
      this.audioElement.src = url;
    }

    return this.audioElement;
  }

  public async reloadSource() {
    if (this.currentUrl && this.currentUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(this.currentUrl);
      } catch {
        // ignore
      }
    }
    this.currentUrl = null;
    this.hasAudioLoaded = true;
    if (this.audioElement) {
      const url = await createAudioSourceUrl();
      this.currentUrl = url;
      this.audioElement.src = url;
    }
    this.notifyListeners();
  }

  public async play(): Promise<boolean> {
    try {
      const audio = await this.ensureAudioElement();
      await audio.play();
      this.state = "playing";
      this.notifyListeners();
      return true;
    } catch (err) {
      console.warn("Global audio play error:", err);
      return false;
    }
  }

  public pause() {
    if (this.audioElement) {
      this.audioElement.pause();
      this.state = "paused";
      this.notifyListeners();
    }
  }

  public togglePlayPause(): Promise<boolean> {
    if (this.isPlaying()) {
      this.pause();
      return Promise.resolve(false);
    } else {
      return this.play();
    }
  }

  public stop() {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
    }
    this.currentTime = 0;
    this.state = "idle";
    this.notifyListeners();
  }

  public seek(seconds: number) {
    if (this.audioElement && this.duration > 0) {
      const target = Math.max(0, Math.min(seconds, this.duration));
      this.audioElement.currentTime = target;
      this.currentTime = target;
      this.notifyListeners();
    }
  }
}

export const globalAppAudio = new GlobalAppAudioManager();
