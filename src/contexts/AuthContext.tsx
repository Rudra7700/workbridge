'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/client';
import { useRouter } from 'next/navigation';

export interface Profile {
    id: string;
    name: string | null;
    role: 'employer' | 'worker';
    rating: number;
    verified: boolean;
    aadhaar_verified: boolean;
}

interface AuthContextType {
    user: User | null;
    session: Session | null;
    profile: Profile | null;
    loading: boolean;
    signUp: (email: string, password: string, name: string, role: 'employer' | 'worker') => Promise<{ error: string | null }>;
    signIn: (email: string, password: string) => Promise<{ error: string | null }>;
    signInWithGoogle: () => Promise<void>;
    signOut: () => Promise<void>;
    refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const supabase = createClient();

    const fetchProfile = async (userId: string) => {
        const { data } = await supabase
            .from('profiles')
            .select('id, name, role, rating, verified, aadhaar_verified')
            .eq('id', userId)
            .single();
        if (data) {
            setProfile(data as Profile);
        }
        return data as Profile | null;
    };

    const refreshProfile = async () => {
        if (user) {
            await fetchProfile(user.id);
        }
    };

    useEffect(() => {
        const fetchSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                await fetchProfile(session.user.id);
            }
            setLoading(false);
        };

        fetchSession();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (_event: string, session: Session | null) => {
                setSession(session);
                setUser(session?.user ?? null);
                if (session?.user) {
                    await fetchProfile(session.user.id);
                } else {
                    setProfile(null);
                }
                setLoading(false);
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    const signUp = async (email: string, password: string, name: string, role: 'employer' | 'worker') => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                emailRedirectTo: `${window.location.origin}/auth/callback`,
                data: { name, role },
            },
        });
        if (error) return { error: error.message };

        // Create profile immediately if user is auto-confirmed
        if (data.user) {
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert({
                    id: data.user.id,
                    name,
                    role,
                    rating: 0,
                    verified: false,
                    aadhaar_verified: false,
                });

            if (profileError) {
                console.error('Profile creation error:', profileError);
            }

            // If worker, create worker_profiles entry
            if (role === 'worker') {
                await supabase.from('worker_profiles').upsert({
                    user_id: data.user.id,
                    skills: [],
                    experience: 0,
                    wage_expectation: 0,
                    location: '',
                    total_earnings: 0,
                    total_jobs: 0,
                });
            }
        }

        return { error: null };
    };

    const signIn = async (email: string, password: string) => {
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });
        if (error) return { error: error.message };

        // Fetch profile to determine redirect
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (authUser) {
            const p = await fetchProfile(authUser.id);
            if (p?.role === 'employer') {
                router.push('/employer/dashboard');
            } else {
                router.push('/worker/dashboard');
            }
        }
        return { error: null };
    };

    const signInWithGoogle = async () => {
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
        await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${siteUrl}/auth/callback`,
            },
        });
    };

    const signOut = async () => {
        await supabase.auth.signOut();
        setProfile(null);
        router.push('/login');
    };

    return (
        <AuthContext.Provider value={{ user, session, profile, loading, signUp, signIn, signInWithGoogle, signOut, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
