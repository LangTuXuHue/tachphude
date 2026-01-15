// Character Manager Module - UI and Logic

const CharacterManager = {
    analysisService: null,
    characters: [],
    isAnalyzing: false,

    init() {
        console.log('Initializing Character Manager...');

        // Import service (available in browser context)
        if (typeof CharacterAnalysisService === 'undefined') {
            console.error('CharacterAnalysisService not loaded!');
            return;
        }

        this.analysisService = new CharacterAnalysisService();

        // Try to load saved analysis
        this.analysisService.loadSavedAnalysis();
        this.characters = this.analysisService.characters || [];

        this.setupEventListeners();
        this.updateUI();
    },

    setupEventListeners() {
        // Movie analysis button (NEW - genre + characters)
        const analyzeMovieBtn = document.getElementById('analyze-movie-btn');
        if (analyzeMovieBtn) {
            analyzeMovieBtn.addEventListener('click', () => this.analyzeMovie());
        }

        // Search online button (OLD - kept for backward compat)
        const searchBtn = document.getElementById('search-online-btn');
        if (searchBtn) {
            searchBtn.addEventListener('click', () => this.searchOnline());
        }

        // Analyze button
        const analyzeBtn = document.getElementById('analyze-characters-btn');
        if (analyzeBtn) {
            analyzeBtn.addEventListener('click', () => this.startAnalysis());
        }

        // Reset button
        const resetBtn = document.getElementById('reset-characters-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => this.resetAnalysis());
        }

        // Save & Apply button
        const saveBtn = document.getElementById('save-characters-btn');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => this.saveAndApply());
        }
    },

    async analyzeMovie() {
        // Get movie title from input
        const movieInput = document.getElementById('movie-title-input');
        const movieTitle = movieInput?.value?.trim();

        if (!movieTitle) {
            alert('⚠️ Vui lòng nhập tên phim!');
            return;
        }

        // Get API key
        const settings = TranslationManager.getSettings();
        if (!settings || !settings.apiKey) {
            alert('⚠️ Chưa cấu hình API Key! Vui lòng cấu hình Translation Settings trước.');
            return;
        }

        this.isAnalyzing = true;
        this.showMovieAnalyzingState();

        try {
            console.log(`Analyzing movie: ${movieTitle}`);

            // Get sample subtitles if available
            const sampleSubs = SubtitleManager?.subtitles?.slice(0, 5).map(s => s.text) || [];

            // Call main process via IPC
            const result = await window.electronAPI.analyzeMovieGenre(movieTitle, sampleSubs, settings.apiKey);

            if (!result.success) {
                throw new Error(result.error || 'Analysis failed');
            }

            const analysis = result.data;

            // Display genre results
            this.displayGenreResults(analysis.genre, analysis.styleTemplate, analysis.styleRecommendation);

            // Store genre info for translation
            this.genreInfo = {
                genre: analysis.genre,
                styleTemplate: analysis.styleTemplate,
                styleRecommendation: analysis.styleRecommendation
            };

            // If characters found, display them
            if (analysis.characters && analysis.characters.length > 0) {
                this.characters = analysis.characters;

                // Save analysis
                localStorage.setItem('character_analysis', JSON.stringify({
                    characters: this.characters,
                    genre: this.genreInfo,
                    timestamp: new Date().toISOString(),
                    movieTitle: movieTitle
                }));

                this.updateUI();

                alert(`✅ Phân tích thành công!\\n\\n📺 ${movieTitle}\\n📚 Thể loại: ${analysis.genre.primary}\\n👥 Nhân vật: ${this.characters.length} nhân vật`);
            } else {
                alert(`✅ Phân tích thể loại thành công!\\n\\n📺 ${movieTitle}\\n📚 ${analysis.genre.primary}\\n\\nℹ️ Không tìm thấy thông tin nhân vật.\\nSử dụng "Analyze Characters" từ subtitle để phân tích.`);
            }

        } catch (error) {
            console.error('Movie analysis failed:', error);
            alert(`❌ Lỗi phân tích: ${error.message}`);
        } finally {
            this.isAnalyzing = false;
            this.hideMovieAnalyzingState();
        }
    },

    showMovieAnalyzingState() {
        const btn = document.getElementById('analyze-movie-btn');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('loading');
            const iconSpan = btn.querySelector('.btn-icon');
            if (iconSpan) iconSpan.textContent = '⏳';
        }
    },

    hideMovieAnalyzingState() {
        const btn = document.getElementById('analyze-movie-btn');
        if (btn) {
            btn.disabled = false;
            btn.classList.remove('loading');
            const iconSpan = btn.querySelector('.btn-icon');
            if (iconSpan) iconSpan.textContent = '🔍';
        }
    },

    displayGenreResults(genre, styleTemplate, styleRec) {
        const genreResults = document.getElementById('genre-results');
        if (!genreResults) return;

        // Show results panel
        genreResults.style.display = 'block';

        // Fill in data
        document.getElementById('genre-primary').textContent = this._translateGenre(genre.primary);
        document.getElementById('genre-era').textContent = this._translateEra(genre.era);
        document.getElementById('genre-tone').textContent = this._translateTone(genre.tone);

        const confidence = Math.round(genre.confidence * 100);
        const confidenceEl = document.getElementById('genre-confidence');
        confidenceEl.textContent = `${confidence}%`;
        confidenceEl.style.background = confidence >= 90
            ? 'linear-gradient(135deg, #4caf50, #45a049)'
            : 'linear-gradient(135deg, #ff9800, #f57c00)';

        // Style preview
        if (styleRec && styleRec.examples) {
            const exampleText = `"${styleRec.examples.I || 'Tôi'}" → "${styleRec.examples.you || 'Bạn'}"`;
            document.getElementById('style-preview-text').textContent = exampleText;
        }
    },

    _translateGenre(genre) {
        const map = {
            'historical-palace': 'Cổ trang Cung đình',
            'historical-wuxia': 'Cổ trang Võ hiệp',
            'historical-fantasy': 'Cổ trang Huyền huyễn',
            'modern-romance': 'Hiện đại Tình cảm',
            'modern-office': 'Hiện đại Công sở',
            'action-thriller': 'Hành động',
            'comedy': 'Hài kịch'
        };
        return map[genre] || genre;
    },

    _translateEra(era) {
        const map = {
            'ancient-china': 'Trung Quốc cổ đại',
            'qing-dynasty': 'Nhà Thanh',
            'modern': 'Hiện đại',
            'futuristic': 'Tương lai'
        };
        return map[era] || era;
    },

    _translateTone(tone) {
        const map = {
            'imperial-formal': 'Cung đình trang trọng',
            'poetic': 'Thơ mộng',
            'casual': 'Thân mật',
            'formal': 'Trang trọng',
            'tense': 'Căng thẳng',
            'humorous': 'Hài hước'
        };
        return map[tone] || tone;
    },

    async searchOnline() {
        // Get movie name from input
        const movieInput = document.getElementById('movie-search-input');
        const movieName = movieInput?.value?.trim();

        if (!movieName) {
            alert('⚠️ Vui lòng nhập tên phim!');
            return;
        }

        // Get API key
        const settings = TranslationManager.getSettings();
        if (!settings || !settings.apiKey) {
            alert('⚠️ Chưa cấu hình API Key! Vui lòng cấu hình Translation Settings trước.');
            return;
        }

        this.isAnalyzing = true;
        this.showSearchingState();

        try {
            console.log(`Searching online for: ${movieName}`);

            // Call main process via IPC
            const result = await window.electronAPI.searchCharacters(movieName, settings.apiKey);

            if (!result.success) {
                throw new Error(result.error || 'Search failed');
            }

            const data = result.data;

            if (!data.found || data.characters.length === 0) {
                alert(`ℹ️ Không tìm thấy thông tin nhân vật cho "${movieName}".\n\nThử:\n1. Kiểm tra tên phim có đúng không\n2. Dùng "Analyze Characters" từ subtitle`);
                return;
            }

            this.characters = data.characters;

            // Save analysis to localStorage
            localStorage.setItem('character_analysis', JSON.stringify({
                characters: this.characters,
                timestamp: new Date().toISOString(),
                movieName: movieName
            }));

            // Update UI
            this.updateUI();

            console.log('Online search complete:', this.characters);
            alert(`✅ Tìm thấy ${this.characters.length} nhân vật từ ${data.source}!\n\n🎬 "${movieName}"`);

        } catch (error) {
            console.error('Online search failed:', error);
            alert(`❌ Lỗi tìm kiếm: ${error.message}\n\nThử dùng "Analyze Characters" từ subtitle thay thế.`);
        } finally {
            this.isAnalyzing = false;
            this.hideSearchingState();
        }
    },

    showSearchingState() {
        const btn = document.getElementById('search-online-btn');
        if (btn) {
            btn.disabled = true;
            btn.textContent = '🔍 Đang tìm kiếm...';
        }
    },

    hideSearchingState() {
        const btn = document.getElementById('search-online-btn');
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🌐 Search Online';
        }
    },

    async startAnalysis() {
        if (this.isAnalyzing) return;

        // Check if subtitles exist
        if (!SubtitleManager || !SubtitleManager.subtitles || SubtitleManager.subtitles.length === 0) {
            alert('⚠️ Chưa có phụ đề! Vui lòng import subtitle trước.');
            return;
        }

        // Get API key from translation settings
        const settings = TranslationManager.getSettings();
        if (!settings || !settings.apiKey) {
            alert('⚠️ Chưa cấu hình API Key! Vui lòng cấu hình Translation Settings trước.');
            return;
        }

        this.isAnalyzing = true;
        this.showAnalyzingState();

        try {
            console.log('Analyzing characters via IPC...');

            // Call main process via IPC
            const result = await window.electronAPI.analyzeCharacters(SubtitleManager.subtitles, settings.apiKey);

            if (!result.success) {
                throw new Error(result.error || 'Analysis failed');
            }

            const data = result.data;
            if (data.error) {
                throw new Error(data.error);
            }

            this.characters = data.characters || [];

            // Save analysis
            if (this.analysisService) {
                this.analysisService.characters = this.characters;
                this.analysisService.saveAnalysis('current_video');
            } else {
                // Direct localStorage save if service not available
                localStorage.setItem('character_analysis', JSON.stringify({
                    characters: this.characters,
                    timestamp: new Date().toISOString()
                }));
            }

            // Update UI
            this.updateUI();

            console.log('Analysis complete:', this.characters);
            alert(`✅ Phân tích thành công! Tìm thấy ${this.characters.length} nhân vật.`);

        } catch (error) {
            console.error('Analysis failed:', error);
            alert('❌ Lỗi phân tích: ' + error.message);
        } finally {
            this.isAnalyzing = false;
            this.hideAnalyzingState();
        }
    },

    showAnalyzingState() {
        const btn = document.getElementById('analyze-characters-btn');
        const spinner = document.getElementById('analyze-spinner');

        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Đang phân tích...';
        }
        if (spinner) {
            spinner.style.display = 'inline-block';
        }
    },

    hideAnalyzingState() {
        const btn = document.getElementById('analyze-characters-btn');
        const spinner = document.getElementById('analyze-spinner');

        if (btn) {
            btn.disabled = false;
            btn.textContent = '🔍 Analyze Characters';
        }
        if (spinner) {
            spinner.style.display = 'none';
        }
    },

    updateUI() {
        // Update character count
        const countEl = document.getElementById('character-count');
        if (countEl) {
            countEl.textContent = this.characters.length;
        }

        // Render character cards
        this.renderCharacterCards();

        // Render relationship table
        this.renderRelationshipTable();

        // Show/hide panels
        const resultsPanel = document.getElementById('character-results');
        const emptyState = document.getElementById('character-empty-state');

        if (this.characters.length > 0) {
            if (resultsPanel) resultsPanel.style.display = 'block';
            if (emptyState) emptyState.style.display = 'none';
        } else {
            if (resultsPanel) resultsPanel.style.display = 'none';
            if (emptyState) emptyState.style.display = 'block';
        }
    },

    renderCharacterCards() {
        const container = document.getElementById('character-cards-container');
        if (!container) return;

        container.innerHTML = '';

        this.characters.forEach(char => {
            const card = this.createCharacterCard(char);
            container.appendChild(card);
        });
    },

    createCharacterCard(character) {
        const card = document.createElement('div');
        card.className = 'character-card';
        card.innerHTML = `
            <div class="character-avatar">
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <circle cx="20" cy="20" r="18" fill="rgba(0, 188, 212, 0.2)" stroke="#00BCD4" stroke-width="2"/>
                    <circle cx="20" cy="16" r="6" fill="#00BCD4"/>
                    <path d="M8 32a12 12 0 0124 0" stroke="#00BCD4" stroke-width="2" fill="none"/>
                </svg>
            </div>
            <div class="character-info">
                <div class="character-name">${character.name}</div>
                <div class="character-role-tag ${character.role}">${character.role === 'main' ? 'Main Character' : 'Supporting'}</div>
                ${this.renderRelationships(character)}
            </div>
        `;
        return card;
    },

    renderRelationships(character) {
        if (!character.relationships || character.relationships.length === 0) {
            return '<div class="no-relationships">No relationships detected</div>';
        }

        let html = '<div class="character-relationships">';
        character.relationships.forEach(rel => {
            html += `
                <div class="relationship-item">
                    <div class="rel-connection">${character.name} → ${rel.character}</div>
                    <div class="rel-pronouns">
                        <span class="pronoun-self">Self: "${rel.pronouns.self}"</span>
                        <span class="pronoun-other">Calls: "${rel.pronouns.other}"</span>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        return html;
    },

    renderRelationshipTable() {
        const container = document.getElementById('relationship-table-body');
        if (!container) return;

        container.innerHTML = '';

        this.characters.forEach(char => {
            char.relationships?.forEach(rel => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${char.name}</td>
                    <td><span class="rel-type-badge">${rel.type}</span></td>
                    <td>${rel.character}</td>
                    <td class="pronouns-cell">
                        <span class="pronoun-badge">${rel.pronouns.self}</span>
                        ↔
                        <span class="pronoun-badge">${rel.pronouns.other}</span>
                    </td>
                `;
                container.appendChild(row);
            });
        });
    },

    saveAndApply() {
        if (this.characters.length === 0) {
            alert('⚠️ Chưa có dữ liệu nhân vật để lưu!');
            return;
        }

        // Save to localStorage
        this.analysisService.saveAnalysis('current_video');

        alert(`✅ Đã lưu ${this.characters.length} nhân vật!\n\nDữ liệu sẽ tự động áp dụng khi dịch subtitle.`);
    },

    resetAnalysis() {
        if (confirm('Xóa toàn bộ dữ liệu phân tích nhân vật?')) {
            this.analysisService.clear();
            this.characters = [];
            this.updateUI();
            console.log('Character analysis reset');
        }
    },

    /**
     * Get character context for translation
     * @returns {string} Context string
     */
    getTranslationContext() {
        return this.analysisService.buildTranslationContext();
    },

    /**
     * Check if character data exists
     * @returns {boolean}
     */
    hasCharacterData() {
        return this.characters && this.characters.length > 0;
    }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    // Wait a bit for other modules to load
    setTimeout(() => {
        CharacterManager.init();
    }, 500);
});
