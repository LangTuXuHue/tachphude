#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Translation Service using Google Gemini API
Translates subtitles to target language
"""

import sys
import json
import os
from typing import List, Dict

try:
    import google.generativeai as genai
except ImportError:
    print(json.dumps({
        'success': False,
        'error': 'google-generativeai not installed. Run: pip install google-generativeai'
    }))
    sys.exit(1)


class TranslationService:
    def __init__(self, api_key: str, model_name: str = 'gemini-2.5-flash'):
        """
        Initialize Gemini API
        Args:
            api_key: Google AI API key
            model_name: Model to use for translation
        """
        genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel(model_name)
        
    def translate_batch(self, subtitles: List[Dict], target_lang: str, batch_size: int = 500):
        """
        Translate subtitles in batches (optimized for paid API tier)
        Args:
            subtitles: List of subtitle dicts with 'text' field
            target_lang: Target language code (vi, en, zh, etc.)
            batch_size: Number of subtitles per batch (default 500 for paid tier)
        Returns:
            List of translated subtitles
        """
        
        total = len(subtitles)
        translated = []
        
        # Language names for better prompts
        lang_names = {
            'vi': 'Vietnamese (Tiếng Việt)',
            'en': 'English',
            'zh': 'Chinese (中文)',
            'ja': 'Japanese (日本語)',
            'ko': 'Korean (한국어)',
            'fr': 'French (Français)',
            'de': 'German (Deutsch)',
            'es': 'Spanish (Español)'
        }
        
        target_lang_name = lang_names.get(target_lang, target_lang)
        
        for i in range(0, total, batch_size):
            batch = subtitles[i:i+batch_size]
            batch_num = (i // batch_size) + 1
            total_batches = (total + batch_size - 1) // batch_size
            
            # Progress update
            progress = i / total
            print(json.dumps({
                'type': 'progress',
                'progress': progress,
                'message': f'Đang dịch batch {batch_num}/{total_batches} ({len(batch)} subtitles)'
            }), flush=True)
            
            # Create prompt
            prompt = self._create_translation_prompt(batch, target_lang_name)
            
            try:
                # Call Gemini API
                response = self.model.generate_content(prompt)
                
                # Log raw response for debugging
                print(json.dumps({
                    'type': 'debug',
                    'message': f'API Response preview: {response.text[:200]}...'
                }), flush=True)
                
                translations = self._parse_translations(response.text, len(batch))
                
                # Check if translations are different from originals
                if translations and translations[0] == batch[0]['text']:
                    print(json.dumps({
                        'type': 'warning',
                        'message': 'Translation matches original - API might not be translating!'
                    }), flush=True)
                
                # Update subtitles with translations
                for idx, translation in enumerate(translations):
                    if idx < len(batch):
                        translated_sub = batch[idx].copy()
                        translated_sub['translation'] = translation
                        translated.append(translated_sub)
                
                # NO DELAY - Optimized for paid API tier with high rate limits
                        
            except Exception as e:
                # On error, keep original text
                print(json.dumps({
                    'type': 'error',
                    'message': f'LỖI batch {batch_num}: {str(e)}'
                }), flush=True, file=sys.stderr)
                
                for sub in batch:
                    translated_sub = sub.copy()
                    translated_sub['translation'] = sub['text']  # Fallback to original
                    translated.append(translated_sub)
        
        return translated
    
    def _create_translation_prompt(self, batch: List[Dict], target_lang: str) -> str:
        """Create translation prompt for a batch"""
        texts = [sub['text'] for sub in batch]
        numbered_texts = '\n'.join([f"{i+1}. {text}" for i, text in enumerate(texts)])
        
        # Create clear examples based on target language
        examples = {
            'Vietnamese (Tiếng Việt)': 'Example:\nInput: "Hello, how are you?"\nOutput: "Xin chào, bạn khỏe không?"',
            'Chinese (中文)': 'Example:\nInput: "Hello, how are you?"\nOutput: "你好，你好吗？"',
            'Japanese (日本語)': 'Example:\nInput: "Hello, how are you?"\nOutput: "こんにちは、元気ですか？"'
        }
        
        example_text = examples.get(target_lang, '')
        
        prompt = f"""You are a professional subtitle translator. 

CRITICAL INSTRUCTION: You MUST translate ALL text below from English to {target_lang}. DO NOT keep the original English text.

{example_text}

RULES:
1. Translate EVERYTHING to {target_lang} - NO English allowed in output
2. Maintain natural, conversational tone in {target_lang}
3. Keep cultural context when appropriate
4. Preserve timing (don't add or remove content)
5. Output ONLY numbered translations in {target_lang}, no explanations
6. Format: number. translation_in_{target_lang.split()[0].lower()}

ORIGINAL ENGLISH SUBTITLES:
{numbered_texts}

NOW TRANSLATE TO {target_lang} (WRITE ONLY IN {target_lang}, NOT ENGLISH):"""
        
        return prompt
    
    def _parse_translations(self, response_text: str, expected_count: int) -> List[str]:
        """Parse translations from Gemini response"""
        lines = response_text.strip().split('\n')
        translations = []
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            # Remove numbering (1. 2. etc.)
            if '. ' in line:
                parts = line.split('. ', 1)
                if len(parts) == 2:
                    translations.append(parts[1].strip())
                else:
                    translations.append(line)
            else:
                translations.append(line)
        
        # Ensure we have enough translations
        while len(translations) < expected_count:
            translations.append('')
        
        return translations[:expected_count]


def main():
    if len(sys.argv) < 4:
        print(json.dumps({
            'success': False,
            'error': 'Usage: translation_service.py <api_key> <model> <target_lang> (subtitles via stdin)'
        }))
        sys.exit(1)
    
    api_key = sys.argv[1]
    model_name = sys.argv[2]
    target_lang = sys.argv[3]
    
    # Read subtitles from stdin
    try:
        subtitles_json = sys.stdin.read()
        subtitles = json.loads(subtitles_json)
    except json.JSONDecodeError as e:
        print(json.dumps({
            'success': False,
            'error': f'Invalid JSON from stdin: {str(e)}'
        }))
        sys.exit(1)
    
    try:
        service = TranslationService(api_key, model_name)
        translated = service.translate_batch(subtitles, target_lang)
        
        print(json.dumps({
            'success': True,
            'subtitles': translated
        }))
        sys.exit(0)
        
    except Exception as e:
        print(json.dumps({
            'success': False,
            'error': str(e)
        }), file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
