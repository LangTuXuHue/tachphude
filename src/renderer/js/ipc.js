// IPC Communication Module
// Wrapper for Electron API calls

const IPC = {
    // File dialogs
    async openVideoDialog() {
        return await window.electronAPI.openVideoDialog();
    },

    async openSubtitleDialog() {
        return await window.electronAPI.openSubtitleDialog();
    },

    async saveSubtitleDialog() {
        return await window.electronAPI.saveSubtitleDialog();
    },

    async saveVideoDialog() {
        return await window.electronAPI.saveVideoDialog();
    },

    // File operations
    async readFile(filePath) {
        return await window.electronAPI.readFile(filePath);
    },

    async writeFile(filePath, content) {
        return await window.electronAPI.writeFile(filePath, content);
    },

    // Python integration
    async runOCR(videoPath, language, interval, roi = null) {
        const args = [videoPath, language, interval.toString()];

        // Add ROI if selected
        if (roi) {
            args.push(JSON.stringify(roi));
        }

        return await window.electronAPI.runPythonScript('ocr_service.py', args);
    },

    async runSTT(videoPath, model, language) {
        return await window.electronAPI.runPythonScript('stt_service.py', [
            videoPath,
            model,
            language
        ]);
    },

    async exportVideo(videoPath, subtitlePath, outputPath, styleConfig) {
        const styleJson = JSON.stringify(styleConfig);
        return await window.electronAPI.runPythonScript('video_processor.py', [
            'export',
            videoPath,
            subtitlePath,
            outputPath,
            styleJson
        ]);
    },

    async killPythonProcess() {
        return await window.electronAPI.killPythonProcess();
    },

    // Progress listener
    onPythonProgress(callback) {
        window.electronAPI.onPythonProgress(callback);
    },

    removePythonProgressListener() {
        window.electronAPI.removePythonProgressListener();
    }
};

// Export for use in other modules
window.IPC = IPC;
