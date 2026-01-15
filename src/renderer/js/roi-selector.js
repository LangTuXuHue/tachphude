// ROI (Region of Interest) Selector Module

const ROISelector = {
    canvas: null,
    ctx: null,
    video: null,
    isSelecting: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    selectedROI: null, // { x, y, width, height } in video coordinates

    init() {
        this.canvas = document.getElementById('roi-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.video = document.getElementById('video-player');

        this.setupEventListeners();
    },

    setupEventListeners() {
        const selectBtn = document.getElementById('roi-select-btn');
        const resetBtn = document.getElementById('roi-reset-btn');

        selectBtn.addEventListener('click', () => this.toggleSelectionMode());
        resetBtn.addEventListener('click', () => this.resetROI());

        // Canvas mouse events
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));

        // Video resize handler
        window.addEventListener('resize', () => this.updateCanvas());
    },

    toggleSelectionMode() {
        const selectBtn = document.getElementById('roi-select-btn');

        if (selectBtn.classList.contains('active')) {
            this.deactivate();
        } else {
            this.activate();
        }
    },

    activate() {
        const selectBtn = document.getElementById('roi-select-btn');
        selectBtn.classList.add('active');
        this.canvas.classList.add('active');
        this.updateCanvas();

        // Show instruction
        this.showInstruction('Kéo chuột để chọn vùng quét OCR');
    },

    deactivate() {
        const selectBtn = document.getElementById('roi-select-btn');
        selectBtn.classList.remove('active');
        this.canvas.classList.remove('active');
        this.isSelecting = false;
        this.redrawROI();
    },

    updateCanvas() {
        if (!this.video || !this.video.videoWidth) return;

        const rect = this.video.getBoundingClientRect();
        const container = document.getElementById('video-container');
        const containerRect = container.getBoundingClientRect();

        this.canvas.width = containerRect.width;
        this.canvas.height = containerRect.height;

        if (this.selectedROI) {
            this.redrawROI();
        }
    },

    onMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.startX = e.clientX - rect.left;
        this.startY = e.clientY - rect.top;
        this.isSelecting = true;
    },

    onMouseMove(e) {
        if (!this.isSelecting) return;

        const rect = this.canvas.getBoundingClientRect();
        this.currentX = e.clientX - rect.left;
        this.currentY = e.clientY - rect.top;

        this.drawSelection();
    },

    onMouseUp(e) {
        if (!this.isSelecting) return;

        this.isSelecting = false;

        const rect = this.canvas.getBoundingClientRect();
        this.currentX = e.clientX - rect.left;
        this.currentY = e.clientY - rect.top;

        // Calculate ROI in video coordinates
        this.calculateROI();
        this.deactivate();
        this.updateROIDisplay();
    },

    drawSelection() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const x = Math.min(this.startX, this.currentX);
        const y = Math.min(this.startY, this.currentY);
        const width = Math.abs(this.currentX - this.startX);
        const height = Math.abs(this.currentY - this.startY);

        // Semi-transparent overlay
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Clear selected region
        this.ctx.clearRect(x, y, width, height);

        // Draw selection border
        this.ctx.strokeStyle = '#00bcd4';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.strokeRect(x, y, width, height);
        this.ctx.setLineDash([]);

        // Draw corner handles
        this.drawHandle(x, y);
        this.drawHandle(x + width, y);
        this.drawHandle(x, y + height);
        this.drawHandle(x + width, y + height);
    },

    drawHandle(x, y) {
        this.ctx.fillStyle = '#00bcd4';
        this.ctx.fillRect(x - 4, y - 4, 8, 8);
    },

    calculateROI() {
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        const videoWidth = this.video.videoWidth;
        const videoHeight = this.video.videoHeight;

        if (!videoWidth || !videoHeight) return;

        const x = Math.min(this.startX, this.currentX);
        const y = Math.min(this.startY, this.currentY);
        const width = Math.abs(this.currentX - this.startX);
        const height = Math.abs(this.currentY - this.startY);

        // Calculate video display dimensions (accounting for object-fit: contain)
        const videoAspect = videoWidth / videoHeight;
        const canvasAspect = canvasWidth / canvasHeight;

        let displayWidth, displayHeight, offsetX, offsetY;

        if (canvasAspect > videoAspect) {
            // Canvas is wider than video
            displayHeight = canvasHeight;
            displayWidth = displayHeight * videoAspect;
            offsetX = (canvasWidth - displayWidth) / 2;
            offsetY = 0;
        } else {
            // Canvas is taller than video
            displayWidth = canvasWidth;
            displayHeight = displayWidth / videoAspect;
            offsetX = 0;
            offsetY = (canvasHeight - displayHeight) / 2;
        }

        // Convert canvas coordinates to video coordinates
        const scaleX = videoWidth / displayWidth;
        const scaleY = videoHeight / displayHeight;

        this.selectedROI = {
            x: Math.round(Math.max(0, (x - offsetX) * scaleX)),
            y: Math.round(Math.max(0, (y - offsetY) * scaleY)),
            width: Math.round(Math.min(width * scaleX, videoWidth)),
            height: Math.round(Math.min(height * scaleY, videoHeight))
        };
    },

    redrawROI() {
        if (!this.selectedROI || !this.video.videoWidth) return;

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        const videoWidth = this.video.videoWidth;
        const videoHeight = this.video.videoHeight;

        // Calculate video display dimensions
        const videoAspect = videoWidth / videoHeight;
        const canvasAspect = canvasWidth / canvasHeight;

        let displayWidth, displayHeight, offsetX, offsetY;

        if (canvasAspect > videoAspect) {
            displayHeight = canvasHeight;
            displayWidth = displayHeight * videoAspect;
            offsetX = (canvasWidth - displayWidth) / 2;
            offsetY = 0;
        } else {
            displayWidth = canvasWidth;
            displayHeight = displayWidth / videoAspect;
            offsetX = 0;
            offsetY = (canvasHeight - displayHeight) / 2;
        }

        const scaleX = displayWidth / videoWidth;
        const scaleY = displayHeight / videoHeight;

        const x = this.selectedROI.x * scaleX + offsetX;
        const y = this.selectedROI.y * scaleY + offsetY;
        const width = this.selectedROI.width * scaleX;
        const height = this.selectedROI.height * scaleY;

        // Draw ROI border
        this.ctx.strokeStyle = '#00bcd4';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x, y, width, height);

        // Label
        this.ctx.fillStyle = '#00bcd4';
        this.ctx.font = 'bold 14px Segoe UI';
        this.ctx.fillText('ROI', x + 8, y + 20);
    },

    resetROI() {
        this.selectedROI = null;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.updateROIDisplay();
    },

    updateROIDisplay() {
        const roiInfo = document.getElementById('roi-info');
        const roiCoords = document.getElementById('roi-coords');

        if (this.selectedROI) {
            roiInfo.style.display = 'flex';
            roiCoords.textContent = `Custom (${this.selectedROI.width}×${this.selectedROI.height})`;
        } else {
            roiInfo.style.display = 'none';
            roiCoords.textContent = 'Auto (bottom 20%)';
        }
    },

    getROI() {
        return this.selectedROI;
    },

    showInstruction(message) {
        // Simple toast notification
        const toast = document.createElement('div');
        toast.className = 'roi-toast';
        toast.textContent = message;
        toast.style.cssText = `
      position: fixed;
      top: 80px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 188, 212, 0.9);
      color: white;
      padding: 12px 24px;
      border-radius: 4px;
      font-size: 14px;
      z-index: 1000;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    `;

        document.body.appendChild(toast);

        // Fade out animation
        setTimeout(() => {
            toast.style.transition = 'opacity 0.5s';
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 500);
        }, 2500);
    }
};

// Export for global use
window.ROISelector = ROISelector;
