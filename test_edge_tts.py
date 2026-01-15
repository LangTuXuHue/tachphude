import edge_tts
import asyncio
import sys

async def test_tts():
    try:
        print("Testing edge-tts...")
        text = "Xin chào, đây là test giọng đọc"
        voice = "vi-VN-HoaiMyNeural"
        output = "test_edge_tts.mp3"
        
        print(f"Voice: {voice}")
        print(f"Text: {text}")
        
        # Create communicate object
        communicate = edge_tts.Communicate(text, voice)
        
        # Save with timeout
        print("Generating audio...")
        await asyncio.wait_for(communicate.save(output), timeout=30)
        
        print(f"✅ SUCCESS! Audio saved to: {output}")
        return True
        
    except asyncio.TimeoutError:
        print("❌ ERROR: Timeout after 30s")
        return False
    except Exception as e:
        print(f"❌ ERROR: {type(e).__name__}: {e}")
        return False

if __name__ == "__main__":
    success = asyncio.run(test_tts())
    sys.exit(0 if success else 1)
