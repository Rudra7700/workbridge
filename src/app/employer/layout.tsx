'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Building2, LogOut, Search, Briefcase, CheckCircle, MessageSquare, Home } from 'lucide-react'
import Link from 'next/link'

export default function EmployerLayout({ children }: { children: React.ReactNode }) {
    const { profile, loading, signOut } = useAuth()
    const router = useRouter()

    useEffect(() => {
        if (!loading && profile?.role !== 'employer') {
            router.push('/worker/dashboard')
        }
    }, [loading, profile, router])

    if (loading || profile?.role !== 'employer') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Top Nav */}
            <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex items-center gap-8">
                            <Link href="/employer/dashboard" className="flex items-center gap-2">
                                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
                                    <Building2 className="w-5 h-5 text-white" />
                                </div>
                                <span className="text-lg font-bold text-slate-900">WorkBridge</span>
                                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Employer</span>
                            </Link>
                            <div className="hidden md:flex items-center gap-1">
                                <Link href="/employer/dashboard" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 transition-colors">
                                    <Home className="w-4 h-4" /> Dashboard
                                </Link>
                                <Link href="/employer/dashboard?tab=search" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 transition-colors">
                                    <Search className="w-4 h-4" /> Search Workers
                                </Link>
                                <Link href="/employer/dashboard?tab=active" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 transition-colors">
                                    <Briefcase className="w-4 h-4" /> Active Hires
                                </Link>
                                <Link href="/employer/dashboard?tab=completed" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 transition-colors">
                                    <CheckCircle className="w-4 h-4" /> Completed
                                </Link>
                                <Link href="/chat" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 rounded-lg hover:bg-slate-100 transition-colors">
                                    <MessageSquare className="w-4 h-4" /> AI Chat
                                </Link>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-sm text-slate-500">Hi, {profile.name}</span>
                            <button onClick={signOut} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600 transition-colors">
                                <LogOut className="w-4 h-4" /> Logout
                            </button>
                        </div>
                    </div>
                </div>
            </nav>
            <main>{children}</main>
        </div>
    )
}
