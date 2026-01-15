#!/usr/bin/env python3
# Test OCR detection on a specific frame
import os
import sys
import cv2

os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

from paddleocr import PaddleOCR

# Initialize OCR
print("Initializing PaddleOCR...")
ocr = PaddleOCR(lang='ch', show_log=False)

# Get video path from command line or use default
if len(sys.argv) > 1:
    video_path = sys.argv[1]
else:
    # Try to find a video
    test_paths = [
        "C:\\Users\\tuan\\Videos",
        "C:\\Users\\tuan\\Downloads",
        "C:\\Users\\tuan\\Desktop"
    ]
    
    video_path = None
    for path in test_paths:
        if os.path.exists(path):
            for file in os.listdir(path):
                if file.lower().endswith(('.mp4', '.mkv', '.avi')):
                    video_path = os.path.join(path, file)
                    break
        if video_path:
            break
    
    if not video_path:
        print("No video found. Usage: python test_frame_ocr.py <video_path>")
        sys.exit(0)

print(f"Testing video: {video_path}")

# Open video
cap = cv2.VideoCapture(video_path)
fps = cap.get(cv2.CAP_PROP_FPS)
total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

print(f"FPS: {fps}, Total frames: {total_frames}")

# Test at different time points
test_times = [16.5, 16.6, 16.7, 16.8, 16.9, 17.0]  # Around 16-17 seconds

print("\n" + "=" * 80)
print("Testing OCR at different timestamps:")
print("=" * 80)

for timestamp in test_times:
    frame_num = int(timestamp * fps)
    
    if frame_num >= total_frames:
        continue
    
    # Seek to frame
    cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num)
    ret, frame = cap.read()
    
    if not ret:
        continue
    
    h, w = frame.shape[:2]
    
    # Get bottom 20%
    bottom_region = frame[int(h*0.8):, :]
    
    print(f"\nTimestamp: {timestamp:.1f}s (frame #{frame_num})")
    
    # Run OCR
    result = ocr.ocr(bottom_region, cls=True)
    
    if result and result[0]:
        print(f"  Found {len(result[0])} text regions:")
        for i, line in enumerate(result[0]):
            if len(line) >= 2:
                text = line[1][0]
                confidence = line[1][1]
                print(f"    [{i+1}] '{text}' (confidence: {confidence:.3f})")
    else:
        print("  No text detected")

cap.release()

print("\n" + "=" * 80)
print("If '舊戰' appears in any frame, OCR is working.")
print("If not, the text might not be visible at these timestamps.")
print("=" * 80)
