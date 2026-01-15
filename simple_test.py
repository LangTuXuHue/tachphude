# Simple OCR test - ASCII only output
import cv2, os, sys
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

video = sys.argv[1]
ts = float(sys.argv[2]) if len(sys.argv) > 2 else 1.5

cap = cv2.VideoCapture(video)
fps = cap.get(cv2.CAP_PROP_FPS)
cap.set(cv2.CAP_PROP_POS_FRAMES, int(ts * fps))
ret, frame = cap.read()
cap.release()

if not ret:
    print("Cannot read frame")
    sys.exit(1)

h, w = frame.shape[:2]
roi = frame[int(h*0.8):, :]

print(f"\nVideo: {os.path.basename(video)}")
print(f"Timestamp: {ts}s | Frame size: {w}x{h}")
print("\nTesting OCR...")

from paddleocr import PaddleOCR
ocr = PaddleOCR(lang='ch', show_log=False)

# Test 1: Original
print("\n[TEST 1] Original ROI:")
r1 = ocr.ocr(roi, cls=True)
if r1 and r1[0]:
    for i, line in enumerate(r1[0]):
        text, conf = line[1][0], line[1][1]
        status = "PASS" if conf > 0.5 else "FAIL"
        print(f"  {i+1}. conf={conf:.3f} [{status}] text={repr(text)}")
    combined = ' '.join([line[1][0] for line in r1[0] if line[1][1] > 0.5])
    print(f"\n  => Combined (conf>0.5): {repr(combined)}")
else:
    print("  No text detected")

# Test 2: Preprocessed
print("\n[TEST 2] Preprocessed (upscale + CLAHE):")
up = cv2.resize(roi, (roi.shape[1]*2, roi.shape[0]*2), interpolation=cv2.INTER_CUBIC)
gray = cv2.cvtColor(up, cv2.COLOR_BGR2GRAY)
clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
proc = cv2.cvtColor(clahe.apply(gray), cv2.COLOR_GRAY2BGR)

r2 = ocr.ocr(proc, cls=True)
if r2 and r2[0]:
    for i, line in enumerate(r2[0]):
        text, conf = line[1][0], line[1][1]
        status = "PASS" if conf > 0.5 else "FAIL"
        print(f"  {i+1}. conf={conf:.3f} [{status}] text={repr(text)}")
    combined = ' '.join([line[1][0] for line in r2[0] if line[1][1] > 0.5])
    print(f"\n  => Combined (conf>0.5): {repr(combined)}")
else:
    print("  No text detected")

print("\n" + "="*60)
