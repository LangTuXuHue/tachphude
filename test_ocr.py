#!/usr/bin/env python3
# Test OCR service directly
import sys
import os

os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

print("=" * 60)
print("Testing OCR Service")
print("=" * 60)

# Test imports
print("\n1. Testing imports...")
try:
    from paddleocr import PaddleOCR
    print("   ✓ PaddleOCR imported")
except Exception as e:
    print(f"   ✗ Failed to import PaddleOCR: {e}")
    sys.exit(1)

try:
    import cv2
    print("   ✓ OpenCV imported")
except Exception as e:
    print(f"   ✗ Failed to import OpenCV: {e}")
    sys.exit(1)

# Test OCR initialization
print("\n2. Initializing PaddleOCR...")
try:
    ocr = PaddleOCR(lang='ch')
    print("   ✓ PaddleOCR initialized successfully")
except Exception as e:
    print(f"   ✗ Failed to initialize: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

# Check if test video exists
print("\n3. Checking for test video...")
test_video = None
common_paths = [
    "C:\\Users\\tuan\\Videos",
    "C:\\Users\\tuan\\Downloads",
    "C:\\Users\\tuan\\Desktop"
]

for path in common_paths:
    if os.path.exists(path):
        for file in os.listdir(path):
            if file.lower().endswith(('.mp4', '.mkv', '.avi')):
                test_video = os.path.join(path, file)
                print(f"   ✓ Found video: {file}")
                break
    if test_video:
        break

if not test_video:
    print("   ! No test video found. Please provide video path:")
    print("   Usage: python test_ocr.py <video_path>")
    if len(sys.argv) > 1:
        test_video = sys.argv[1]
        if not os.path.exists(test_video):
            print(f"   ✗ Video not found: {test_video}")
            sys.exit(1)
    else:
        sys.exit(0)

# Test video reading
print("\n4. Testing video reading...")
try:
    cap = cv2.VideoCapture(test_video)
    ret, frame = cap.read()
    cap.release()
    
    if ret:
        h, w = frame.shape[:2]
        print(f"   ✓ Video readable: {w}x{h}")
    else:
        print("   ✗ Could not read video frame")
        sys.exit(1)
except Exception as e:
    print(f"   ✗ Video read error: {e}")
    sys.exit(1)

# Test OCR on frame
print("\n5. Testing OCR on sample frame...")
try:
    # Get bottom region
    region = frame[int(h*0.8):, :]
    result = ocr.ocr(region, cls=True)
    
    if result and result[0]:
        print(f"   ✓ OCR detected {len(result[0])} text regions")
        for line in result[0][:3]:  # Show first 3
            if len(line) >= 2:
                text = line[1][0]
                conf = line[1][1]
                print(f"      - '{text}' (confidence: {conf:.2f})")
    else:
        print("   ! No text detected (normal if no subtitles in frame)")
except Exception as e:
    print(f"   ✗ OCR failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("\n" + "=" * 60)
print("✅ All tests passed! OCR service is working.")
print("=" * 60)
