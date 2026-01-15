# Quick fix script to disable PaddleOCR connectivity check
import os
import site

# Find paddleocr installation
site_packages = site.getsitepackages()[0]
network_file = os.path.join(site_packages, 'paddleocr', 'ppocr', 'utils', 'network.py')

print(f"Looking for: {network_file}")

if os.path.exists(network_file):
    # Read file
    with open(network_file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Check if already patched
    if 'PATCHED' in content:
        print("Already patched!")
    else:
        # Add at top of file
        patched_content = "# PATCHED - Skip connectivity check\nimport os\nos.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'\n\n" + content
        
        # Write back
        with open(network_file, 'w', encoding='utf-8') as f:
            f.write(patched_content)
        
        print("✅ Patched successfully!")
else:
    print(f"❌ File not found: {network_file}")
