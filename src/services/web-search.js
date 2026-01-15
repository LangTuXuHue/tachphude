/**
 * Web Search Service for Character Analysis
 * Uses Gemini AI to search and extract character information from web sources
 */

class WebSearchService {
    constructor() {
        this.searchCache = new Map();
    }

    /**
     * Search for character information online
     * @param {string} movieName - Name of the movie/show
     * @param {string} apiKey - Gemini API key
     * @returns {Promise<Object>} Character data
     */
    async searchCharacters(movieName, apiKey) {
        if (!movieName || !movieName.trim()) {
            throw new Error('Movie name is required');
        }

        // Check cache
        const cacheKey = movieName.toLowerCase().trim();
        if (this.searchCache.has(cacheKey)) {
            console.log('Using cached search results');
            return this.searchCache.get(cacheKey);
        }

        try {
            // Dynamically load GoogleGenerativeAI
            // This works in Electron renderer because nodeIntegration is enabled
            let GoogleGenerativeAI;

            try {
                // Try to require the module
                const genAIModule = require('@google/generative-ai');
                GoogleGenerativeAI = genAIModule.GoogleGenerativeAI;
            } catch (requireError) {
                console.error('Failed to load @google/generative-ai:', requireError);
                throw new Error('Google Generative AI library not available. Please ensure dependencies are installed.');
            }

            const genAI = new GoogleGenerativeAI(apiKey);
            const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

            // Create comprehensive search and analysis prompt
            const prompt = this._createSearchPrompt(movieName);

            console.log(`[Web Search] Searching with Google Grounding: "${movieName}"`);

            // Use Google Search for Gemini 2.5 Flash
            const result = await model.generateContent({
                contents: [{
                    role: 'user',
                    parts: [{ text: prompt }]
                }],
                tools: [{
                    googleSearch: {}  // NEW: Simplified for Gemini 2.5
                }]
            });

            const response = await result.response;
            const text = response.text();

            // Log grounding metadata
            if (response.candidates && response.candidates[0]?.groundingMetadata) {
                const metadata = response.candidates[0].groundingMetadata;
                console.log('[Web Search] Grounding metadata:', {
                    queries: metadata.webSearchQueries,
                    chunks: metadata.groundingChunks?.length || 0
                });
            }

            // Parse AI response
            const characterData = this._parseSearchResponse(text);

            // Cache results
            this.searchCache.set(cacheKey, characterData);

            return characterData;
        } catch (error) {
            console.error('Web search error:', error);
            throw error;
        }
    }

    _createSearchPrompt(movieName) {
        return `Search Google for detailed character information about this movie/TV show:

**Title:** "${movieName}"

**INSTRUCTIONS:**
1. **Search the web** for this movie/TV series
2. Find reliable sources (IMDb, Wikipedia, fan wikis, etc.)
3. Extract accurate character information

**INFORMATION TO FIND:**
1. **Main Characters**: Full names (Chinese & English if applicable)
2. **Character Roles**: Protagonist, antagonist, supporting
3. **Relationships**: Parent-child, romantic, siblings, coworkers, master-disciple, etc.
4. **Context**: Genre, setting, era (for appropriate pronoun selection)

**VIETNAMESE PRONOUN SELECTION GUIDE:**
- Parent → Child: Parent uses "Con", child uses "Bố/Ba/Mẹ/Má"  
- Boss → Employee: Boss uses "Em/Anh/Chị", employee uses "Ông/Bà/Anh/Chị"
- Elder → Younger friend: "Em" ↔ "Anh/Chị"
- Romantic partners (male → female): "Anh" ↔ "Em"
- Siblings: Older uses "Em", younger uses "Anh/Chị"
- Formal/Stranger: "Tôi" ↔ "Ông/Bà/Anh/Chị"

IMPORTANT:
- If you don't have information about this movie/show, return an empty characters array
- Don't make up information - only use what you actually know
- Focus on main characters that appear frequently
- Use Vietnamese pronouns that match Vietnamese cultural norms

OUTPUT FORMAT (strict JSON only):
\`\`\`json
{
  "found": true/false,
  "source": "knowledge base / not found",
  "characters": [
    {
      "name": "Character Name",
      "role": "main|supporting",
      "description": "brief description if known",
      "relationships": [
        {
          "character": "Other Character Name",
          "type": "parent-child|romantic|coworker|friend|sibling|formal",
          "pronouns": {
            "self": "how this character refers to self",
            "other": "how this character addresses the other"
          }
        }
      ]
    }
  ]
}
\`\`\`

CRITICAL: Output ONLY the JSON, no explanations before or after.`;
    }

    _parseSearchResponse(text) {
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

            const data = JSON.parse(jsonText);

            // Validate structure
            if (!data.characters || !Array.isArray(data.characters)) {
                return {
                    found: false,
                    characters: [],
                    source: 'parse_error'
                };
            }

            // Add IDs and normalize data
            data.characters = data.characters.map((char, idx) => ({
                id: `char_web_${idx + 1}`,
                name: char.name || 'Unknown',
                role: char.role || 'supporting',
                description: char.description || '',
                appearances: 0, // Not available from web search
                relationships: (char.relationships || []).map(rel => ({
                    character: rel.character,
                    type: rel.type || 'formal',
                    pronouns: {
                        self: rel.pronouns?.self || 'Tôi',
                        other: rel.pronouns?.other || 'Bạn'
                    }
                }))
            }));

            return {
                found: data.found !== false,
                source: data.source || 'knowledge_base',
                characters: data.characters
            };

        } catch (error) {
            console.error('Failed to parse search response:', error);
            console.error('Response text:', text);

            return {
                found: false,
                characters: [],
                source: 'parse_error',
                error: error.message
            };
        }
    }

    /**
     * Clear search cache
     */
    clearCache() {
        this.searchCache.clear();
    }
}

// Export for browser context
if (typeof module !== 'undefined' && module.exports) {
    module.exports = WebSearchService;
}
