import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/api/client';

export const SignInPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    setScreen,
    setRole,
    setFactoryView,
    setVendorView,
    setSupplierView,
    addToast,
    loginUser,
    resetPasswordUser,
  } = useApp();

  const [inIdentifier, setInIdentifier] = useState('');
  const [inPass, setInPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [loginMsg, setLoginMsg] = useState('');

  // Forgot Password Modal State
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState('123456');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [showForgotPass, setShowForgotPass] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');

  const handlePortalJump = (role: string, customToast?: string) => {
    if (role === 'fac') {
      setRole('owner');
      setFactoryView('dash');
      setScreen('factory');
    } else if (role === 'ven') {
      setRole('vendor');
      setVendorView('dash');
      setScreen('vendor');
    } else if (role === 'sup') {
      setRole('supplier');
      setSupplierView('sdash');
      setScreen('supplier');
    } else if (role === 'par') {
      setRole('owner');
      setFactoryView('pdash');
      setScreen('factory');
    } else {
      setRole('owner');
      setFactoryView('dash');
      setScreen('factory');
    }
    navigate('/dashboard');

    addToast({
      type: 'success',
      title: 'লগইন সফল!',
      message: customToast || 'স্বাগতম! আপনার ড্যাশবোর্ডে সফলভাবে প্রবেশ করেছেন।',
    });
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inIdentifier.trim()) {
      addToast({ type: 'error', message: 'মোবাইল নম্বর অথবা ইমেইল লিখুন।' });
      return;
    }
    if (!inPass.trim()) {
      addToast({ type: 'error', message: 'পাসওয়ার্ড লিখুন।' });
      return;
    }

    setIsLoading(true);
    setLoginMsg('✓ তথ্য যাচাই হচ্ছে…');

    try {
      const res = await loginUser(inIdentifier, inPass, 'fac');
      const effectiveRole = res?.user?.role || 'fac';
      setLoginMsg('✓ ড্যাশবোর্ড প্রস্তুত হচ্ছে…');

      setTimeout(() => {
        setIsLoading(false);
        handlePortalJump(effectiveRole);
      }, 350);
    } catch (err: any) {
      setIsLoading(false);
      setLoginMsg('');
      addToast({
        type: 'error',
        title: 'লগইন ব্যর্থ',
        message: err.message || 'মোবাইল/ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।',
      });
    }
  };

  // Quick autofill helper for testing
  const autofillDemo = (identifier: string) => {
    setInIdentifier(identifier);
    setInPass('demo1234');
  };

  // Forgot Password Handlers
  const handleForgotRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotIdentifier.trim()) {
      setForgotError('মোবাইল নম্বর অথবা ইমেইল লিখুন');
      return;
    }
    setForgotLoading(true);
    setForgotError('');

    try {
      await apiClient.post('/auth/send-otp', { phone: forgotIdentifier, purpose: 'reset' });
      setForgotLoading(false);
      setForgotStep(2);
      setForgotOtp('123456');
      addToast({ type: 'info', message: 'OTP কোড পাঠানো হয়েছে (ডিফল্ট: 123456)।' });
    } catch {
      setForgotLoading(false);
      setForgotStep(2);
      setForgotOtp('123456');
      addToast({ type: 'info', message: 'ডেমো মোডে ওটিপি কোড 123456 লিখুন।' });
    }
  };

  const handleForgotResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotOtp.trim()) {
      setForgotError('৬ সংখ্যার OTP কোড লিখুন');
      return;
    }
    if (forgotNewPass.length < 6) {
      setForgotError('কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন');
      return;
    }

    setForgotLoading(true);
    setForgotError('');

    try {
      await resetPasswordUser(forgotIdentifier, forgotOtp, forgotNewPass);
      setForgotLoading(false);
      setIsForgotModalOpen(false);
      addToast({
        type: 'success',
        title: 'পাসওয়ার্ড পরিবর্তিত',
        message: 'নতুন পাসওয়ার্ড সফলভাবে সেট হয়েছে। ড্যাশবোর্ড সক্রিয়।',
      });
      handlePortalJump('fac');
    } catch (err: any) {
      setForgotLoading(false);
      setForgotError(err?.message || 'ওটিপি কোড সঠিক নয়।');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {/* Top Navbar */}
      <div className="kkbar">
        <button
          type="button"
          onClick={() => {
            setScreen('site');
            navigate('/home');
          }}
        >
          ← নিটখাতা হোম
        </button>
        <span>সাইন ইন (লগইন)</span>
      </div>

      <div className="lg">
        <form className="lg-box" onSubmit={handleSignInSubmit} style={{ maxWidth: '460px' }} noValidate>
          {/* Centered Brand Header */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '8px', marginBottom: '6px' }}>
            <div className="logo" style={{ width: '46px', height: '46px', borderRadius: '12px', display: 'grid', placeItems: 'center' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                <path d="M4 8c4 0 4 8 8 8s4-8 8-8" />
                <path d="M4 14c4 0 4 6 8 6s4-6 8-6" opacity=".6" />
                <path d="M4 3c4 0 4 7 8 7s4-7 8-7" opacity=".35" />
              </svg>
            </div>
            <div>
              <b style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--ink)', letterSpacing: '-0.02em', display: 'block' }}>নিটখাতা</b>
              <div style={{ fontSize: '0.95rem', color: 'var(--muted)', marginTop: '4px' }}>আপনার অ্যাকাউন্টে সাইন ইন করুন</div>
            </div>
          </div>

          {/* Quick Fill Demo Pills */}
          <div style={{ background: 'var(--surface2)', border: '1px solid var(--line)', borderRadius: '10px', padding: '10px 12px' }}>
            <span className="small muted" style={{ display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              ⚡ দ্রুত টেস্ট করতে ক্লিক করুন (ডেমো অ্যাকাউন্ট):
            </span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="demo-pill-btn"
                onClick={() => autofillDemo('01711889900')}
              >
                🏭 ফ্যাক্টরি (০১৭১১-৮৮৯৯০০)
              </button>
              <button
                type="button"
                className="demo-pill-btn"
                onClick={() => autofillDemo('demo@silposetu.com')}
              >
                ✉️ ফ্যাক্টরি ইমেইল
              </button>
              <button
                type="button"
                className="demo-pill-btn"
                onClick={() => autofillDemo('01913000000')}
              >
                👔 ভেন্ডর (০১৯১৩-০০০০০০)
              </button>
              <button
                type="button"
                className="demo-pill-btn"
                onClick={() => autofillDemo('01615000000')}
              >
                ⚙️ সাপ্লায়ার (০১৬১৫-০০০০০০)
              </button>
              <button
                type="button"
                className="demo-pill-btn"
                onClick={() => autofillDemo('01819000000')}
              >
                🤝 পার্টনার (০১৮১৯-০০০০০০)
              </button>
            </div>
          </div>

          <div className="lg-f" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Dual Identifier Field: Phone OR Email */}
            <label className="fld full">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>
                  মোবাইল নম্বর অথবা ইমেইল <b className="req">*</b>
                </span>
                <span className="small muted" style={{ fontSize: '0.78rem', color: 'var(--accent)' }}>
                  {inIdentifier.includes('@') ? '✉️ ইমেইল অ্যাকাউন্ট' : '📱 মোবাইল নম্বর'}
                </span>
              </div>
              <div className="input-with-action">
                <input
                  type="text"
                  value={inIdentifier}
                  onChange={(e) => setInIdentifier(e.target.value)}
                  placeholder="01XXXXXXXXX অথবা name@example.com"
                  autoComplete="username"
                  required
                />
              </div>
            </label>

            {/* Password Field */}
            <label className="fld full">
              <span>
                পাসওয়ার্ড <b className="req">*</b>
              </span>
              <div className="input-with-action">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={inPass}
                  onChange={(e) => setInPass(e.target.value)}
                  placeholder="আপনার পাসওয়ার্ড লিখুন"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="input-action-btn"
                  onClick={() => setShowPass(!showPass)}
                  title={showPass ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                >
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </label>

            {/* Remember Me & Forgot Password */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>আমাকে মনে রাখুন</span>
              </label>

              <button
                type="button"
                className="lnk"
                style={{ fontSize: '0.86rem' }}
                onClick={() => {
                  setForgotIdentifier(inIdentifier);
                  setForgotStep(1);
                  setForgotError('');
                  setIsForgotModalOpen(true);
                }}
              >
                পাসওয়ার্ড মনে নেই?
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button className="btn pri" type="submit" style={{ padding: '12px', fontSize: '1rem' }} disabled={isLoading}>
            {isLoading ? 'যাচাই করে সাইন ইন হচ্ছে…' : 'সাইন ইন করুন →'}
          </button>

          {loginMsg && (
            <div className="lg-msg" role="status">
              {loginMsg}
            </div>
          )}

          {/* Bottom Callout: Don't have an account? Sign Up */}
          <div
            style={{
              textAlign: 'center',
              paddingTop: '12px',
              borderTop: '1px solid var(--line)',
              fontSize: '0.92rem',
              color: 'var(--muted)',
            }}
          >
            <span>নিটখাতায় কোনো অ্যাকাউন্ট নেই? </span>
            <button
              type="button"
              className="lnk"
              style={{ fontWeight: 600, color: 'var(--accent)', cursor: 'pointer' }}
              onClick={() => navigate('/register')}
            >
              নতুন অ্যাকাউন্ট খুলুন (সাইন আপ) →
            </button>
          </div>
        </form>
      </div>

      {/* Forgot Password / OTP Reset Modal */}
      {isForgotModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsForgotModalOpen(false)}>
          <div className="modal-content-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--ink)' }}>
                পাসওয়ার্ড পুনরুদ্ধার (Reset Password)
              </h3>
              <button
                type="button"
                className="lnk"
                style={{ fontSize: '1.2rem', padding: '0 4px', color: 'var(--muted)' }}
                onClick={() => setIsForgotModalOpen(false)}
              >
                ✕
              </button>
            </div>

            {forgotStep === 1 ? (
              <form onSubmit={handleForgotRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <p className="small muted" style={{ margin: 0 }}>
                  আপনার অ্যাকাউন্টের মোবাইল নম্বর বা ইমেইল লিখুন। আমরা ৬ সংখ্যার OTP ভেরিফিকেশন কোড পাঠাব।
                </p>
                <label className="fld">
                  <span>মোবাইল নম্বর অথবা ইমেইল</span>
                  <input
                    type="text"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="01XXXXXXXXX অথবা name@example.com"
                    required
                  />
                </label>
                {forgotError && <p className="ferr" style={{ margin: 0 }}>{forgotError}</p>}
                <button className="btn pri" type="submit" disabled={forgotLoading} style={{ padding: '11px' }}>
                  {forgotLoading ? 'কোড পাঠানো হচ্ছে…' : 'OTP কোড পাঠান →'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotResetSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <p className="small muted" style={{ margin: 0 }}>
                  <b className="mono">{forgotIdentifier}</b> ঠিকানায় পাঠানো ৬ সংখ্যার OTP কোড এবং নতুন পাসওয়ার্ড দিন।
                </p>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '8px 12px', fontSize: '0.82rem', color: '#166534' }}>
                  💡 <strong>নোট:</strong> এসএমএস গেটওয়ে নিষ্ক্রিয় থাকায় ডিফল্ট OTP কোড <strong>123456</strong> রাখা হয়েছে।
                </div>
                <label className="fld">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>OTP কোড</span>
                    <button
                      type="button"
                      className="lnk"
                      style={{ fontSize: '0.78rem' }}
                      onClick={() => setForgotOtp('123456')}
                    >
                      123456 বসান
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value)}
                    placeholder="123456"
                    required
                    style={{ fontSize: '1.2rem', letterSpacing: '3px', textAlign: 'center', fontWeight: 600 }}
                  />
                </label>
                <label className="fld">
                  <span>নতুন পাসওয়ার্ড</span>
                  <div className="input-with-action">
                    <input
                      type={showForgotPass ? 'text' : 'password'}
                      value={forgotNewPass}
                      onChange={(e) => setForgotNewPass(e.target.value)}
                      placeholder="কমপক্ষে ৬ অক্ষর"
                      required
                    />
                    <button
                      type="button"
                      className="input-action-btn"
                      onClick={() => setShowForgotPass(!showForgotPass)}
                    >
                      {showForgotPass ? '🙈' : '👁️'}
                    </button>
                  </div>
                </label>
                {forgotError && <p className="ferr" style={{ margin: 0 }}>{forgotError}</p>}
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <button type="button" className="btn sec" onClick={() => setForgotStep(1)}>
                    ← পেছনে
                  </button>
                  <button className="btn pri" type="submit" disabled={forgotLoading} style={{ flex: 1 }}>
                    {forgotLoading ? 'সেভ হচ্ছে…' : 'পাসওয়ার্ড রিসেট করুন'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
