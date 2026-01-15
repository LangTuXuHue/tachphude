// Quick test for language detection
const TranslationService = require('./src/services/translation-service.js');

const service = new TranslationService('dummy-key');

// Test Chinese
const chineseText = "虽生在泥里 却依然一样深透亮 以后";
const detected1 = service._detectSourceLanguage(chineseText);
console.log('Chinese test:', chineseText);
console.log('Detected:', detected1);
console.log('Expected: Chinese (中文)');
console.log('✅ PASS:', detected1 === 'Chinese (中文)');
console.log('---');

// Test English  
const englishText = "Hello world, how are you doing today?";
const detected2 = service._detectSourceLanguage(englishText);
console.log('English test:', englishText);
console.log('Detected:', detected2);
console.log('Expected: English');
console.log('✅ PASS:', detected2 === 'English');
console.log('---');

// Test Japanese
const japaneseText = "こんにちは、元気ですか？";
const detected3 = service._detectSourceLanguage(japaneseText);
console.log('Japanese test:', japaneseText);
console.log('Detected:', detected3);
console.log('Expected: Japanese (日本語)');
console.log('✅ PASS:', detected3 === 'Japanese (日本語)');
