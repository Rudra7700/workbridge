import { NextRequest, NextResponse } from 'next/server';

interface Language {
    code: string;
    name: string;
    nativeName: string;
}

export const SUPPORTED_LANGUAGES: Language[] = [
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
    { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી' },
    { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
    { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
    { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
    { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
    { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
    { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
];

// In-memory cache for translations (use Redis in production)
const translationCache = new Map<string, string>();

export async function POST(request: NextRequest) {
    try {
        const { text, targetLanguage, texts } = await request.json();

        // Handle batch translation
        if (texts && Array.isArray(texts)) {
            const translations = await Promise.all(
                texts.map(async (t: string) => {
                    if (targetLanguage === 'en') return t;

                    const cacheKey = `${targetLanguage}:${t}`;
                    if (translationCache.has(cacheKey)) {
                        return translationCache.get(cacheKey);
                    }

                    const language = SUPPORTED_LANGUAGES.find(l => l.code === targetLanguage);
                    if (!language) return t;

                    if (!process.env.OPENAI_API_KEY) {
                        return t;
                    }

                    const { default: OpenAI } = await import('openai');
                    const openai = new OpenAI({
                        apiKey: process.env.OPENAI_API_KEY,
                    });

                    const response = await openai.chat.completions.create({
                        model: 'gpt-4o-mini',
                        messages: [
                            {
                                role: 'system',
                                content: `You are a professional translator. Translate the given English text to ${language.name} (${language.nativeName}). Only return the translated text, nothing else. Maintain the same tone and formality as the original. If there are any technical terms or brand names, keep them as is.`,
                            },
                            {
                                role: 'user',
                                content: t,
                            },
                        ],
                        temperature: 0.3,
                        max_tokens: 500,
                    });

                    const translated = response.choices[0]?.message?.content || t;
                    translationCache.set(cacheKey, translated);
                    return translated;
                })
            );

            return NextResponse.json({ translations });
        }

        // Handle single translation
        if (!text || !targetLanguage) {
            return NextResponse.json(
                { error: 'Missing required fields: text and targetLanguage' },
                { status: 400 }
            );
        }

        // Return original text for English
        if (targetLanguage === 'en') {
            return NextResponse.json({ translation: text });
        }

        // Check cache
        const cacheKey = `${targetLanguage}:${text}`;
        if (translationCache.has(cacheKey)) {
            return NextResponse.json({ translation: translationCache.get(cacheKey) });
        }

        // Find target language
        const language = SUPPORTED_LANGUAGES.find(l => l.code === targetLanguage);
        if (!language) {
            return NextResponse.json({ translation: text });
        }

        if (!process.env.OPENAI_API_KEY) {
            return NextResponse.json(
                { error: 'OpenAI API key is not configured' },
                { status: 500 }
            );
        }

        const { default: OpenAI } = await import('openai');
        const openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });

        const response = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: `You are a professional translator. Translate the given English text to ${language.name} (${language.nativeName}). Only return the translated text, nothing else. Maintain the same tone and formality as the original. If there are any technical terms or brand names, keep them as is.`,
                },
                {
                    role: 'user',
                    content: text,
                },
            ],
            temperature: 0.3,
            max_tokens: 500,
        });

        const translation = response.choices[0]?.message?.content || text;

        // Cache the translation
        translationCache.set(cacheKey, translation);

        return NextResponse.json({ translation });
    } catch (error) {
        console.error('Translation API error:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json(
            { error: 'Translation failed', details: errorMessage },
            { status: 500 }
        );
    }
}
