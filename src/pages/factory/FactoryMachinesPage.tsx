import React, { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  Plus,
  Layers,
  Search,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  Wrench,
  Radio,
  LayoutGrid,
  List,
  RefreshCw,
  Sparkles,
  Calendar,
  Sliders,
  Gauge,
  Tag,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/api/client';

interface MachineRecord {
  db_id: number;
  id: string;
  code: string;
  knit_type: 'c' | 'f';
  knit_type_label: string;
  type: string;
  dia: string;
  dia_num: number | null;
  gg: string;
  gauge_num: number | null;
  spec_label: string;
  brand: string;
  status: 'Running' | 'Idle' | 'Free' | 'Maint' | 'Reserved' | string;
  raw_status: string;
  order_no: string;
  broadcast_free: boolean;
  free_from: string | null;
  daily_capacity_kg: number;
  rate_label: string;
  supported_fabrics: string[];
  note: string;
}

interface MachineSummary {
  total: number;
  circular: number;
  flat: number;
  running: number;
  idle: number;
  free: number;
  maint: number;
  daily_capacity_kg: number;
}

const COMMON_BRANDS = [
  'Pailung',
  'Mayer & Cie',
  'Terrot',
  'Fukuhara',
  'Jiunn Long',
  'Santoni',
  'Welltex',
  'Shima Seiki',
  'Stoll',
  'Cixing',
];

const QUICK_BRANDS_CIRCULAR = ['Pailung', 'Mayer & Cie', 'Terrot', 'Fukuhara', 'Jiunn Long'];
const QUICK_BRANDS_FLAT = ['Shima Seiki', 'Stoll', 'Cixing', 'Pailung'];

const COMMON_FABRICS = [
  'Single Jersey',
  '1×1 Rib',
  '2×2 Rib',
  'Interlock',
  'Fleece',
  'French Terry',
  'Pique / Lacoste',
  'Lycra Jersey',
  'Collar & Cuff',
];

const QUICK_RATE_PRESETS = ['৳১৩–১৫ / kg', '৳১৬–১৮ / kg', '৳২০–২৪ / kg', '৳২৮ / kg'];

const MACHINE_PRESETS = [
  {
    label: 'SJ 30" × 24G',
    knit_type: 'c' as const,
    dia: '30',
    gauge: '24',
    brand: 'Pailung',
    capacity: '190',
    rate: '৳১৩–১৫ / kg',
    fabrics: ['Single Jersey', 'Pique / Lacoste'],
  },
  {
    label: 'Fleece 34" × 18G',
    knit_type: 'c' as const,
    dia: '34',
    gauge: '18',
    brand: 'Mayer & Cie',
    capacity: '210',
    rate: '৳১৬–১৮ / kg',
    fabrics: ['Fleece', 'French Terry'],
  },
  {
    label: 'Rib 32" × 20G',
    knit_type: 'c' as const,
    dia: '32',
    gauge: '20',
    brand: 'Terrot',
    capacity: '180',
    rate: '৳১৬–১৮ / kg',
    fabrics: ['1×1 Rib', 'Interlock'],
  },
  {
    label: 'Fine SJ 30" × 28G',
    knit_type: 'c' as const,
    dia: '30',
    gauge: '28',
    brand: 'Fukuhara',
    capacity: '185',
    rate: '৳১৮–২০ / kg',
    fabrics: ['Single Jersey', 'Lycra Jersey'],
  },
  {
    label: 'Flat Collar 14G',
    knit_type: 'f' as const,
    dia: '',
    gauge: '14',
    brand: 'Shima Seiki',
    capacity: '80',
    rate: '৳২০–২৪ / kg',
    fabrics: ['Collar & Cuff', '1×1 Rib'],
  },
];

const CIRCULAR_DIAS = [26, 28, 30, 32, 34, 36];
const CIRCULAR_GAUGES = [18, 20, 22, 24, 28];
const FLAT_GAUGES = [10, 12, 14, 16];

export const FactoryMachinesPage: React.FC = () => {
  const { addToast, fetchDashboardData, fetchMachines, language, formatNum, formatKg } = useApp();
  const isEn = language === 'en';

  const [items, setItems] = useState<MachineRecord[]>([]);
  const [summary, setSummary] = useState<MachineSummary>({
    total: 0,
    circular: 0,
    flat: 0,
    running: 0,
    idle: 0,
    free: 0,
    maint: 0,
    daily_capacity_kg: 0,
  });
  const [planInfo, setPlanInfo] = useState<{ code: string; name: string; max_machines: number } | null>(null);
  const [nextCodes, setNextCodes] = useState<{ c: string; f: string }>({ c: 'M-01', f: 'F-01' });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters & View
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'c' | 'f'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Running' | 'Idle' | 'Free' | 'Maint'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Single Add / Edit Modal State (matches all factory_machines DB columns)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState<MachineRecord | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formKnitType, setFormKnitType] = useState<'c' | 'f'>('c');
  const [formDia, setFormDia] = useState('30');
  const [formGauge, setFormGauge] = useState('24');
  const [formBrand, setFormBrand] = useState('Pailung');
  const [formCapacity, setFormCapacity] = useState('190');
  const [formRate, setFormRate] = useState('৳১৩–১৫ / kg');
  const [formStatus, setFormStatus] = useState<'idle' | 'wait' | 'down'>('idle');
  const [formBroadcastFree, setFormBroadcastFree] = useState(false);
  const [formFreeFrom, setFormFreeFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [formFabrics, setFormFabrics] = useState<string[]>(['Single Jersey', '1×1 Rib']);
  const [formNote, setFormNote] = useState('');

  // Bulk Add Modal State
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkCount, setBulkCount] = useState('4');
  const [bulkPrefix, setBulkPrefix] = useState('M');
  const [bulkKnitType, setBulkKnitType] = useState<'c' | 'f'>('c');
  const [bulkDia, setBulkDia] = useState('30');
  const [bulkGauge, setBulkGauge] = useState('24');
  const [bulkBrand, setBulkBrand] = useState('Mayer & Cie');
  const [bulkCapacity, setBulkCapacity] = useState('190');
  const [bulkFabrics, setBulkFabrics] = useState<string[]>(['Single Jersey', 'Pique / Lacoste']);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<MachineRecord | null>(null);

  const loadMachines = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('portal/machines');
      if (res?.success && res.data) {
        setItems(Array.isArray(res.data.machines) ? res.data.machines : []);
        if (res.data.summary) setSummary(res.data.summary);
        if (res.data.plan) setPlanInfo(res.data.plan);
        if (res.data.next_codes) setNextCodes(res.data.next_codes);
      }
    } catch (err: any) {
      addToast({
        type: 'error',
        title: isEn ? 'Load Failed' : 'লোড ব্যর্থ',
        message: err.message || (isEn ? 'Could not load machines.' : 'মেশিনের তালিকা লোড করা যায়নি।'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMachines();
  }, []);

  const syncGlobalState = async () => {
    await Promise.all([loadMachines(), fetchMachines(), fetchDashboardData()]);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((m) => {
      if (typeFilter !== 'all' && m.knit_type !== typeFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        (m.brand || '').toLowerCase().includes(q) ||
        (m.spec_label || '').toLowerCase().includes(q) ||
        (m.supported_fabrics || []).some((f) => f.toLowerCase().includes(q)) ||
        (m.note || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, typeFilter, statusFilter]);

  const openAddModal = () => {
    setEditingMachine(null);
    setFormCode('');
    setFormKnitType('c');
    setFormDia('30');
    setFormGauge('24');
    setFormBrand('Pailung');
    setFormCapacity('190');
    setFormRate('৳১৩–১৫ / kg');
    setFormStatus('idle');
    setFormBroadcastFree(false);
    setFormFreeFrom(new Date().toISOString().slice(0, 10));
    setFormFabrics(['Single Jersey', '1×1 Rib']);
    setFormNote('');
    setIsModalOpen(true);
  };

  const openEditModal = (m: MachineRecord) => {
    setEditingMachine(m);
    setFormCode(m.code);
    setFormKnitType(m.knit_type);
    setFormDia(m.dia_num ? String(m.dia_num) : m.knit_type === 'c' ? '30' : '');
    setFormGauge(m.gauge_num ? String(m.gauge_num) : m.knit_type === 'f' ? '14' : '24');
    setFormBrand(m.brand === '—' ? '' : m.brand);
    setFormCapacity(String(m.daily_capacity_kg || 190));
    setFormRate(m.rate_label || '');
    const st = m.raw_status === 'down' ? 'down' : m.raw_status === 'wait' ? 'wait' : 'idle';
    setFormStatus(st);
    setFormBroadcastFree(Boolean(m.broadcast_free));
    setFormFreeFrom(m.free_from || new Date().toISOString().slice(0, 10));
    setFormFabrics(Array.isArray(m.supported_fabrics) ? m.supported_fabrics : []);
    setFormNote(m.note || '');
    setIsModalOpen(true);
  };

  const applyPreset = (preset: (typeof MACHINE_PRESETS)[number]) => {
    setFormKnitType(preset.knit_type);
    setFormDia(preset.dia);
    setFormGauge(preset.gauge);
    setFormBrand(preset.brand);
    setFormCapacity(preset.capacity);
    setFormRate(preset.rate);
    setFormFabrics(preset.fabrics);
  };

  const computedPreviewCode = formCode.trim().toUpperCase() || (editingMachine?.code ?? nextCodes[formKnitType]);
  const computedPreviewSpec =
    formKnitType === 'f'
      ? formDia
        ? `${formDia}" ফ্ল্যাট · ${formGauge || 14}G`
        : `ফ্ল্যাট · ${formGauge || 14}G`
      : `${formDia || 30}" × ${formGauge || 24}G`;

  const toggleFabricChip = (fab: string, isBulk = false) => {
    if (isBulk) {
      setBulkFabrics((prev) => (prev.includes(fab) ? prev.filter((x) => x !== fab) : [...prev, fab]));
    } else {
      setFormFabrics((prev) => (prev.includes(fab) ? prev.filter((x) => x !== fab) : [...prev, fab]));
    }
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        code: formCode.trim() || undefined,
        knit_type: formKnitType,
        dia: formDia ? parseInt(formDia, 10) : null,
        gauge: formGauge ? parseInt(formGauge, 10) : formKnitType === 'f' ? 14 : 24,
        spec_label: computedPreviewSpec,
        brand: formBrand.trim() || null,
        daily_capacity_kg: formCapacity ? parseInt(formCapacity, 10) : formKnitType === 'f' ? 80 : 190,
        rate_label: formRate.trim() || null,
        status: formBroadcastFree ? 'idle' : formStatus,
        broadcast_free: formBroadcastFree,
        free_from: formBroadcastFree ? formFreeFrom : null,
        supported_fabrics: formFabrics,
        note: formNote.trim() || null,
      };

      if (editingMachine) {
        const res = await apiClient.put(`portal/machines/${editingMachine.db_id}`, payload);
        addToast({
          type: 'success',
          title: isEn ? 'Machine Updated' : 'মেশিন আপডেট হয়েছে',
          message: res?.message || `${formCode || editingMachine.code} updated.`,
        });
      } else {
        const res = await apiClient.post('portal/machines', payload);
        addToast({
          type: 'success',
          title: isEn ? 'Machine Added' : 'মেশিন যোগ হয়েছে',
          message: res?.message || 'New machine added successfully.',
        });
      }

      setIsModalOpen(false);
      await syncGlobalState();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: isEn ? 'Save Failed' : 'সংরক্ষণ ব্যর্থ',
        message: err.message || (isEn ? 'Could not save machine.' : 'মেশিন সংরক্ষণ করা যায়নি।'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const countNum = parseInt(bulkCount, 10);
    if (!countNum || countNum < 1 || countNum > 50) {
      addToast({
        type: 'error',
        message: isEn ? 'Enter a valid machine count (1–50).' : '১ থেকে ৫০ এর মধ্যে মেশিনের সংখ্যা দিন।',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post('portal/machines/bulk', {
        count: countNum,
        prefix: bulkPrefix.trim() || (bulkKnitType === 'f' ? 'F' : 'M'),
        knit_type: bulkKnitType,
        dia: bulkDia ? parseInt(bulkDia, 10) : null,
        gauge: bulkGauge ? parseInt(bulkGauge, 10) : null,
        brand: bulkBrand.trim() || null,
        daily_capacity_kg: bulkCapacity ? parseInt(bulkCapacity, 10) : bulkKnitType === 'f' ? 60 : 190,
        supported_fabrics: bulkFabrics,
      });

      addToast({
        type: 'success',
        title: isEn ? 'Machines Added' : 'মেশিনসমূহ যোগ হয়েছে',
        message: res?.message || `${countNum} machines created.`,
      });
      setIsBulkOpen(false);
      await syncGlobalState();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: isEn ? 'Bulk Add Failed' : 'যোগ করতে ব্যর্থ',
        message: err.message || (isEn ? 'Could not add machines.' : 'মেশিনগুলো যোগ করা যায়নি।'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (m: MachineRecord, nextStatus: 'idle' | 'free' | 'down') => {
    try {
      const res = await apiClient.put(`portal/machines/${m.db_id}`, { status: nextStatus });
      addToast({
        type: 'success',
        message: res?.message || `${m.code} status updated.`,
      });
      await syncGlobalState();
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Status update failed.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await apiClient.delete(`portal/machines/${deleteTarget.db_id}`);
      addToast({
        type: 'success',
        title: isEn ? 'Machine Deleted' : 'মেশিন মুছে ফেলা হয়েছে',
        message: res?.message || `${deleteTarget.code} deleted.`,
      });
      setDeleteTarget(null);
      await syncGlobalState();
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Delete failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const statusPillClass = (status: string) => {
    if (status === 'Running') return 'p-ok';
    if (status === 'Free') return 'p-warn';
    if (status === 'Maint') return 'p-bad';
    return 'p-acc';
  };

  const statusLabel = (status: string) => {
    if (isEn) return status;
    if (status === 'Running') return 'চালু';
    if (status === 'Free') return 'ফ্রি ব্রডকাস্ট';
    if (status === 'Maint') return 'ব্রেকডাউন / সার্ভিস';
    if (status === 'Reserved') return 'রিজার্ভ';
    return 'খালি (Idle)';
  };

  return (
    <>
      {/* Page Header */}
      <div className="head">
        <div>
          <h2>{isEn ? 'My Machines' : 'আমার মেশিন'}</h2>
          <p>
            {isEn
              ? 'Manage all circular and flat knitting machines of your factory floor'
              : 'আপনার ফ্যাক্টরির সব সার্কুলার ও ফ্ল্যাট নিটিং মেশিন যোগ, এডিট ও পরিচালনা করুন'}
            {planInfo && (
              <>
                {' '}·{' '}
                <strong style={{ color: 'var(--accent)' }}>
                  {isEn ? `Plan: ${planInfo.name}` : `প্যাকেজ: ${planInfo.name}`}
                </strong>
              </>
            )}
          </p>
        </div>
        <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setBulkKnitType('c');
              setBulkPrefix('M');
              setBulkDia('30');
              setBulkGauge('24');
              setBulkCapacity('190');
              setBulkCount('4');
              setIsBulkOpen(true);
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Layers size={15} />
            {isEn ? 'Bulk Add' : 'একসাথে একাধিক যোগ করুন'}
          </button>
          <button
            type="button"
            className="btn pri"
            onClick={openAddModal}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Plus size={16} />
            {isEn ? 'Add Machine' : 'নতুন মেশিন যোগ করুন'}
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpis">
        <div className="kpi" style={{ borderLeft: '4px solid var(--accent)' }}>
          <span>{isEn ? 'Total Machines' : 'মোট মেশিন'}</span>
          <b>{formatNum(summary.total)}</b>
          <i>
            {isEn
              ? `${formatNum(summary.circular)} Circular · ${formatNum(summary.flat)} Flat`
              : `${formatNum(summary.circular)} সার্কুলার · ${formatNum(summary.flat)} ফ্ল্যাট`}
          </i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--ok)' }}>
          <span>{isEn ? 'Running' : 'চলমান মেশিন'}</span>
          <b>{formatNum(summary.running)}</b>
          <i>{isEn ? 'Active on orders' : 'অর্ডারে রানিং আছে'}</i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--yarn)' }}>
          <span>{isEn ? 'Idle / Free' : 'খালি / ফ্রি মেশিন'}</span>
          <b>{formatNum(summary.idle + summary.free)}</b>
          <i>
            {isEn
              ? `${formatNum(summary.free)} Broadcasted Free`
              : `${formatNum(summary.free)}টি ব্রডকাস্ট চালু`}
          </i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--bad)' }}>
          <span>{isEn ? 'Maintenance' : 'ব্রেকডাউন / সার্ভিসিং'}</span>
          <b>{formatNum(summary.maint)}</b>
          <i>{isEn ? 'Under servicing' : 'সার্ভিসিং প্রয়োজন'}</i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--l5)' }}>
          <span>{isEn ? 'Daily Capacity' : 'দৈনিক উৎপাদন ক্ষমতা'}</span>
          <b>{formatKg(summary.daily_capacity_kg)}</b>
          <i>{isEn ? 'Combined floor output' : 'সম্মিলিত ফ্লোর ক্যাপাসিটি'}</i>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', flex: 1 }}>
            <div style={{ position: 'relative', minWidth: 220, flex: '1 1 220px', maxWidth: 340 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted)',
                }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isEn ? 'Search code, brand, dia, fabric...' : 'কোড, ব্র্যান্ড, ডায়া বা ফ্যাব্রিক খুঁজুন...'}
                style={{
                  width: '100%',
                  padding: '8px 10px 8px 34px',
                  borderRadius: 8,
                  border: '1px solid var(--line)',
                  background: 'var(--surface2)',
                  fontSize: '0.88rem',
                }}
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface2)',
                fontSize: '0.86rem',
              }}
            >
              <option value="all">{isEn ? 'All Types' : 'সব ধরন'}</option>
              <option value="c">{isEn ? 'Circular Knitting' : 'সার্কুলার (Circular)'}</option>
              <option value="f">{isEn ? 'Flat Knitting' : 'ফ্ল্যাট / কলার (Flat)'}</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface2)',
                fontSize: '0.86rem',
              }}
            >
              <option value="all">{isEn ? 'All Status' : 'সব স্ট্যাটাস'}</option>
              <option value="Running">{isEn ? 'Running' : 'চালু (Running)'}</option>
              <option value="Idle">{isEn ? 'Idle' : 'খালি (Idle)'}</option>
              <option value="Free">{isEn ? 'Free Broadcast' : 'ফ্রি ব্রডকাস্ট'}</option>
              <option value="Maint">{isEn ? 'Maintenance' : 'ব্রেকডাউন / সার্ভিস'}</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="btn sm"
              onClick={loadMachines}
              title={isEn ? 'Refresh' : 'রিফ্রেশ'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <RefreshCw size={14} />
            </button>
            <div
              style={{
                display: 'inline-flex',
                border: '1px solid var(--line)',
                borderRadius: 8,
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                style={{
                  padding: '6px 10px',
                  border: 0,
                  cursor: 'pointer',
                  background: viewMode === 'grid' ? 'var(--accent)' : 'var(--surface)',
                  color: viewMode === 'grid' ? '#fff' : 'var(--muted)',
                  display: 'grid',
                  placeItems: 'center',
                }}
                title="Grid View"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                style={{
                  padding: '6px 10px',
                  border: 0,
                  cursor: 'pointer',
                  background: viewMode === 'table' ? 'var(--accent)' : 'var(--surface)',
                  color: viewMode === 'table' ? '#fff' : 'var(--muted)',
                  display: 'grid',
                  placeItems: 'center',
                }}
                title="Table View"
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--muted)' }}>
          {isEn ? 'Loading your machines...' : 'আপনার মেশিনগুলো লোড হচ্ছে...'}
        </div>
      ) : items.length === 0 ? (
        /* Friendly Empty State */
        <div
          className="card"
          style={{
            padding: '54px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Cpu size={34} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.25rem' }}>
              {isEn ? 'No Machines Added Yet' : 'এখনো কোনো মেশিন যোগ করা হয়নি'}
            </h3>
            <p style={{ margin: 0, maxWidth: 480, color: 'var(--muted)', fontSize: '0.92rem' }}>
              {isEn
                ? 'Start setting up your factory floor by adding your circular or flat knitting machines. You can add one machine at a time or bulk-add multiple identical machines in seconds.'
                : 'আপনার ফ্যাক্টরির সার্কুলার বা ফ্ল্যাট নিটিং মেশিনগুলো যোগ করে ফ্লোর সেটআপ শুরু করুন। চাইলে একটি করে অথবা একই সাইজের একাধিক মেশিন এক ক্লিকে (Bulk Add) যোগ করতে পারবেন।'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            <button
              type="button"
              className="btn pri"
              onClick={openAddModal}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 18px' }}
            >
              <Plus size={16} />
              {isEn ? 'Add First Machine' : 'প্রথম মেশিন যোগ করুন'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setIsBulkOpen(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 18px' }}
            >
              <Layers size={16} />
              {isEn ? 'Bulk Add Multiple Machines' : 'একসাথে একাধিক মেশিন যোগ করুন'}
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--muted)' }}>
          {isEn ? 'No machines match your search/filter.' : 'আপনার সার্চ বা ফিল্টার অনুযায়ী কোনো মেশিন পাওয়া যায়নি।'}
        </div>
      ) : viewMode === 'grid' ? (
        /* Modern Industrial Card Grid View */
        <div className="mc-grid">
          {filteredItems.map((m) => {
            const stClass =
              m.status === 'Running'
                ? 'st-run'
                : m.status === 'Free'
                ? 'st-free'
                : m.status === 'Maint'
                ? 'st-maint'
                : 'st-idle';

            return (
              <div key={m.db_id || m.code} className={`mc-card ${stClass}`}>
                <div className="mc-card-accent" />

                <div className="mc-card-body">
                  {/* Top Row: Machine Icon + Code + Brand + Status Badge */}
                  <div className="mc-card-head">
                    <div className="mc-card-idwrap">
                      <div className="mc-card-badge">
                        {m.knit_type === 'f' ? <Layers size={20} /> : <Cpu size={20} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="mc-card-code">{m.code}</div>
                        <div className="mc-card-sub">
                          <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                            {m.brand !== '—' ? m.brand : m.type}
                          </span>
                          <span>·</span>
                          <span>{m.knit_type === 'f' ? (isEn ? 'Flat' : 'ফ্ল্যাট') : (isEn ? 'Circular' : 'সার্কুলার')}</span>
                        </div>
                      </div>
                    </div>

                    <span className={`mc-status-badge ${stClass}`}>
                      <span className="dot" />
                      {statusLabel(m.status)}
                    </span>
                  </div>

                  {/* 3-Column Spec & Capacity Metrics Strip */}
                  <div className="mc-card-metrics">
                    <div className="mc-metric">
                      <span>{isEn ? 'Dia × Gauge' : 'ডায়া × গেজ'}</span>
                      <strong title={m.spec_label}>{m.spec_label}</strong>
                    </div>
                    <div className="mc-metric">
                      <span>{isEn ? 'Capacity/Day' : 'দৈনিক ক্ষমতা'}</span>
                      <strong>{formatKg(m.daily_capacity_kg)}</strong>
                    </div>
                    <div className="mc-metric">
                      <span>{isEn ? 'Rate' : 'নিটিং রেট'}</span>
                      <strong title={m.rate_label || '—'}>{m.rate_label || '—'}</strong>
                    </div>
                  </div>

                  {/* Active Order or Free Availability Banner */}
                  {m.order_no && (
                    <div className="mc-card-banner order">
                      <span>{isEn ? 'Running Order' : 'চলমান অর্ডার'}</span>
                      <span className="mono">{m.order_no}</span>
                    </div>
                  )}

                  {!m.order_no && m.broadcast_free && (
                    <div className="mc-card-banner free">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Radio size={13} />
                        {isEn ? 'Open for Subcontract' : 'সাব-কন্ট্রাক্টের জন্য ফ্রি'}
                      </span>
                      {m.free_from && <span className="mono">{m.free_from}</span>}
                    </div>
                  )}

                  {/* Supported Fabrics Chips */}
                  {m.supported_fabrics && m.supported_fabrics.length > 0 && (
                    <div className="mc-card-fabrics">
                      {m.supported_fabrics.map((fab) => (
                        <span key={fab} className="mc-fab-chip">
                          {fab}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Optional Note */}
                  {m.note && <div className="mc-card-note">{m.note}</div>}
                </div>

                {/* Clean Action Footer */}
                <div className="mc-card-foot">
                  <div className="mc-seg-status" role="group" aria-label="Quick status">
                    <button
                      type="button"
                      title={isEn ? 'Mark Idle (Ready)' : 'খালি (প্রস্তুত)'}
                      className={m.status === 'Idle' ? 'on-idle' : ''}
                      onClick={() => handleQuickStatusChange(m, 'idle')}
                    >
                      <CheckCircle2 size={13} />
                      <span>{isEn ? 'Idle' : 'খালি'}</span>
                    </button>
                    <button
                      type="button"
                      title={isEn ? 'Broadcast Free' : 'ফ্রি ব্রডকাস্ট'}
                      className={m.status === 'Free' ? 'on-free' : ''}
                      onClick={() => handleQuickStatusChange(m, 'free')}
                    >
                      <Radio size={13} />
                      <span>{isEn ? 'Free' : 'ফ্রি'}</span>
                    </button>
                    <button
                      type="button"
                      title={isEn ? 'Maintenance / Down' : 'সার্ভিসিং / ডাউন'}
                      className={m.status === 'Maint' ? 'on-down' : ''}
                      onClick={() => handleQuickStatusChange(m, 'down')}
                    >
                      <Wrench size={13} />
                    </button>
                  </div>

                  <div className="mc-card-actions">
                    <button
                      type="button"
                      className="mc-action-btn"
                      onClick={() => openEditModal(m)}
                    >
                      <Edit3 size={13} />
                      <span>{isEn ? 'Edit' : 'এডিট'}</span>
                    </button>
                    <button
                      type="button"
                      className="mc-action-btn danger"
                      onClick={() => setDeleteTarget(m)}
                      title={isEn ? 'Delete Machine' : 'মেশিন মুছুন'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="tbl" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>{isEn ? 'Code' : 'কোড'}</th>
                <th>{isEn ? 'Type' : 'ধরন'}</th>
                <th>{isEn ? 'Dia × Gauge' : 'ডায়া × গেজ'}</th>
                <th>{isEn ? 'Brand' : 'ব্র্যান্ড'}</th>
                <th>{isEn ? 'Fabrics' : 'ফ্যাব্রিক'}</th>
                <th className="n">{isEn ? 'Capacity/Day' : 'দৈনিক ক্ষমতা'}</th>
                <th>{isEn ? 'Status' : 'অবস্থা'}</th>
                <th style={{ textAlign: 'right' }}>{isEn ? 'Actions' : 'অ্যাকশন'}</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((m) => (
                <tr key={m.db_id || m.code}>
                  <td className="mono" style={{ fontWeight: 700 }}>{m.code}</td>
                  <td>{m.knit_type === 'f' ? 'Flat' : 'Circular'}</td>
                  <td className="mono">{m.spec_label}</td>
                  <td>{m.brand}</td>
                  <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {m.supported_fabrics?.length ? m.supported_fabrics.join(', ') : '—'}
                  </td>
                  <td className="n mono">{formatKg(m.daily_capacity_kg)}</td>
                  <td>
                    <span className={`pill ${statusPillClass(m.status)}`}>{statusLabel(m.status)}</span>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => openEditModal(m)}
                      style={{ marginRight: 6 }}
                    >
                      {isEn ? 'Edit' : 'এডিট'}
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => setDeleteTarget(m)}
                      style={{ color: 'var(--bad)' }}
                    >
                      {isEn ? 'Delete' : 'মুছুন'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* =================================================================
          MODAL 1: REDESIGNED ADD / EDIT SINGLE MACHINE (ALL DB COLUMNS)
         ================================================================= */}
      {isModalOpen && (
        <div
          className="modal-backdrop"
          style={{
            backdropFilter: 'blur(4px)',
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 1000,
          }}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 660,
              maxHeight: '92vh',
              background: 'var(--surface)',
              borderRadius: 18,
              border: '1px solid var(--line)',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Sticky Modal Header */}
            <div
              style={{
                padding: '18px 22px',
                borderBottom: '1px solid var(--line)',
                background: 'linear-gradient(135deg, var(--surface) 0%, var(--surface2) 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: 'var(--grad)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    boxShadow: '0 4px 12px rgba(47, 91, 234, 0.28)',
                  }}
                >
                  <Cpu size={21} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--ink)' }}>
                    {editingMachine
                      ? isEn
                        ? `Edit Machine · ${editingMachine.code}`
                        : `মেশিন এডিট করুন · ${editingMachine.code}`
                      : isEn
                      ? 'Add New Machine'
                      : 'নতুন মেশিন যোগ করুন'}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {isEn
                      ? 'Configure knitting specs, capacity, rate & floor availability'
                      : 'মেশিনের ডায়া, গেজ, ব্র্যান্ড, দৈনিক ক্ষমতা ও ফ্লোর স্ট্যাটাস সেট করুন'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--muted)',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Scrollable Body */}
            <form
              id="singleMachineForm"
              onSubmit={handleSaveSingle}
              style={{
                padding: '18px 22px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {/* Live Machine Card Preview */}
              <div
                style={{
                  background: 'linear-gradient(135deg, var(--accent-soft) 0%, var(--surface2) 100%)',
                  border: '1px solid var(--line)',
                  borderLeft: `4px solid ${
                    formBroadcastFree
                      ? 'var(--yarn)'
                      : formStatus === 'down'
                      ? 'var(--bad)'
                      : formStatus === 'wait'
                      ? 'var(--warn)'
                      : 'var(--accent)'
                  }`,
                  borderRadius: 12,
                  padding: '12px 15px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span
                    className="mono"
                    style={{
                      fontWeight: 800,
                      fontSize: '1.05rem',
                      padding: '5px 11px',
                      borderRadius: 8,
                      background: 'var(--surface)',
                      border: '1px solid var(--line)',
                      color: 'var(--accent)',
                    }}
                  >
                    {computedPreviewCode}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ink)' }}>
                      {computedPreviewSpec} · {formBrand.trim() || (formKnitType === 'f' ? 'Flat Knitting' : 'Circular Knitting')}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 2 }}>
                      {isEn ? 'Capacity:' : 'ক্ষমতা:'}{' '}
                      <strong className="mono" style={{ color: 'var(--ink)' }}>
                        {formatKg(parseInt(formCapacity || '0', 10) || 0)}/day
                      </strong>
                      {formRate.trim() ? ` · ${formRate.trim()}` : ''}
                      {formFabrics.length > 0 ? ` · ${formFabrics.slice(0, 2).join(', ')}${formFabrics.length > 2 ? ` +${formFabrics.length - 2}` : ''}` : ''}
                    </div>
                  </div>
                </div>
                <span
                  className={`pill ${
                    formBroadcastFree
                      ? 'p-warn'
                      : formStatus === 'down'
                      ? 'p-bad'
                      : formStatus === 'wait'
                      ? 'p-warn'
                      : 'p-acc'
                  }`}
                >
                  {formBroadcastFree
                    ? isEn
                      ? 'Free Broadcast'
                      : 'ফ্রি ব্রডকাস্ট'
                    : formStatus === 'down'
                    ? isEn
                      ? 'Maintenance'
                      : 'সার্ভিসিং'
                    : formStatus === 'wait'
                    ? isEn
                      ? 'Reserved'
                      : 'রিজার্ভড'
                    : isEn
                    ? 'Idle · Ready'
                    : 'খালি · প্রস্তুত'}
                </span>
              </div>

              {/* Quick 1-Click Presets (Add Mode only) */}
              {!editingMachine && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: 'var(--muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                      marginBottom: 7,
                    }}
                  >
                    <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                    {isEn ? 'Quick Presets (1-Click Fill)' : 'দ্রুত প্রিসেট (১ ক্লিকে সেট করুন)'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {MACHINE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: 999,
                          border: '1px solid var(--line)',
                          background: 'var(--surface2)',
                          color: 'var(--ink)',
                          fontSize: '0.78rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                        }}
                      >
                        ⚡ {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 1: Machine Type & Identity */}
              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  background: 'var(--surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink)' }}>
                  <Sliders size={14} style={{ color: 'var(--accent)' }} />
                  {isEn ? '1. Machine Type & Identity' : '১. মেশিনের ধরন ও পরিচিতি'}
                </div>

                {/* Knit Type Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setFormKnitType('c');
                      if (!editingMachine) {
                        setFormDia('30');
                        setFormGauge('24');
                        setFormCapacity('190');
                        if (formFabrics.includes('Collar & Cuff') && formFabrics.length === 1) {
                          setFormFabrics(['Single Jersey', '1×1 Rib']);
                        }
                      }
                    }}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      border: `1.5px solid ${formKnitType === 'c' ? 'var(--accent)' : 'var(--line)'}`,
                      background: formKnitType === 'c' ? 'var(--accent-soft)' : 'var(--surface2)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink)' }}>
                        ⭕ {isEn ? 'Circular Knitting' : 'সার্কুলার নিটিং'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>
                        Single Jersey, Rib, Interlock, Fleece
                      </div>
                    </div>
                    {formKnitType === 'c' && <CheckCircle2 size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormKnitType('f');
                      if (!editingMachine) {
                        setFormDia('');
                        setFormGauge('14');
                        setFormCapacity('80');
                        setFormFabrics(['Collar & Cuff']);
                      }
                    }}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      border: `1.5px solid ${formKnitType === 'f' ? 'var(--accent)' : 'var(--line)'}`,
                      background: formKnitType === 'f' ? 'var(--accent-soft)' : 'var(--surface2)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink)' }}>
                        📏 {isEn ? 'Flat Knitting' : 'ফ্ল্যাট নিটিং (কলার/কাফ)'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>
                        Collar, Cuff, Rib Trim, Jacquard
                      </div>
                    </div>
                    {formKnitType === 'f' && <CheckCircle2 size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                  </button>
                </div>

                {/* Code & Brand */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12 }}>
                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Machine Code' : 'মেশিন কোড'}{' '}
                      <small className="muted">({isEn ? `auto: ${nextCodes[formKnitType]}` : `অটো: ${nextCodes[formKnitType]}`})</small>
                    </span>
                    <input
                      type="text"
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                      placeholder={nextCodes[formKnitType]}
                      className="mono"
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                        fontWeight: 600,
                      }}
                    />
                  </label>

                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Brand / Maker' : 'মেশিন ব্র্যান্ড'}
                    </span>
                    <input
                      type="text"
                      list="machineBrandList"
                      value={formBrand}
                      onChange={(e) => setFormBrand(e.target.value)}
                      placeholder="Pailung, Mayer & Cie, Terrot..."
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                    <datalist id="machineBrandList">
                      {COMMON_BRANDS.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </label>
                </div>

                {/* Quick Brand Pills */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--muted)', marginRight: 2 }}>
                    {isEn ? 'Popular:' : 'জনপ্রিয়:'}
                  </span>
                  {(formKnitType === 'f' ? QUICK_BRANDS_FLAT : QUICK_BRANDS_CIRCULAR).map((b) => {
                    const active = formBrand.trim().toLowerCase() === b.toLowerCase();
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setFormBrand(b)}
                        style={{
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                          border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                          background: active ? 'var(--accent-soft)' : 'var(--surface2)',
                          color: active ? 'var(--accent)' : 'var(--muted)',
                          fontWeight: active ? 600 : 400,
                        }}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Technical Specs, Capacity & Rate */}
              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  background: 'var(--surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink)' }}>
                  <Gauge size={14} style={{ color: 'var(--accent)' }} />
                  {isEn ? '2. Technical Specifications & Capacity' : '২. টেকনিক্যাল স্পেসিফিকেশন ও দৈনিক ক্ষমতা'}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  {/* Dia Field + Quick Chips */}
                  <div>
                    <label className="fld" style={{ margin: 0 }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                        {formKnitType === 'f'
                          ? isEn
                            ? 'Bed Width (inch, optional)'
                            : 'বেড সাইজ (ইঞ্চি, ঐচ্ছিক)'
                          : isEn
                          ? 'Diameter (Dia") *'
                          : 'ডায়া / সাইজ (ইঞ্চি) *'}
                      </span>
                      <input
                        type="number"
                        value={formDia}
                        onChange={(e) => setFormDia(e.target.value)}
                        placeholder={formKnitType === 'f' ? 'e.g. 52 (optional)' : '30'}
                        min={4}
                        max={120}
                        required={formKnitType === 'c'}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 8,
                          border: '1px solid var(--line)',
                          background: 'var(--surface2)',
                        }}
                      />
                    </label>
                    {formKnitType === 'c' && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {CIRCULAR_DIAS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setFormDia(String(d))}
                            className="mono"
                            style={{
                              padding: '2px 7px',
                              borderRadius: 6,
                              fontSize: '0.74rem',
                              cursor: 'pointer',
                              border: `1px solid ${formDia === String(d) ? 'var(--accent)' : 'var(--line)'}`,
                              background: formDia === String(d) ? 'var(--accent-soft)' : 'var(--surface2)',
                              color: formDia === String(d) ? 'var(--accent)' : 'var(--muted)',
                              fontWeight: formDia === String(d) ? 700 : 500,
                            }}
                          >
                            {d}"
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Gauge Field + Quick Chips */}
                  <div>
                    <label className="fld" style={{ margin: 0 }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                        {isEn ? 'Gauge (G) *' : 'গেজ (Gauge) *'}
                      </span>
                      <input
                        type="number"
                        value={formGauge}
                        onChange={(e) => setFormGauge(e.target.value)}
                        placeholder={formKnitType === 'f' ? '14' : '24'}
                        min={3}
                        max={60}
                        required
                        style={{
                          padding: '9px 11px',
                          borderRadius: 8,
                          border: '1px solid var(--line)',
                          background: 'var(--surface2)',
                        }}
                      />
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {(formKnitType === 'f' ? FLAT_GAUGES : CIRCULAR_GAUGES).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setFormGauge(String(g))}
                          className="mono"
                          style={{
                            padding: '2px 7px',
                            borderRadius: 6,
                            fontSize: '0.74rem',
                            cursor: 'pointer',
                            border: `1px solid ${formGauge === String(g) ? 'var(--accent)' : 'var(--line)'}`,
                            background: formGauge === String(g) ? 'var(--accent-soft)' : 'var(--surface2)',
                            color: formGauge === String(g) ? 'var(--accent)' : 'var(--muted)',
                            fontWeight: formGauge === String(g) ? 700 : 500,
                          }}
                        >
                          {g}G
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Daily Capacity */}
                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Daily Capacity (kg/day) *' : 'দৈনিক উৎপাদন ক্ষমতা (কেজি) *'}
                    </span>
                    <input
                      type="number"
                      value={formCapacity}
                      onChange={(e) => setFormCapacity(e.target.value)}
                      placeholder={formKnitType === 'f' ? '80' : '190'}
                      min={5}
                      max={2000}
                      required
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>

                  {/* Standard Knitting Rate Label */}
                  <div>
                    <label className="fld" style={{ margin: 0 }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                        {isEn ? 'Knitting Rate Label' : 'স্ট্যান্ডার্ড নিটিং রেট'}
                      </span>
                      <input
                        type="text"
                        value={formRate}
                        onChange={(e) => setFormRate(e.target.value)}
                        placeholder={isEn ? 'e.g. ৳১৩–১৫ / kg' : 'যেমন: ৳১৩–১৫ / kg'}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 8,
                          border: '1px solid var(--line)',
                          background: 'var(--surface2)',
                        }}
                      />
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {QUICK_RATE_PRESETS.map((rt) => (
                        <button
                          key={rt}
                          type="button"
                          onClick={() => setFormRate(rt)}
                          style={{
                            padding: '2px 7px',
                            borderRadius: 6,
                            fontSize: '0.72rem',
                            cursor: 'pointer',
                            border: `1px solid ${formRate === rt ? 'var(--accent)' : 'var(--line)'}`,
                            background: formRate === rt ? 'var(--accent-soft)' : 'var(--surface2)',
                            color: formRate === rt ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          {rt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Supported Fabrics */}
              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  background: 'var(--surface)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink)' }}>
                    <Tag size={14} style={{ color: 'var(--accent)' }} />
                    {isEn ? '3. Supported Fabrics' : '৩. সাপোর্টেড ফ্যাব্রিক (কী কাপড় বুনতে পারে)'}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                    {formatNum(formFabrics.length)} {isEn ? 'selected' : 'নির্বাচিত'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {COMMON_FABRICS.map((fab) => {
                    const active = formFabrics.includes(fab);
                    return (
                      <button
                        key={fab}
                        type="button"
                        onClick={() => toggleFabricChip(fab, false)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: 999,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          border: `1.2px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                          background: active ? 'var(--accent-soft)' : 'var(--surface2)',
                          color: active ? 'var(--accent)' : 'var(--ink)',
                          fontWeight: active ? 600 : 400,
                          transition: 'all 0.12s',
                        }}
                      >
                        {active ? '✓ ' : '+ '}
                        {fab}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 4: Floor Status, Broadcast Free & Notes */}
              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  background: 'var(--surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink)' }}>
                  <Radio size={14} style={{ color: 'var(--accent)' }} />
                  {isEn ? '4. Floor Status & Subcontract Availability' : '৪. ফ্লোর স্ট্যাটাস ও ফ্রি মেশিন ব্রডকাস্ট'}
                </div>

                {/* Status Selector Pills */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { k: 'idle', label: isEn ? 'Idle (Ready)' : 'খালি (প্রস্তুত)', color: 'var(--accent)' },
                    { k: 'wait', label: isEn ? 'Reserved' : 'রিজার্ভড', color: 'var(--warn)' },
                    { k: 'down', label: isEn ? 'Maintenance' : 'ব্রেকডাউন', color: 'var(--bad)' },
                  ].map((st) => {
                    const active = !formBroadcastFree && formStatus === st.k;
                    return (
                      <button
                        key={st.k}
                        type="button"
                        onClick={() => {
                          setFormStatus(st.k as any);
                          if (st.k !== 'idle') setFormBroadcastFree(false);
                        }}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          fontSize: '0.82rem',
                          fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                          border: `1.5px solid ${active ? st.color : 'var(--line)'}`,
                          background: active ? 'var(--surface2)' : 'var(--surface)',
                          color: active ? st.color : 'var(--ink)',
                        }}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                {/* Broadcast Free Toggle Card (broadcast_free + free_from DB columns) */}
                <div
                  style={{
                    borderRadius: 10,
                    padding: '10px 12px',
                    border: `1px solid ${formBroadcastFree ? 'var(--yarn)' : 'var(--line)'}`,
                    background: formBroadcastFree ? 'var(--yarn-soft)' : 'var(--surface2)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      cursor: 'pointer',
                      margin: 0,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--ink)' }}>
                        📡 {isEn ? 'Broadcast as Free Machine (Subcontract)' : 'ফ্রি মেশিন হিসেবে ব্রডকাস্ট করুন'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                        {isEn
                          ? 'Vendors & buying houses can see this idle slot and send orders'
                          : 'চালু করলে ভেন্ডর ও বায়িং হাউসগুলো খালি স্লট দেখে অর্ডার পাঠাতে পারবে'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={formBroadcastFree}
                      onChange={(e) => {
                        setFormBroadcastFree(e.target.checked);
                        if (e.target.checked) setFormStatus('idle');
                      }}
                      style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer' }}
                    />
                  </label>

                  {formBroadcastFree && (
                    <label className="fld" style={{ margin: 0 }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={13} />
                        {isEn ? 'Available Free From Date' : 'কোন তারিখ থেকে ফ্রি থাকবে'}
                      </span>
                      <input
                        type="date"
                        value={formFreeFrom}
                        onChange={(e) => setFormFreeFrom(e.target.value)}
                        style={{
                          padding: '7px 10px',
                          borderRadius: 8,
                          border: '1px solid var(--line)',
                          background: 'var(--surface)',
                          maxWidth: 220,
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* Optional Floor Note */}
                <label className="fld" style={{ margin: 0 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    {isEn ? 'Technical / Floor Note (optional)' : 'টেকনিক্যাল নোট (ঐচ্ছিক)'}
                  </span>
                  <input
                    type="text"
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g. Lycra feeder installed, 3-thread fleece kit ready'
                        : 'যেমন: লাইক্রা ফিডার লাগানো আছে, ৩-থ্রেড ফ্লিস কিট প্রস্তুত'
                    }
                    style={{
                      padding: '9px 11px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--surface2)',
                    }}
                  />
                </label>
              </div>
            </form>

            {/* Sticky Modal Footer */}
            <div
              style={{
                padding: '14px 22px',
                borderTop: '1px solid var(--line)',
                background: 'var(--surface2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                {isEn
                  ? 'Instantly syncs with Dashboard & Machine Board'
                  : 'সংরক্ষণের সাথে সাথে ড্যাশবোর্ড মেশিন বোর্ডে যুক্ত হবে'}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setIsModalOpen(false)}
                  style={{ padding: '9px 16px' }}
                >
                  {isEn ? 'Cancel' : 'বাতিল'}
                </button>
                <button
                  type="submit"
                  form="singleMachineForm"
                  className="btn pri"
                  disabled={submitting}
                  style={{
                    padding: '9px 20px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Plus size={16} />
                  {submitting
                    ? isEn
                      ? 'Saving...'
                      : 'সংরক্ষণ হচ্ছে...'
                    : editingMachine
                    ? isEn
                      ? 'Update Machine'
                      : 'মেশিন আপডেট করুন'
                    : isEn
                    ? 'Save Machine'
                    : 'মেশিন সংরক্ষণ করুন'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 2: BULK ADD MACHINES
         ================================================================= */}
      {isBulkOpen && (
        <div className="modal-backdrop" onClick={() => setIsBulkOpen(false)}>
          <div
            className="modal-content-box"
            style={{ maxWidth: 520, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>
                ⚡ {isEn ? 'Bulk Add Multiple Machines' : 'একসাথে একাধিক মেশিন যোগ করুন'}
              </h3>
              <button type="button" className="btn sm" onClick={() => setIsBulkOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <p className="small muted" style={{ margin: 0 }}>
              {isEn
                ? 'Quickly create a batch of identical machines. Sequential codes (e.g. M-01, M-02...) will be generated automatically.'
                : 'একই সাইজ ও ব্র্যান্ডের একাধিক মেশিন ১ ক্লিকে তৈরি করুন। সিরিয়াল কোড (যেমন: M-01, M-02...) স্বয়ংক্রিয়ভাবে বসে যাবে।'}
            </p>

            <form onSubmit={handleBulkSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="fld">
                  <span>{isEn ? 'How many machines?' : 'কয়টি মেশিন যোগ করবেন?'} *</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={bulkCount}
                    onChange={(e) => setBulkCount(e.target.value)}
                    required
                  />
                </label>

                <label className="fld">
                  <span>{isEn ? 'Code Prefix' : 'কোড প্রিফিক্স'}</span>
                  <input
                    type="text"
                    maxLength={5}
                    value={bulkPrefix}
                    onChange={(e) => setBulkPrefix(e.target.value.toUpperCase())}
                    placeholder="M"
                  />
                </label>

                <label className="fld">
                  <span>{isEn ? 'Machine Type' : 'মেশিনের ধরন'}</span>
                  <select
                    value={bulkKnitType}
                    onChange={(e) => {
                      const val = e.target.value as 'c' | 'f';
                      setBulkKnitType(val);
                      setBulkPrefix(val === 'f' ? 'F' : 'M');
                      setBulkGauge(val === 'f' ? '14' : '24');
                      setBulkDia(val === 'f' ? '' : '30');
                      setBulkCapacity(val === 'f' ? '60' : '190');
                    }}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--surface)',
                    }}
                  >
                    <option value="c">{isEn ? 'Circular Knitting' : 'সার্কুলার নিটিং'}</option>
                    <option value="f">{isEn ? 'Flat Knitting (Collar/Cuff)' : 'ফ্ল্যাট নিটিং (কলার/কাফ)'}</option>
                  </select>
                </label>

                <label className="fld">
                  <span>{isEn ? 'Brand' : 'ব্র্যান্ড'}</span>
                  <input
                    type="text"
                    list="machineBrandListBulk"
                    value={bulkBrand}
                    onChange={(e) => setBulkBrand(e.target.value)}
                    placeholder="Mayer & Cie"
                  />
                  <datalist id="machineBrandListBulk">
                    {COMMON_BRANDS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </label>

                <label className="fld">
                  <span>{isEn ? 'Dia (inch)' : 'ডায়া (ইঞ্চি)'}</span>
                  <input
                    type="number"
                    value={bulkDia}
                    onChange={(e) => setBulkDia(e.target.value)}
                    placeholder="30"
                  />
                </label>

                <label className="fld">
                  <span>{isEn ? 'Gauge (G)' : 'গেজ (G)'}</span>
                  <input
                    type="number"
                    value={bulkGauge}
                    onChange={(e) => setBulkGauge(e.target.value)}
                    placeholder="24"
                  />
                </label>
              </div>

              <label className="fld">
                <span>{isEn ? 'Daily Capacity per Machine (kg)' : 'প্রতি মেশিনের দৈনিক ক্ষমতা (কেজি)'}</span>
                <input
                  type="number"
                  value={bulkCapacity}
                  onChange={(e) => setBulkCapacity(e.target.value)}
                  min={5}
                />
              </label>

              <div>
                <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                  {isEn ? 'Supported Fabrics' : 'ফ্যাব্রিক ধরন'}
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {COMMON_FABRICS.map((fab) => {
                    const active = bulkFabrics.includes(fab);
                    return (
                      <button
                        key={fab}
                        type="button"
                        onClick={() => toggleFabricChip(fab, true)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                          background: active ? 'var(--accent-soft)' : 'var(--surface2)',
                          color: active ? 'var(--accent)' : 'var(--ink)',
                          fontWeight: active ? 600 : 400,
                        }}
                      >
                        {active ? '✓ ' : '+ '}
                        {fab}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setIsBulkOpen(false)}>
                  {isEn ? 'Cancel' : 'বাতিল'}
                </button>
                <button type="submit" className="btn pri" disabled={submitting}>
                  {submitting
                    ? isEn
                      ? 'Creating...'
                      : 'তৈরি হচ্ছে...'
                    : isEn
                    ? `Create ${bulkCount || 0} Machines`
                    : `${formatNum(bulkCount || 0)}টি মেশিন তৈরি করুন`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 3: DELETE CONFIRMATION
         ================================================================= */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-content-box" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, color: 'var(--bad)' }}>
              {isEn ? 'Delete Machine?' : 'মেশিন মুছে ফেলবেন?'}
            </h3>
            <p className="small muted" style={{ margin: 0 }}>
              {isEn
                ? `Are you sure you want to permanently remove machine ${deleteTarget.code} (${deleteTarget.spec_label}) from your factory?`
                : `আপনি কি নিশ্চিত যে ${deleteTarget.code} (${deleteTarget.spec_label}) মেশিনটি স্থায়ীভাবে মুছে ফেলতে চান?`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
              <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>
                {isEn ? 'Cancel' : 'না, থাক'}
              </button>
              <button
                type="button"
                className="btn pri"
                style={{ background: 'var(--bad)', borderColor: 'var(--bad)' }}
                disabled={submitting}
                onClick={handleConfirmDelete}
              >
                {submitting ? (isEn ? 'Deleting...' : 'মুছা হচ্ছে...') : isEn ? 'Yes, Delete' : 'হ্যাঁ, মুছে ফেলুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
