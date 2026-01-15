// Subtitle Parser Module - handles SRT parsing and management

const SubtitleManager = {
    subtitles: [],
    currentIndex: -1,

    // Parse SRT content into subtitle array
    parseSRT(srtContent) {
        const subtitles = [];
        const blocks = srtContent.trim().split(/\n\s*\n/);

        console.log(`Parsing SRT: Found ${blocks.length} blocks`);

        blocks.forEach((block, idx) => {
            const lines = block.split('\n').filter(line => line.trim());

            // Debug log first few blocks
            if (idx < 3) {
                console.log(`Block ${idx + 1} has ${lines.length} lines:`, lines);
            }

            // Skip completely empty blocks
            if (lines.length === 0) {
                return;
            }

            // Minimum: index + timecode (text might be empty string which is valid)
            if (lines.length < 2) {
                return;
            }

            const index = parseInt(lines[0]);
            if (isNaN(index)) {
                console.warn(`Block ${idx + 1}: Invalid index "${lines[0]}"`);
                return;
            }

            // Support both comma (,) and dot (.) as millisecond separator
            const timeMatch = lines[1].match(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/);

            if (timeMatch) {
                const startTime = this.srtTimeToSeconds(timeMatch[1]);
                const endTime = this.srtTimeToSeconds(timeMatch[2]);
                // Text is lines 2+, or empty if no line 3
                const text = lines.length >= 3 ? lines.slice(2).join('\n') : '';

                // Only skip if it's truly empty (no text at all)
                if (!text.trim() && lines.length < 3) {
                    console.warn(`Block ${idx + 1}: Empty subtitle at ${this.secondsToSRTTime(startTime)}, skipping`);
                    return;
                }

                subtitles.push({
                    index,
                    startTime,
                    endTime,
                    text: text || '', // Empty text is OK, might be intentional
                    translation: ''
                });
            } else {
                console.warn(`Block ${idx + 1}: No time match in line: "${lines[1]}"`);
            }
        });

        console.log(`Parsed ${subtitles.length} subtitles from ${blocks.length} blocks`);
        return subtitles;
    },

    // Convert SRT time format to seconds
    srtTimeToSeconds(srtTime) {
        // Replace dot with comma for consistency
        const normalized = srtTime.replace('.', ',');
        const [hours, minutes, secondsAndMs] = normalized.split(':');
        const [seconds, milliseconds] = secondsAndMs.split(',');
        return (
            parseInt(hours) * 3600 +
            parseInt(minutes) * 60 +
            parseInt(seconds) +
            parseInt(milliseconds) / 1000
        );
    },
    // Convert seconds to SRT time format
    secondsToSRTTime(seconds) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 1000);

        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
    },

    // Generate SRT content from subtitles array
    generateSRT(subtitles) {
        return subtitles.map((sub, idx) => {
            const index = idx + 1;
            const startTime = this.secondsToSRTTime(sub.startTime);
            const endTime = this.secondsToSRTTime(sub.endTime);
            const text = sub.translation ? `${sub.text}\n${sub.translation}` : sub.text;

            return `${index}\n${startTime} --> ${endTime}\n${text}`;
        }).join('\n\n') + '\n';
    },

    // Load subtitles from SRT content
    loadFromSRT(srtContent) {
        this.subtitles = this.parseSRT(srtContent);
        this.currentIndex = -1;
        return this.subtitles.length;
    },

    // Get subtitle at specific time
    getSubtitleAtTime(time) {
        return this.subtitles.find(sub =>
            time >= sub.startTime && time <= sub.endTime
        );
    },

    // Select subtitle by index
    selectSubtitle(index) {
        if (index >= 0 && index < this.subtitles.length) {
            this.currentIndex = index;
            return this.subtitles[index];
        }
        return null;
    },

    // Update subtitle text
    updateSubtitle(index, updates) {
        if (index >= 0 && index < this.subtitles.length) {
            Object.assign(this.subtitles[index], updates);
            return true;
        }
        return false;
    },

    // Delete subtitle
    deleteSubtitle(index) {
        if (index >= 0 && index < this.subtitles.length) {
            this.subtitles.splice(index, 1);
            // Reindex
            this.subtitles.forEach((sub, idx) => {
                sub.index = idx + 1;
            });
            return true;
        }
        return false;
    },

    // Add new subtitle
    addSubtitle(startTime, endTime, text) {
        const index = this.subtitles.length + 1;
        this.subtitles.push({
            index,
            startTime,
            endTime,
            text,
            translation: ''
        });
        return index;
    },

    // Sort subtitles by start time
    sortSubtitles() {
        this.subtitles.sort((a, b) => a.startTime - b.startTime);
        // Reindex
        this.subtitles.forEach((sub, idx) => {
            sub.index = idx + 1;
        });
    },

    // Clear all subtitles
    clear() {
        this.subtitles = [];
        this.currentIndex = -1;
    },

    // Get subtitle count
    getCount() {
        return this.subtitles.length;
    },

    // Export subtitles as array
    exportSubtitles() {
        return this.subtitles.map(sub => ({
            index: sub.index,
            startTime: sub.startTime,
            endTime: sub.endTime,
            text: sub.text,
            translation: sub.translation
        }));
    },

    // Import subtitles from array
    importSubtitles(subtitlesArray) {
        this.subtitles = subtitlesArray.map(sub => ({
            index: sub.index || 0,
            startTime: sub.startTime || 0,
            endTime: sub.endTime || 0,
            text: sub.text || '',
            translation: sub.translation || ''
        }));
        this.sortSubtitles();
        return this.subtitles.length;
    },

    // Get statistics
    getStats() {
        if (this.subtitles.length === 0) {
            return {
                count: 0,
                totalDuration: 0,
                avgDuration: 0,
                translated: 0
            };
        }

        const totalDuration = this.subtitles.reduce((sum, sub) =>
            sum + (sub.endTime - sub.startTime), 0
        );

        const translated = this.subtitles.filter(sub =>
            sub.translation && sub.translation.trim()
        ).length;

        return {
            count: this.subtitles.length,
            totalDuration,
            avgDuration: totalDuration / this.subtitles.length,
            translated
        };
    },

    // Load subtitles into manager
    loadSubtitles(subtitles) {
        this.subtitles = subtitles;
        this.sortSubtitles();
        this.renderSubtitleList();
        return this.subtitles.length;
    },

    // Clear all subtitles
    clearSubtitles() {
        this.clear();
        this.renderSubtitleList();
    },

    // Render subtitle list in UI  
    renderSubtitleList() {
        const container = document.getElementById('subtitle-list');
        if (!container) return;

        container.innerHTML = '';

        this.subtitles.forEach((sub, index) => {
            const item = document.createElement('div');
            item.className = 'subtitle-item';
            if (index === this.currentIndex) {
                item.classList.add('active');
            }

            item.innerHTML = `
                <div class="subtitle-time">${this.secondsToSRTTime(sub.startTime)} --> ${this.secondsToSRTTime(sub.endTime)}</div>
                <div class="subtitle-text">${this.escapeHtml(sub.text)}</div>
                ${sub.translation ? `<div class="subtitle-translation">${this.escapeHtml(sub.translation)}</div>` : ''}
            `;

            item.addEventListener('click', () => {
                this.selectSubtitle(index);
                if (window.VideoPlayer && window.VideoPlayer.video) {
                    window.VideoPlayer.seekTo(sub.startTime);
                }
            });

            container.appendChild(item);
        });
    },

    // Escape HTML for display
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Export for global use
window.SubtitleManager = SubtitleManager;
