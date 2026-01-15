# Enhanced diagnostic test for OCR
import cv2
import os
import sys

os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

print("=" * 70)
print("OCR Diagnostic Tool")
print("=" * 70)

# Get video path
if len(sys.argv) < 2:
    print("\nUsage: python debug_ocr.py <video_path> [timestamp]")
    print("Example: python debug_ocr.py video.mp4 4.2")
    sys.exit(0)

video_path = sys.argv[1]
timestamp = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0

print(f"\n1. Loading video: {video_path}")

if not os.path.exists(video_path):
    print(f"   ERROR: File not found!")
    sys.exit(1)

# Open video
cap = cv2.VideoCapture(video_path)

if not cap.isOpened():
    print("   ERROR: Cannot open video!")
    sys.exit(1)

fps = cap.get(cv2.CAP_PROP_FPS)
total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
duration = total_frames / fps if fps > 0 else 0

print(f"   ✓ Video info:")
print(f"     - FPS: {fps:.2f}")
print(f"     - Total frames: {total_frames}")
print(f"     - Duration: {duration:.2f}s")

# Validate timestamp
if timestamp >= duration:
    print(f"\n   WARNING: Timestamp {timestamp}s exceeds video duration {duration:.2f}s")
    timestamp = min(timestamp, duration - 0.5)
    print(f"   Using timestamp: {timestamp}s")

# Get frame
frame_num = int(timestamp * fps)
print(f"\n2. Extracting frame #{frame_num} at {timestamp}s...")

cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num)
ret, frame = cap.read()
cap.release()

if not ret or frame is None:
    print("   ERROR: Cannot read frame!")
    sys.exit(1)

h, w = frame.shape[:2]
print(f"   ✓ Frame size: {w}x{h}")

# Get bottom 20% (ROI)
roi_frame = frame[int(h*0.8):, :]
print(f"   ✓ ROI (bottom 20%): {roi_frame.shape[1]}x{roi_frame.shape[0]}")

# Initialize OCR
print(f"\n3. Initializing PaddleOCR...")
try:
    from paddleocr import PaddleOCR
    ocr = PaddleOCR(lang='ch', show_log=False)
    print("   ✓ PaddleOCR ready")
except Exception as e:
    print(f"   ERROR: {e}")
    sys.exit(1)

# Test original ROI
print(f"\n4. Running OCR on ORIGINAL ROI...")
result1 = ocr.ocr(roi_frame, cls=True)

if result1 and result1[0]:
    print(f"   ✓ Detected {len(result1[0])} text regions:")
    for i, line in enumerate(result1[0]):
        if len(line) >= 2:
            text = line[1][0]
            conf = line[1][1]
            status = "✓ PASS" if conf > 0.5 else "✗ REJECT"
            print(f"     [{i+1}] '{text}' (conf: {conf:.3f}) {status}")
else:
    print("   ✗ No text detected")

# Preprocess
print(f"\n5. Running OCR on PREPROCESSED ROI...")
upscaled = cv2.resize(roi_frame, (roi_frame.shape[1]*2, roi_frame.shape[0]*2), interpolation=cv2.INTER_CUBIC)
gray = cv2.cvtColor(upscaled, cv2.COLOR_BGR2GRAY)
clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
enhanced = clahe.apply(gray)
processed = cv2.cvtColor(enhanced, cv2.COLOR_GRAY2BGR)

result2 = ocr.ocr(processed, cls=True)

if result2 and result2[0]:
    print(f"   ✓ Detected {len(result2[0])} text regions:")
    for i, line in enumerate(result2[0]):
        if len(line) >= 2:
            text = line[1][0]
            conf = line[1][1]
            status = "✓ PASS" if conf > 0.5 else "✗ REJECT"
            print(f"     [{i+1}] '{text}' (conf: {conf:.3f}) {status}")
else:
    print("   ✗ No text detected")

# Summary
print("\n" + "=" * 70)
print("DIAGNOSIS COMPLETE")
print("=" * 70)

# Check for target text
all_texts_1 = [line[1][0] for line in (result1[0] if result1 and result1[0] else [])]
all_texts_2 = [line[1][0] for line in (result2[0] if result2 and result2[0] else [])]

combined_1 = ' '.join(all_texts_1) if all_texts_1 else ''
combined_2 = ' '.join(all_texts_2) if all_texts_2 else ''

print(f"\nCombined text (original): '{combined_1}'")
print(f"Combined text (preprocessed): '{combined_2}'")

if '舊戰' in combined_1 or '舊戰' in combined_2:
    print("\n✓ SUCCESS: '舊戰' was detected!")
elif '我要你' in combined_1 or '我要你' in combined_2:
    print("\n⚠ PARTIAL: '我要你' detected but '舊戰' missing")
    print("  Possible causes:")
    print("  - '舊戰' has confidence < 0.5 (check above)")
    print("  - '舊戰' is in a different text region")
    print("  - Font/style issue making OCR difficult")
else:
    print("\n✗ FAIL: Expected text not detected at this timestamp")
    print("  Try a different timestamp where the subtitle is visible")

print("=" * 70)
