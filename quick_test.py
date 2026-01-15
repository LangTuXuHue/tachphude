# Quick diagnostic test for OCR
import cv2
import os
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

from paddleocr import PaddleOCR

# Init
ocr = PaddleOCR(lang='ch', show_log=False)

# Get video
import sys
if len(sys.argv) < 2:
    print("Usage: python quick_test.py <video_path> <timestamp>")
    print("Example: python quick_test.py video.mp4 4.2")
    sys.exit(0)

video_path = sys.argv[1]
timestamp = float(sys.argv[2]) if len(sys.argv) > 2 else 4.0

cap = cv2.VideoCapture(video_path)
fps = cap.get(cv2.CAP_PROP_FPS)

# Get frame at timestamp
frame_num = int(timestamp * fps)
cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num)
ret, frame = cap.read()
cap.release()

if not ret:
    print("Cannot read frame")
    sys.exit(1)

h, w = frame.shape[:2]
print(f"\nFrame at {timestamp}s:")
print(f"Size: {w}x{h}")

# Get bottom 20%
bottom = frame[int(h*0.8):, :]

# Upscale
upscaled = cv2.resize(bottom, (bottom.shape[1]*2, bottom.shape[0]*2), interpolation=cv2.INTER_CUBIC)

# CLAHE
gray = cv2.cvtColor(upscaled, cv2.COLOR_BGR2GRAY)
clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
enhanced = clahe.apply(gray)
processed = cv2.cvtColor(enhanced, cv2.COLOR_GRAY2BGR)

# Test both
print("\n1. Original bottom region:")
result1 = ocr.ocr(bottom, cls=True)
if result1 and result1[0]:
    for line in result1[0]:
        if len(line) >= 2:
            print(f"  '{line[1][0]}' (conf: {line[1][1]:.3f})")
else:
    print("  No text")

print("\n2. Preprocessed (upscale + CLAHE):")
result2 = ocr.ocr(processed, cls=True)
if result2 and result2[0]:
    for line in result2[0]:
        if len(line) >= 2:
            print(f"  '{line[1][0]}' (conf: {line[1][1]:.3f})")
else:
    print("  No text")

print("\n" + "="*60)
print("If '我要你舊戰' appears with conf > 0.5, OCR is working.")
print("If not, the character might not be visible or font issue.")
print("="*60)
