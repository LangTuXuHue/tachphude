#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
STT Service using faster-whisper
Transcribes audio to subtitles
"""

import sys
import os
import json
import subprocess
from faster_whisper import WhisperModel
from pathlib import Path


class STTService:
    def __init__(self, model_size='base'):
        """
        Initialize faster-whisper model
        Args:
            model_size: Model size (tiny, base, small, medium, large)
        """
        try:
            # Try CUDA first
            self.model = WhisperModel(
                model_size,
                device='cuda',
                compute_type='float16'
            )
            print(json.dumps({
                'type': 'progress',
                'message': 'Using GPU acceleration'
            }), flush=True, file=sys.stderr)
        except Exception as e:
            # Fallback to CPU
            self.model = WhisperModel(
                model_size,
                device='cpu',
                compute_type='int8'
            )
            print(json.dumps({
                'type': 'progress',
                'message': 'Using CPU (GPU not available)'
            }), flush=True, file=sys.stderr)

    def extract_audio(self, video_path, output_path):
        """
        Extract audio from video using ffmpeg
        Args:
            video_path: Path to video file
            output_path: Path to output audio file
        """
        try:
            subprocess.run([
                'ffmpeg',
                '-i', video_path,
                '-vn',  # No video
                '-acodec', 'pcm_s16le',  # WAV format
                '-ar', '16000',  # 16kHz sample rate
                '-ac', '1',  # Mono
                '-y',  # Overwrite output file
                output_path
            ], check=True, capture_output=True)
            return True
        except subprocess.CalledProcessError as e:
            print(f"FFmpeg error: {e.stderr.decode()}", file=sys.stderr)
            return False
        except FileNotFoundError:
            print("FFmpeg not found. Please install FFmpeg.", file=sys.stderr)
            return False

    def transcribe(self, audio_path, language='vi'):
        """
        Transcribe audio to text with timestamps
        Args:
            audio_path: Path to audio file
            language: Language code (vi, en, zh, ja, ko, etc.)
        Returns:
            List of subtitle dictionaries
        """
        print(json.dumps({
            'type': 'progress',
            'progress': 0.0,
            'message': 'Starting transcription...'
        }), flush=True, file=sys.stderr)

        # Enhanced VAD for better pause detection and segmentation
        segments, info = self.model.transcribe(
            audio_path,
            language=language,
            beam_size=5,
            vad_filter=True,  # Enable Voice Activity Detection
            vad_parameters=dict(
                threshold=0.3,                    # Lower = more sensitive to silence
                min_silence_duration_ms=200,      # 200ms pause = new subtitle
                min_speech_duration_ms=250,       # Minimum speech length to consider
            ),
            word_timestamps=True,                 # CRITICAL: Get word-level timing
            condition_on_previous_text=False      # Each segment independent
        )

        subtitles = []
        
        # Estimate duration for progress calculation
        # info.duration is total audio duration
        total_duration = info.duration if hasattr(info.duration, '__float__') else 100.0
        
        processed_duration = 0.0
        
        # Convert segments to subtitle format
        raw_segments = []
        for segment in segments:
            processed_duration = segment.end
            
            # Progress update
            progress = min(processed_duration / total_duration, 0.99)
            print(json.dumps({
                'type': 'progress',
                'progress': progress,
                'message': f'Transcribing... {int(progress * 100)}%'
            }), flush=True, file=sys.stderr)
            
            raw_segments.append({
                'start': segment.start,
                'end': segment.end,
                'text': segment.text.strip(),
                'words': [
                    {
                        'word': word.word,
                        'start': word.start,
                        'end': word.end
                    } for word in (segment.words or [])
                ] if hasattr(segment, 'words') and segment.words else []
            })
        
        # Apply smart segmentation to refine segments
        refined_segments = self.refine_segments(raw_segments)
        
        # Convert to subtitle format
        for idx, segment in enumerate(refined_segments):
            subtitles.append({
                'index': idx + 1,
                'startTime': segment['start'],
                'endTime': segment['end'],
                'text': segment['text'].strip(),
                'translation': ''
            })
        
        print(json.dumps({
            'type': 'progress',
            'progress': 1.0,
            'message': f'Completed! {len(subtitles)} subtitles generated'
        }), flush=True, file=sys.stderr)

        return subtitles

    def refine_segments(self, segments):
        """Smart segmentation: Force split long segments + merge short ones with gap check"""
        if not segments:
            return []
        
        refined = []
        for segment in segments:
            duration = segment['end'] - segment['start']
            
            # PRIORITY 1: Force split very long segments (>10s) - likely has large gaps
            if duration > 10:
                if segment.get('words'):
                    # Use word-level gaps for accurate splitting
                    sub_segs = self.split_by_word_gaps(segment, min_gap=2.0)
                    refined.extend(sub_segs)
                else:
                    # Fallback: time-based split
                    refined.extend(self.split_by_time(segment, max_duration=8))
            
            # PRIORITY 2: Split moderately long segments (>30s)
            elif duration > 30:
                refined.extend(self.split_by_words(segment, max_duration=15))
            
            # PRIORITY 3: Keep normal segments
            else:
                refined.append(segment)
        
        # PRIORITY 4: Merge short segments with gap check
        merged = []
        i = 0
        while i < len(refined):
            current = refined[i]
            current_dur = current['end'] - current['start']
            
            # Check if should merge with next
            if current_dur < 2 and i < len(refined) - 1:
                next_seg = refined[i + 1]
                
                # Calculate gap between segments
                gap = next_seg['start'] - current['end']
                
                # ONLY merge if gap < 1 second (fast speech, no pause)
                if gap < 1.0:
                    next_dur = next_seg['end'] - next_seg['start']
                    if current_dur + next_dur <= 30:
                        merged.append({
                            'start': current['start'],
                            'end': next_seg['end'],
                            'text': current['text'] + ' ' + next_seg['text'],
                            'words': current.get('words', []) + next_seg.get('words', [])
                        })
                        i += 2
                        continue
            
            merged.append(current)
            i += 1
        
        return merged

    def split_by_word_gaps(self, segment, min_gap=2.0):
        """
        Split segment at word gaps larger than min_gap seconds.
        This catches cases where VAD didn't split 10s+ pauses.
        """
        words = segment.get('words', [])
        if not words or len(words) < 2:
            return [segment]
        
        sub_segments = []
        current_text = []
        current_start = words[0]['start']
        
        for i, word in enumerate(words):
            current_text.append(word['word'].strip())
            
            is_last_word = (i == len(words) - 1)
            next_word = words[i + 1] if not is_last_word else None
            
            if next_word:
                # Calculate gap to next word
                gap = next_word['start'] - word['end']
                
                # Split if gap is large (likely different sentence/speaker)
                if gap > min_gap:
                    # Create segment from accumulated words
                    sub_segments.append({
                        'start': current_start,
                        'end': word['end'],
                        'text': ' '.join(current_text).strip(),
                        'words': []
                    })
                    # Reset for next segment
                    current_text = []
                    current_start = next_word['start']
            else:
                # Last word - create final segment
                sub_segments.append({
                    'start': current_start,
                    'end': word['end'],
                    'text': ' '.join(current_text).strip(),
                    'words': []
                })
        
        # Return split segments or original if no splits found
        return sub_segments if len(sub_segments) > 1 else [segment]

    def split_by_words(self, segment, max_duration=15):
        """Split long segment using word timestamps"""
        words = segment.get('words', [])
        if not words:
            return self.split_by_time(segment, max_duration)
        
        sub_segments = []
        current_text = []
        current_start = words[0]['start']
        
        for i, word in enumerate(words):
            current_text.append(word['word'].strip())
            is_last = (i == len(words) - 1)
            next_word = words[i + 1] if not is_last else None
            current_dur = word['end'] - current_start
            
            should_split = False
            if next_word:
                gap = next_word['start'] - word['end']
                if gap > 0.5 or current_dur > max_duration:
                    should_split = True
            else:
                should_split = True
            
            if should_split:
                sub_segments.append({
                    'start': current_start,
                    'end': word['end'],
                    'text': ' '.join(current_text).strip(),
                    'words': []
                })
                current_text = []
                if next_word:
                    current_start = next_word['start']
        
        return sub_segments if sub_segments else [segment]

    def split_by_time(self, segment, max_duration):
        """Fallback: Split by time when no word timestamps"""
        duration = segment['end'] - segment['start']
        if duration <= max_duration:
            return [segment]
        
        num_splits = int(duration / max_duration) + 1
        split_dur = duration / num_splits
        sub_segments = []
        text = segment['text']
        words = text.split()
        words_per = max(1, len(words) // num_splits)
        
        for i in range(num_splits):
            start = segment['start'] + (i * split_dur)
            end = segment['start'] + ((i + 1) * split_dur)
            start_idx = i * words_per
            end_idx = (i + 1) * words_per if i < num_splits - 1 else len(words)
            sub_text = ' '.join(words[start_idx:end_idx])
            if sub_text.strip():
                sub_segments.append({
                    'start': start,
                    'end': end,
                    'text': sub_text.strip(),
                    'words': []
                })
        return sub_segments

    def process_video(self, video_path, model_size, language):
        """
        Extract audio and transcribe video
        Args:
            video_path: Path to video file
            model_size: Whisper model size
            language: Language code
        Returns:
            List of subtitle dictionaries
        """
        # Extract audio
        audio_path = video_path + '.wav'
        
        print(json.dumps({
            'type': 'progress',
            'progress': 0.0,
            'message': 'Extracting audio...'
        }), flush=True, file=sys.stderr)
        
        if not self.extract_audio(video_path, audio_path):
            raise Exception('Failed to extract audio from video')
        
        try:
            # Transcribe
            subtitles = self.transcribe(audio_path, language)
            return subtitles
        finally:
            # Clean up audio file
            if os.path.exists(audio_path):
                os.remove(audio_path)


def main():
    if len(sys.argv) < 4:
        print(json.dumps({
            'success': False,
            'error': 'Usage: stt_service.py <video_path> <model_size> <language>'
        }), file=sys.stderr)
        sys.exit(1)
    
    video_path = sys.argv[1]
    model_size = sys.argv[2]
    language = sys.argv[3]
    
    if not os.path.exists(video_path):
        print(json.dumps({
            'success': False,
            'error': f'Video file not found: {video_path}'
        }), file=sys.stderr)
        sys.exit(1)
    
    try:
        service = STTService(model_size)
        subtitles = service.process_video(video_path, model_size, language)
        
        print(json.dumps({
            'type': 'complete',
            'subtitles': subtitles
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
