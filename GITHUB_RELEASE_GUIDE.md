# 🚀 GitHub Release Build Guide

## Quick Start

### Tạo Release Mới

```bash
# 1. Commit code của bạn
git add .
git commit -m "Update features"

# 2. Tạo tag version
git tag v1.0.0

# 3. Push tag lên GitHub
git push origin v1.0.0
```

**GitHub Actions sẽ tự động:**
- ✅ Build Windows version
- ✅ Build macOS version  
- ✅ Nén files
- ✅ Tạo Release
- ✅ Upload files

---

## Chi Tiết

### Version Numbering

Dùng semantic versioning: `vMAJOR.MINOR.PATCH`

```
v1.0.0 - First release
v1.0.1 - Bug fix
v1.1.0 - New feature
v2.0.0 - Breaking changes
```

### Xem Kết Quả

1. Vào GitHub repo
2. Tab **"Actions"** - Xem build progress
3. Tab **"Releases"** - Download files sau khi build xong

### Download Links

Sau khi build xong, users có thể download từ:
```
https://github.com/YOUR_USERNAME/tachde/releases/latest
```

**Files có:**
- `SubStudio-Windows-x64.zip` (Windows app)
- `SubStudio-macOS-x64.zip` (macOS app)

---

## Manual Trigger

Nếu muốn build không cần tag:

1. Vào GitHub repo
2. Tab **Actions**
3. Chọn workflow **"Build and Release"**
4. Click **"Run workflow"**
5. Chọn branch
6. Click **"Run workflow"** button

---

## Troubleshooting

### Build Failed?

**Check logs:**
1. GitHub → Actions tab
2. Click vào build đang chạy
3. Xem error message

**Common issues:**
- Missing dependencies → Check `package.json`
- Build script error → Test local với `npm run build:win`
- Permission error → Check `GITHUB_TOKEN` (auto-provided)

### File Too Large?

Current limits:
- ✅ GitHub Release: **2 GB per file**
- ✅ Total: **Unlimited** cho public repos

Nếu vẫn quá lớn:
- Nén với 7z format (nhỏ hơn zip)
- Split thành nhiều parts
- Upload Python dependencies riêng

---

## Update Release

### Sửa Release Đã Tồn Tại

```bash
# Xóa tag local
git tag -d v1.0.0

# Xóa tag remote
git push origin :refs/tags/v1.0.0

# Tạo lại tag
git tag v1.0.0
git push origin v1.0.0
```

### Release Notes

Edit trực tiếp trên GitHub:
1. Releases tab
2. Click version
3. Edit release
4. Add changelog

---

## Example Workflow

```bash
# Day 1: First release
git tag v1.0.0
git push origin v1.0.0
# → Users download from Releases

# Day 5: Bug fixes
git commit -m "Fix translation bug"
git tag v1.0.1
git push origin v1.0.1
# → New release created automatically

# Day 10: New features
git commit -m "Add genre detection"
git tag v1.1.0
git push origin v1.1.0
# → New release with new features
```

---

## Advanced

### Add Release Notes Automatically

Update workflow to include changelog:

```yaml
- name: Generate Changelog
  id: changelog
  run: |
    git log $(git describe --tags --abbrev=0 HEAD^)..HEAD --pretty=format:"- %s" > CHANGELOG.md
    
- name: Create Release
  with:
    body_path: CHANGELOG.md
```

### Notify on Release

Add Discord/Slack notification:

```yaml
- name: Notify
  if: success()
  run: |
    curl -X POST ${{ secrets.DISCORD_WEBHOOK }} \
      -H "Content-Type: application/json" \
      -d '{"content":"New release: ${{ github.ref }}"}'
```

---

## Cost

✅ **HOÀN TOÀN MIỄN PHÍ!**

GitHub Actions limits (FREE tier):
- 2000 minutes/month (Windows)
- 3000 minutes/month (macOS)
- Storage: Unlimited cho releases

**Your usage:**
- ~10 minutes per release
- → ~200 releases/month FREE!

---

## Support

Questions? Check:
- [GitHub Actions Docs](https://docs.github.com/actions)
- [electron-builder Docs](https://www.electron.build)
