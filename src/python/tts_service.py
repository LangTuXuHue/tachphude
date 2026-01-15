import edge_tts
import asyncio
import sys
import json
import os

class TTSService:
    """Text-to-Speech service using edge-tts"""
    
    def __init__(self):
        self.available_voices = {
            'vi-VN-HoaiMyNeural': {'name': 'Hoài My (Nữ)', 'gender': 'Female', 'lang': 'vi-VN'},
            'vi-VN-NamMinhNeural': {'name': 'Nam Minh (Nam)', 'gender': 'Male', 'lang': 'vi-VN'}
        }
    
    async def synthesize(self, text, voice='vi-VN-HoaiMyNeural', output_file='temp_tts.mp3'):
        """
        Convert text to speech and save as MP3
        Args:
            text: Text to speak
            voice: Voice name (default: Vietnamese female)
            output_file: Output file path
        Returns:
            Path to generated audio file
        """
        try:
            # Create TTS communicate object
            communicate = edge_tts.Communicate(text, voice)
            
            # Save to file
            await communicate.save(output_file)
            
            return output_file
        except Exception as e:
            raise Exception(f'TTS failed: {str(e)}')
    
    async def list_voices(self, language='vi'):
        """List available voices for a language"""
        voices = await edge_tts.VoicesManager.create()
        lang_voices = voices.find(Language=language)
        return lang_voices

def main():
    """Main entry point for TTS service"""
    if len(sys.argv) < 2:
        print(json.dumps({
            'success': False,
            'error': 'Usage: tts_service.py <text> [voice] [output_file]'
        }), file=sys.stderr)
        sys.exit(1)
    
    text = sys.argv[1]
    voice = sys.argv[2] if len(sys.argv) > 2 else 'vi-VN-HoaiMyNeural'
    output_file = sys.argv[3] if len(sys.argv) > 3 else 'temp_tts.mp3'
    
    try:
        service = TTSService()
        
        # Run async synthesis
        audio_file = asyncio.run(service.synthesize(text, voice, output_file))
        
        # Return success with file path
        print(json.dumps({
            'success': True,
            'audioFile': os.path.abspath(audio_file)
        }), flush=True)
        
        sys.exit(0)
    except Exception as e:
        print(json.dumps({
            'success': False,
            'error': str(e)
        }), file=sys.stderr)
        sys.exit(1)

if __name__ == '__main__':
    main()
