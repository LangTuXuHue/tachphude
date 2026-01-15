import google.generativeai as genai

# Thay YOUR_API_KEY bằng key thật của bạn
API_KEY = "AIzaSyASSaW5ZreeoN520d6UGezzkyXCINDxSj0"

genai.configure(api_key=API_KEY)
model = genai.GenerativeModel('gemini-2.5-flash')

prompt = """You are a professional subtitle translator. 

CRITICAL INSTRUCTION: You MUST translate ALL text below from English to Vietnamese (Tiếng Việt). DO NOT keep the original English text.

Example:
Input: "Hello, how are you?"
Output: "Xin chào, bạn khỏe không?"

RULES:
1. Translate EVERYTHING to Vietnamese (Tiếng Việt) - NO English allowed in output
2. Maintain natural, conversational tone in Vietnamese (Tiếng Việt)
3. Output ONLY numbered translations in Vietnamese (Tiếng Việt), no explanations

ORIGINAL ENGLISH SUBTITLES:
1. Didn't I die bravely?
2. I am an orphan
3. Do your best to get into a good university

NOW TRANSLATE TO Vietnamese (Tiếng Việt) (WRITE ONLY IN Vietnamese (Tiếng Việt), NOT ENGLISH):"""

try:
    response = model.generate_content(prompt)
    print("=== GEMINI RESPONSE ===")
    print(response.text)
    print("\n=== END ===")
except Exception as e:
    print(f"ERROR: {e}")
