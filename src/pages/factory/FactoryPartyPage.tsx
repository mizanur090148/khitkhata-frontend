import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { bnNum } from '@/utils/formatters';
import { PartyModal } from '@/components/common/PartyModal';

// Convert number to localized digits
function bn(num: number | string | undefined | null): string {
  if (num === undefined || num === null || isNaN(Number(num))) return '০';
  return bnNum(num);
}

// Localized date formatter
function fd(dateStr?: string, language?: string): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    if (language === 'en') {
      return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    const months = [
      'জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
      'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'
    ];
    const day = bnNum(d.getDate());
    const m = months[d.getMonth()];
    const yr = bnNum(d.getFullYear());
    return `${day} ${m} ${yr}`;
  } catch {
    return dateStr;
  }
}

export const FactoryPartyPage: React.FC = () => {
  const navigate = useNavigate();
  const { parties, orders, bills, updateParty, togglePartyStatus, addToast, t, language, tkSymbol } = useApp();

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'ven' | 'sup'>('all');

  const [showAddModal, setShowAddModal] = useState(false);

  // Calculate party dues and order counts
  const partyStats = useMemo(() => {
    return parties.map((p) => {
      const codeOrId = (p.code || p.id || '').toString();
      const pName = (p.name || '').trim().toLowerCase();

      // Orders for this party
      const pOrders = orders.filter((o) => {
        const orderParty = (o.party || '').trim().toLowerCase();
        const orderCode = (o as any).party_code || (o as any).v;
        return (
          orderCode === codeOrId ||
          orderParty === pName ||
          (p.code && orderCode === p.code)
        );
      });

      // Bills for this party
      const pBills = (bills || []).filter((b: any) => {
        const bParty = (b.party || b.v || '').toString().toLowerCase();
        return bParty === codeOrId.toLowerCase() || bParty === pName;
      });

      const totalBilled = pBills.reduce((acc: number, b: any) => {
        const lines = b.lines || [];
        return acc + lines.reduce((la: number, l: any) => la + (Number(l.kg || 0) * Number(l.rate || 0)), 0);
      }, 0);

      const totalReceived = pBills.reduce((acc: number, b: any) => {
        const recv = b.recv || [];
        return acc + recv.reduce((ra: number, r: any) => ra + Number(r.amt || 0), 0);
      }, 0);

      const openingBal = Number(p.open ?? p.opening_balance ?? p.openingDue ?? 0);
      const calculatedDue = openingBal + (totalBilled - totalReceived);
      const finalDue = p.due !== undefined ? Number(p.due) : calculatedDue;
      const orderCount = p.orders_count !== undefined ? Number(p.orders_count) : pOrders.length;

      const isVendor = p.type === 'ven' || p.type === 'Composite' || p.type === 'Buying House';
      const isActive = p.on !== undefined ? Boolean(p.on) : p.is_active !== undefined ? Boolean(p.is_active) : true;

      return {
        ...p,
        computedIsVendor: isVendor,
        computedIsActive: isActive,
        computedOrderCount: orderCount,
        computedDue: finalDue,
      };
    });
  }, [parties, orders, bills]);

  // KPIs
  const vendorCount = partyStats.filter((p) => p.computedIsVendor).length;
  const supplierCount = partyStats.filter((p) => !p.computedIsVendor).length;

  const currentYearMonth = new Date().toISOString().slice(0, 7); // e.g. "2026-11"
  const newThisMonthCount = partyStats.filter((p) => {
    const added = (p.added || p.added_date || '').slice(0, 7);
    return added >= currentYearMonth || added >= '2026-10';
  }).length;

  // Filtered party list
  const filteredParties = useMemo(() => {
    return partyStats.filter((p) => {
      if (filterType === 'ven' && !p.computedIsVendor) return false;
      if (filterType === 'sup' && p.computedIsVendor) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const pName = (p.name || '').toLowerCase();
        const pPhone = (p.phone || '').toLowerCase();
        const pContact = (p.contact || p.contact_person || '').toLowerCase();
        const pAddr = (p.addr || p.address || '').toLowerCase();
        return pName.includes(q) || pPhone.includes(q) || pContact.includes(q) || pAddr.includes(q);
      }
      return true;
    });
  }, [partyStats, filterType, searchTerm]);

  // Inline mobile number edit: this number is what links a vendor's login to the party
  const [editKey, setEditKey] = useState<string>('');
  const [editPhone, setEditPhone] = useState('');

  const savePhone = async () => {
    try {
      await updateParty(editKey, { phone: editPhone.trim() });
      setEditKey('');
    } catch (err: any) {
      addToast({ type: 'error', title: 'পার্টি', message: err.message || 'মোবাইল নম্বর সেভ করা যায়নি।' });
    }
  };

  // Toggle active switch
  const handleToggle = async (p: any) => {
    try {
      await togglePartyStatus(p.code || p.id);
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'স্ট্যাটাস এরর',
        message: err.message || 'স্ট্যাটাস পরিবর্তন করা সম্ভব হয়নি।',
      });
    }
  };

  return (
    <div className="party-page-container" style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 40 }}>
      {/* HEADER MATCHING KnitKhata.html */}
      <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2>{t('পার্টি তালিকা')}</h2>
          <p>{t('যেসব কম্পোজিট/ভেন্ডর কাজ দেয়, আর যাদের কাছ থেকে মাল কেনেন — সবার একটাই তালিকা')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            className="btn pri"
            onClick={() => setShowAddModal(true)}
          >
            {t('+ নতুন পার্টি যোগ')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => navigate('/dashboard/neworder')}
          >
            + New Order Entry
          </button>
        </div>
      </div>

      <div className="vbanner">
        {language === 'en'
          ? "A vendor sees their orders, production and QC only after you save the mobile number they registered with on their party here (✎ in the Mobile column)."
          : 'ভেন্ডর যে মোবাইল নম্বর দিয়ে রেজিস্ট্রেশন করেছেন, সেটা এখানে তাঁর পার্টিতে সেভ করলে তবেই তিনি নিজের অর্ডার, প্রোডাকশন ও QC দেখতে পাবেন (মোবাইল কলামের ✎)।'}
      </div>

      {/* KPIS MATCHING KnitKhata.html */}
      <div className="kpis">
        <div className="kpi">
          <span>{t('ভেন্ডর (কাজ দেয়)')}</span>
          <b>{bnNum(vendorCount)}</b>
        </div>
        <div className="kpi">
          <span>{t('সাপ্লায়ার')}</span>
          <b>{bnNum(supplierCount)}</b>
        </div>
        <div className="kpi">
          <span>{t('এ মাসে নতুন যোগ')}</span>
          <b>{bnNum(newThisMonthCount)}</b>
        </div>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 6,
          marginBottom: 4,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            className={`btn sm ${filterType === 'all' ? 'pri' : ''}`}
            onClick={() => setFilterType('all')}
          >
            {t('সব')} ({bnNum(partyStats.length)})
          </button>
          <button
            type="button"
            className={`btn sm ${filterType === 'ven' ? 'pri' : ''}`}
            onClick={() => setFilterType('ven')}
          >
            {t('ভেন্ডর')} ({bnNum(vendorCount)})
          </button>
          <button
            type="button"
            className={`btn sm ${filterType === 'sup' ? 'pri' : ''}`}
            onClick={() => setFilterType('sup')}
          >
            {t('সাপ্লায়ার')} ({bnNum(supplierCount)})
          </button>
        </div>

        <div style={{ minWidth: 260, maxWidth: 360, flex: '1 1 auto' }}>
          <input
            type="search"
            placeholder={t('পার্টির নাম, ফোন বা ঠিকানা দিয়ে খুঁজুন...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 12px',
              fontSize: 13,
              borderRadius: 6,
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--ink)',
            }}
          />
        </div>
      </div>

      {/* TABLE CARD MATCHING KnitKhata.html */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="tw" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>{t('পার্টি')}</th>
                <th>{t('ধরন')}</th>
                <th>{t('যোগাযোগ')}</th>
                <th>{t('মোবাইল')}</th>
                <th className="n">{language === 'en' ? `Default Rate ${tkSymbol}/kg` : 'ডিফল্ট রেট ৳/kg'}</th>
                <th>{t('পেমেন্টের শর্ত')}</th>
                <th className="n">{t('অর্ডার')}</th>
                <th className="n">{language === 'en' ? `Due ${tkSymbol}` : 'বাকি ৳'}</th>
                <th>{t('যোগ হয়েছে')}</th>
                <th style={{ textAlign: 'center' }}>{t('সক্রিয়')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredParties.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--muted)' }}>
                    {language === 'en'
                      ? 'No parties found. Use "+ Add New Party" to add one.'
                      : 'কোনো পার্টি পাওয়া যায়নি। "+ নতুন পার্টি যোগ" বাটন চেপে যোগ করুন।'}
                  </td>
                </tr>
              ) : (
                filteredParties.map((p) => {
                  const isVen = p.computedIsVendor;
                  const partyCode = p.code || p.id;
                  const rowClass = isVen ? 'click' : '';

                  return (
                    <tr
                      key={partyCode}
                      className={rowClass}
                      onClick={() => {
                        if (isVen) {
                          navigate(`/dashboard/ledger?party=${partyCode}`);
                        }
                      }}
                      title={isVen ? (language === 'en' ? 'Click to view vendor ledger' : 'ভেন্ডরের লেজার দেখতে ক্লিক করুন') : undefined}
                      style={{ cursor: isVen ? 'pointer' : 'default' }}
                    >
                      <td>
                        <b style={{ color: isVen ? 'var(--primary)' : 'inherit' }}>{p.name}</b>
                        <div className="small muted">{p.addr || p.address || '—'}</div>
                      </td>
                      <td>
                        {isVen ? (
                          <span className="pill p-acc">{t('ভেন্ডর')}</span>
                        ) : (
                          <span className="pill p-yarn">{t('সাপ্লায়ার')}</span>
                        )}
                      </td>
                      <td className="small">{p.contact || p.contact_person || '—'}</td>
                      <td className="mono small" onClick={(e) => e.stopPropagation()}>
                        {editKey === String(p.code || p.id) ? (
                          <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                            <input
                              type="tel"
                              autoFocus
                              aria-label={t('মোবাইল')}
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') savePhone();
                                if (e.key === 'Escape') setEditKey('');
                              }}
                              style={{ width: 130 }}
                            />
                            <button type="button" className="btn sm pri" onClick={savePhone}>✓</button>
                            <button type="button" className="btn sm" onClick={() => setEditKey('')}>✕</button>
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                            {p.phone || '—'}
                            <button
                              type="button"
                              className="btn sm"
                              aria-label={language === 'en' ? 'Edit mobile number' : 'মোবাইল নম্বর বদলান'}
                              onClick={() => {
                                setEditKey(String(p.code || p.id));
                                setEditPhone(p.phone && p.phone !== '—' ? p.phone : '');
                              }}
                            >
                              ✎
                            </button>
                          </span>
                        )}
                      </td>
                      <td className="n">
                        {p.rate || p.default_rate_tk ? `${tkSymbol} ${bnNum(p.rate || p.default_rate_tk)}` : '—'}
                      </td>
                      <td className="small">{t(p.terms || p.payment_terms || '—')}</td>
                      <td className="n">{bnNum(p.computedOrderCount)}</td>
                      <td className="n" style={{ fontWeight: p.computedDue > 0 ? 700 : 400, color: p.computedDue > 0 ? 'var(--bad, #b91c1c)' : 'inherit' }}>
                        {tkSymbol} {bnNum(p.computedDue)}
                      </td>
                      <td className="mono small">{fd(p.added || p.added_date, language)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`switch ${p.computedIsActive ? 'on' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggle(p);
                          }}
                          aria-label={`${p.name} ${p.computedIsActive ? t('সক্রিয়') : t('নিষ্ক্রিয়')}`}
                          title={p.computedIsActive ? (language === 'en' ? 'Active (Click to disable)' : 'সক্রিয় (বন্ধ করতে ক্লিক করুন)') : (language === 'en' ? 'Disabled (Click to enable)' : 'বন্ধ (সক্রিয় করতে ক্লিক করুন)')}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>
          {language === 'en'
            ? 'Click on any vendor row to open their ledger. Disabled parties retain all historical records, they are simply hidden from new order or billing pickers.'
            : 'ভেন্ডরের সারিতে ক্লিক করলে তার লেজার খুলবে। বন্ধ করা পার্টির পুরোনো হিসাব থেকে যায়, শুধু নতুন অর্ডার বা বিলে তার নাম আসে না।'}
        </p>
      </div>

      {showAddModal && (
        <PartyModal
          title={t('নতুন পার্টি যোগ করুন')}
          subtitle={
            language === 'en'
              ? 'The name immediately appears in orders, bills, ledgers and permissions.'
              : 'সেভ করলেই অর্ডার, বিল, লেজার আর ইউজার পারমিশনে এই নাম চলে আসবে।'
          }
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            // Make sure the new party is not hidden by the current filter or search
            setFilterType('all');
            setSearchTerm('');
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
};

