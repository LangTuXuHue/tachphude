/**
 * TTS Manager - Handles Text-to-Speech with timeline sync
 */
class TTSManager {
    constructor() {
        this.enabled = false;
        this.currentAudio = null;
        this.currentSubtitleIndex = -1;
        this.selectedVoice = 'vi-VN-HoaiMyNeural'; // Default: Vietnamese female
        this.audioCache = new Map(); // Cache generated audio
        this.isSpeaking = false;
    }

    /**
     * Enable/disable TTS
     */
    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            this.stop();
        }
    }

    /**
     * Set voice
     */
    setVoice(voice) {
        this.selectedVoice = voice;
        this.clearCache(); // Clear cache when voice changes
    }

    /**
     * Speak text using edge-tts
     */
    async speak(text, subtitleId = null, force = false) {
        console.log('[TTS Manager] speak() called, enabled:', this.enabled, 'force:', force, 'text:', text);

        if (!text) return;
        if (!force && !this.enabled) return;

        // Stop current speech
        this.stop();

        try {
            // Check cache first
            const cacheKey = `${this.selectedVoice}_${text}`;
            let audioFile;

            if (this.audioCache.has(cacheKey)) {
                audioFile = this.audioCache.get(cacheKey);
            } else {
                // Generate new audio
                const timestamp = Date.now();
                const outputFile = `tts_${timestamp}.mp3`;

                const result = await window.electronAPI.runPythonScript('tts_service.py', [
                    text,
                    this.selectedVoice,
                    outputFile
                ]);

                if (!result.success) {
                    console.error('TTS failed:', result.error);
                    return;
                }

                audioFile = result.audioFile;

                // Cache it (limit cache size to 50 items)
                if (this.audioCache.size > 50) {
                    const firstKey = this.audioCache.keys().next().value;
                    this.audioCache.delete(firstKey);
                }
                this.audioCache.set(cacheKey, audioFile);
            }

            // Play audio
            this.currentAudio = new Audio(`file://${audioFile}`);
            this.isSpeaking = true;

            this.currentAudio.onended = () => {
                this.isSpeaking = false;
            };

            this.currentAudio.onerror = (e) => {
                console.error('Audio playback error:', e);
                this.isSpeaking = false;
            };

            await this.currentAudio.play();

        } catch (error) {
            console.error('TTS speak error:', error);
            this.isSpeaking = false;
        }
    }

    /**
     * Stop current speech
     */
    stop() {
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
            this.currentAudio = null;
        }
        this.isSpeaking = false;
    }

    /**
     * Pause current speech
     */
    pause() {
        if (this.currentAudio && !this.currentAudio.paused) {
            this.currentAudio.pause();
        }
    }

    /**
     * Resume paused speech
     */
    resume() {
        if (this.currentAudio && this.currentAudio.paused) {
            this.currentAudio.play();
        }
    }

    /**
     * Clear audio cache
     */
    clearCache() {
        this.audioCache.clear();
    }

    /**
     * Get available voices
     */
    getVoices() {
        return [
            { id: 'vi-VN-HoaiMyNeural', name: 'Hoài My (Nữ)', gender: 'Female' },
            { id: 'vi-VN-NamMinhNeural', name: 'Nam Minh (Nam)', gender: 'Male' }
        ];
    }
}

// Export singleton instance
window.ttsManager = new TTSManager();
