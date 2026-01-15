#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Download all faster-whisper models
"""

import os
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

from faster_whisper import WhisperModel

models = ['tiny', 'base', 'small', 'medium', 'large-v2']

print("=" * 70)
print("DOWNLOADING FASTER-WHISPER MODELS")
print("=" * 70)
print("\nThis will download all models for offline use.")
print("Total download size: ~5-6 GB")
print("Models will be cached in: C:\\Users\\tuan\\.cache\\huggingface\\hub")
print("\n" + "=" * 70 + "\n")

for model_name in models:
    print(f"\n[{models.index(model_name) + 1}/{len(models)}] Downloading model: {model_name}")
    print("-" * 70)
    
    try:
        # Download for CPU (int8)
        print(f"  → Downloading {model_name} (CPU/int8)...")
        model = WhisperModel(model_name, device='cpu', compute_type='int8')
        print(f"  ✓ {model_name} (CPU) downloaded successfully!")
        
        # Try GPU version if CUDA available
        try:
            print(f"  → Downloading {model_name} (GPU/float16)...")
            model = WhisperModel(model_name, device='cuda', compute_type='float16')
            print(f"  ✓ {model_name} (GPU) downloaded successfully!")
        except:
            print(f"  ℹ {model_name} (GPU) skipped (CUDA not available)")
            
    except Exception as e:
        print(f"  ✗ Error downloading {model_name}: {e}")
        continue

print("\n" + "=" * 70)
print("DOWNLOAD COMPLETE!")
print("=" * 70)
print("\nAll models are now cached locally.")
print("You can use STT offline without internet connection.")
print("\nModel sizes:")
print("  - tiny:   ~75 MB   (fastest, least accurate)")
print("  - base:   ~145 MB  (balanced)")
print("  - small:  ~483 MB  (good quality)")
print("  - medium: ~1.5 GB  (very good)")
print("  - large:  ~2.9 GB  (best quality)")
print("=" * 70)
