#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Video Processor using FFmpeg
Handles video export with burned-in subtitles
"""

import sys
import os
import json
import subprocess
from pathlib import Path


class VideoProcessor:
    @staticmethod
    def burn_subtitles(video_path, subtitle_path, output_path, style_config):
        """
        Burn subtitles into video with custom styling
        Args:
            video_path: Path to input video
            subtitle_path: Path to SRT subtitle file
            output_path: Path to output video
            style_config: Dictionary with subtitle style settings
        """
        try:
            # Build FFmpeg subtitle filter
            font = style_config.get('font', 'Arial')
            color = style_config.get('color', '#ffffff').replace('#', '0x')
            size = style_config.get('size', 48)
            outline = style_config.get('outline', 2)
            y_position = style_config.get('yPosition', 80)
            
            # Calculate margin from bottom
            margin_v = int(y_position * 0.5)  # Roughly convert px to subtitle margin
            
            # Escape subtitle path for FFmpeg
            subtitle_path_escaped = subtitle_path.replace('\\', '/').replace(':', '\\\\:')
            
            # FFmpeg subtitle filter with styling
            subtitle_filter = (
                f"subtitles=\"{subtitle_path_escaped}\":"
                f"force_style='FontName={font},"
                f"FontSize={size},"
                f"PrimaryColour={color}FF,"
                f"OutlineColour=0x000000FF,"
                f"Outline={outline},"
                f"MarginV={margin_v}'"
            )
            
            print(json.dumps({
                'type': 'progress',
                'progress': 0.0,
                'message': 'Starting video export...'
            }), flush=True)
            
            # Run FFmpeg
            process = subprocess.Popen([
                'ffmpeg',
                '-i', video_path,
                '-vf', subtitle_filter,
                '-c:v', 'libx264',  # H.264 codec
                '-preset', 'medium',
                '-crf', '23',  # Quality (lower = better, 18-28 typical)
                '-c:a', 'copy',  # Copy audio without re-encoding
                '-y',  # Overwrite output
                output_path
            ], stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
            
            # Monitor progress
            duration = None
            for line in process.stderr:
                # Parse duration
                if 'Duration:' in line and duration is None:
                    try:
                        time_str = line.split('Duration:')[1].split(',')[0].strip()
                        h, m, s = time_str.split(':')
                        duration = int(h) * 3600 + int(m) * 60 + float(s)
                    except:
                        pass
                
                # Parse progress
                if 'time=' in line and duration:
                    try:
                        time_str = line.split('time=')[1].split()[0]
                        h, m, s = time_str.split(':')
                        current = int(h) * 3600 + int(m) * 60 + float(s)
                        progress = min(current / duration, 1.0)
                        
                        print(json.dumps({
                            'type': 'progress',
                            'progress': progress,
                            'message': f'Encoding: {int(progress * 100)}%'
                        }), flush=True)
                    except:
                        pass
            
            process.wait()
            
            if process.returncode == 0:
                return True
            else:
                error = process.stderr.read()
                raise Exception(f'FFmpeg failed: {error}')
                
        except subprocess.CalledProcessError as e:
            raise Exception(f'FFmpeg error: {e.stderr}')
        except FileNotFoundError:
            raise Exception('FFmpeg not found. Please install FFmpeg.')


def main():
    if len(sys.argv) < 5:
        print(json.dumps({
            'success': False,
            'error': 'Usage: video_processor.py export <video_path> <subtitle_path> <output_path> <style_json>'
        }))
        sys.exit(1)
    
    command = sys.argv[1]
    
    if command == 'export':
        video_path = sys.argv[2]
        subtitle_path = sys.argv[3]
        output_path = sys.argv[4]
        style_json = sys.argv[5] if len(sys.argv) > 5 else '{}'
        
        try:
            style_config = json.loads(style_json)
        except:
            style_config = {}
        
        if not os.path.exists(video_path):
            print(json.dumps({
                'success': False,
                'error': f'Video file not found: {video_path}'
            }))
            sys.exit(1)
        
        if not os.path.exists(subtitle_path):
            print(json.dumps({
                'success': False,
                'error': f'Subtitle file not found: {subtitle_path}'
            }))
            sys.exit(1)
        
        try:
            processor = VideoProcessor()
            processor.burn_subtitles(video_path, subtitle_path, output_path, style_config)
            
            print(json.dumps({
                'success': True,
                'output': output_path
            }))
            sys.exit(0)
        except Exception as e:
            print(json.dumps({
                'success': False,
                'error': str(e)
            }), file=sys.stderr)
            sys.exit(1)
    else:
        print(json.dumps({
            'success': False,
            'error': f'Unknown command: {command}'
        }))
        sys.exit(1)


if __name__ == '__main__':
    main()
