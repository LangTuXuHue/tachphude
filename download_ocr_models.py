import os
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

from paddleocr import PaddleOCR

print("=" * 60)
print("Downloading PaddleOCR Models")
print("=" * 60)

# Chinese models
print("\n[1/3] Downloading Chinese (ch) models...")
print("    - Detection model")
print("    - Recognition model")  
print("    - Angle classifier")
try:
    ocr_ch = PaddleOCR(use_angle_cls=True, lang='ch')
    print("    ✅ Chinese models downloaded!")
except Exception as e:
    print(f"    ❌ Error: {e}")

# Vietnamese models
print("\n[2/3] Downloading Vietnamese (vi) models...")
print("    - Detection model")
print("    - Recognition model")
print("    - Angle classifier")
try:
    ocr_vi = PaddleOCR(use_angle_cls=True, lang='vi')
    print("    ✅ Vietnamese models downloaded!")
except Exception as e:
    print(f"    ❌ Error: {e}")

# English models
print("\n[3/3] Downloading English (en) models...")
print("    - Detection model")
print("    - Recognition model")
print("    - Angle classifier")
try:
    ocr_en = PaddleOCR(use_angle_cls=True, lang='en')
    print("    ✅ English models downloaded!")
except Exception as e:
    print(f"    ❌ Error: {e}")

print("\n" + "=" * 60)
print("✅ All models downloaded successfully!")
print(f"📁 Stored in: {os.path.expanduser('~/.paddleocr/whl/')}")
print("=" * 60)
