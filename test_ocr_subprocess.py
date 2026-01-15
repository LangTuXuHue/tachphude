# Test calling OCR service exactly like the app does
import subprocess
import json
import os

# Sample video (use any video you have)
test_videos = [
    "C:\\Users\\tuan\\Videos",
    "C:\\Users\\tuan\\Downloads",
    "C:\\Users\\tuan\\Desktop"
]

video_path = None
for path in test_videos:
    if os.path.exists(path):
        for file in os.listdir(path):
            if file.lower().endswith(('.mp4', '.mkv', '.avi')):
                video_path = os.path.join(path, file)
                break
    if video_path:
        break

if not video_path:
    print("No test video found. Skipping test.")
    exit(0)

print(f"Testing with video: {video_path}")
print("=" * 60)

# Test 1: Without ROI
print("\n1. Testing OCR without ROI...")
cmd = [
    'python',
    'src/python/ocr_service.py',
    video_path,
    'ch',
    '0.5'
]

print(f"Command: {' '.join(cmd)}")

env = os.environ.copy()
env['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

try:
    result = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=60,
        env=env
    )
    
    print(f"Exit code: {result.returncode}")
    
    if result.returncode == 0:
        try:
            data = json.loads(result.stdout)
            print(f"✓ Success! Found {len(data.get('subtitles', []))} subtitles")
        except:
            print(f"✓ Process completed")
            print(f"Output: {result.stdout[:200]}")
    else:
        print(f"✗ Failed")
        print(f"Error: {result.stderr[:500]}")
        
except subprocess.TimeoutExpired:
    print("✗ Timeout (60s)")
except Exception as e:
    print(f"✗ Exception: {e}")

# Test 2: With ROI
print("\n2. Testing OCR with ROI...")
roi = json.dumps({"x": 100, "y": 200, "width": 640, "height": 180})
cmd.append(roi)

print(f"Command: {' '.join(cmd)}")

try:
    result = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=60,
        env=env
    )
    
    print(f"Exit code: {result.returncode}")
    
    if result.returncode == 0:
        try:
            data = json.loads(result.stdout)
            print(f"✓ Success! Found {len(data.get('subtitles', []))} subtitles")
        except:
            print(f"✓ Process completed")
            print(f"Output: {result.stdout[:200]}")
    else:
        print(f"✗ Failed")
        print(f"Error: {result.stderr[:500]}")
        
except subprocess.TimeoutExpired:
    print("✗ Timeout (60s)")
except Exception as e:
    print(f"✗ Exception: {e}")

print("\n" + "=" * 60)
