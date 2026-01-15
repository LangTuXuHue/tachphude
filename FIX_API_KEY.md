# HƯỚNG DẪN: KIỂM TRA VÀ TẠO KEY MỚI

## Vấn đề hiện tại:
- API Key: 
- Lỗi: "API_KEY_INVALID"
- Key hoạt động ở app dịch truyện khác nhưng KHÔNG hoạt động với Python SDK

## Nguyên nhân có thể:

### 1. Key bị RESTRICT
- Key có thể bị restrict chỉ cho web browsers (HTTP referrers)
- Không hoạt động với server-side/desktop apps

### 2. App dịch truyện dùng method khác
- Có thể dùng web API endpoint trực tiếp
- Hoặc dùng OAuth thay vì API key

## GIẢI PHÁP:

### ✅ Tạo API Key MỚI (UNRESTRICTED):

1. Truy cập: https://aistudio.google.com/app/apikey

2. Click **"Create API key"**

3. Chọn **"Create API key in new project"** (QUAN TRỌNG!)

4. Copy key mới (dạng: AIza...)

5. Paste vào test_gemini.py line 4

6. Chạy: python test_gemini.py

### ✅ Hoặc check key restrictions:

1. Vào: https://console.cloud.google.com/apis/credentials

2. Tìm key `AIzaSyASSaW5Zre...`

3. Click vào key → Edit

4. Check:
   - **Application restrictions:** Đặt "None"
   - **API restrictions:** Đặt "None" hoặc chỉ enable "Generative Language API"

5. Save → Test lại

## LƯU Ý:
- Key MỚI phải tạo trong PROJECT MỚI
- KHÔNG dùng key có restrictions
- Key phải UNRESTRICTED cho Python apps
