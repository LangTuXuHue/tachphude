#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OCR Service using PaddleOCR
Extracts subtitles from video frames
"""

import sys
import os
import json
import cv2

# Disable PaddleOCR model source check to avoid connectivity errors
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'

from paddleocr import PaddleOCR
from pathlib import Path
import numpy as np


class OCRService:
    def __init__(self, language='ch'):
        """
        Initialize PaddleOCR
        Args:
            language: Language code (ch, vi, en, ja, ko, etc.)
        """
        try:
            # Use newer API - remove deprecated parameters
            self.ocr = PaddleOCR(
                lang=language,
                use_gpu=True,  # Will fall back to CPU if GPU not available
                show_log=False  # Disable debug logs to avoid JSON parsing issues
            )
        except Exception as e:
            # Fallback to CPU if GPU initialization fails
            try:
                self.ocr = PaddleOCR(
                    lang=language,
                    use_gpu=False,
                    show_log=False
                )
            except:
                # Last fallback - minimal parameters
                self.ocr = PaddleOCR(lang=language, show_log=False)

    def extract_frames(self, video_path, interval=0.5):
        """
        Extract frames from video at specified interval
        Args:
            video_path: Path to video file
            interval: Time interval between frames in seconds
        Returns:
            List of (frame, timestamp) tuples
        """
        cap = cv2.VideoCapture(video_path)
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration = frame_count / fps

        frames = []
        frame_interval = int(fps * interval)

        frame_number = 0
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_number % frame_interval == 0:
                timestamp = frame_number / fps
                frames.append((frame, timestamp))

            frame_number += 1

        cap.release()
        return frames

    def detect_subtitle_region(self, frame, custom_roi=None):
        """
        Detect subtitle region
        Args:
            frame: Video frame
            custom_roi: Optional dict with {x, y, width, height}
        Returns:
            Cropped frame containing subtitle region
        """
        if custom_roi:
            # Use custom ROI
            x = custom_roi['x']
            y = custom_roi['y']
            w = custom_roi['width']
            h = custom_roi['height']
            
            # Ensure within bounds
            height, width = frame.shape[:2]
            x = max(0, min(x, width))
            y = max(0, min(y, height))
            w = min(w, width - x)
            h = min(h, height - y)
            
            return frame[y:y+h, x:x+w]
        else:
            # Default: bottom 20% of frame
            height, width = frame.shape[:2]
            subtitle_region = frame[int(height * 0.8):, :]
            return subtitle_region
    
    def preprocess_for_ocr(self, image):
        """
        Preprocess image to improve OCR accuracy
        Simple upscaling only - no aggressive transformation
        """
        # Upscale 2x for better OCR
        height, width = image.shape[:2]
        upscaled = cv2.resize(image, (width * 2, height * 2), interpolation=cv2.INTER_CUBIC)
        
        return upscaled

    def extract_text(self, frame):
        """
        Extract text from frame using OCR
        Args:
            frame: Image frame
        Returns:
            Extracted text or None
        """
        try:
            # Preprocess image for better OCR
            processed_frame = self.preprocess_for_ocr(frame)
            
            result = self.ocr.ocr(processed_frame, cls=True)
            
            if result and result[0]:
                # Combine all detected text lines
                texts = []
                for line in result[0]:
                    if len(line) >= 2:
                        text = line[1][0].strip()  # Get text and strip whitespace
                        confidence = line[1][1]  # Get confidence
                        
                        # Balanced thresholds - prioritize quality over quantity
                        if confidence > 0.65:
                            # Accept medium-high confidence
                            if len(text) >= 1:
                                texts.append(text)
                        elif confidence > 0.55 and len(text) >= 3:
                            # Lower confidence only for longer text
                            texts.append(text)
                
                if texts:
                    combined = ' '.join(texts)
                    # Final check: accept even single characters for CJK
                    if len(combined.strip()) >= 1:
                        return combined
            
            return None
        except Exception as e:
            print(f"Error extracting text: {e}", file=sys.stderr)
            return None
    
    def text_similarity(self, text1, text2):
        """
        Calculate similarity between two strings (0.0 to 1.0)
        Uses Levenshtein-like distance ratio
        """
        if text1 == text2:
            return 1.0
        
        # Normalize: lowercase and strip
        t1 = text1.lower().strip()
        t2 = text2.lower().strip()
        
        if t1 == t2:
            return 1.0
        
        # Simple Levenshtein distance
        len1, len2 = len(t1), len(t2)
        if len1 == 0 or len2 == 0:
            return 0.0
        
        # Create distance matrix
        matrix = [[0] * (len2 + 1) for _ in range(len1 + 1)]
        
        for i in range(len1 + 1):
            matrix[i][0] = i
        for j in range(len2 + 1):
            matrix[0][j] = j
        
        for i in range(1, len1 + 1):
            for j in range(1, len2 + 1):
                cost = 0 if t1[i-1] == t2[j-1] else 1
                matrix[i][j] = min(
                    matrix[i-1][j] + 1,      # deletion
                    matrix[i][j-1] + 1,      # insertion
                    matrix[i-1][j-1] + cost  # substitution
                )
        
        distance = matrix[len1][len2]
        max_len = max(len1, len2)
        
        return 1.0 - (distance / max_len)

    def extract_subtitles(self, video_path, interval=0.5, custom_roi=None):
        """
        Extract subtitles from video
        Args:
            video_path: Path to video file
            interval: Frame extraction interval in seconds
            custom_roi: Optional custom ROI dict
        Returns:
            List of subtitle dictionaries
        """
        print(json.dumps({
            'type': 'progress',
            'progress': 0.0,
            'message': 'Extracting frames...'
        }), flush=True)

        frames = self.extract_frames(video_path, interval)
        total_frames = len(frames)
        
        subtitles = []
        current_text = None
        start_time = None
        
        for idx, (frame, timestamp) in enumerate(frames):
            # Send progress update
            progress = (idx + 1) / total_frames
            print(json.dumps({
                'type': 'progress',
                'progress': progress,
                'message': f'Processing frame {idx + 1}/{total_frames}'
            }), flush=True)
            
            # Detect subtitle region with custom ROI
            subtitle_region = self.detect_subtitle_region(frame, custom_roi)
            
            # Extract text
            text = self.extract_text(subtitle_region)
            
            if text:
                # Check if text is similar to current (allow small variations)
                is_same_subtitle = False
                if current_text is not None:
                    # Exact match
                    if text == current_text:
                        is_same_subtitle = True
                    # Or very similar (75% similarity - relaxed for better merging)
                    elif self.text_similarity(text, current_text) > 0.75:
                        is_same_subtitle = True
                        # Keep the longer/more complete version
                        if len(text) > len(current_text):
                            current_text = text
                
                if not is_same_subtitle:
                    # New/different subtitle detected
                    if current_text is not None:
                        # Save previous subtitle (with minimum duration check)
                        duration = timestamp - start_time
                        if duration >= 0.2:  # Minimum 0.2s - more permissive
                            subtitle = {
                                'index': len(subtitles) + 1,
                                'startTime': start_time,
                                'endTime': timestamp,
                                'text': current_text,
                                'translation': ''
                            }
                            subtitles.append(subtitle)
                            
                            # Emit subtitle in real-time
                            print(json.dumps({
                                'type': 'subtitle_detected',
                                'subtitle': subtitle
                            }), flush=True)
                    
                    # Start new subtitle
                    current_text = text
                    start_time = timestamp
            else:
                # No text detected
                if current_text is not None:
                    # End current subtitle
                    duration = timestamp - start_time
                    if duration >= 0.2:  # Minimum 0.2s - more permissive
                        subtitle = {
                            'index': len(subtitles) + 1,
                            'startTime': start_time,
                            'endTime': timestamp,
                            'text': current_text,
                            'translation': ''
                        }
                        subtitles.append(subtitle)
                        
                        # Emit subtitle in real-time
                        print(json.dumps({
                            'type': 'subtitle_detected',
                            'subtitle': subtitle
                        }), flush=True)
                    current_text = None
        
        # Add last subtitle if exists
        if current_text is not None:
            subtitles.append({
                'index': len(subtitles) + 1,
                'startTime': start_time,
                'endTime': timestamp + interval,
                'text': current_text,
                'translation': ''
            })
        
        return subtitles


def main():
    if len(sys.argv) < 3:
        print(json.dumps({
            'success': False,
            'error': 'Usage: ocr_service.py <video_path> <language> [interval] [roi_json]'
        }))
        sys.exit(1)
    
    video_path = sys.argv[1]
    language = sys.argv[2]
    interval = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
    
    # Parse ROI if provided
    custom_roi = None
    if len(sys.argv) > 4:
        try:
            custom_roi = json.loads(sys.argv[4])
        except:
            pass
    
    if not os.path.exists(video_path):
        print(json.dumps({
            'success': False,
            'error': f'Video file not found: {video_path}'
        }))
        sys.exit(1)
    
    try:
        service = OCRService(language)
        subtitles = service.extract_subtitles(video_path, interval, custom_roi)
        
        print(json.dumps({
            'success': True,
            'subtitles': subtitles
        }))
        sys.exit(0)
    except Exception as e:
        print(json.dumps({
            'success': False,
            'error': str(e)
        }), file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
