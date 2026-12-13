// chatup/frontend/src/utils/translator.ts
import axios from "axios";

export const translateText = async (text: string, targetLang: string): Promise<string> => {
    if (!text || !text.trim()) return text;
    const langMap: Record<string, string> = {
        en: "en",
        fi: "fi",
        sv: "sv",
        de: "de",
    };
    const target = langMap[targetLang] || "en";

    try {
        // Free public translation gateway (MyMemory API)
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=autodetect|${target}`;
        const res = await axios.get(url, { timeout: 4000 });
        const responseData = res.data;
        const translated = responseData?.responseData?.translatedText;
        const detectedLang = responseData?.responseData?.detectedLanguage?.language || "";

        // If detected source language matches target language, no need to change
        if (detectedLang && detectedLang.toLowerCase() === target.toLowerCase()) {
            return text; // Already in same language
        }

        if (translated && !translated.startsWith("MYMEMORY WARNING")) {
            // If translation matches original text closely, treat as same language
            if (translated.trim().toLowerCase() === text.trim().toLowerCase()) {
                return text;
            }
            return translated;
        }
    } catch {
        // Fallback
    }
    return text;
};