'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface LanguageContextType {
    language: string;
    setLanguage: (lang: string) => void;
    t: (text: string) => Promise<string>;
    isTranslating: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<string>('en');
    const [isTranslating, setIsTranslating] = useState(false);

    // Load language from localStorage on mount
    useEffect(() => {
        try {
            const savedLanguage = typeof window !== 'undefined' ? localStorage.getItem('preferred_language') : null;
            if (savedLanguage) {
                setLanguageState(savedLanguage);
            }
        } catch (e) {
            console.warn('Failed to access localStorage:', e);
        }
    }, []);

    const setLanguage = (lang: string) => {
        setLanguageState(lang);
        try {
            if (typeof window !== 'undefined') {
                localStorage.setItem('preferred_language', lang);
            }
        } catch (e) {
            console.warn('Failed to set localStorage:', e);
        }
    };

    const t = async (text: string): Promise<string> => {
        if (language === 'en') {
            return text;
        }

        setIsTranslating(true);
        try {
            const response = await fetch('/api/translate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    text,
                    targetLanguage: language,
                }),
            });

            // Check if the response is actually JSON before trying to parse
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                // Server returned non-JSON (e.g. HTML error page) — fail silently
                return text;
            }

            if (!response.ok) {
                // Silently fall back to original text if translation API fails
                return text;
            }

            const data = await response.json();
            return data.translation || text;
        } catch {
            // Silently return original text on any failure
            return text;
        } finally {
            setIsTranslating(false);
        }
    };

    return (
        <LanguageContext.Provider value={{ language, setLanguage, t, isTranslating }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
