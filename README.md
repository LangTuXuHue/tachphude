# Sub Studio - Professional Subtitle Translation Tool

🎬 **AI-powered subtitle translation with genre detection and character analysis**

[![Build Status](https://github.com/YOUR_USERNAME/tachde/workflows/Build%20and%20Release/badge.svg)](https://github.com/YOUR_USERNAME/tachde/actions)
[![Latest Release](https://img.shields.io/github/v/release/YOUR_USERNAME/tachde)](https://github.com/YOUR_USERNAME/tachde/releases/latest)

---

## ✨ Features

- 🌐 **Genre-Adaptive Translation** - AI detects movie genre and adapts translation style
- 🔍 **Google Search Grounding** - Real-time web search for accurate character info
- 👥 **Character Analysis** - Auto-detect relationships and Vietnamese pronouns
- 📊 **Progress Tracking** - Real-time translation progress
- 💾 **SRT Support** - Import/export .srt subtitle files
- 🎨 **Beautiful UI** - Modern, responsive interface

---

## 📥 Download

### Windows
[**Download SubStudio-Windows-x64.zip**](https://github.com/YOUR_USERNAME/tachde/releases/latest/download/SubStudio-Windows-x64.zip)

**Install:**
1. Download zip file
2. Extract to any folder
3. Run `Sub Studio.exe`
4. ✅ Done!

### macOS
[**Download SubStudio-macOS-x64.zip**](https://github.com/YOUR_USERNAME/tachde/releases/latest/download/SubStudio-macOS-x64.zip)

**Install:**
1. Download zip file
2. Extract to Applications folder
3. Right-click `Sub Studio.app` → Open (first time only)
4. ✅ Done!

> **Note:** macOS may show security warning for unsigned apps. See [macOS Guide](#macos-security) below.

---

## 🚀 Quick Start

1. **Configure API Key**
   - Click ⚙️ Settings
   - Enter your [Gemini API Key](https://makersuite.google.com/app/apikey)
   - Select model: `gemini-2.5-flash`

2. **Detect Genre** (Optional)
   - Go to "NHÂN VẬT" tab
   - Enter movie title (e.g., "It Chapter Two")
   - Click "Phân tích phim"
   - AI will detect genre and characters

3. **Translate**
   - Import subtitle (.srt file)
   - Click "Dịch" button
   - Watch progress bar
   - Export translated subtitle

---

## 🎯 Translation Modes

### Genre-Adaptive
- **Historical Palace** → Classical Vietnamese (Trẫm/Bệ hạ)
- **Modern Romance** → Contemporary (Em/Anh)
- **Action** → Concise, punchy style

### With Character Context
- Auto-detect character relationships
- Apply correct pronouns based on hierarchy
- Maintain consistency across dialogues

---

## 🛠️ System Requirements

- **Windows:** 10/11 (64-bit)
- **macOS:** 10.14+ (Mojave or later)
- **RAM:** 4 GB minimum, 8 GB recommended
- **Disk Space:** 500 MB

---

## 📖 Documentation

- [User Guide](./docs/USER_GUIDE.md)
- [Genre Detection](./docs/GENRE_DETECTION.md)
- [Character Analysis](./docs/CHARACTER_ANALYSIS.md)
- [Troubleshooting](./docs/TROUBLESHOOTING.md)

---

## 🔧 Build from Source

```bash
# Clone repository
git clone https://github.com/YOUR_USERNAME/tachde.git
cd tachde

# Install dependencies
npm install

# Run development
npm start

# Build
npm run build:win   # Windows
npm run build:mac   # macOS
```

---

## 🍎 macOS Security

macOS blocks unsigned apps by default. To open:

**Method 1: Right-click**
1. Right-click `Sub Studio.app`
2. Click "Open"
3. Click "Open" again in dialog

**Method 2: System Settings**
1. System Settings → Privacy & Security
2. Scroll down to see "Sub Studio was blocked..."
3. Click "Open Anyway"

This is only needed **once**. After that, double-click normally.

---

## 🤝 Contributing

Contributions welcome! Please:
1. Fork the repo
2. Create feature branch
3. Commit changes
4. Push and create Pull Request

---

## 📄 License

MIT License - see [LICENSE](LICENSE) file

---

## 🙏 Acknowledgments

- [Electron](https://www.electronjs.org/)
- [Google Gemini AI](https://ai.google.dev/)
- [electron-builder](https://www.electron.build/)

---

## 📞 Support

- 🐛 [Report Bug](https://github.com/YOUR_USERNAME/tachde/issues/new?template=bug_report.md)
- 💡 [Request Feature](https://github.com/YOUR_USERNAME/tachde/issues/new?template=feature_request.md)
- 💬 [Discussions](https://github.com/YOUR_USERNAME/tachde/discussions)

---

**Made with ❤️ by Sub Studio Team**
