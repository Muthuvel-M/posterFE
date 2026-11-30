import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ShieldCheck } from 'lucide-react';
import { GALLA_BRAND, GALLA_TAGLINE, GALLA_DEVELOPER } from '../utils/businessConfig';
import logoImg from '../assets/2.png';

export const Login = () => {
  const { googleLogin } = useAuth();
  const { showToast } = useToast();

  const [googleLoading, setGoogleLoading] = useState(false);
  const tokenClient = useRef(null);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  useEffect(() => {
    let initialized = false;

    const initGoogle = () => {
      if (window.google?.accounts && googleClientId && !initialized) {
        initialized = true;
        try {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: handleGoogleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true,
          });

          if (window.google.accounts.oauth2) {
            tokenClient.current = window.google.accounts.oauth2.initTokenClient({
              client_id: googleClientId,
              scope: 'email profile openid',
              callback: async (tokenResponse) => {
                if (tokenResponse?.access_token) {
                  try {
                    setGoogleLoading(true);
                    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                      headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                    });
                    const profile = await userRes.json();
                    if (profile?.email) {
                      const res = await googleLogin({
                        email: profile.email,
                        name: profile.name || profile.given_name || 'Google User',
                        picture: profile.picture,
                      });
                      if (res && res.success) {
                        showToast(`Welcome, ${profile.name || profile.email}!`, 'success');
                      }
                    } else {
                      throw new Error('Google profile not found');
                    }
                  } catch (err) {
                    showToast(err.message || 'Google Sign-In failed', 'error');
                  } finally {
                    setGoogleLoading(false);
                  }
                }
              },
              error_callback: (err) => {
                setGoogleLoading(false);
                console.warn('Google OAuth popup error:', err);
                showToast('Google Sign-In was cancelled or blocked. Please try again.', 'info');
              },
            });
          }
        } catch (e) {
          console.error('Google ID init error:', e);
        }
      }
    };

    if (window.google?.accounts) {
      initGoogle();
    } else {
      const interval = setInterval(() => {
        if (window.google?.accounts) {
          clearInterval(interval);
          initGoogle();
        }
      }, 250);
      return () => clearInterval(interval);
    }
  }, [googleClientId]);

  const handleGoogleCredentialResponse = async (response) => {
    try {
      setGoogleLoading(true);
      if (!response || !response.credential) {
        throw new Error('Google credential not received');
      }

      let emailFromJwt = '';
      let nameFromJwt = '';
      try {
        const base64Url = response.credential.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );
        const parsed = JSON.parse(jsonPayload);
        emailFromJwt = parsed.email || '';
        nameFromJwt = parsed.name || parsed.given_name || '';
      } catch (_) {}

      const res = await googleLogin({
        credential: response.credential,
        email: emailFromJwt,
        name: nameFromJwt,
      });
      if (res && res.success) {
        showToast('Successfully signed in with Google!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Google Sign-In failed', 'error');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleSignInClick = () => {
    if (!googleClientId) {
      showToast('Google Client ID not configured.', 'error');
      return;
    }

    if (tokenClient.current) {
      try {
        setGoogleLoading(true);
        tokenClient.current.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('Token client request error:', err);
      }
    }

    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt((notification) => {
          setGoogleLoading(false);
          if (notification.isNotDisplayed()) {
            showToast('Google prompt unavailable. Please try again.', 'info', 3500);
          }
        });
      } catch (err) {
        setGoogleLoading(false);
        showToast('Google Sign-In failed to start. Please try again.', 'info');
      }
    } else {
      setGoogleLoading(false);
      showToast('Google Sign-In is initializing. Please wait a moment.', 'info');
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 app-safe-top bg-gradient-to-br from-slate-900 via-[#0e0e13] to-slate-950 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-amber-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-[28px] overflow-hidden shadow-2xl shadow-emerald-500/20 ring-2 ring-white/10 mb-3.5 animate-scale-up bg-gradient-to-br from-emerald-400 to-teal-500">
            <img
              src={logoImg}
              alt={GALLA_BRAND}
              loading="eager"
              decoding="async"
              fetchpriority="high"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{GALLA_BRAND}</h1>
          <p className="text-sm text-zinc-400 font-medium mt-1.5">{GALLA_TAGLINE}</p>
        </div>

        <div className="rounded-[32px] p-6 sm:p-8 bg-[#141418]/90 backdrop-blur-xl border border-zinc-800/90 shadow-2xl space-y-5">
          <div className="text-center space-y-1">
            <h2 className="text-sm font-bold text-white">Sign in to continue</h2>
            <p className="text-[11px] text-zinc-500">Use your Google account to access your shop</p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignInClick}
            disabled={googleLoading}
            className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-zinc-100 text-zinc-900 font-black text-sm flex items-center justify-center gap-3 shadow-lg hover:shadow-xl active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
          >
            {googleLoading ? (
              <div className="w-5 h-5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center gap-1.5 text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Secure Google OAuth sign-in</span>
          </div>
          <p className="text-zinc-600">
            {GALLA_BRAND} · Developed by {GALLA_DEVELOPER}
          </p>
        </div>
      </div>
    </div>
  );
};
