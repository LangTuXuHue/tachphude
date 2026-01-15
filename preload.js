const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    // File dialogs
    openVideoDialog: () => ipcRenderer.invoke('open-video-dialog'),
    openSubtitleDialog: () => ipcRenderer.invoke('open-subtitle-dialog'),
    saveSubtitleDialog: () => ipcRenderer.invoke('save-subtitle-dialog'),
    saveVideoDialog: () => ipcRenderer.invoke('save-video-dialog'),

    // File operations
    readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
    writeFile: (filePath, content) => ipcRenderer.invoke('write-file', filePath, content),

    // Python integration
    runPythonScript: (scriptName, args) => ipcRenderer.invoke('run-python-script', scriptName, args),
    killPythonProcess: () => ipcRenderer.invoke('kill-python-process'),

    // Progress updates from Python
    onPythonProgress: (callback) => ipcRenderer.on('python-progress', (event, data) => callback(data)),
    removePythonProgressListener: () => ipcRenderer.removeAllListeners('python-progress'),

    // Real-time subtitle detection
    onSubtitleDetected: (callback) => ipcRenderer.on('subtitle-detected', (event, subtitle) => callback(subtitle)),
    removeSubtitleDetectedListener: () => ipcRenderer.removeAllListeners('subtitle-detected'),

    // Translation
    translateSubtitles: (subtitles, apiKey, model, targetLang, characterContext, genreStyle) =>
        ipcRenderer.invoke('translate-subtitles', subtitles, apiKey, model, targetLang, characterContext, genreStyle),

    // Character Analysis
    analyzeCharacters: (subtitles, apiKey) =>
        ipcRenderer.invoke('analyze-characters', { subtitles, apiKey }),

    searchCharacters: (movieName, apiKey) =>
        ipcRenderer.invoke('search-characters', { movieName, apiKey }),

    analyzeMovieGenre: (movieTitle, sampleSubtitles, apiKey) =>
        ipcRenderer.invoke('analyze-movie-genre', { movieTitle, sampleSubtitles, apiKey })
});
