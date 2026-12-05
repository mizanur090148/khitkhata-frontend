import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { PartyItem } from '@/types/domain.types';

interface PartyFormProps {
  /** Fixes the party type and hides the "Type" dropdown. */
  fixedType?: 'ven' | 'sup';
  initialName?: string;
  title?: React.ReactNode;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  fieldsStyle?: React.CSSProperties;
  autoFocus?: boolean;
  submitLabel?: string;
  note?: React.ReactNode;
  onCancel?: () => void;
  onSaved?: (party: PartyItem) => void;
}

const DEFAULT_TERMS = 'বিলের ৩০ দিনের মধ্যে';

const blankValues = (name = '') => ({
  name,
  type: 'ven' as 'ven' | 'sup',
  addr: '',
  contact: '',
  phone: '',
  email: '',
  bin: '',
  rate: '',
  terms: DEFAULT_TERMS,
  open: '0',
});

const labelStyle: React.CSSProperties = { display: 'block', marginBottom: 4 };
const boldLabelStyle: React.CSSProperties = { ...labelStyle, fontWeight: 600 };
const fieldStyle: React.CSSProperties = { display: 'block' };
const inputStyle: React.CSSProperties = { width: '100%' };

/** New party form, shared by the party list page and the New Order "New Vendor" popup. */
export const PartyForm: React.FC<PartyFormProps> = ({
  fixedType,
  initialName = '',
  title,
  id,
  className,
  style,
  fieldsStyle,
  autoFocus,
  submitLabel,
  note,
  onCancel,
  onSaved,
}) => {
  const { parties, createParty, t, language, tkSymbol } = useApp();
  const en = language === 'en';

  const [values, setValues] = useState(() => blankValues(initialName));
  const [formMsg, setFormMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const bind = (key: keyof ReturnType<typeof blankValues>) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const next = e.target.value;
      setValues((prev) => ({ ...prev, [key]: next }));
    },
    style: inputStyle,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);

    const name = values.name.trim();
    if (!name) {
      setFormMsg({ text: en ? 'Enter the party name.' : 'পার্টির নাম দিন।', type: 'error' });
      return;
    }
    if (parties.some((p) => (p.name || '').trim().toLowerCase() === name.toLowerCase())) {
      setFormMsg({
        text: en ? `A party named "${name}" already exists.` : `"${name}" নামে আগেই একটা পার্টি আছে।`,
        type: 'error',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createParty({
        name,
        type: fixedType ?? values.type,
        addr: values.addr.trim() || '—',
        contact: values.contact.trim() || '—',
        phone: values.phone.trim() || '—',
        email: values.email.trim(),
        bin: values.bin.trim(),
        rate: values.rate ? parseFloat(values.rate) : 0,
        terms: values.terms,
        open: values.open ? parseFloat(values.open) : 0,
      });
      setValues((prev) => ({ ...blankValues(), type: prev.type }));
      setFormMsg({ text: en ? `${name} added · ledger opened` : `${name} যোগ হলো · লেজার খোলা হয়েছে`, type: 'success' });
      onSaved?.(created);
    } catch (err: any) {
      setFormMsg({ text: err.message || (en ? 'Could not save the party.' : 'পার্টি সেভ করতে সমস্যা হয়েছে।'), type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className={className} id={id} style={style} onSubmit={handleSubmit}>
      {title}

      <div className="form" style={{ display: 'grid', gap: 12, ...fieldsStyle }}>
        <label className="f" style={{ ...fieldStyle, gridColumn: '1 / -1' }}>
          <span style={boldLabelStyle}>
            {t('পার্টির নাম')} <b style={{ color: 'var(--bad, #e11d48)' }}>*</b>
          </span>
          <input
            id="np-name"
            type="text"
            {...bind('name')}
            placeholder={en ? 'e.g. DEF Knit Composite' : 'যেমন: DEF Knit Composite'}
            autoFocus={autoFocus}
            required
          />
        </label>

        {!fixedType && (
          <label className="f" style={fieldStyle}>
            <span style={boldLabelStyle}>{t('ধরন')}</span>
            <select id="np-type" {...bind('type')}>
              <option value="ven">{en ? 'Vendor — Assigns work (Income)' : 'ভেন্ডর — কাজ দেয় (আয়)'}</option>
              <option value="sup">{en ? 'Supplier — Raw materials (Expense)' : 'সাপ্লায়ার — মাল কিনি (খরচ)'}</option>
            </select>
          </label>
        )}

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{t('ঠিকানা')}</span>
          <input id="np-addr" type="text" {...bind('addr')} placeholder={en ? 'Factory address' : 'ফ্যাক্টরির ঠিকানা'} />
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{t('যোগাযোগের ব্যক্তি')}</span>
          <input id="np-contact" type="text" {...bind('contact')} placeholder={en ? 'Name and designation' : 'নাম ও পদবি'} />
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{t('মোবাইল নম্বর')}</span>
          <input id="np-phone" type="text" {...bind('phone')} placeholder="+8801…" />
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{t('ইমেইল')}</span>
          <input id="np-email" type="email" {...bind('email')} placeholder={en ? 'Optional' : 'ঐচ্ছিক'} />
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>BIN / TIN</span>
          <input id="np-bin" type="text" {...bind('bin')} placeholder={en ? 'Optional — printed on bill' : 'ঐচ্ছিক — বিলে ছাপা হবে'} />
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{en ? `Default Knitting Rate (${tkSymbol}/kg)` : 'ডিফল্ট নিটিং রেট (৳/kg)'}</span>
          <input id="np-rate" type="number" step="0.5" {...bind('rate')} placeholder={en ? 'e.g. 14' : 'যেমন: 14'} />
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{t('পেমেন্টের শর্ত')}</span>
          <select id="np-terms" {...bind('terms')}>
            <option value="বিলের ৩০ দিনের মধ্যে">{t('বিলের ৩০ দিনের মধ্যে')}</option>
            <option value="বিলের ৪৫ দিনের মধ্যে">{t('বিলের ৪৫ দিনের মধ্যে')}</option>
            <option value="বিলের ৬০ দিনের মধ্যে">{en ? 'Within 60 days of billing' : 'বিলের ৬০ দিনের মধ্যে'}</option>
            <option value="নগদ">{t('নগদ')}</option>
          </select>
        </label>

        <label className="f" style={fieldStyle}>
          <span style={labelStyle}>{en ? `Opening Balance / Due (${tkSymbol})` : 'পুরোনো বাকি / প্রারম্ভিক জের (৳)'}</span>
          <input id="np-open" type="number" step="any" {...bind('open')} placeholder="0" />
        </label>
      </div>

      {formMsg && (
        <div
          className={`formmsg ${formMsg.type === 'error' ? 'err' : 'ok'}`}
          style={{
            marginTop: 14,
            padding: '10px 14px',
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 600,
            background: formMsg.type === 'error' ? 'rgba(225, 29, 72, 0.1)' : 'rgba(16, 185, 129, 0.1)',
            color: formMsg.type === 'error' ? 'var(--bad, #b91c1c)' : 'var(--ok, #059669)',
            border: `1px solid ${formMsg.type === 'error' ? 'rgba(225, 29, 72, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
          }}
        >
          {formMsg.text}
        </div>
      )}

      <div className="row" style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn pri" type="submit" disabled={isSubmitting}>
          {isSubmitting ? (en ? 'Saving...' : 'সেভ হচ্ছে...') : submitLabel || (en ? 'Save Party' : 'পার্টি সেভ করুন')}
        </button>
        {onCancel && (
          <button className="btn" type="button" onClick={onCancel} disabled={isSubmitting}>
            {en ? 'Cancel' : 'বাতিল'}
          </button>
        )}
        {note && <span className="small muted" style={{ fontSize: 12 }}>{note}</span>}
      </div>
    </form>
  );
};
