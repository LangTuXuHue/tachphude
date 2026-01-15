const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const TranslationService = require('./src/services/translation-service');

let mainWindow;
let pythonProcess = null;


function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 600,
    backgroundColor: '#1a1a1a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'src/renderer/assets/icon.png')
  });

  mainWindow.loadFile('src/renderer/index.html');

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  // Kill Python process on quit
  if (pythonProcess) {
    pythonProcess.kill();
  }
});

// File dialog handlers
ipcMain.handle('open-video-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      {
        name: 'Media Files',
        extensions: [
          // Video formats
          'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm',
          // Audio formats
          'mp3', 'wav', 'm4a', 'flac', 'aac', 'ogg', 'wma'
        ]
      }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('open-subtitle-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Subtitle Files', extensions: ['srt', 'ass', 'ssa', 'vtt'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('save-subtitle-dialog', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'subtitles.srt',
    filters: [
      { name: 'SRT Subtitle', extensions: ['srt'] }
    ]
  });

  if (!result.canceled && result.filePath) {
    return result.filePath;
  }
  return null;
});

ipcMain.handle('save-video-dialog', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'output.mp4',
    filters: [
      { name: 'MP4 Video', extensions: ['mp4'] }
    ]
  });

  if (!result.canceled && result.filePath) {
    return result.filePath;
  }
  return null;
});

// Read file content
ipcMain.handle('read-file', async (event, filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return { success: true, content };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Write file content
ipcMain.handle('write-file', async (event, filePath, content) => {
  try {
    fs.writeFileSync(filePath, content, 'utf-8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});


// Character Analysis IPC Handler
ipcMain.handle('analyze-characters', async (event, { subtitles, apiKey }) => {
  try {
    const CharacterAnalysisService = require('./src/services/character-analysis.js');
    const analysisService = new CharacterAnalysisService();
    const result = await analysisService.analyzeCharacters(subtitles, apiKey);
    return { success: true, data: result };
  } catch (error) {
    console.error('Character analysis IPC error:', error);
    return { success: false, error: error.message };
  }
});

// Web Search IPC Handler
ipcMain.handle('search-characters', async (event, { movieName, apiKey }) => {
  try {
    const WebSearchService = require('./src/services/web-search.js');
    const searchService = new WebSearchService();
    const result = await searchService.searchCharacters(movieName, apiKey);
    return { success: true, data: result };
  } catch (error) {
    console.error('Web search IPC error:', error);
    return { success: false, error: error.message };
  }
});

// Genre Detection + Character Analysis from Movie Title
ipcMain.handle('analyze-movie-genre', async (event, { movieTitle, sampleSubtitles, apiKey }) => {
  try {
    const GenreDetector = require('./src/services/genre-detector.js');
    const detector = new GenreDetector(apiKey);
    const result = await detector.analyzeMovie(movieTitle, sampleSubtitles);
    return { success: true, data: result };
  } catch (error) {
    console.error('Genre detection IPC error:', error);
    return { success: false, error: error.message };
  }
});

// Python process management
ipcMain.handle('run-python-script', async (event, scriptName, args) => {
  return new Promise((resolve, reject) => {
    const pythonPath = process.platform === 'win32' ? 'python' : 'python3';
    const scriptPath = path.join(__dirname, 'src', 'python', scriptName);

    // Set environment variable to disable PaddleOCR connectivity check
    const env = { ...process.env, DISABLE_MODEL_SOURCE_CHECK: 'True' };

    pythonProcess = spawn(pythonPath, [scriptPath, ...args], { env });

    let outputData = '';
    let errorData = '';

    pythonProcess.stdout.on('data', (data) => {
      const message = data.toString();
      outputData += message;

      // Send progress and subtitle updates to renderer
      try {
        const jsonMessage = JSON.parse(message);
        if (jsonMessage.type === 'progress') {
          mainWindow.webContents.send('python-progress', jsonMessage);
        } else if (jsonMessage.type === 'subtitle_detected') {
          mainWindow.webContents.send('subtitle-detected', jsonMessage.subtitle);
        }
      } catch (e) {
        // Not JSON, ignore
      }
    });

    pythonProcess.stderr.on('data', (data) => {
      const message = data.toString();
      errorData += message;

      // Try to parse progress from stderr (progress messages go to stderr now)
      try {
        const jsonMessage = JSON.parse(message);
        if (jsonMessage.type === 'progress') {
          // Forward progress to renderer
          mainWindow.webContents.send('python-progress', jsonMessage);
        } else {
          // Not progress JSON, log as error
          console.error('Python Error:', message);
        }
      } catch (e) {
        // Not JSON, log as regular error
        console.error('Python Error:', message);
      }
    });

    pythonProcess.on('close', (code) => {
      pythonProcess = null;

      if (code === 0) {
        try {
          // Split output by lines and find the last valid JSON
          const lines = outputData.trim().split('\n');
          let result = null;

          // Try to parse from last line backwards (final result should be last)
          for (let i = lines.length - 1; i >= 0; i--) {
            try {
              const parsed = JSON.parse(lines[i]);
              // Check if this is the final result (has success/error field)
              if (parsed.hasOwnProperty('success') && parsed.hasOwnProperty('subtitles')) {
                result = parsed;
                break;
              }
            } catch (e) {
              // Not JSON, continue
            }
          }

          if (result) {
            resolve({ success: true, data: result });
          } else {
            // Fallback: try parsing entire output
            const parsed = JSON.parse(outputData);
            resolve({ success: true, data: parsed });
          }
        } catch (e) {
          console.error('Failed to parse OCR output:', e);
          console.error('Output:', outputData.substring(0, 500));
          resolve({ success: false, error: 'Failed to parse OCR result: ' + e.message });
        }
      } else {
        // Resolve with error instead of reject
        resolve({ success: false, error: errorData || 'Python process failed' });
      }
    });

    pythonProcess.on('error', (error) => {
      pythonProcess = null;
      // Resolve with error instead of reject
      resolve({ success: false, error: error.message });
    });
  });
});

// Kill running Python process
ipcMain.handle('kill-python-process', async () => {
  if (pythonProcess) {
    pythonProcess.kill();
    pythonProcess = null;
    return { success: true };
  }
  return { success: false, error: 'No process running' };
});

// Translation IPC Handler
ipcMain.handle('translate-subtitles', async (event, subtitles, apiKey, model, targetLang, characterContext, genreStyle) => {
  try {
    // Create translation service
    const translationService = new TranslationService(apiKey, model);

    // Set character context if provided
    if (characterContext) {
      translationService.characterContext = characterContext;
    }

    // Translate with progress callback and genre style
    const translated = await translationService.translateBatch(
      subtitles,
      targetLang,
      (progress) => {
        // Forward progress to renderer
        event.sender.send('python-progress', progress);
      },
      genreStyle  // Pass genre style
    );

    return { success: true, subtitles: translated };
  } catch (error) {
    console.error('Translation error:', error);
    return {
      success: false,
      error: error.message || 'Translation failed'
    };
  }
});
