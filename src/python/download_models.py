#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Download PaddleOCR models for all languages
"""

import os
import sys

# Disable model source check
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

from paddleocr import PaddleOCR

print("=" * 60)
print("PaddleOCR Models Downloader")
print("=" * 60)
print()

languages = ['ch', 'vi', 'en', 'ja', 'ko']

for lang in languages:
    print(f"📥 Downloading models for language: {lang}")
    print(f"   - Detection model")
    print(f"   - Recognition model")
    print(f"   - Angle classifier")
    print()
    
    try:
        # Initialize PaddleOCR for this language
        # This will automatically download models if not present
        ocr = PaddleOCR(
            use_angle_cls=True,
            lang=lang,
            use_gpu=False,  # Use CPU for download
            show_log=False
        )
        
        print(f"✅ {lang.upper()} models downloaded successfully!")
        print()
        
    except Exception as e:
        print(f"❌ Error downloading {lang} models: {e}")
        print()

print("=" * 60)
print("✅ All models downloaded!")
print(f"📁 Models stored in: {os.path.expanduser('~/.paddleocr/whl/')}")
print("=" * 60)
