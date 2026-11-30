import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/api/client';

type RoleKey = 'fac' | 'ven' | 'sup' | 'par';
type SuStep = 1 | 'plan' | 2;

interface SuData {
  name: string;
  ph: string;
  em: string;
  org: string;
  area: string;
  mc: string;
  pos: string;
  vt: string;
  desig: string;
  items: string[];
  pw: string;
  pw2: string;
  agree: boolean;
  plan: string;
  bill: 'm' | 'y';
  otp: string;
}

const ROLES: [RoleKey, string, string][] = [
  ['fac', 'ফ্যাক্টরি', 'নিটিং ফ্যাক্টরির মালিক বা স্টাফ — অর্ডার, প্রোডাকশন, বিল'],
  ['ven', 'ভেন্ডর', 'কম্পোজিট বা বায়িং হাউস — সব ফ্যাক্টরির কাজ এক জায়গায়'],
  ['sup', 'সাপ্লায়ার', 'মেশিন, নিডল, অয়েল, স্পেয়ার পার্টস'],
  ['par', 'পার্টনার', 'রেফারেল লিংক আর কমিশনের হিসাব'],
];

const SU_AREA = ['গাজীপুর', 'কোনাবাড়ি', 'সাভার', 'আশুলিয়া', 'নারায়ণগঞ্জ', 'টঙ্গী', 'মিরপুর', 'চট্টগ্রাম'];
const SU_SUP = ['মেশিন', 'নিডল', 'সিংকার', 'অয়েল', 'স্পেয়ার পার্টস', 'সুতা'];

const PLANS = [
  {
    k: 's',
    n: 'স্টার্টার',
    mc: '১ – ১০টা মেশিন',
    lo: 1,
    hi: 10,
    price: 1000,
    d: 'ছোট ফ্যাক্টরি, যারা খাতা থেকে প্রথমবার সফটওয়্যারে আসছেন।',
    h: 'যা যা পাবেন',
    f: [
      ['১০টা', 'পর্যন্ত মেশিন'],
      ['অর্ডার', 'ও লট ট্র্যাকিং'],
      ['প্রোডাকশন', 'ও রোল বারকোড'],
      ['ডেলিভারি', 'চালান ও বিল তৈরি'],
      ['স্টক', 'ও পার্টি লেজার'],
      ['১ জন', 'মালিক/ম্যানেজার লগইন'],
    ],
    note: 'মেশিন ১০টার বেশি হলে গ্রোথ প্যাকেজ নিতে হবে।',
  },
  {
    k: 'g',
    n: 'গ্রোথ',
    mc: '১১ – ২৫টা মেশিন',
    lo: 11,
    hi: 25,
    price: 3000,
    d: 'মাঝারি ফ্যাক্টরি — প্রোডাকশন, বিলিং, পার্টি লেজার আর বকেয়া আদায় এক ক্লিকে।',
    h: 'স্টার্টারের সব ফিচারের সাথে',
    f: [
      ['২৫টা', 'পর্যন্ত মেশিন'],
      ['৩ জন', 'স্টাফ লগইন (ম্যানেজার + মাস্টার)'],
      ['হোয়াটসঅ্যাপ', 'অটো ডেইলি রিপোর্ট'],
      ['পার্টি পোর্টাল', 'পার্টি নিজেই স্ট্যাটাস দেখবে'],
      ['কিউসি', 'লগ ও গ্রেডিং রিপোর্ট'],
    ],
    note: 'সবচেয়ে জনপ্রিয় প্যাকেজ। বেশিরভাগ ফ্যাক্টরি এটা দিয়ে শুরু করে।',
  },
  {
    k: 'p',
    n: 'প্রো',
    mc: '২৬ – ৫০টা মেশিন',
    lo: 26,
    hi: 50,
    price: 6000,
    d: 'বড় কম্পোজিট ফ্যাক্টরি — একাধিক শিফট, বিস্তারিত হিসাব আর ডেডিকেটেড সাপোর্ট।',
    h: 'গ্রোথের সব ফিচারের সাথে',
    f: [
      ['৫০টা', 'পর্যন্ত মেশিন'],
      ['আনলিমিটেড', 'স্টাফ লগইন'],
      ['অপারেটর', 'হাজিরা ও বেতন হিসাব'],
      ['ফ্যাক্টরি খরচ', 'ও নিট লাভ-ক্ষতি'],
      ['ডেডিকেটেড', 'অ্যাকাউন্ট ম্যানেজার'],
    ],
    gift: true,
  },
  {
    k: 'e',
    n: 'এন্টারপ্রাইজ',
    mc: '৫০+ মেশিন',
    lo: 51,
    hi: 9999,
    price: 10000,
    d: '৫০টির বেশি মেশিনের গ্রুপ অব ইন্ডাস্ট্রিজ বা একাধিক শেডের জন্য।',
    h: 'প্রো-এর সব ফিচারের সাথে',
    f: [
      ['আনলিমিটেড', 'মেশিন'],
      ['মাল্টি-শেড', 'ও মাল্টি-ফ্যাক্টরি সাপোর্ট'],
      ['কাস্টম', 'ERP ইন্টিগ্রেশন'],
      ['২৪/৭', 'ভিআইপি অন-সাইট সাপোর্ট'],
    ],
    gift: true,
  },
];

const yearly = (p: typeof PLANS[0]) => Math.round(p.price * 12 * 0.9);
const planFits = (p: typeof PLANS[0], count: number) => !count || (count >= p.lo && count <= p.hi);
const planFor = (count: number) => PLANS.find((p) => count >= p.lo && count <= p.hi) || PLANS[PLANS.length - 1];

const tkB = (n: number) => '৳' + n.toLocaleString('bn-BD');
const bnN = (n: number | string) =>
  String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'['0123456789'.indexOf(d)]);

const RoleSvg: React.FC<{ r: RoleKey }> = ({ r }) => {
  if (r === 'fac') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 21h18M3 10h4v11H3zM10 5h4v16h-4zM17 14h4v7h-4z" />
      </svg>
    );
  }
  if (r === 'ven') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (r === 'sup') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
};

export const SignUpPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    setScreen,
    setRole,
    setFactoryView,
    setVendorView,
    setSupplierView,
    addToast,
    registerUser,
  } = useApp();

  const [signupRole, setSignupRole] = useState<RoleKey>('fac');
  const [suStep, setSuStep] = useState<SuStep>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [loginMsg, setLoginMsg] = useState('');
  const [suErr, setSuErr] = useState<Record<string, string>>({});

  // Countdown timer for resend OTP
  const [otpTimer, setOtpTimer] = useState(60);
  const [canResendOtp, setCanResendOtp] = useState(false);

  // Form State: Starts 100% clean and empty
  const [suD, setSuD] = useState<SuData>({
    name: '',
    ph: '',
    em: '',
    org: '',
    area: '',
    mc: '',
    pos: 'মালিক',
    vt: 'কম্পোজিট',
    desig: '',
    items: [],
    pw: '',
    pw2: '',
    agree: false,
    plan: 'g',
    bill: 'm',
    otp: '123456',
  });

  const suMc = () => {
    const s = String(suD.mc || '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    return parseInt(s, 10) || 0;
  };

  const planDue = (p: typeof PLANS[0]) =>
    suD.bill === 'y' ? `${tkB(yearly(p))} প্রতি বছরে` : `${tkB(p.price)} প্রতি মাসে`;

  const trialEnd = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const updateSuField = (key: keyof SuData, value: any) => {
    setSuD((prev) => ({ ...prev, [key]: value }));
    if (suErr[key]) {
      setSuErr((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const toggleSupplierItem = (item: string) => {
    const list = [...suD.items];
    const idx = list.indexOf(item);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(item);
    }
    updateSuField('items', list);
  };

  const handlePortalJump = (role: RoleKey, customToast?: string) => {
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
    } else {
      setRole('owner');
      setFactoryView('pdash');
      setScreen('factory');
    }
    navigate('/dashboard');

    addToast({
      type: 'success',
      title: 'রেজিস্ট্রেশন সফল!',
      message:
        customToast ||
        `স্বাগতম ${suD.name}! আপনার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।`,
    });
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = signupRole;
    const errors: Record<string, string> = {};
    const v = (k: keyof SuData) => String(suD[k] || '').trim();

    if (!v('name')) errors.name = 'আপনার পুরো নাম লিখুন';

    const ph = v('ph')
      .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
      .replace(/[\s-]/g, '')
      .replace(/^\+?88/, '');
    if (!/^01[3-9]\d{8}$/.test(ph)) {
      errors.ph = 'সঠিক মোবাইল নম্বর লিখুন (যেমন: 01712345678)';
    }

    if (r !== 'par' && !v('org')) {
      errors.org = r === 'fac' ? 'ফ্যাক্টরির নাম লিখুন' : 'প্রতিষ্ঠানের নাম লিখুন';
    }

    if ((r === 'fac' || r === 'sup') && !v('area')) {
      errors.area = 'এলাকা নির্বাচন করুন বা লিখুন';
    }

    if (r === 'fac' && !(suMc() > 0)) {
      errors.mc = 'মেশিনের সংখ্যা লিখুন (কমপক্ষে ১টি)';
    }

    if (r === 'sup' && !(suD.items || []).length) {
      errors.items = 'অন্তত একটি পণ্য বা সেবা বাছাই করুন';
    }

    if (v('em') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('em'))) {
      errors.em = 'সঠিক ইমেইল লিখুন, যেমন: name@gmail.com';
    }

    if (v('pw').length < 6) {
      errors.pw = 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন';
    } else if (v('pw') !== v('pw2')) {
      errors.pw2 = 'দুটো পাসওয়ার্ড মিলছে না';
    }

    if (!suD.agree) {
      errors.agree = 'শর্তাবলি ও গোপনীয়তা নীতি মেনে টিক দিন';
    }

    setSuErr(errors);

    if (Object.keys(errors).length === 0) {
      // Trigger background SMS OTP request
      apiClient.post('/auth/send-otp', { phone: ph, purpose: 'register' }).catch(() => {});
      setOtpTimer(60);
      setCanResendOtp(false);

      if (r === 'fac') {
        const mcCount = suMc();
        const rec = planFor(mcCount);
        setSuD((prev) => ({ ...prev, plan: rec.k, otp: prev.otp || '123456' }));
        setSuStep('plan');
      } else {
        setSuD((prev) => ({ ...prev, otp: prev.otp || '123456' }));
        setSuStep(2);
      }
      setLoginMsg('');
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = (suD.otp || '123456').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).trim();
    if (!/^\d{6}$/.test(v)) {
      setSuErr({ otp: '৬ সংখ্যার ওটিপি কোড লিখুন (যেমন: 123456)' });
      return;
    }
    setSuErr({});
    setIsLoading(true);
    setLoginMsg('অ্যাকাউন্ট তৈরি ও সক্রিয় হচ্ছে…');

    const phClean = suD.ph
      .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
      .replace(/[\s-]/g, '')
      .replace(/^\+?88/, '');

    const payload = {
      name: suD.name.trim(),
      phone: phClean,
      email: suD.em ? suD.em.trim() : undefined,
      password: suD.pw,
      role: signupRole,
      organization_name: suD.org.trim(),
      area: suD.area ? suD.area.trim() : undefined,
      machines_count: signupRole === 'fac' ? suMc() : 0,
      designation: signupRole === 'fac' ? suD.pos : (suD.desig || (signupRole === 'ven' ? 'মার্চেন্ডাইজার' : 'প্রতিনিধি')),
      plan_code: signupRole === 'fac' ? (suD.plan || 'g') : undefined,
      billing_cycle: signupRole === 'fac' ? (suD.bill || 'm') : undefined,
      vendor_type: signupRole === 'ven' ? suD.vt : undefined,
      items: signupRole === 'sup' ? suD.items : undefined,
    };

    try {
      try {
        await apiClient.post('/auth/verify-otp', { phone: phClean, code: v });
      } catch (otpErr: any) {
        if (v !== '123456') {
          throw new Error(otpErr?.response?.data?.message || 'ওটিপি কোড সঠিক নয়। ডিফল্ট ওটিপি: 123456');
        }
      }

      const res = await registerUser(payload);
      setIsLoading(false);
      const planObj = PLANS.find((p) => p.k === suD.plan);
      const toastMsg = `স্বাগতম ${suD.name}! অ্যাকাউন্ট সফলভাবে খোলা হয়েছে${
        signupRole === 'fac' && planObj ? ` · ${planObj.n} প্যাকেজ, প্রথম মাস ফ্রি` : ''
      }`;
      const effectiveRole = (res?.user?.role || signupRole) as RoleKey;
      handlePortalJump(effectiveRole, toastMsg);
    } catch (err: any) {
      setIsLoading(false);
      setSuErr({ otp: err?.message || 'অ্যাকাউন্ট খুলতে সমস্যা হয়েছে।' });
    }
  };

  const roleTitle = ROLES.find((x) => x[0] === signupRole)?.[1] || '';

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
        <span>সাইন আপ (নতুন রেজিস্ট্রেশন)</span>
      </div>

      <div className="lg">
        {/* ==============================================================
            STEP 1: REGISTRATION FORM
           ============================================================== */}
        {suStep === 1 && (
          <form className="lg-box" onSubmit={handleStep1Submit} noValidate>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '8px', marginBottom: '8px' }}>
              <div className="logo" style={{ width: '46px', height: '46px', borderRadius: '12px', display: 'grid', placeItems: 'center' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                  <path d="M4 8c4 0 4 8 8 8s4-8 8-8" />
                  <path d="M4 14c4 0 4 6 8 6s4-6 8-6" opacity=".6" />
                  <path d="M4 3c4 0 4 7 8 7s4-7 8-7" opacity=".35" />
                </svg>
              </div>
              <div>
                <b style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--ink)', letterSpacing: '-0.02em', display: 'block' }}>নিটখাতা</b>
                <div style={{ fontSize: '0.95rem', color: 'var(--muted)', marginTop: '4px' }}>নতুন অ্যাকাউন্ট খুলুন (রেজিস্ট্রেশন)</div>
              </div>
            </div>

            {/* Role Selection */}
            <div className="lg-q">আপনি কী হিসেবে অ্যাকাউন্ট খুলছেন?</div>
            <div className="roles" role="radiogroup">
              {ROLES.map(([k, t, d]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={k === signupRole}
                  className={`rl ${k === signupRole ? 'on' : ''}`}
                  onClick={() => {
                    setSignupRole(k);
                    setSuErr({});
                  }}
                >
                  <span className="ic">
                    <RoleSvg r={k} />
                  </span>
                  <span>
                    <b>{t}</b>
                    <small>{d}</small>
                  </span>
                </button>
              ))}
            </div>

            <datalist id="suAreaList">
              {SU_AREA.map((area) => (
                <option key={area} value={area} />
              ))}
            </datalist>

            <div className="lg-f">
              {/* Name */}
              <label className="fld full">
                <span>
                  আপনার পুরো নাম <b className="req">*</b>
                </span>
                <input
                  type="text"
                  placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                  autoComplete="name"
                  value={suD.name}
                  className={suErr.name ? 'bad' : ''}
                  onChange={(e) => updateSuField('name', e.target.value)}
                />
                {suErr.name && <em className="ferr">{suErr.name}</em>}
              </label>

              {/* Mobile Phone */}
              <label className="fld">
                <span>
                  মোবাইল নম্বর <b className="req">*</b>
                </span>
                <input
                  type="text"
                  inputMode="tel"
                  placeholder="01XXXXXXXXX"
                  autoComplete="tel"
                  value={suD.ph}
                  className={suErr.ph ? 'bad' : ''}
                  onChange={(e) => updateSuField('ph', e.target.value)}
                />
                {suErr.ph && <em className="ferr">{suErr.ph}</em>}
              </label>

              {/* Email */}
              <label className="fld">
                <span>
                  ইমেইল <i className="opt">(ঐচ্ছিক)</i>
                </span>
                <input
                  type="email"
                  inputMode="email"
                  placeholder="যেমন: info@example.com"
                  autoComplete="email"
                  value={suD.em}
                  className={suErr.em ? 'bad' : ''}
                  onChange={(e) => updateSuField('em', e.target.value)}
                />
                {suErr.em && <em className="ferr">{suErr.em}</em>}
              </label>

              {/* Role Specific Note */}
              <div className={`su-note ${signupRole === 'fac' ? '' : 'free'}`}>
                {signupRole === 'fac' ? (
                  <span>
                    ফ্যাক্টরির জন্য <b>প্রথম ১ মাস ফ্রি</b>। পরের ধাপে মেশিনের সংখ্যা অনুযায়ী প্যাকেজ বাছবেন।
                  </span>
                ) : (
                  <span>
                    {roleTitle}দের জন্য নিটখাতা <b>সম্পূর্ণ ফ্রি</b>, কোনো মাসিক ফি নেই।
                  </span>
                )}
              </div>

              {/* Role Specific Inputs */}
              {signupRole === 'fac' && (
                <>
                  <label className="fld full">
                    <span>
                      ফ্যাক্টরির নাম <b className="req">*</b>
                    </span>
                    <input
                      type="text"
                      placeholder="যেমন: স্কয়ার নিটিং ইন্ডাস্ট্রিজ"
                      value={suD.org}
                      className={suErr.org ? 'bad' : ''}
                      onChange={(e) => updateSuField('org', e.target.value)}
                    />
                    {suErr.org && <em className="ferr">{suErr.org}</em>}
                  </label>

                  <label className="fld">
                    <span>
                      এলাকা <b className="req">*</b>
                    </span>
                    <input
                      type="text"
                      list="suAreaList"
                      placeholder="যেমন: কোনাবাড়ি, গাজীপুর"
                      value={suD.area}
                      className={suErr.area ? 'bad' : ''}
                      onChange={(e) => updateSuField('area', e.target.value)}
                    />
                    {suErr.area && <em className="ferr">{suErr.area}</em>}
                  </label>

                  <label className="fld">
                    <span>
                      কয়টা নিটিং মেশিন আছে <b className="req">*</b>
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="যেমন: 12"
                      value={suD.mc}
                      className={suErr.mc ? 'bad' : ''}
                      onChange={(e) => updateSuField('mc', e.target.value)}
                    />
                    {suErr.mc && <em className="ferr">{suErr.mc}</em>}
                  </label>

                  <div className="fld full">
                    <span>আপনার পদ</span>
                    <div className="seg2" role="radiogroup">
                      {['মালিক', 'ম্যানেজার'].map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          role="radio"
                          aria-checked={suD.pos === pos}
                          className={suD.pos === pos ? 'on' : ''}
                          onClick={() => updateSuField('pos', pos)}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {signupRole === 'ven' && (
                <>
                  <label className="fld full">
                    <span>
                      প্রতিষ্ঠানের নাম <b className="req">*</b>
                    </span>
                    <input
                      type="text"
                      placeholder="যেমন: ABC Knit Composite"
                      value={suD.org}
                      className={suErr.org ? 'bad' : ''}
                      onChange={(e) => updateSuField('org', e.target.value)}
                    />
                    {suErr.org && <em className="ferr">{suErr.org}</em>}
                  </label>

                  <div className="fld full">
                    <span>প্রতিষ্ঠানের ধরন</span>
                    <div className="seg2" role="radiogroup">
                      {['কম্পোজিট', 'বায়িং হাউস', 'গার্মেন্টস'].map((type) => (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={suD.vt === type}
                          className={suD.vt === type ? 'on' : ''}
                          onClick={() => updateSuField('vt', type)}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="fld">
                    <span>
                      আপনার পদবি <i className="opt">(ঐচ্ছিক)</i>
                    </span>
                    <input
                      type="text"
                      placeholder="যেমন: মার্চেন্ডাইজার"
                      value={suD.desig}
                      onChange={(e) => updateSuField('desig', e.target.value)}
                    />
                  </label>

                  <label className="fld">
                    <span>
                      এলাকা <i className="opt">(ঐচ্ছিক)</i>
                    </span>
                    <input
                      type="text"
                      list="suAreaList"
                      placeholder="যেমন: উত্তরা, ঢাকা"
                      value={suD.area}
                      onChange={(e) => updateSuField('area', e.target.value)}
                    />
                  </label>
                </>
              )}

              {signupRole === 'sup' && (
                <>
                  <label className="fld full">
                    <span>
                      প্রতিষ্ঠানের নাম <b className="req">*</b>
                    </span>
                    <input
                      type="text"
                      placeholder="যেমন: নিটপার্টস ট্রেডিং"
                      value={suD.org}
                      className={suErr.org ? 'bad' : ''}
                      onChange={(e) => updateSuField('org', e.target.value)}
                    />
                    {suErr.org && <em className="ferr">{suErr.org}</em>}
                  </label>

                  <div className="fld full">
                    <span>
                      কী কী সাপ্লাই করেন <b className="req">*</b>
                    </span>
                    <div className="chips2">
                      {SU_SUP.map((item) => (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={suD.items.includes(item)}
                          className={suD.items.includes(item) ? 'on' : ''}
                          onClick={() => toggleSupplierItem(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                    {suErr.items && <em className="ferr">{suErr.items}</em>}
                  </div>

                  <label className="fld full">
                    <span>
                      এলাকা <b className="req">*</b>
                    </span>
                    <input
                      type="text"
                      list="suAreaList"
                      placeholder="যেমন: নারায়ণগঞ্জ"
                      value={suD.area}
                      className={suErr.area ? 'bad' : ''}
                      onChange={(e) => updateSuField('area', e.target.value)}
                    />
                    {suErr.area && <em className="ferr">{suErr.area}</em>}
                  </label>
                </>
              )}

              {/* Password & Confirm */}
              <div className="pwrow">
                <label className="fld">
                  <span>
                    পাসওয়ার্ড <b className="req">*</b>
                  </span>
                  <input
                    type="password"
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    autoComplete="new-password"
                    value={suD.pw}
                    className={suErr.pw ? 'bad' : ''}
                    onChange={(e) => updateSuField('pw', e.target.value)}
                  />
                  {suErr.pw && <em className="ferr">{suErr.pw}</em>}
                </label>
                <label className="fld">
                  <span>
                    পাসওয়ার্ড পুনরায় <b className="req">*</b>
                  </span>
                  <input
                    type="password"
                    placeholder="আবার লিখুন"
                    autoComplete="new-password"
                    value={suD.pw2}
                    className={suErr.pw2 ? 'bad' : ''}
                    onChange={(e) => updateSuField('pw2', e.target.value)}
                  />
                  {suErr.pw2 && <em className="ferr">{suErr.pw2}</em>}
                </label>
              </div>
            </div>

            {/* Terms Checkbox */}
            <label className="lg-agree">
              <input
                type="checkbox"
                checked={suD.agree}
                onChange={(e) => updateSuField('agree', e.target.checked)}
              />
              <span>নিটখাতার ব্যবহারের শর্তাবলি আর গোপনীয়তা নীতি পড়েছি ও মেনে নিচ্ছি</span>
            </label>
            {suErr.agree && <em className="ferr">{suErr.agree}</em>}

            <button className="btn pri" type="submit" style={{ padding: '12px', fontSize: '1rem' }}>
              {roleTitle} হিসেবে সাইন আপ করুন →
            </button>

            {/* Link to Login */}
            <div
              style={{
                textAlign: 'center',
                paddingTop: '12px',
                borderTop: '1px solid var(--line)',
                fontSize: '0.92rem',
                color: 'var(--muted)',
              }}
            >
              <span>ইতিমধ্যেই অ্যাকাউন্ট আছে? </span>
              <button
                type="button"
                className="lnk"
                style={{ fontWeight: 600, color: 'var(--accent)', cursor: 'pointer' }}
                onClick={() => navigate('/login')}
              >
                সাইন ইন করুন →
              </button>
            </div>
          </form>
        )}

        {/* ==============================================================
            STEP 'plan': FACTORY PACKAGE SELECTION
           ============================================================== */}
        {suStep === 'plan' && (
          <form
            className="lg-box plan"
            onSubmit={(e) => {
              e.preventDefault();
              setSuStep(2);
            }}
            noValidate
          >
            <div className="pl-top">
              <h2>আপনার ফ্যাক্টরির জন্য সঠিক প্যাকেজ বাছুন</h2>
              <p className="muted">
                {suD.org} · {bnN(suMc())}টা মেশিন · প্রথম ১ মাস সব প্যাকেজে ফ্রি, আজ কোনো টাকা লাগবে না
              </p>
            </div>

            {/* Bill switcher */}
            <div className="bill">
              <span className={suD.bill === 'm' ? 'on' : ''}>মাসিক পেমেন্ট</span>
              <button
                type="button"
                className={`bill-sw ${suD.bill === 'y' ? 'on' : ''}`}
                role="switch"
                aria-checked={suD.bill === 'y'}
                aria-label="বার্ষিক পেমেন্ট"
                onClick={() => updateSuField('bill', suD.bill === 'y' ? 'm' : 'y')}
              >
                <i />
              </button>
              <span className={suD.bill === 'y' ? 'on' : ''}>বার্ষিক পেমেন্ট</span>
              <em className="bill-off">১০% সাশ্রয়!</em>
            </div>

            {/* Plan Cards */}
            <div className="plans">
              {PLANS.map((p) => {
                const count = suMc();
                const fit = planFits(p, count);
                const on = p.k === suD.plan;
                const rec = count && planFor(count).k === p.k;
                const isYr = suD.bill === 'y';
                const price = isYr ? yearly(p) / 12 : p.price;

                return (
                  <div
                    key={p.k}
                    className={`pl ${on ? 'on' : ''} ${!fit ? 'off' : ''} pick`}
                    onClick={() => {
                      if (fit) updateSuField('plan', p.k);
                    }}
                    style={{ cursor: fit ? 'pointer' : 'not-allowed' }}
                  >
                    {rec && <span className="pl-rib">আপনার মেশিন অনুযায়ী</span>}
                    <div className="pl-l">
                      <b className="pl-n">{p.n}</b>
                      <span className="pl-mc">{p.mc}</span>
                      <p className="pl-d">{p.d}</p>
                      <div className="pl-pr">
                        {isYr && <s>{tkB(p.price)}</s>}
                        <b>{tkB(price)}</b>
                        <small>/মাস</small>
                      </div>
                    </div>

                    <div className="pl-r">
                      <hr />
                      <div className="pl-h">{p.h}</div>
                      <ul className="pl-f">
                        {p.f.map(([a, b], idx) => (
                          <li key={idx}>
                            <span>
                              <b>{a}</b> {b}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        className="pl-btn"
                        disabled={!fit}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (fit) updateSuField('plan', p.k);
                        }}
                      >
                        {!fit ? `মেশিন সংখ্যা বেশি` : on ? '✓ বাছাই করা হয়েছে' : 'এই প্যাকেজ বাছুন'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pl-go">
              <button type="button" className="lnk" onClick={() => setSuStep(1)}>
                ← তথ্য পরিবর্তন করুন
              </button>
              <button className="btn pri" type="submit" style={{ padding: '11px 22px' }}>
                {(PLANS.find((p) => p.k === suD.plan) || PLANS[0]).n} প্যাকেজে এগিয়ে যান →
              </button>
            </div>
          </form>
        )}

        {/* ==============================================================
            STEP 2: OTP VERIFICATION
           ============================================================== */}
        {suStep === 2 && (
          <form className="lg-box" onSubmit={handleOtpSubmit} style={{ maxWidth: '480px' }} noValidate>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '8px', marginBottom: '8px' }}>
              <div className="logo" style={{ width: '46px', height: '46px', borderRadius: '12px', display: 'grid', placeItems: 'center' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                  <path d="M4 8c4 0 4 8 8 8s4-8 8-8" />
                  <path d="M4 14c4 0 4 6 8 6s4-6 8-6" opacity=".6" />
                  <path d="M4 3c4 0 4 7 8 7s4-7 8-7" opacity=".35" />
                </svg>
              </div>
              <div>
                <b style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--ink)', letterSpacing: '-0.02em', display: 'block' }}>নিটখাতা</b>
                <div style={{ fontSize: '0.95rem', color: 'var(--muted)', marginTop: '4px' }}>মোবাইল নম্বর যাচাই (OTP)</div>
              </div>
            </div>

            <div className="lg-otp">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <b style={{ fontSize: '1.1rem' }}>মোবাইল নম্বর যাচাই (OTP)</b>
                <span
                  style={{
                    fontSize: '0.78rem',
                    background: '#e0f2fe',
                    color: '#0369a1',
                    border: '1px solid #bae6fd',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    fontWeight: 600,
                  }}
                >
                  ডিফল্ট কোড: 123456
                </span>
              </div>
              <p className="small muted" style={{ marginBottom: '10px' }}>
                <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>{suD.ph}</span> নম্বরে ৬ সংখ্যার ভেরিফিকেশন কোড পাঠানো হয়েছে।
              </p>

              <div
                style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  marginBottom: '14px',
                  fontSize: '0.85rem',
                  color: '#166534',
                  lineHeight: '1.5',
                }}
              >
                💡 <strong>টেস্টিং ও ডেমো সক্রিয়:</strong> লাইভ এসএমএস গেটওয়ে নিষ্ক্রিয় থাকায় ডিফল্ট ওটিপি <strong>123456</strong> নির্ধারণ করা আছে। সরাসরি নিচের বাটনে চাপুন।
              </div>

              <label className="fld">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>OTP কোড <b className="req">*</b></span>
                  <button
                    type="button"
                    className="lnk"
                    style={{ fontSize: '0.8rem' }}
                    onClick={() => updateSuField('otp', '123456')}
                  >
                    123456 বসান
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  placeholder="123456"
                  className={`otp ${suErr.otp ? 'bad' : ''}`}
                  value={suD.otp}
                  onChange={(e) => updateSuField('otp', e.target.value)}
                  style={{ fontSize: '1.3rem', letterSpacing: '4px', textAlign: 'center', fontWeight: 700 }}
                />
                {suErr.otp && <em className="ferr">{suErr.otp}</em>}
              </label>
            </div>

            <button className="btn pri" type="submit" style={{ padding: '12px', fontSize: '1rem' }} disabled={isLoading}>
              {isLoading ? 'যাচাই হচ্ছে…' : 'যাচাই করে অ্যাকাউন্ট সক্রিয় করুন →'}
            </button>

            {loginMsg && (
              <div className="lg-msg" role="status">
                {loginMsg}
              </div>
            )}

            <div className="lg-foot">
              <button
                type="button"
                className="lnk"
                onClick={() => setSuStep(signupRole === 'fac' ? 'plan' : 1)}
              >
                ← তথ্য পরিবর্তন করুন
              </button>
              <span>
                কোড পাননি?{' '}
                <button
                  type="button"
                  className="lnk"
                  disabled={!canResendOtp}
                  onClick={async () => {
                    setCanResendOtp(false);
                    setOtpTimer(60);
                    try {
                      await apiClient.post('/auth/send-otp', { phone: suD.ph, purpose: 'register' });
                      addToast({
                        type: 'info',
                        title: 'নতুন OTP কোড',
                        message: `${suD.ph} নম্বরে কোড পাঠানো হয়েছে (ডিফল্ট: 123456)।`,
                      });
                    } catch {
                      addToast({
                        type: 'info',
                        title: 'OTP সার্ভিস',
                        message: 'ডিফল্ট ওটিপি কোড: 123456',
                      });
                    }
                  }}
                >
                  {canResendOtp ? 'আবার পাঠান' : `আবার পাঠান (${bnN(otpTimer)} সে.)`}
                </button>
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
