const { GoogleGenerativeAI } = require('@google/generative-ai');

class TranslationService {
    constructor(apiKey, modelName = 'gemini-1.5-flash') {
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({ model: modelName });
    }

    /**
     * Translate subtitles in batches (optimized for paid API tier)
     * @param {Array} subtitles - Array of subtitle objects with 'text' field
     * @param {string} targetLang - Target language (vi, en, zh, etc.)
     * @param {Function} progressCallback - Callback for progress updates
     * @returns {Promise<Array>} Translated subtitles
     */
    async translateBatch(subtitles, targetLang, progressCallback, genreStyle = null) {
        const BATCH_SIZE = 50; // Optimized for accuracy - process 50 subtitles per batch
        const total = subtitles.length;
        const translated = [];

        // Style memory: Track terminology and style from previous batches
        const styleMemory = {
            terminology: new Map(), // Track term translations
            styleNotes: '',         // Style guidelines from first batch
            isFirstBatch: true,
            genreStyle: genreStyle  // Genre-specific style
        };

        const langNames = {
            'vi': 'Vietnamese (Tiếng Việt)',
            'en': 'English',
            'zh': 'Chinese (中文)',
            'ja': 'Japanese (日本語)',
            'ko': 'Korean (한국어)',
            'fr': 'French (Français)',
            'de': 'German (Deutsch)',
            'es': 'Spanish (Español)'
        };

        const targetLangName = langNames[targetLang] || targetLang;

        for (let i = 0; i < total; i += BATCH_SIZE) {
            const batch = subtitles.slice(i, i + BATCH_SIZE);
            const batchNum = Math.floor(i / BATCH_SIZE) + 1;
            const totalBatches = Math.ceil(total / BATCH_SIZE);

            // Progress update
            if (progressCallback) {
                progressCallback({
                    type: 'progress',
                    progress: i / total,
                    message: `Đang dịch batch ${batchNum}/${totalBatches} (${batch.length} subtitles)`
                });
            }

            try {
                // Create prompt with style memory
                const prompt = this._createTranslationPrompt(batch, targetLangName, styleMemory);

                // Call Gemini API
                const result = await this.model.generateContent(prompt);
                const response = await result.response;
                const text = response.text();

                // Parse translations
                const translations = this._parseTranslations(text, batch.length);

                // Apply punctuation validation (fallback for edge cases)
                const validatedTranslations = this._validatePunctuation(translations, batch.map(s => s.text));

                // Update styleMemory from this batch
                if (styleMemory.isFirstBatch) {
                    this._extractStyleMemory(batch, validatedTranslations, styleMemory);
                    styleMemory.isFirstBatch = false;
                } else {
                    // Update terminology map with new terms
                    this._updateTerminology(batch, validatedTranslations, styleMemory);
                }

                // Store last 5 examples for next batch (few-shot learning)
                styleMemory.lastExamples = batch.slice(-5).map((sub, idx) => ({
                    original: sub.text,
                    translation: validatedTranslations[validatedTranslations.length - 5 + idx]
                })).filter(ex => ex.original && ex.translation);

                // Update subtitles with translations
                for (let idx = 0; idx < batch.length; idx++) {
                    const translatedSub = { ...batch[idx] };
                    translatedSub.translation = validatedTranslations[idx] || batch[idx].text;
                    translated.push(translatedSub);
                }

                // NO DELAY - Optimized for paid API tier

            } catch (error) {
                console.error(`Error translating batch ${batchNum}:`, error);

                // On error, keep original text
                for (const sub of batch) {
                    const translatedSub = { ...sub };
                    translatedSub.translation = sub.text; // Fallback to original
                    translated.push(translatedSub);
                }
            }
        }

        return translated;
    }

    _createTranslationPrompt(batch, targetLang, styleMemory = null) {
        const texts = batch.map(sub => sub.text);
        const numberedTexts = texts.map((text, i) => `${i + 1}. ${text}`).join('\n');

        // Auto-detect source language from first few subtitles
        const sourceLang = this._detectSourceLanguage(texts.slice(0, 5).join(' '));

        // Get character context from instance (passed via IPC)
        const characterContext = this.characterContext || '';

        // Build genre style context (NEW)
        let genreStyleContext = '';
        if (styleMemory && styleMemory.genreStyle) {
            genreStyleContext = this._buildGenreStyleContext(styleMemory.genreStyle);
        }

        // Build style consistency context from previous batches
        let styleConsistencyContext = '';
        if (styleMemory && !styleMemory.isFirstBatch) {
            // Few-shot examples from previous batch
            let fewShotExamples = '';
            if (styleMemory.lastExamples && styleMemory.lastExamples.length > 0) {
                const examples = styleMemory.lastExamples
                    .map((ex, idx) => `${idx + 1}. ${ex.original}\n   → ${ex.translation}`)
                    .join('\n');

                fewShotExamples = `\n**EXAMPLES FROM PREVIOUS BATCH** (Follow EXACT style):\n${examples}\n\nMATCH: writing style, pronouns, sentence patterns, punctuation\n`;
            }

            const termEntries = Array.from(styleMemory.terminology.entries())
                .slice(0, 20) // Limit to top 20 terms
                .map(([orig, trans]) => `- "${orig}" → "${trans}"`)
                .join('\n');

            if (termEntries) {
                styleConsistencyContext = `\n**⚠️ MAINTAIN CONSISTENCY ⚠️**
${fewShotExamples}
**RECURRING TERMS:**
${termEntries}

${styleMemory.styleNotes ? `**STYLE:** ${styleMemory.styleNotes}\n` : ''}`;
            }
        }

        return `You are an experienced subtitle translator who has worked extensively with streaming platforms like Netflix and HBO. Your task involves translating ${sourceLang} subtitles into ${targetLang}.
${genreStyleContext}
${styleConsistencyContext}
${characterContext}
**Translation Process**:
1. **Comprehensive Translation**: Perform a translation that:
   - **Captures Essential Information**: Ensures all critical details from the original text are accurately reflected.
   - **Flows Naturally**: Utilizes grammatical structures and idiomatic expressions that are native to ${targetLang}, making the text relatable and engaging.
   - **Adapts Culturally**: Gives priority to cultural nuances over direct literal equivalence to ensure the content resonates with the target audience.
   - **Maintains Consistency**: Keeps technical and specialized terms consistent, adapting them contextually for the target audience.
   ${characterContext ? '- **USE CHARACTER PRONOUNS CORRECTLY**: Apply character pronouns but distinguish between DIALOGUE and MONOLOGUE/NARRATION.' : ''}

**CRITICAL PRONOUN RULES** ${characterContext ? '(when character data available)' : ''}:
${characterContext ? `
**A. DIALOGUE (Direct conversation between characters):**
   - Use relationship pronouns from character guide
   - Example: Character A to B: "Muội muội cảm ơn tỷ tỷ" ✅
   
**B. MONOLOGUE/NARRATION (Character thinking/self-narration):**
   - For SELF-REFERENCE: Use first-person pronouns ONLY
     * Historical: "Ta" (not "muội muội", "đệ đệ", etc.)
     * Modern: "Tôi/Mình" (not "em", "con", etc.)
   - For OTHERS: Use character pronouns from guide
   - Example: "Ta nghĩ tỷ tỷ đã sai" ✅ (NOT "Muội muội nghĩ tỷ tỷ..." ❌)
   
**C. NARRATIVE VOICE (Third-person narration):**
   - Use character names or third-person: "Hắn/Y/Nàng/Anh ta/Cô ấy"
   
**DETECTION:**
- Dialogue: Direct address, question-answer, imperatives
- Monologue: Thoughts, internal reflection, "thinking to oneself"
- Context clues: "说" (said), "想" (thought), "心里" (in heart/mind)
` : ''}

**PUNCTUATION RULES (MANDATORY - APPLY TO EVERY TRANSLATION)**:

1. **QUESTIONS** → Always end with "?"
   - When original has: 什么 (what), 为什么 (why), 怎么 (how), 哪 (which), 谁 (who)
   - When original ends with: 吗 (question marker), 呢 (question particle)
   - Pattern: A还是B (A or B questions)
   - Example: "你好吗" → "Bạn có khỏe không?"
   - Example: "这是什么" → "Đây là gì?"

2. **COMPLETE STATEMENTS** → End with "."
   - Full sentence with subject + predicate
   - Completed action (ends with 了)
   - Standalone declarative statement
   - Example: "我很好" → "Tôi rất khỏe."
   - Example: "他很聪明" → "Anh ấy rất thông minh."

3. **CONTINUING CLAUSES** → End with ","
   - Starts with conjunctions: 如果 (if), 但是 (but), 因为 (because), 虽然 (although)
   - Conditional without resolution
   - Indicates continuation in next subtitle
   - Example: "如果你同意" → "Nếu anh đồng ý,"
   - Example: "虽然很困难" → "Mặc dù rất khó,"

4. **FRAGMENTS/INCOMPLETE** → NO punctuation
   - Very short (1-3 words)
   - No verb present
   - Abruptly cut off mid-sentence
   - Example: "但是" → "Nhưng"
   - Example: "因为" → "Vì"

5. **EXCLAMATIONS** → End with "!"
   - Strong emotion: 太好了, 太棒了
   - Example: "太好了" → "Tuyệt vời!"

**Guidelines**:
- **Direct Correspondence**: Ensure each subtitle index exactly reflects the context and meaning of the original text.
- **Tonal Alignment**: Use language that aligns with the original's tone, whether informal or formal.
- **Structural Adaptation**: Modify sentence structures to enhance readability and coherence.
- **Professional Quality**: Translations should match Netflix/HBO subtitle standards.
${characterContext ? '- **Pronoun Consistency**: CRITICAL - Use relationship pronouns ONLY in direct dialogue, use first-person pronouns ("ta"/"tôi") in monologue/thinking.' : ''}
- **Punctuation Accuracy**: CRITICAL - Apply correct punctuation based on sentence type (?, ., comma, or none)

**OUTPUT FORMAT** (CRITICAL - DO NOT DEVIATE):

MANDATORY: Output EXACTLY ${batch.length} translations, numbered 1-${batch.length}
Each translation MUST match its corresponding original subtitle number
Format: "NUMBER. TRANSLATION" on separate lines

EXAMPLE INPUT:
1. 上一世
2. 阿姐被收养后  
3. 世子明明给她取名周湘

EXAMPLE OUTPUT:
1. Kiếp trước
2. Sau khi chị gái được nhận nuôi
3. Thế tử đã đặt tên cho nàng là Châu Tường

**CRITICAL RULES**:
- MUST output EXACTLY ${batch.length} translations
- Each line number MUST match original (1→1, 2→2, 3→3, etc.)
- NO skipping numbers, NO duplicate numbers, NO extra lines
- NO ${sourceLang} in output - ONLY ${targetLang}
- NO explanations, NO notes, ONLY numbered translations
${characterContext ? '- DIALOGUE: Apply character pronouns. MONOLOGUE: Use "ta"/"tôi" for self, character pronouns for others only.' : ''}
- PUNCTUATION: Question→"?", Complete→".", Continuing→",", Fragment→none

**ORIGINAL SUBTITLES** (${sourceLang}):
${numberedTexts}

**YOUR TRANSLATIONS** (Output EXACTLY ${batch.length} lines in ${targetLang}):`;
    }

    _parseTranslations(text, expectedCount) {
        const lines = text.split('\n');
        const translations = [];
        const numberMap = new Map(); // Track line numbers to detect duplicates/skips

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            // Match numbered format: "1. translation" or "1) translation"
            const match = trimmed.match(/^(\d+)[\.\)]\s+(.+)$/);
            if (match) {
                const lineNum = parseInt(match[1]);
                const content = match[2].trim();

                // Store with line number for validation
                numberMap.set(lineNum, content);
            } else if (!/^\d+$/.test(trimmed)) {
                // If line doesn't start with number and isn't just a number, might be continuation
                // Add to last translation if exists
                if (translations.length > 0) {
                    translations[translations.length - 1] += ' ' + trimmed;
                }
            }
        }

        // Rebuild translations array in correct order
        for (let i = 1; i <= expectedCount; i++) {
            if (numberMap.has(i)) {
                translations.push(numberMap.get(i));
            } else {
                console.warn(`Missing translation for line ${i}, using empty string`);
                translations.push('');
            }
        }

        // Debug logging for mismatch issues
        if (translations.length !== expectedCount) {
            console.error(`Translation count mismatch! Expected ${expectedCount}, got ${translations.length}`);
            console.error('Parsed translations:', translations);
            console.error('Number map:', Array.from(numberMap.entries()));
        }

        return translations.slice(0, expectedCount);
    }

    /**
     * Validate and fix punctuation based on original text patterns
     * Fallback for cases where AI might miss punctuation rules
     */
    _validatePunctuation(translations, originals) {
        return translations.map((trans, i) => {
            const orig = originals[i] || '';
            let result = trans.trim();

            // Skip if translation is empty or already has proper punctuation
            if (!result) return result;

            // 1. QUESTION DETECTION
            // Check for question markers in original Chinese/source text
            const questionMarkers = /[什么为什么怎么哪谁吗呢]|还是/;
            if (questionMarkers.test(orig)) {
                // If doesn't end with ?, add it
                if (!result.endsWith('?') && !result.endsWith('!')) {
                    // Remove other punctuation first if present
                    result = result.replace(/[.,;:]+$/, '');
                    return result + '?';
                }
                return result;
            }

            // 2. EXCLAMATION DETECTION  
            // Strong emotion markers
            const exclamationMarkers = /太.*了|好.*啊|真.*啊|！/;
            if (exclamationMarkers.test(orig) && !result.endsWith('!') && !result.endsWith('?')) {
                result = result.replace(/[.,;:]+$/, '');
                return result + '!';
            }

            // 3. CONTINUING CLAUSE DETECTION
            // Starts with conjunctions but no resolution
            const continuingConjunctions = /^(如果|但是|因为|虽然|要是|即使|尽管|不过)/;
            if (continuingConjunctions.test(orig)) {
                // Check if original is short (likely incomplete)
                if (orig.length < 15 && !result.match(/[.,?!]$/)) {
                    return result + ',';
                }
            }

            // 4. FRAGMENT DETECTION
            // Very short, no verb, incomplete
            const words = result.split(/\s+/);
            if (words.length <= 3 && orig.length <= 6) {
                // Remove any punctuation for fragments
                return result.replace(/[.,?!]+$/, '');
            }

            // 5. PRESERVE ORIGINAL PUNCTUATION PATTERN
            // CRITICAL: Check if original has ending punctuation
            const origHasPunctuation = /[.,!?;:。！？；：]$/.test(orig.trim());

            if (!origHasPunctuation) {
                // Original KHÔNG có dấu → Translation KHÔNG thêm dấu
                return result.replace(/[.,?!]+$/, '');
            }

            // Original CÓ dấu → Ensure translation has appropriate punctuation
            if (!result.match(/[.,?!]$/)) {
                // Add period only if original also has complete ending
                if (/[.。]$/.test(orig)) {
                    return result + '.';
                }
                // Otherwise keep without punctuation
            }

            return result;
        });
    }

    /**
     * Auto-detect source language from text sample
     * @param {string} sampleText - Sample text to analyze
     * @returns {string} Detected language name
     */
    _detectSourceLanguage(sampleText) {
        if (!sampleText || sampleText.trim().length === 0) {
            return 'Unknown';
        }

        // Count characters by script
        const chineseChars = (sampleText.match(/[\u4e00-\u9fa5]/g) || []).length;
        const japaneseChars = (sampleText.match(/[\u3040-\u309f\u30a0-\u30ff]/g) || []).length;
        const koreanChars = (sampleText.match(/[\uac00-\ud7af]/g) || []).length;
        const latinChars = (sampleText.match(/[a-zA-Z]/g) || []).length;
        const totalChars = sampleText.length;

        // Calculate percentages
        const chineseRatio = chineseChars / totalChars;
        const japaneseRatio = japaneseChars / totalChars;
        const koreanRatio = koreanChars / totalChars;
        const latinRatio = latinChars / totalChars;

        // Determine language by highest ratio
        if (chineseRatio > 0.3) {
            return 'Chinese (中文)';
        } else if (japaneseRatio > 0.2) {
            return 'Japanese (日本語)';
        } else if (koreanRatio > 0.2) {
            return 'Korean (한국어)';
        } else if (latinRatio > 0.5) {
            return 'English';
        } else {
            // Default fallback - let AI figure it out
            return 'the source language';
        }
    }

    /**
     * Extract style and terminology from first batch for consistency
     * @param {Array} originals - Original subtitle texts
     * @param {Array} translations - Translated texts
     * @param {Object} styleMemory - Style memory object to update
     */
    _extractStyleMemory(originals, translations, styleMemory) {
        // Extract common terms (names, places, recurring phrases)
        const chineseNamePattern = /[\u4e00-\u9fa5]{2,4}/g; // 2-4 Chinese characters (likely names)

        for (let i = 0; i < originals.length; i++) {
            const orig = originals[i].text || '';
            const trans = translations[i] || '';

            // Extract Chinese names/terms
            const matches = orig.match(chineseNamePattern);
            if (matches) {
                matches.forEach(term => {
                    // Find corresponding translation
                    const words = trans.split(/[\s,，.。!！?？]/);
                    const vietnameseWords = words.filter(w =>
                        w.length >= 2 && /[a-zA-ZÀ-ỹ]/.test(w)
                    );

                    // Store term mapping (simple heuristic)
                    if (vietnameseWords.length > 0 && !styleMemory.terminology.has(term)) {
                        // Match by position/frequency
                        styleMemory.terminology.set(term, vietnameseWords[0]);
                    }
                });
            }
        }

        // Extract style notes based on translation patterns
        const hasClassicalPronouns = translations.some(t =>
            /muội|tỷ tỷ|sư phụ|đồ nhi|tại hạ|thiếp|nàng/i.test(t)
        );

        if (hasClassicalPronouns) {
            styleMemory.styleNotes = 'Using classical Chinese-style Vietnamese pronouns (historical/wuxia genre)';
        } else {
            styleMemory.styleNotes = 'Using modern Vietnamese pronouns';
        }

        console.log('[Style Memory] Extracted from first batch:', {
            terms: styleMemory.terminology.size,
            style: styleMemory.styleNotes
        });
    }

    /**
     * Update terminology from current batch
     * @param {Array} originals - Original subtitle texts
     * @param {Array} translations - Translated texts  
     * @param {Object} styleMemory - Style memory object to update
     */
    _updateTerminology(originals, translations, styleMemory) {
        // Update existing terms if they appear again
        for (let i = 0; i < originals.length; i++) {
            const orig = originals[i].text || '';

            // Check if any stored terms appear in this subtitle
            for (const [term, _] of styleMemory.terminology) {
                if (orig.includes(term)) {
                    // Term reappeared - already in memory, good
                    continue;
                }
            }
        }
    }

    /**
     * Build genre-specific style context for translation
     */
    _buildGenreStyleContext(genreStyle) {
        if (!genreStyle || !genreStyle.genre) return '';

        const { genre, styleTemplate } = genreStyle;

        const styleMap = {
            'historical-palace': '**GENRE: Historical Palace (Cung đình)** - Use IMPERIAL pronouns (Trẫm/Bệ hạ/Thiếp), VERY formal Hán Việt vocabulary',
            'historical-wuxia': '**GENRE: Historical Wuxia (Võ hiệp)** - Use CLASSICAL pronouns (Tại hạ/Ngươi/Nàng), poetic elegant style',
            'modern-romance': '**GENRE: Modern Romance** - Use MODERN pronouns (Em/Anh/Chị), natural conversational style',
            'modern-office': '**GENRE: Modern Office** - Use PROFESSIONAL pronouns, business formal tone',
            'action-thriller': '**GENRE: Action** - CONCISE punchy sentences, direct vocabulary',
            'comedy': '**GENRE: Comedy** - PLAYFUL colloquial style, slang OK'
        };

        return `\n━━━ 🎬 GENRE STYLE ━━━\n${styleMap[styleTemplate] || ''}\n━━━━━━━━━━━━━━━━━━━━\n`;
    }
}

module.exports = TranslationService;
