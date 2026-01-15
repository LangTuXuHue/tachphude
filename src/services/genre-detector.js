/**
 * Genre Detection Service
 * Analyzes movie title to detect genre and extract character information
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

class GenreDetector {
    constructor(apiKey) {
        this.genAI = new GoogleGenerativeAI(apiKey);
        // Use Gemini 2.5 Flash (latest with grounding support)
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    }

    /**
     * Analyze movie title to detect genre and characters
     * Uses Google Search Grounding for real-time web data
     * @param {string} movieTitle - Movie title (Chinese or English)
     * @param {Array} sampleSubtitles - Optional sample subtitles for context
     * @returns {Promise<Object>} Analysis results with genre and characters
     */
    async analyzeMovie(movieTitle, sampleSubtitles = []) {
        try {
            console.log(`[Genre Detector] Analyzing: "${movieTitle}" with Google Search Grounding`);

            // Create analysis prompt
            const prompt = this._createAnalysisPrompt(movieTitle, sampleSubtitles);

            // Call Gemini API with Google Search (NEW API for 2.5 Flash)
            const result = await this.model.generateContent({
                contents: [{
                    role: 'user',
                    parts: [{ text: prompt }]
                }],
                tools: [{
                    googleSearch: {}  // NEW: Simplified syntax for Gemini 2.5
                }]
            });

            const response = await result.response;
            const text = response.text();

            // Log grounding metadata if available
            if (response.candidates && response.candidates[0]?.groundingMetadata) {
                const metadata = response.candidates[0].groundingMetadata;
                console.log('[Genre Detector] Grounding used:', {
                    webSearchQueries: metadata.webSearchQueries,
                    groundingChunks: metadata.groundingChunks?.length || 0
                });
            }

            // Parse response
            const analysis = this._parseAnalysis(text);

            return {
                success: true,
                ...analysis
            };
        } catch (error) {
            console.error('Genre detection failed:', error);
            return {
                success: false,
                error: error.message,
                genre: this._getDefaultGenre(),
                characters: []
            };
        }
    }

    _createAnalysisPrompt(movieTitle, sampleSubtitles) {
        const sampleText = sampleSubtitles.length > 0
            ? `\n**Sample Dialogue (first 5 subtitles):**\n${sampleSubtitles.slice(0, 5).map((s, i) => `${i + 1}. ${s.text || s}`).join('\n')}`
            : '';

        return `Search Google for comprehensive information about this movie/TV series and analyze it for subtitle translation:

**Title:** ${movieTitle}

**INSTRUCTIONS:**
1. **Search the web** for this movie/TV series to gather:
   - Genre information (historical/modern/action/romance/comedy/etc.)
   - Era/Setting (ancient China, Qing Dynasty, modern, etc.)
   - Character names and their relationships
   - Plot summary and tone
   
2. Use the web search results to provide accurate analysis
${sampleText}

**TASK 1: Genre Detection**
Based on web search results, determine:
- Primary genre (historical-palace/historical-wuxia/modern-romance/action-thriller/comedy/etc.)
- Subgenres
- Era/Setting (ancient-china/qing-dynasty/modern/futuristic)
- Formality level (very-high/high/medium/low)
- Tone (imperial-formal/poetic/casual/tense/humorous)

**TASK 2: Character Analysis**
Extract main characters from web sources:
- Character names (Chinese + English if available)
- Roles (protagonist/antagonist/supporting)
- Relationships between characters
- Suggest appropriate Vietnamese pronouns for each relationship

**VIETNAMESE PRONOUN RULES:**
- **Historical/古装**: Classical style (Trẫm/Bệ hạ/Thiếp/Tại hạ/Ngươi/Nàng)
- **Modern/现代**: Modern style (Em/Anh/Chị/Tôi/Bạn)

**OUTPUT FORMAT (JSON only):**
{
  "genre": {
    "primary": "historical-palace|modern-romance|action-thriller|comedy|etc",
    "subgenres": ["wuxia", "romance"],
    "era": "qing-dynasty|modern|ancient-china|etc",
    "formality": "very-high|high|medium|low",
    "tone": "imperial-formal|poetic|casual|tense|humorous",
    "confidence": 0.95
  },
  "characters": [
    {
      "name": "甄嬛",
      "englishName": "Zhen Huan",
      "role": "protagonist|antagonist|supporting",
      "title": "Concubine|Emperor|etc",
      "relationships": [
        {
          "character": "雍正帝",
          "characterEnglish": "Emperor Yongzheng",
          "type": "emperor-subject|romantic|siblings|parent-child|master-disciple|formal",
          "pronouns": {
            "self": "thiếp",
            "other": "bệ hạ"
          }
        }
      ]
    }
  ],
  "styleRecommendation": {
    "pronounStyle": "classical|modern|mixed",
    "vocabularyType": "hanviet-heavy|natural-conversational|technical|colloquial",
    "sentenceStyle": "elegant-archaic|natural-modern|concise-punchy|playful",
    "examples": {
      "you": "ngươi/khanh|em/bạn",
      "I": "ta/bản tọa|tôi/mình"
    }
  }
}

**CRITICAL:**
- Output ONLY valid JSON, no explanations
- If title is unknown/obscure, return empty characters array
- For historical Chinese dramas, use classical pronouns (muội/tỷ tỷ, thiếp/bệ hạ)
- For modern dramas, use modern pronouns (em/anh/chị)
- Confidence should reflect certainty (0.0-1.0)`;
    }

    _parseAnalysis(text) {
        try {
            // Remove markdown code blocks if present
            let jsonText = text.trim();
            if (jsonText.includes('```')) {
                const match = jsonText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
                if (match) {
                    jsonText = match[1];
                }
            }

            const analysis = JSON.parse(jsonText);

            // Validate structure
            if (!analysis.genre) {
                throw new Error('Invalid analysis: missing genre');
            }

            // Map genre to style template
            const styleTemplate = this._mapToStyleTemplate(analysis.genre.primary);

            return {
                genre: analysis.genre,
                characters: analysis.characters || [],
                styleRecommendation: analysis.styleRecommendation || {},
                styleTemplate: styleTemplate
            };
        } catch (error) {
            console.error('Failed to parse genre analysis:', error);
            throw new Error('Failed to parse AI response: ' + error.message);
        }
    }

    _mapToStyleTemplate(primaryGenre) {
        const mapping = {
            'historical-palace': 'historical-palace',
            'historical-wuxia': 'historical-wuxia',
            'historical-fantasy': 'historical-wuxia',
            'historical-drama': 'historical-wuxia',
            'modern-romance': 'modern-romance',
            'modern-drama': 'modern-romance',
            'modern-office': 'modern-office',
            'action-thriller': 'action-thriller',
            'action': 'action-thriller',
            'comedy': 'comedy',
            'sci-fi': 'modern-romance' // Default to modern
        };

        return mapping[primaryGenre] || 'modern-romance';
    }

    _getDefaultGenre() {
        return {
            primary: 'modern-romance',
            subgenres: [],
            era: 'modern',
            formality: 'medium',
            tone: 'casual',
            confidence: 0.5
        };
    }

    /**
     * Get style guidelines for a genre template
     */
    getStyleGuidelines(styleTemplate) {
        const guidelines = {
            'historical-palace': {
                pronounExample: 'Thiếp xin cáo lui, bệ hạ',
                vocabularyExample: 'Hán Việt formal vocabulary',
                toneDescription: 'Imperial, very formal, respectful'
            },
            'historical-wuxia': {
                pronounExample: 'Tại hạ xin lỗi, nàng có khỏe không?',
                vocabularyExample: 'Classical Sino-Vietnamese',
                toneDescription: 'Poetic, elegant, archaic'
            },
            'modern-romance': {
                pronounExample: 'Anh xin lỗi, em có khỏe không?',
                vocabularyExample: 'Natural conversational Vietnamese',
                toneDescription: 'Warm, emotional, casual'
            },
            'modern-office': {
                pronounExample: 'Tôi xin lỗi, anh có khỏe không?',
                vocabularyExample: 'Professional business formal',
                toneDescription: 'Professional, polite'
            },
            'action-thriller': {
                pronounExample: 'Chạy ngay! Nguy hiểm!',
                vocabularyExample: 'Concise, punchy',
                toneDescription: 'Tense, urgent, direct'
            },
            'comedy': {
                pronounExample: 'Cậu điên rồi à?',
                vocabularyExample: 'Colloquial, slang acceptable',
                toneDescription: 'Humorous, playful, casual'
            }
        };

        return guidelines[styleTemplate] || guidelines['modern-romance'];
    }
}

// Export for Node.js (Electron main process)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GenreDetector;
}
