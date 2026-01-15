// Translation Manager Module - Modal Version

const TranslationManager = {
    apiKey: null,
    model: 'gemini-2.5-flash',
    targetLang: 'vi',

    init() {
        console.log('Initializing Translation Manager...');

        // Load saved API key from localStorage
        this.loadApiKey();

        // Setup event listeners
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Settings button - show modal
        const settingsBtn = document.getElementById('translation-settings-btn');
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => {
                this.showModal();
            });
        }

        // Close button
        const closeBtn = document.getElementById('close-translation-modal');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.hideModal();
            });
        }

        // API key input
        document.getElementById('gemini-api-key').addEventListener('input', (e) => {
            this.apiKey = e.target.value;
        });

        // Model selector
        document.getElementById('gemini-model').addEventListener('change', (e) => {
            this.model = e.target.value;
        });

        // Target language
        document.getElementById('target-language').addEventListener('change', (e) => {
            this.targetLang = e.target.value;
        });

        // Start translation button
        document.getElementById('start-translation-btn').addEventListener('click', () => {
            this.startTranslation();
        });

        // Cancel button
        document.getElementById('cancel-translation-btn').addEventListener('click', () => {
            this.hideModal();
        });

        // Click outside modal to close
        const modal = document.getElementById('translation-modal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target.id === 'translation-modal') {
                    this.hideModal();
                }
            });
        }
    },

    loadApiKey() {
        // Load all saved settings
        const settings = this.getSettings();
        if (settings) {
            this.apiKey = settings.apiKey;
            this.model = settings.model;
            this.targetLang = settings.targetLang;

            // Update UI
            const apiKeyInput = document.getElementById('gemini-api-key');
            const modelSelect = document.getElementById('gemini-model');
            const langSelect = document.getElementById('target-language');

            if (apiKeyInput) apiKeyInput.value = settings.apiKey || '';
            if (modelSelect) modelSelect.value = settings.model || 'gemini-2.5-flash';
            if (langSelect) langSelect.value = settings.targetLang || 'vi';
        }
    },

    getSettings() {
        // Get settings from localStorage
        const saved = localStorage.getItem('translation_settings');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                return null;
            }
        }
        return null;
    },

    saveSettings() {
        // Save all settings
        const settings = {
            apiKey: this.apiKey,
            model: this.model,
            targetLang: this.targetLang
        };
        localStorage.setItem('translation_settings', JSON.stringify(settings));
        console.log('Translation settings saved:', settings);
    },

    saveApiKey() {
        // Deprecated - use saveSettings instead
        this.saveSettings();
    },

    showModal() {
        const modal = document.getElementById('translation-modal');
        if (modal) {
            modal.classList.add('active');
        }
    },

    hideModal() {
        const modal = document.getElementById('translation-modal');
        if (modal) {
            modal.classList.remove('active');
        }
    },

    async startTranslation(apiKey, model, targetLang) {
        // Support both modal and direct call
        const useApiKey = apiKey || this.apiKey;
        const useModel = model || this.model;
        const useTargetLang = targetLang || this.targetLang;

        // Validate API key
        if (!useApiKey || useApiKey.trim() === '') {
            alert('⚠️ Vui lòng nhập Gemini API Key!');
            return;
        }

        // Save settings if called from modal
        if (!apiKey) {
            this.saveSettings();
        }

        // Get subtitles
        const subtitles = SubtitleManager.subtitles;
        if (subtitles.length === 0) {
            alert('⚠️ Chưa có subtitle để dịch!');
            return;
        }

        console.log(`Starting translation: ${subtitles.length} subtitles, model: ${useModel}, lang: ${useTargetLang}`);

        // Hide modal if open
        this.hideModal();

        // Show progress modal
        app.showProgressModal('Đang dịch subtitle...');

        try {
            // Get character context if available
            let characterContext = '';
            if (typeof CharacterManager !== 'undefined' && CharacterManager.hasCharacterData && CharacterManager.hasCharacterData()) {
                characterContext = CharacterManager.getTranslationContext();
                console.log('Using character context for translation:', characterContext.length, 'chars');
            }

            // Get genre style if available (NEW)
            let genreStyle = null;
            if (typeof CharacterManager !== 'undefined' && CharacterManager.genreInfo) {
                genreStyle = CharacterManager.genreInfo;
                console.log('Using genre style for translation:', genreStyle.genre?.primary || 'none');
            }

            // Call translation service via IPC
            const result = await window.electronAPI.translateSubtitles(
                subtitles,
                useApiKey,
                useModel,
                useTargetLang,
                characterContext,  // Pass character context
                genreStyle         // Pass genre style
            );

            app.hideProgressModal();

            if (result && result.success && result.subtitles) {
                // Update subtitles with translations
                SubtitleManager.loadSubtitles(result.subtitles);
                console.log(`Translation completed: ${result.subtitles.length} subtitles`);
                alert(`✅ Thành công! Đã dịch ${result.subtitles.length} phụ đề.`);
            } else {
                throw new Error(result?.error || 'Translation failed');
            }
        } catch (error) {
            app.hideProgressModal();
            console.error('Translation error:', error);
            alert('❌ Lỗi dịch: ' + error.message);
        }
    }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    TranslationManager.init();
});
