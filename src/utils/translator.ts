// chatup/frontend/src/utils/translator.ts
import axios from "axios";

export const translateText = async (text: string, targetLang: string): Promise<string> => {
    if (!text || !text.trim()) return text;
    // Map i18n language codes if needed (e.g. 'sv' for swedish)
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
        const translated = res.data?.responseData?.translatedText;
        if (translated && !translated.startsWith("MYMEMORY WARNING")) {
            return translated;
        }
    } catch {
        // Fallback or return original if offline
    }
    return text;
};