// Main Application Module

const app = {
    currentVideoPath: null,
    isAudioMode: false, // true when audio file is loaded, false for video
    subtitleSettings: {
        font: 'Arial',
        color: '#ffffff',
        size: 48,
        outline: 2,
        opacity: 70,
        yPosition: 80,
        showBilingual: false
    },

    init() {
        console.log('Initializing Sub Studio...');

        // Initialize modules
        VideoPlayer.init();
        SubtitleManager.renderSubtitleList();
        ROISelector.init(); // Initialize ROI Selector

        // Setup UI event listeners
        this.setupEventListeners();
        this.setupSubtitleStyling();
        this.setupTabs();

        console.log('Sub Studio initialized successfully');
    },

    setupEventListeners() {
        // Import buttons
        document.getElementById('import-video-btn').addEventListener('click', () => this.importVideo());
        document.getElementById('import-subtitle-btn').addEventListener('click', () => this.importSubtitle());

        // Processing buttons
        document.getElementById('ocr-btn').addEventListener('click', () => this.runOCR());
        document.getElementById('stt-btn').addEventListener('click', () => this.runSTT());
        document.getElementById('translate-btn').addEventListener('click', () => this.translate());

        // Export buttons
        document.getElementById('save-srt-btn').addEventListener('click', () => this.saveSRT());

        // TTS toggle
        document.getElementById('tts-toggle-btn').addEventListener('click', () => this.toggleTTS());

        // TTS settings
        document.getElementById('tts-settings-btn').addEventListener('click', () => this.openTTSSettings());
        document.getElementById('tts-test-btn').addEventListener('click', () => this.testTTSVoice());
        document.getElementById('tts-voice-select').addEventListener('change', (e) => this.changeTTSVoice(e.target.value));

        // Cancel process
        document.getElementById('cancel-process-btn').addEventListener('click', () => this.cancelProcess());

        // Setup progress listener
        IPC.onPythonProgress((data) => this.onPythonProgress(data));
    },

    setupSubtitleStyling() {
        // Font select
        document.getElementById('font-select').addEventListener('change', (e) => {
            this.subtitleSettings.font = e.target.value;
            this.updateSubtitlePreview();
        });

        // Color picker
        const colorPicker = document.getElementById('color-picker');
        const colorInput = document.getElementById('color-input');

        colorPicker.addEventListener('input', (e) => {
            this.subtitleSettings.color = e.target.value;
            colorInput.value = e.target.value.toUpperCase();
            this.updateSubtitlePreview();
        });

        colorInput.addEventListener('input', (e) => {
            const value = e.target.value;
            if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
                this.subtitleSettings.color = value;
                colorPicker.value = value;
                this.updateSubtitlePreview();
            }
        });

        // Size slider
        document.getElementById('size-slider').addEventListener('input', (e) => {
            this.subtitleSettings.size = parseInt(e.target.value);
            document.getElementById('size-value').textContent = e.target.value + 'px';
            this.updateSubtitlePreview();
        });

        // Outline slider
        document.getElementById('outline-slider').addEventListener('input', (e) => {
            this.subtitleSettings.outline = parseFloat(e.target.value);
            document.getElementById('outline-value').textContent = e.target.value + 'px';
            this.updateSubtitlePreview();
        });

        // Opacity slider
        document.getElementById('opacity-slider').addEventListener('input', (e) => {
            this.subtitleSettings.opacity = parseInt(e.target.value);
            document.getElementById('opacity-value').textContent = e.target.value + '%';
            this.updateSubtitlePreview();
        });

        // Position slider
        document.getElementById('position-slider').addEventListener('input', (e) => {
            this.subtitleSettings.yPosition = parseInt(e.target.value);
            document.getElementById('position-value').textContent = e.target.value + 'px';
            this.updateSubtitlePreview();
        });

        // Bilingual checkbox
        document.getElementById('bilingual-checkbox').addEventListener('change', (e) => {
            this.subtitleSettings.showBilingual = e.target.checked;
            this.updateSubtitlePreview();
        });
    },

    setupTabs() {
        const tabBtns = document.querySelectorAll('.tab-btn');

        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabName = btn.dataset.tab;

                // Update tab buttons
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Update tab content
                document.querySelectorAll('.tab-content').forEach(content => {
                    content.classList.remove('active');
                });

                // Map tab name to tab content ID
                const tabContentId = `${tabName}-tab`;
                const targetTab = document.getElementById(tabContentId);
                if (targetTab) {
                    targetTab.classList.add('active');
                }
            });
        });
    },

    updateSubtitlePreview() {
        // Update subtitle overlay styling in real-time
        VideoPlayer.updateSubtitleOverlay();
    },

    async importVideo() {
        const filePath = await IPC.openVideoDialog();

        if (filePath) {
            console.log('Loading media:', filePath);
            this.currentVideoPath = filePath;

            // Detect file type
            const ext = filePath.split('.').pop().toLowerCase();
            const audioExts = ['mp3', 'wav', 'm4a', 'flac', 'aac', 'ogg', 'wma'];
            this.isAudioMode = audioExts.includes(ext);

            if (this.isAudioMode) {
                // Audio mode - use video element for audio playback
                console.log('Audio file detected');

                // Load audio into video player (HTML5 video can play audio!)
                const success = await VideoPlayer.loadVideo(filePath);

                if (success) {
                    console.log('Audio loaded successfully');

                    // Keep video container visible (for controls + subtitle overlay)
                    document.getElementById('video-container').style.display = 'block';

                    // Hide OCR controls (not needed for audio)
                    document.getElementById('ocr-btn').style.display = 'none';
                    document.getElementById('roi-select-btn').style.display = 'none';
                    document.getElementById('roi-reset-btn').style.display = 'none';
                    document.getElementById('ocr-language').style.display = 'none';
                    document.getElementById('ocr-interval').style.display = 'none';

                    // Show audio info
                    const fileName = filePath.split('\\').pop();
                    alert(`Audio loaded: ${fileName}\n\n✓ Audio player ready\n✓ STT available\n\nSubtitles will sync with audio playback!`);

                    // Enable STT
                    document.getElementById('stt-btn').disabled = false;
                }
            } else {
                // Video mode - load video player
                const success = await VideoPlayer.loadVideo(filePath);

                if (success) {
                    console.log('Video loaded successfully');

                    // Show video and controls
                    document.getElementById('video-container').style.display = 'block';
                    document.getElementById('ocr-btn').style.display = 'inline-flex';
                    document.getElementById('roi-select-btn').style.display = 'inline-flex';
                    document.getElementById('roi-reset-btn').style.display = 'inline-flex';
                    document.getElementById('ocr-language').style.display = 'inline-block';
                    document.getElementById('ocr-interval').style.display = 'inline-block';

                    // Enable buttons based on subtitle state
                    document.getElementById('save-srt-btn').disabled = SubtitleManager.subtitles.length === 0;
                    document.getElementById('translate-btn').disabled = SubtitleManager.subtitles.length === 0;
                }
            }
        }
    },

    async importSubtitle() {
        const filePath = await IPC.openSubtitleDialog();

        if (filePath) {
            console.log('Loading subtitle:', filePath);
            const result = await IPC.readFile(filePath);

            if (result.success) {
                const subtitles = SubtitleManager.parseSRT(result.content);
                SubtitleManager.loadSubtitles(subtitles);
                console.log(`Loaded ${subtitles.length} subtitles`);

                // Enable export buttons
                document.getElementById('save-srt-btn').disabled = false;
                document.getElementById('translate-btn').disabled = false;
                document.getElementById('translation-settings-btn').disabled = false;

                alert(`✅ Đã load ${subtitles.length} phụ đề!`);
            } else {
                alert('Không thể đọc file phụ đề: ' + result.error);
            }
        }
    },

    async runOCR() {
        if (!this.currentVideoPath) {
            alert('Vui lòng tải video trước');
            return;
        }

        const language = document.getElementById('ocr-language').value;
        const interval = parseFloat(document.getElementById('ocr-interval').value) || 0.5;

        // Get ROI from selector
        const roi = window.ROISelector.getROI();

        console.log('Running OCR with language:', language, 'interval:', interval, 'ROI:', roi);

        // Clear existing subtitles
        SubtitleManager.clearSubtitles();

        this.showProgressModal('Đang quét phụ đề bằng OCR...');

        // Setup real-time subtitle listener
        const subtitleHandler = (subtitle) => {
            console.log('Subtitle detected:', subtitle);
            SubtitleManager.addSubtitle(subtitle);
        };
        window.electronAPI.onSubtitleDetected(subtitleHandler);

        try {
            const result = await IPC.runOCR(this.currentVideoPath, language, interval, roi);

            this.hideProgressModal();

            // Remove listener
            window.electronAPI.removeSubtitleDetectedListener();

            if (result.success && result.data.subtitles) {
                // Success - subtitles already loaded via streaming, just update final state
                console.log(`OCR completed: ${result.data.subtitles.length} subtitles extracted`);

                // Ensure we have all subtitles (in case streaming missed some)
                if (SubtitleManager.subtitles.length < result.data.subtitles.length) {
                    SubtitleManager.loadSubtitles(result.data.subtitles);
                }

                alert(`Thành công! Đã tạo ${SubtitleManager.subtitles.length} phụ đề.`);

                // Enable export buttons
                document.getElementById('save-srt-btn').disabled = false;
                document.getElementById('translate-btn').disabled = false;
            } else {
                // Check if it's a cancellation (no error message or generic failure)
                const isCancelled = !result.error ||
                    result.error.includes('killed') ||
                    result.error.includes('terminated');

                if (isCancelled) {
                    console.log('OCR cancelled by user');
                    // Don't show error for user cancellation
                } else {
                    // Log full error details
                    console.error('OCR failed. Result:', result);
                    const errorMsg = result.error || JSON.stringify(result.data || result) || 'OCR failed';
                    throw new Error(errorMsg);
                }
            }
        } catch (error) {
            this.hideProgressModal();

            // Remove listener on error
            window.electronAPI.removeSubtitleDetectedListener();

            console.error('OCR error:', error);
            console.error('Error details:', error.message, error);
            alert('Lỗi OCR: ' + error.message);
        }
    },

    async runSTT() {
        if (!this.currentVideoPath) {
            alert('Vui lòng tải file media (video/audio) trước');
            return;
        }

        const model = document.getElementById('stt-model').value;
        const language = document.getElementById('stt-language').value || 'vi';

        console.log('Running STT with model:', model, 'language:', language);

        const mediaType = this.isAudioMode ? 'audio' : 'video';
        this.showProgressModal(`Đang chuyển đổi ${mediaType} thành phụ đề...`);

        try {
            const result = await IPC.runSTT(this.currentVideoPath, model, language);

            this.hideProgressModal();

            if (result.success && result.data.subtitles) {
                SubtitleManager.loadSubtitles(result.data.subtitles);
                console.log(`STT completed: ${result.data.subtitles.length} subtitles generated`);
                alert(`Thành công! Đã tạo ${result.data.subtitles.length} phụ đề.`);

                // Enable export buttons
                document.getElementById('save-srt-btn').disabled = false;
                document.getElementById('translate-btn').disabled = false;
            } else {
                throw new Error(result.error || 'STT failed');
            }
        } catch (error) {
            this.hideProgressModal();
            console.error('STT error:', error);
            alert('Lỗi STT: ' + error.message);
        }
    },

    async translate() {
        // Translate directly using saved settings
        if (SubtitleManager.subtitles.length === 0) {
            alert('⚠️ Chưa có phụ đề! Vui lòng import subtitle trước.');
            return;
        }

        // Check if settings exist
        const savedSettings = TranslationManager.getSettings();
        if (!savedSettings || !savedSettings.apiKey) {
            alert('⚠️ Chưa cấu hình! Vui lòng click nút "⚙️ Translation Settings" để cấu hình trước.');
            // Open settings modal
            if (typeof TranslationManager !== 'undefined' && TranslationManager.showModal) {
                TranslationManager.showModal();
            }
            return;
        }

        // Start translation directly with saved settings
        console.log('Translating with saved settings:', savedSettings);
        if (typeof TranslationManager !== 'undefined' && TranslationManager.startTranslation) {
            await TranslationManager.startTranslation(
                savedSettings.apiKey,
                savedSettings.model,
                savedSettings.targetLang
            );
        }
    },

    async saveSRT() {
        if (SubtitleManager.subtitles.length === 0) {
            alert('Chưa có phụ đề để lưu');
            return;
        }

        const filePath = await IPC.saveSubtitleDialog();

        if (filePath) {
            const content = SubtitleManager.generateSRT(SubtitleManager.subtitles);
            const result = await IPC.writeFile(filePath, content);

            if (result.success) {
                console.log('SRT saved:', filePath);
                alert('Đã lưu file SRT thành công!');
            } else {
                alert('Không thể lưu file: ' + result.error);
            }
        }
    },

    showProgressModal(title) {
        const modal = document.getElementById('progress-modal');
        const titleEl = document.getElementById('progress-title');
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');

        titleEl.textContent = title;
        progressFill.style.width = '0%';
        progressText.textContent = '0%';
        modal.classList.add('active');
    },

    hideProgressModal() {
        const modal = document.getElementById('progress-modal');
        modal.classList.remove('active');
    },

    onPythonProgress(data) {
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');

        if (data.progress !== undefined) {
            const percent = Math.round(data.progress * 100);
            progressFill.style.width = percent + '%';
            progressText.textContent = `${percent}% ${data.message || ''}`;
        } else if (data.message) {
            progressText.textContent = data.message;
        }
    },

    async cancelProcess() {
        await IPC.killPythonProcess();
        this.hideProgressModal();
    },

    toggleTTS() {
        if (!window.ttsManager) {
            alert('TTS Manager chưa được khởi tạo');
            return;
        }

        const btn = document.getElementById('tts-toggle-btn');
        const enabled = !window.ttsManager.enabled;

        window.ttsManager.setEnabled(enabled);
        btn.classList.toggle('active', enabled);

        if (enabled) {
            this.showMessage('TTS đã bật - giọng đọc sẽ tự động theo subtitle');
        } else {
            this.showMessage('TTS đã tắt');
        }
    },

    showMessage(msg) {
        // Simple toast message
        const toast = document.createElement('div');
        toast.className = 'toast-message';
        toast.textContent = msg;
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #333;
            color: white;
            padding: 12px 20px;
            border-radius: 4px;
            z-index: 10000;
        `;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    },

    openTTSSettings() {
        const modal = document.getElementById('tts-settings-modal');
        const voiceSelect = document.getElementById('tts-voice-select');

        // Set current voice
        if (window.ttsManager) {
            voiceSelect.value = window.ttsManager.selectedVoice;
        }

        modal.style.display = 'flex';
    },

    changeTTSVoice(voice) {
        if (window.ttsManager) {
            window.ttsManager.setVoice(voice);
            this.showMessage(`Đã chọn giọng: ${voice.includes('HoaiMy') ? 'Hoài My (Nữ)' : 'Nam Minh (Nam)'}`);
        }
    },

    async testTTSVoice() {
        console.log('[TTS Test] Function called');

        if (!window.ttsManager) {
            console.error('[TTS Test] ttsManager not found!');
            alert('TTS Manager chưa được khởi tạo');
            return;
        }

        console.log('[TTS Test] ttsManager found:', window.ttsManager);

        const text = document.getElementById('tts-test-text').value.trim();
        console.log('[TTS Test] Text:', text);

        if (!text) {
            alert('Vui lòng nhập văn bản để test');
            return;
        }

        const btn = document.getElementById('tts-test-btn');
        btn.disabled = true;
        btn.textContent = 'Đang tạo giọng...';

        console.log('[TTS Test] Calling ttsManager.speak()...');

        try {
            await window.ttsManager.speak(text, null, true); // force = true for testing
            console.log('[TTS Test] Speak completed');
            this.showMessage('Đang phát giọng test...');
        } catch (error) {
            console.error('[TTS Test] Error:', error);
            alert('Lỗi TTS: ' + error.message);
        } finally {
            setTimeout(() => {
                btn.disabled = false;
                btn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" style="margin-right: 8px;">
                        <path d="M8 3a1 1 0 00-1-1H3a1 1 0 00-1 1v10a1 1 0 001 1h4a1 1 0 001-1V3z"/>
                        <path d="M11 5l3-3v12l-3-3V5z"/>
                    </svg>
                    Nghe thử
                `;
            }, 1000);
        }
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

// Export for global use
window.app = app;
