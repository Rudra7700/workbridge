import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    response = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options?: Record<string, unknown> }) =>
                        response.cookies.set(name, value, options as any)
                    )
                },
            },
        }
    )

    let user = null
    try {
        const { data } = await supabase.auth.getUser()
        user = data.user
    } catch (err) {
        // AbortError: signal is aborted — happens during fast navigation, safe to ignore
        return response
    }

    const pathname = request.nextUrl.pathname

    // Public routes: no auth required
    const publicRoutes = ['/login', '/signup', '/auth', '/']
    const isPublicRoute = publicRoutes.some(route => pathname === route || pathname.startsWith(route + '/'))

    if (!user && !isPublicRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
    }

    // Role-based routing for authenticated users
    if (user) {
        let role: string | undefined
        try {
            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single()
            role = profile?.role
        } catch (err) {
            // AbortError during profile fetch — safe to ignore
            return response
        }

        // If user has no profile yet (just signed up), let them through
        if (!role) {
            return response
        }

        // Redirect /dashboard to role-specific dashboard
        if (pathname === '/dashboard') {
            const url = request.nextUrl.clone()
            url.pathname = role === 'employer' ? '/employer/dashboard' : '/worker/dashboard'
            return NextResponse.redirect(url)
        }

        // Prevent cross-role access
        if (pathname.startsWith('/employer') && role !== 'employer') {
            const url = request.nextUrl.clone()
            url.pathname = '/worker/dashboard'
            return NextResponse.redirect(url)
        }

        if (pathname.startsWith('/worker') && role !== 'worker') {
            const url = request.nextUrl.clone()
            url.pathname = '/employer/dashboard'
            return NextResponse.redirect(url)
        }

        // Redirect login/signup to dashboard if already authenticated
        if (pathname === '/login' || pathname === '/signup') {
            const url = request.nextUrl.clone()
            url.pathname = role === 'employer' ? '/employer/dashboard' : '/worker/dashboard'
            return NextResponse.redirect(url)
        }
    }

    return response
}
