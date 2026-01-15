/**
 * Character Analysis Service
 * Analyzes subtitles to extract character relationships and suggest Vietnamese pronouns
 */

class CharacterAnalysisService {
    constructor() {
        this.characters = [];
        this.relationships = [];
    }

    /**
     * Analyze subtitles to extract characters and relationships
     * @param {Array} subtitles - Array of subtitle objects
     * @param {string} apiKey - Gemini API key
     * @returns {Promise<Object>} Analysis results
     */
    async analyzeCharacters(subtitles, apiKey) {
        if (!subtitles || subtitles.length === 0) {
            throw new Error('No subtitles to analyze');
        }

        // Dynamically load Google Generative AI
        let GoogleGenerativeAI;
        try {
            if (typeof require !== 'undefined') {
                // Node.js/Electron context
                const genAIModule = require('@google/generative-ai');
                GoogleGenerativeAI = genAIModule.GoogleGenerativeAI;
            } else {
                throw new Error('require not available');
            }
        } catch (e) {
            throw new Error('Google Generative AI library not available: ' + e.message);
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

        // Extract text from subtitles
        const dialogues = subtitles
            .map((sub, idx) => `${idx + 1}. ${sub.text || sub.translation || ''}`)
            .join('\n');

        const prompt = this._createAnalysisPrompt(dialogues);

        try {
            const result = await model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();

            // Parse AI response
            const analysis = this._parseAnalysisResponse(text);

            this.characters = analysis.characters;
            this.relationships = analysis.relationships;

            return analysis;
        } catch (error) {
            console.error('Character analysis error:', error);
            throw error;
        }
    }

    _createAnalysisPrompt(dialogues) {
        return `You are an expert at analyzing character relationships in movie/TV subtitles with deep knowledge of Vietnamese pronoun systems.

Analyze these subtitles:

${dialogues}

TASK:
1. **DETECT GENRE**: Determine if MODERN or HISTORICAL/PERIOD drama (cổ trang, vũ hiệp, cung đình)
2. Identify characters and relationships
3. Suggest Vietnamese pronouns MATCHING THE GENRE

VIETNAMESE PRONOUN RULES:

**MODERN DRAMAS:**
- Parent→Child: "Bố/Mẹ" ↔ "Con"
- Siblings: "Anh/Chị" ↔ "Em"
- Romance: "Anh" ↔ "Em"  
- Friends: "Mình/Tớ" ↔ "Cậu/Bạn"
- Formal: "Tôi" ↔ "Anh/Chị"

**HISTORICAL/PERIOD DRAMAS (CỔ TRANG):**
- Emperor: "Trẫm" → subjects: "Bệ hạ"
- Emperor: "Hoàng thượng" ← consort: "Thần thiếp"
- Official: "Vi thần" → emperor: "Bệ hạ"
- Parent: "Phụ thân/Mẫu thân" ↔ child: "Nhi/Con"
- Siblings: "Huynh trưởng/Ca ca" ↔ "Đệ đệ"
-Husband: "Phu quân/Nàng" ↔ wife: "Thiếp"
- Master: "Sư phụ" ↔ disciple: "Đồ nhi/Đệ tử"
- Friends: "Tại hạ" ↔ "Các hạ"

DETECTION HINTS:
- Historical: Classical Chinese names, palace/court, martial arts, formal ancient language
- Modern: Contemporary names, modern settings, casual speech

PRONOUN RULES based on genre detected:

**FOR HISTORICAL/古装 (Cổ trang/Huyền Huyễn/Kiếm Hiệp/Tiên Hiệp):**
Use ONLY classical Chinese-style Vietnamese pronouns:
- Siblings: 
  * Younger sister → Elder sister: "Muội muội" → "Tỷ tỷ" (NOT "Em" → "Chị" modern)
  * Younger brother → Elder brother: "Tiểu đệ" → "Huynh trưởng"
  * Elder sister → Younger sister: "Tỷ tỷ" → "Muội muội"
- Romantic:
  * Man → Woman: "Tại hạ" → "Nàng"
  * Woman → Man: "Thiếp" → "Công tử/Thiếu gia"
- Master-Disciple:
  * Disciple → Master: "Đồ nhi" → "Sư phụ"
  * Master → Disciple: "Vi sư" → "Đồ nhi"
- Parent-Child:
  * Child → Father: "Hài nhi" → "Phụ vương"
  * Child → Mother: "Hài nhi" → "Mẫu thân"
- Emperor-Subject:
  * Subject → Emperor: "Bệ hạ" → "Trẫm"
  * Emperor → Subject: "Trẫm" → "Khanh"

**FOR MODERN/现代 (Hiện đại):**
Use standard Vietnamese pronouns:
- Siblings: "Em" ↔ "Anh/Chị"
- Romantic: "Em" ↔ "Anh", "Tôi" ↔ "Cậu"
- Parents: "Con" → "Bố/Mẹ"
- Friends: "Tôi" ↔ "Cậu", "Mình"

CRITICAL: Match pronoun style to detected genre!

OUTPUT (JSON only):
\`\`\`json
{
  "genre": "historical|modern",
  "characters": [{
    "name": "Name",
    "role": "main|supporting",
    "appearances": 10,
    "relationships": [{
      "character": "Other Name",
      "type": "emperor-subject|parent-child|romantic|siblings|master-disciple|formal",
      "pronouns": {
        "self": "genre-appropriate from list above",
        "other": "genre-appropriate from list above"
      }
    }]
  }]
}
\`\`\`

CRITICAL: Output ONLY JSON. Use classical pronouns for historical genre!`;
    }

    _parseAnalysisResponse(text) {
        try {
            // Extract JSON from response
            let jsonText = text.trim();

            // Remove markdown code blocks if present
            if (jsonText.includes('```')) {
                const match = jsonText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
                if (match) {
                    jsonText = match[1];
                }
            }

            const analysis = JSON.parse(jsonText);

            // Validate and structure data
            if (!analysis.characters || !Array.isArray(analysis.characters)) {
                throw new Error('Invalid analysis format: missing characters array');
            }

            // Add IDs to characters
            analysis.characters = analysis.characters.map((char, idx) => ({
                id: `char_${idx + 1}`,
                name: char.name || 'Unknown',
                role: char.role || 'supporting',
                appearances: char.appearances || 0,
                relationships: (char.relationships || []).map(rel => ({
                    character: rel.character,
                    type: rel.type || 'formal',
                    pronouns: {
                        self: rel.pronouns?.self || 'Tôi',
                        other: rel.pronouns?.other || 'Bạn'
                    }
                }))
            }));

            return analysis;
        } catch (error) {
            console.error('Failed to parse analysis response:', error);
            console.error('Response text:', text);

            // Return empty result on parse error
            return {
                characters: [],
                error: 'Failed to parse AI response: ' + error.message
            };
        }
    }

    /**
     * Build character context for translation
     * @returns {string} Context string for translation prompt
     */
    buildTranslationContext() {
        if (!this.characters || this.characters.length === 0) {
            return '';
        }

        let context = '\n\n=== CHARACTER PRONOUN GUIDE ===\n';
        context += 'Use these Vietnamese pronouns consistently throughout translation:\n\n';

        this.characters.forEach(char => {
            if (char.relationships && char.relationships.length > 0) {
                context += `${char.name}:\n`;
                char.relationships.forEach(rel => {
                    context += `  • When speaking to ${rel.character}: uses "${rel.pronouns.self}" (self) and "${rel.pronouns.other}" (other)\n`;
                });
                context += '\n';
            }
        });

        context += '=== END CHARACTER GUIDE ===\n\n';
        return context;
    }

    /**
     * Save analysis results to localStorage
     * @param {string} videoName - Video identifier  
     */
    saveAnalysis(videoName) {
        const data = {
            characters: this.characters,
            timestamp: new Date().toISOString(),
            videoName: videoName
        };
        localStorage.setItem('character_analysis', JSON.stringify(data));
        console.log('Character analysis saved:', data);
    }

    /**
     * Load saved analysis from localStorage
     * @returns {boolean} Success status
     */
    loadSavedAnalysis() {
        const saved = localStorage.getItem('character_analysis');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                this.characters = data.characters || [];
                console.log('Loaded character analysis:', data);
                return true;
            } catch (e) {
                console.error('Failed to load saved analysis:', e);
                return false;
            }
        }
        return false;
    }

    /**
     * Clear analysis data
     */
    clear() {
        this.characters = [];
        this.relationships = [];
        localStorage.removeItem('character_analysis');
    }
}

// Export for Node.js (Electron main process)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CharacterAnalysisService;
}
