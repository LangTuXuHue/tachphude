// Video Player Module

const VideoPlayer = {
    video: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,

    init() {
        this.video = document.getElementById('video-player');
        this.setupEventListeners();
    },

    setupEventListeners() {
        const playBtn = document.getElementById('play-btn');
        const timeline = document.getElementById('timeline');
        const volumeBtn = document.getElementById('volume-btn');
        const volumeSlider = document.getElementById('volume-slider');

        // Play/Pause
        playBtn.addEventListener('click', () => this.togglePlay());
        this.video.addEventListener('click', () => this.togglePlay());

        // Timeline
        timeline.addEventListener('input', (e) => {
            const time = (e.target.value / 100) * this.duration;
            this.seekTo(time);
        });

        // Volume
        volumeSlider.addEventListener('input', (e) => {
            this.setVolume(e.target.value / 100);
        });

        volumeBtn.addEventListener('click', () => this.toggleMute());

        // Video events
        this.video.addEventListener('loadedmetadata', () => this.onVideoLoaded());
        this.video.addEventListener('timeupdate', () => this.onTimeUpdate());
        this.video.addEventListener('ended', () => this.onVideoEnded());
        this.video.addEventListener('play', () => this.updatePlayButton(true));
        this.video.addEventListener('pause', () => this.updatePlayButton(false));

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
    },

    async loadVideo(filePath) {
        try {
            this.video.src = `file:///${filePath.replace(/\\/g, '/')}`;
            this.video.load();

            // Show video, hide placeholder
            document.getElementById('video-placeholder').classList.add('hidden');
            this.video.classList.add('active');

            // Enable controls
            this.enableControls(true);

            return true;
        } catch (error) {
            console.error('Error loading video:', error);
            alert('Không thể tải video: ' + error.message);
            return false;
        }
    },

    onVideoLoaded() {
        this.duration = this.video.duration;
        this.updateTimeDisplay();
    },

    togglePlay() {
        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    },

    play() {
        this.video.play();
        this.isPlaying = true;
    },

    pause() {
        this.video.pause();
        this.isPlaying = false;
    },

    seekTo(time) {
        this.video.currentTime = time;
        this.currentTime = time;
    },

    setVolume(volume) {
        this.video.volume = Math.max(0, Math.min(1, volume));
    },

    toggleMute() {
        this.video.muted = !this.video.muted;
    },

    onTimeUpdate() {
        this.currentTime = this.video.currentTime;
        this.updateProgress();
        this.updateTimeDisplay();
        this.updateSubtitleDisplay();
        // TTS timeline sync
        if (window.ttsManager && window.ttsManager.enabled) {
            this.checkAndSpeakSubtitle();
        }
        this.highlightCurrentSubtitle();
    },

    onVideoEnded() {
        this.isPlaying = false;
        this.updatePlayButton(false);
    },

    updatePlayButton(isPlaying) {
        const playIcon = document.querySelector('.play-icon');
        const pauseIcon = document.querySelector('.pause-icon');

        if (isPlaying) {
            playIcon.style.display = 'none';
            pauseIcon.style.display = 'block';
        } else {
            playIcon.style.display = 'block';
            pauseIcon.style.display = 'none';
        }
    },

    updateProgress() {
        const timeline = document.getElementById('timeline');
        const progress = document.getElementById('timeline-progress');
        const percent = (this.currentTime / this.duration) * 100;

        timeline.value = percent;
        progress.style.width = percent + '%';
    },

    updateTimeDisplay() {
        const display = document.getElementById('time-display');
        const current = this.formatTime(this.currentTime);
        const total = this.formatTime(this.duration);
        display.textContent = `${current} / ${total}`;
    },

    checkAndSpeakSubtitle() {
        const currentTime = this.video.currentTime;
        const subtitles = window.subtitleEditor ? window.subtitleEditor.subtitles : [];

        // Find current subtitle
        for (let i = 0; i < subtitles.length; i++) {
            const sub = subtitles[i];

            if (currentTime >= sub.startTime && currentTime <= sub.endTime) {
                // New subtitle - speak it
                if (i !== window.ttsManager.currentSubtitleIndex) {
                    window.ttsManager.currentSubtitleIndex = i;

                    // Speak translation (or original if no translation)
                    const textToSpeak = sub.translation || sub.text;
                    if (textToSpeak && textToSpeak.trim()) {
                        window.ttsManager.speak(textToSpeak, sub.id);
                    }
                }
                return;
            }
        }

        // No subtitle at current time - stop speaking
        if (window.ttsManager.currentSubtitleIndex !== -1) {
            window.ttsManager.currentSubtitleIndex = -1;
        }
    },

    updateSubtitleDisplay() {
        const overlay = document.getElementById('subtitle-overlay');
        const currentSub = window.SubtitleManager.getSubtitleAtTime(this.currentTime);

        if (currentSub) {
            const settings = window.app ? window.app.subtitleSettings : {};
            const bilingual = settings.showBilingual && currentSub.translation;

            if (bilingual) {
                overlay.innerHTML = `
          <span class="original">${this.escapeHtml(currentSub.text)}</span>
          <span class="translation">${this.escapeHtml(currentSub.translation)}</span>
        `;
                overlay.classList.add('bilingual');
            } else {
                overlay.textContent = currentSub.text;
                overlay.classList.remove('bilingual');
            }

            this.applySubtitleStyle(overlay, settings);
        } else {
            overlay.textContent = '';
        }
    },

    applySubtitleStyle(overlay, settings) {
        if (!settings) return;

        overlay.style.fontFamily = settings.font || 'Arial';
        overlay.style.color = settings.color || '#ffffff';
        overlay.style.fontSize = (settings.size || 48) + 'px';
        overlay.style.bottom = (settings.yPosition || 80) + 'px';

        const outlineWidth = settings.outline || 2;
        overlay.style.textShadow = `
      -${outlineWidth}px -${outlineWidth}px 0 #000,
      ${outlineWidth}px -${outlineWidth}px 0 #000,
      -${outlineWidth}px ${outlineWidth}px 0 #000,
      ${outlineWidth}px ${outlineWidth}px 0 #000
    `;

        const opacity = (settings.opacity || 70) / 100;
        overlay.style.backgroundColor = `rgba(0, 0, 0, ${opacity})`;
    },

    highlightCurrentSubtitle() {
        const currentSub = window.SubtitleManager.getSubtitleAtTime(this.currentTime);

        if (currentSub) {
            const index = window.SubtitleManager.subtitles.indexOf(currentSub);
            if (index !== -1 && index !== window.SubtitleManager.currentIndex) {
                window.SubtitleManager.selectSubtitle(index);
            }
        }
    },

    formatTime(seconds) {
        if (isNaN(seconds)) return '00:00';

        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    handleKeyboard(e) {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        switch (e.code) {
            case 'Space':
                e.preventDefault();
                this.togglePlay();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                this.seekTo(Math.max(0, this.currentTime - 5));
                break;
            case 'ArrowRight':
                e.preventDefault();
                this.seekTo(Math.min(this.duration, this.currentTime + 5));
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.setVolume(this.video.volume + 0.1);
                document.getElementById('volume-slider').value = this.video.volume * 100;
                break;
            case 'ArrowDown':
                e.preventDefault();
                this.setVolume(this.video.volume - 0.1);
                document.getElementById('volume-slider').value = this.video.volume * 100;
                break;
        }
    },

    enableControls(enabled) {
        document.getElementById('play-btn').disabled = !enabled;
        document.getElementById('timeline').disabled = !enabled;
        document.getElementById('ocr-btn').disabled = !enabled;
        document.getElementById('roi-select-btn').disabled = !enabled;
        document.getElementById('roi-reset-btn').disabled = !enabled;
        document.getElementById('stt-btn').disabled = !enabled;
        document.getElementById('stt-model').disabled = !enabled;
        document.getElementById('stt-language').disabled = !enabled;
        document.getElementById('ocr-language').disabled = !enabled;
        document.getElementById('ocr-interval').disabled = !enabled;

        // Update canvas when video loads
        if (enabled && window.ROISelector) {
            window.ROISelector.updateCanvas();
        }
    },

    getVideoPath() {
        const src = this.video.src;
        if (src.startsWith('file:///')) {
            return src.substring(8).replace(/\//g, '\\');
        }
        return src;
    }
};

// Export for global use
window.VideoPlayer = VideoPlayer;
