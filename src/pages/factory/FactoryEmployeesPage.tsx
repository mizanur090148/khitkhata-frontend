import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Eye,
  Edit3,
  Trash2,
  X,
  Phone,
  MapPin,
  Cpu,
  Clock,
  Calendar,
  Banknote,
  Briefcase,
  LayoutGrid,
  List,
  RefreshCw,
  CheckCircle2,
  FileText,
  Activity,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/api/client';

interface EmployeeMachineInfo {
  code: string;
  spec_label: string;
  brand: string | null;
  knit_type?: string;
}

interface EmployeeRecord {
  id: number;
  factory_id: number;
  id_no: string;
  name: string;
  employee_type: 'operator' | 'helper' | 'supervisor' | 'master' | 'qc' | 'staff' | string;
  type_label_bn: string;
  type_label_en: string;
  mobile: string;
  address: string;
  designation: string;
  shift: string;
  machine_assigned: string;
  machine_info: EmployeeMachineInfo | null;
  daily_wage: number;
  basic_salary: number;
  monthly_estimate_tk: number;
  joining_date: string | null;
  status: 'active' | 'on_leave' | 'inactive' | string;
  notes: string;
  productions_count: number;
  total_produced_kg: number;
  present_days_count?: number;
  created_at: string | null;
}

interface EmployeeSummary {
  total: number;
  active: number;
  inactive: number;
  on_leave: number;
  operators: number;
  helpers: number;
  supervisors: number;
  others: number;
  total_daily_wage: number;
  total_basic_salary?: number;
  est_monthly_payroll: number;
}

const EMPLOYEE_TYPES = [
  { key: 'operator', bn: 'অপারেটর', en: 'Operator', defaultDesigBn: 'নিটিং অপারেটর', defaultWage: '700', color: '#2F5BEA' },
  { key: 'helper', bn: 'হেল্পার', en: 'Helper', defaultDesigBn: 'নিটিং হেল্পার', defaultWage: '450', color: '#0891B2' },
  { key: 'supervisor', bn: 'সুপারভাইজার', en: 'Supervisor', defaultDesigBn: 'ফ্লোর সুপারভাইজার', defaultWage: '900', color: '#16A34A' },
  { key: 'master', bn: 'মাস্টার', en: 'Master', defaultDesigBn: 'নিটিং মাস্টার', defaultWage: '1200', color: '#D97706' },
  { key: 'qc', bn: 'কিউসি (QC)', en: 'QC Inspector', defaultDesigBn: 'QC ইন্সপেক্টর', defaultWage: '750', color: '#DB2777' },
  { key: 'staff', bn: 'অফিস স্টাফ', en: 'Staff', defaultDesigBn: 'স্টোর / অফিস স্টাফ', defaultWage: '650', color: '#6366F1' },
] as const;

const SHIFTS = [
  { key: 'A', bn: 'শিফট A', en: 'Shift A' },
  { key: 'B', bn: 'শিফট B', en: 'Shift B' },
  { key: 'C', bn: 'শিফট C', en: 'Shift C' },
  { key: 'Day', bn: 'ডে শিফট', en: 'Day Shift' },
  { key: 'Night', bn: 'নাইট শিফট', en: 'Night Shift' },
];

const COMMON_DESIGNATIONS = [
  'সিনিয়র অপারেটর',
  'নিটিং অপারেটর',
  'অপারেটর',
  'নিটিং হেল্পার',
  'ফ্লোর সুপারভাইজার',
  'নিটিং মাস্টার',
  'QC ইন্সপেক্টর',
  'স্টোর কিপার',
  'প্রোডাকশন ম্যানেজার',
];

export const FactoryEmployeesPage: React.FC = () => {
  const {
    addToast,
    fetchOperators,
    fetchDashboardData,
    openCallModal,
    language,
    formatNum,
    formatTk,
    formatKg,
  } = useApp();
  const isEn = language === 'en';

  const [items, setItems] = useState<EmployeeRecord[]>([]);
  const [summary, setSummary] = useState<EmployeeSummary>({
    total: 0,
    active: 0,
    inactive: 0,
    on_leave: 0,
    operators: 0,
    helpers: 0,
    supervisors: 0,
    others: 0,
    total_daily_wage: 0,
    est_monthly_payroll: 0,
  });
  const [factoryMachines, setFactoryMachines] = useState<EmployeeMachineInfo[]>([]);
  const [nextIds, setNextIds] = useState<Record<string, string>>({
    operator: 'OP-101',
    helper: 'HLP-201',
    supervisor: 'SUP-301',
    master: 'MST-401',
    qc: 'QC-501',
    staff: 'STF-601',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters, View & Server-Side Pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [shiftFilter, setShiftFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(10);
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: 0,
    to: 0,
  });

  // Add / Edit Modal State (all employees DB columns)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null);
  const [formType, setFormType] = useState<string>('operator');
  const [formIdNo, setFormIdNo] = useState('');
  const [formName, setFormName] = useState('');
  const [formMobile, setFormMobile] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formDesignation, setFormDesignation] = useState('নিটিং অপারেটর');
  const [formShift, setFormShift] = useState('A');
  const [formMachine, setFormMachine] = useState('');
  const [formDailyWage, setFormDailyWage] = useState('');
  const [formBasicSalary, setFormBasicSalary] = useState('');
  const [formJoiningDate, setFormJoiningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formStatus, setFormStatus] = useState<'active' | 'on_leave' | 'inactive'>('active');
  const [formNotes, setFormNotes] = useState('');

  // View Modal State
  const [viewEmployee, setViewEmployee] = useState<EmployeeRecord | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<EmployeeRecord | null>(null);

  // Debounce search input (300ms) for smooth server-side querying
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset to page 1 when search, filters, or perPage change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, typeFilter, shiftFilter, statusFilter, perPage]);

  const loadEmployees = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await apiClient.get('portal/employees', {
        params: {
          page: targetPage,
          per_page: perPage,
          search: debouncedSearch || undefined,
          employee_type: typeFilter !== 'all' ? typeFilter : undefined,
          shift: shiftFilter !== 'all' ? shiftFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
        },
      });
      if (res?.success && res.data) {
        const list = Array.isArray(res.data.employees) ? res.data.employees : [];
        setItems(list);
        if (res.data.summary) setSummary(res.data.summary);
        if (Array.isArray(res.data.machines)) setFactoryMachines(res.data.machines);
        if (res.data.next_ids) setNextIds(res.data.next_ids);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
          // If current page became empty after deletion, step back safely
          if (list.length === 0 && targetPage > 1 && res.data.pagination.last_page < targetPage) {
            setPage(Math.max(1, res.data.pagination.last_page));
          }
        }
      }
    } catch (err: any) {
      addToast({
        type: 'error',
        title: isEn ? 'Load Failed' : 'লোড ব্যর্থ',
        message: err.message || (isEn ? 'Could not load employees.' : 'কর্মচারী তালিকা লোড করা যায়নি।'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees(page);
  }, [page, perPage, debouncedSearch, typeFilter, shiftFilter, statusFilter]);

  const syncAll = async () => {
    await Promise.all([loadEmployees(page), fetchOperators(), fetchDashboardData()]);
  };

  const hasActiveFilters = search.trim() !== '' || typeFilter !== 'all' || shiftFilter !== 'all' || statusFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setShiftFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  // Smart page numbers for pagination bar (e.g. 1 ... 3 4 5 ... 10)
  const pageNumbers = useMemo(() => {
    const total = pagination.last_page || 1;
    const curr = pagination.current_page || 1;
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: (number | '...')[] = [1];
    if (curr > 3) pages.push('...');
    const start = Math.max(2, curr - 1);
    const end = Math.min(total - 1, curr + 1);
    for (let p = start; p <= end; p++) pages.push(p);
    if (curr < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  }, [pagination.current_page, pagination.last_page]);

  const openAddModal = () => {
    setEditingEmployee(null);
    setFormType('operator');
    setFormIdNo('');
    setFormName('');
    setFormMobile('');
    setFormAddress('');
    setFormDesignation('নিটিং অপারেটর');
    setFormShift('A');
    setFormMachine('');
    setFormDailyWage('');
    setFormBasicSalary('');
    setFormJoiningDate(new Date().toISOString().slice(0, 10));
    setFormStatus('active');
    setFormNotes('');
    setIsFormOpen(true);
  };

  const openEditModal = (emp: EmployeeRecord) => {
    setEditingEmployee(emp);
    setFormType(emp.employee_type || 'operator');
    setFormIdNo(emp.id_no || '');
    setFormName(emp.name || '');
    setFormMobile(emp.mobile || '');
    setFormAddress(emp.address || '');
    setFormDesignation(emp.designation || '');
    setFormShift(emp.shift || 'A');
    setFormMachine(emp.machine_assigned || '');
    setFormDailyWage(emp.daily_wage > 0 ? String(emp.daily_wage) : '');
    setFormBasicSalary(emp.basic_salary > 0 ? String(emp.basic_salary) : '');
    setFormJoiningDate(emp.joining_date || new Date().toISOString().slice(0, 10));
    setFormStatus((emp.status as any) || 'active');
    setFormNotes(emp.notes || '');
    setIsFormOpen(true);
  };

  const openViewModal = async (emp: EmployeeRecord) => {
    setViewEmployee(emp);
    setViewLoading(true);
    try {
      const res = await apiClient.get(`portal/employees/${emp.id}`);
      if (res?.success && res.data) {
        setViewEmployee(res.data);
      }
    } catch {
      // Keep list data if detail fetch fails
    } finally {
      setViewLoading(false);
    }
  };

  const handleSelectRoleType = (roleKey: string) => {
    setFormType(roleKey);
    if (!editingEmployee) {
      const meta = EMPLOYEE_TYPES.find((x) => x.key === roleKey);
      if (meta) {
        setFormDesignation(meta.defaultDesigBn);
      }
    }
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      addToast({
        type: 'error',
        message: isEn ? 'Please enter employee name.' : 'কর্মচারীর নাম লিখুন।',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formName.trim(),
        employee_type: formType,
        id_no: formIdNo.trim() || undefined,
        mobile: formMobile.trim() || null,
        address: formAddress.trim() || null,
        designation: formDesignation.trim() || null,
        shift: formShift,
        machine_assigned: formMachine.trim() || null,
        daily_wage: formDailyWage.trim() !== '' ? (parseFloat(formDailyWage) || 0) : null,
        basic_salary: formBasicSalary.trim() !== '' ? (parseFloat(formBasicSalary) || 0) : null,
        joining_date: formJoiningDate || null,
        status: formStatus,
        notes: formNotes.trim() || null,
      };

      if (editingEmployee) {
        const res = await apiClient.put(`portal/employees/${editingEmployee.id}`, payload);
        addToast({
          type: 'success',
          title: isEn ? 'Employee Updated' : 'তথ্য আপডেট হয়েছে',
          message: res?.message || `${formName} updated.`,
        });
      } else {
        const res = await apiClient.post('portal/employees', payload);
        addToast({
          type: 'success',
          title: isEn ? 'Employee Added' : 'কর্মচারী যোগ হয়েছে',
          message: res?.message || `${formName} added successfully.`,
        });
      }

      setIsFormOpen(false);
      await syncAll();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: isEn ? 'Save Failed' : 'সংরক্ষণ ব্যর্থ',
        message: err.message || (isEn ? 'Could not save employee.' : 'কর্মচারীর তথ্য সংরক্ষণ করা যায়নি।'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatus = async (emp: EmployeeRecord, status: 'active' | 'on_leave' | 'inactive') => {
    try {
      const res = await apiClient.put(`portal/employees/${emp.id}`, { status });
      addToast({
        type: 'success',
        message: res?.message || `${emp.name} status updated.`,
      });
      await syncAll();
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Status update failed.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await apiClient.delete(`portal/employees/${deleteTarget.id}`);
      addToast({
        type: 'success',
        title: isEn ? 'Employee Removed' : 'কর্মচারী মুছে ফেলা হয়েছে',
        message: res?.message || `${deleteTarget.name} removed.`,
      });
      setDeleteTarget(null);
      if (viewEmployee?.id === deleteTarget.id) setViewEmployee(null);
      await syncAll();
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Delete failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta = (status: string) => {
    if (status === 'active') {
      return { cls: 'st-run', label: isEn ? 'Active' : 'সক্রিয়' };
    }
    if (status === 'on_leave') {
      return { cls: 'st-free', label: isEn ? 'On Leave' : 'ছুটিতে' };
    }
    return { cls: 'st-maint', label: isEn ? 'Inactive' : 'নিষ্ক্রিয়' };
  };

  const getInitials = (name: string) => {
    const clean = (name || '?').trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const previewIdNo = formIdNo.trim().toUpperCase() || (editingEmployee?.id_no ?? nextIds[formType] ?? 'OP-101');
  const previewMonthly = Math.round((parseFloat(formDailyWage || '0') || 0) * 26);

  return (
    <>
      {/* Page Header */}
      <div className="head">
        <div>
          <h2>{isEn ? 'Employees' : 'কর্মচারীর তালিকা'}</h2>
          <p>
            {isEn
              ? 'Manage operators, helpers, supervisors, machine assignments & daily wages'
              : 'আপনার ফ্যাক্টরির অপারেটর, হেল্পার, সুপারভাইজার, মেশিন অ্যাসাইনমেন্ট ও দৈনিক মজুরি পরিচালনা করুন'}
          </p>
        </div>
        <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn pri"
            onClick={openAddModal}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <UserPlus size={16} />
            {isEn ? 'Add New Employee' : 'নতুন কর্মচারী যোগ করুন'}
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpis">
        <div className="kpi" style={{ borderLeft: '4px solid var(--accent)' }}>
          <span>{isEn ? 'Total Employees' : 'মোট কর্মচারী'}</span>
          <b>{formatNum(summary.total)}</b>
          <i>
            {isEn
              ? `${formatNum(summary.active)} Active · ${formatNum(summary.inactive + summary.on_leave)} Other`
              : `${formatNum(summary.active)} সক্রিয় · ${formatNum(summary.on_leave)} ছুটি · ${formatNum(summary.inactive)} বন্ধ`}
          </i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--ok)' }}>
          <span>{isEn ? 'Operators' : 'নিটিং অপারেটর'}</span>
          <b>{formatNum(summary.operators)}</b>
          <i>{isEn ? 'Machine floor operators' : 'ফ্লোর মেশিন অপারেটর'}</i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--l5)' }}>
          <span>{isEn ? 'Helpers' : 'হেল্পার'}</span>
          <b>{formatNum(summary.helpers)}</b>
          <i>{isEn ? 'Floor support staff' : 'ফ্লোর হেল্পার টিম'}</i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--yarn)' }}>
          <span>{isEn ? 'Supervisors & Masters' : 'সুপারভাইজার ও মাস্টার'}</span>
          <b>{formatNum(summary.supervisors + summary.others)}</b>
          <i>
            {isEn
              ? `${formatNum(summary.supervisors)} Sup/Master · ${formatNum(summary.others)} QC/Staff`
              : `${formatNum(summary.supervisors)} সুপারভাইজার · ${formatNum(summary.others)} QC/স্টাফ`}
          </i>
        </div>

        <div className="kpi" style={{ borderLeft: '4px solid var(--l4)' }}>
          <span>{isEn ? 'Daily Wage Bill' : 'দৈনিক মজুরি (সক্রিয়)'}</span>
          <b>{formatTk(summary.total_daily_wage)}</b>
          <i>
            {isEn
              ? `Est. ~${formatTk(summary.est_monthly_payroll)}/mo`
              : `মাসিক আনুমানিক ~${formatTk(summary.est_monthly_payroll)}`}
          </i>
        </div>
      </div>

      {/* Search & Multi-Filter Toolbar */}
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
            <div style={{ position: 'relative', minWidth: 230, flex: '1 1 240px', maxWidth: 340 }}>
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
                placeholder={
                  isEn
                    ? 'Search name, ID, mobile, machine...'
                    : 'নাম, আইডি, মোবাইল, পদবি বা মেশিন খুঁজুন...'
                }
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
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface2)',
                fontSize: '0.86rem',
              }}
            >
              <option value="all">{isEn ? 'All Roles' : 'সব পদ / ধরন'}</option>
              {EMPLOYEE_TYPES.map((et) => (
                <option key={et.key} value={et.key}>
                  {isEn ? et.en : et.bn}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface2)',
                fontSize: '0.86rem',
              }}
            >
              <option value="all">{isEn ? 'All Shifts' : 'সব শিফট'}</option>
              {SHIFTS.map((sh) => (
                <option key={sh.key} value={sh.key}>
                  {isEn ? sh.en : sh.bn}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface2)',
                fontSize: '0.86rem',
              }}
            >
              <option value="all">{isEn ? 'All Status' : 'সব স্ট্যাটাস'}</option>
              <option value="active">{isEn ? 'Active' : 'সক্রিয়'}</option>
              <option value="on_leave">{isEn ? 'On Leave' : 'ছুটিতে'}</option>
              <option value="inactive">{isEn ? 'Inactive' : 'নিষ্ক্রিয়'}</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn sm"
                onClick={clearFilters}
                style={{ fontSize: '0.8rem', color: 'var(--bad)' }}
              >
                ✕ {isEn ? 'Clear' : 'রিসেট'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="btn sm"
              onClick={() => loadEmployees(page)}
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
                title="List View"
              >
                <List size={15} />
              </button>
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
                title="Card View"
              >
                <LayoutGrid size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--muted)' }}>
          {isEn ? 'Loading employees...' : 'কর্মচারীর তালিকা লোড হচ্ছে...'}
        </div>
      ) : summary.total === 0 && !hasActiveFilters ? (
        /* Empty State */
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
            <Users size={34} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.25rem' }}>
              {isEn ? 'No Employees Added Yet' : 'এখনো কোনো কর্মচারী যোগ করা হয়নি'}
            </h3>
            <p style={{ margin: 0, maxWidth: 480, color: 'var(--muted)', fontSize: '0.92rem' }}>
              {isEn
                ? 'Add your knitting operators, helpers, supervisors, and staff to assign machines, record daily production, and track attendance & wages.'
                : 'মেশিন অ্যাসাইনমেন্ট, দৈনিক প্রোডাকশন এন্ট্রি এবং হাজিরা-বেতন হিসাব রাখতে আপনার ফ্যাক্টরির অপারেটর, হেল্পার ও সুপারভাইজারদের যোগ করুন।'}
            </p>
          </div>
          <button
            type="button"
            className="btn pri"
            onClick={openAddModal}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 20px', marginTop: 4 }}
          >
            <UserPlus size={16} />
            {isEn ? 'Add First Employee' : 'প্রথম কর্মচারী যোগ করুন'}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--muted)' }}>
          {isEn ? 'No employees match your search or filters.' : 'আপনার সার্চ বা ফিল্টার অনুযায়ী কোনো কর্মচারী পাওয়া যায়নি।'}
        </div>
      ) : viewMode === 'grid' ? (
        /* Modern Employee Card Grid */
        <div className="mc-grid">
          {items.map((emp) => {
            const st = statusMeta(emp.status);
            return (
              <div key={emp.id} className={`mc-card ${st.cls}`}>
                <div className="mc-card-accent" />

                <div className="mc-card-body">
                  {/* Top Row: Avatar + Name + ID + Status */}
                  <div className="mc-card-head">
                    <div className="mc-card-idwrap">
                      <div
                        className="mc-card-badge"
                        style={{
                          fontWeight: 800,
                          fontSize: '0.95rem',
                          letterSpacing: '-0.02em',
                        }}
                      >
                        {getInitials(emp.name)}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '1rem',
                            color: 'var(--ink)',
                            lineHeight: 1.2,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={emp.name}
                        >
                          {emp.name}
                        </div>
                        <div className="mc-card-sub">
                          <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                            {emp.id_no || `#${emp.id}`}
                          </span>
                          <span>·</span>
                          <span>{emp.designation || (isEn ? emp.type_label_en : emp.type_label_bn)}</span>
                        </div>
                      </div>
                    </div>

                    <span className={`mc-status-badge ${st.cls}`}>
                      <span className="dot" />
                      {st.label}
                    </span>
                  </div>

                  {/* 2x2 Metrics Strip */}
                  <div className="mc-card-metrics" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                    <div className="mc-metric">
                      <span>{isEn ? 'Shift' : 'শিফট'}</span>
                      <strong>{isEn ? `Shift ${emp.shift}` : `শিফট ${emp.shift}`}</strong>
                    </div>
                    <div className="mc-metric">
                      <span>{isEn ? 'Machine' : 'মেশিন'}</span>
                      <strong>{emp.machine_assigned || '—'}</strong>
                    </div>
                    <div className="mc-metric">
                      <span>{isEn ? 'Daily Wage' : 'দৈনিক মজুরি'}</span>
                      <strong>{emp.daily_wage > 0 ? formatTk(emp.daily_wage) : '—'}</strong>
                    </div>
                    <div className="mc-metric">
                      <span>{isEn ? 'Basic Salary' : 'মূল বেতন'}</span>
                      <strong>{emp.basic_salary > 0 ? formatTk(emp.basic_salary) : '—'}</strong>
                    </div>
                  </div>

                  {/* Contact & Address Line */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.8rem', color: 'var(--muted)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Phone size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span className="mono" style={{ color: 'var(--ink)', fontWeight: 500 }}>
                        {emp.mobile || (isEn ? 'No phone' : 'মোবাইল দেওয়া নেই')}
                      </span>
                      <span style={{ marginLeft: 'auto', fontSize: '0.72rem', fontWeight: 600 }} className="pill p-acc">
                        {isEn ? emp.type_label_en : emp.type_label_bn}
                      </span>
                    </div>
                    {emp.address && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={13} style={{ flexShrink: 0 }} />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {emp.address}
                        </span>
                      </div>
                    )}
                  </div>

                  {emp.notes && <div className="mc-card-note">{emp.notes}</div>}
                </div>

                {/* Card Footer Actions: View, Call, Edit, Delete */}
                <div className="mc-card-foot">
                  <div style={{ display: 'inline-flex', gap: 6 }}>
                    <button
                      type="button"
                      className="mc-action-btn"
                      onClick={() => openViewModal(emp)}
                    >
                      <Eye size={13} />
                      <span>{isEn ? 'View' : 'বিস্তারিত'}</span>
                    </button>
                    {emp.mobile && (
                      <button
                        type="button"
                        className="mc-action-btn"
                        onClick={() =>
                          openCallModal({
                            title: emp.name,
                            subtitle: `${emp.designation || emp.type_label_bn} (${emp.id_no})`,
                            phone: emp.mobile,
                            whatsapp: emp.mobile,
                            name: emp.name,
                          })
                        }
                        title={isEn ? 'Call / WhatsApp' : 'কল / WhatsApp'}
                      >
                        <Phone size={13} />
                      </button>
                    )}
                  </div>

                  <div className="mc-card-actions">
                    <button
                      type="button"
                      className="mc-action-btn"
                      onClick={() => openEditModal(emp)}
                    >
                      <Edit3 size={13} />
                      <span>{isEn ? 'Edit' : 'এডিট'}</span>
                    </button>
                    <button
                      type="button"
                      className="mc-action-btn danger"
                      onClick={() => setDeleteTarget(emp)}
                      title={isEn ? 'Delete Employee' : 'মুছে ফেলুন'}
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
                <th>{isEn ? 'ID No' : 'আইডি'}</th>
                <th>{isEn ? 'Name & Designation' : 'নাম ও পদবি'}</th>
                <th>{isEn ? 'Role' : 'ধরন'}</th>
                <th>{isEn ? 'Mobile' : 'মোবাইল'}</th>
                <th>{isEn ? 'Shift' : 'শিফট'}</th>
                <th>{isEn ? 'Machine' : 'মেশিন'}</th>
                <th className="n">{isEn ? 'Daily Wage' : 'দৈনিক মজুরি'}</th>
                <th className="n">{isEn ? 'Basic Salary' : 'মূল বেতন'}</th>
                <th>{isEn ? 'Status' : 'অবস্থা'}</th>
                <th style={{ textAlign: 'right' }}>{isEn ? 'Actions' : 'অ্যাকশন'}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((emp) => {
                const st = statusMeta(emp.status);
                return (
                  <tr key={emp.id}>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                      {emp.id_no || `#${emp.id}`}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{emp.name}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{emp.designation || '—'}</div>
                    </td>
                    <td>
                      <span className="pill p-acc">{isEn ? emp.type_label_en : emp.type_label_bn}</span>
                    </td>
                    <td className="mono" style={{ fontSize: '0.84rem' }}>{emp.mobile || '—'}</td>
                    <td className="mono">{emp.shift}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>{emp.machine_assigned || '—'}</td>
                    <td className="n mono">{emp.daily_wage > 0 ? formatTk(emp.daily_wage) : '—'}</td>
                    <td className="n mono">{emp.basic_salary > 0 ? formatTk(emp.basic_salary) : '—'}</td>
                    <td>
                      <span className={`mc-status-badge ${st.cls}`}>
                        <span className="dot" />
                        {st.label}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 5 }}>
                        <button type="button" className="mc-action-btn" onClick={() => openViewModal(emp)}>
                          <Eye size={13} />
                          <span>{isEn ? 'View' : 'দেখুন'}</span>
                        </button>
                        <button type="button" className="mc-action-btn" onClick={() => openEditModal(emp)}>
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="mc-action-btn danger"
                          onClick={() => setDeleteTarget(emp)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Server-Side Pagination Bar */}
      {!loading && pagination.total > 0 && (
        <div
          className="card"
          style={{
            marginTop: 16,
            padding: '12px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: '0.84rem', color: 'var(--muted)' }}>
            <span>
              {isEn
                ? `Showing ${formatNum(pagination.from)}–${formatNum(pagination.to)} of ${formatNum(pagination.total)} employees`
                : `দেখানো হচ্ছে ${formatNum(pagination.from)}–${formatNum(pagination.to)} (মোট ${formatNum(pagination.total)} জন)`}
            </span>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
              <span>{isEn ? 'Per page:' : 'প্রতি পেজে:'}</span>
              <select
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value))}
                style={{
                  padding: '4px 8px',
                  borderRadius: 7,
                  border: '1px solid var(--line)',
                  background: 'var(--surface2)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {[10, 15, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {formatNum(n)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn sm"
              disabled={pagination.current_page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                opacity: pagination.current_page <= 1 ? 0.45 : 1,
                cursor: pagination.current_page <= 1 ? 'not-allowed' : 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              <span>{isEn ? 'Prev' : 'আগে'}</span>
            </button>

            {pageNumbers.map((pNum, idx) =>
              pNum === '...' ? (
                <span key={`dots-${idx}`} style={{ padding: '0 6px', color: 'var(--muted)' }}>
                  …
                </span>
              ) : (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`btn sm ${pNum === pagination.current_page ? 'pri' : ''}`}
                  style={{ minWidth: 34, justifyContent: 'center', fontFamily: 'var(--f-mono)' }}
                >
                  {formatNum(pNum)}
                </button>
              )
            )}

            <button
              type="button"
              className="btn sm"
              disabled={pagination.current_page >= pagination.last_page}
              onClick={() => setPage((p) => Math.min(pagination.last_page, p + 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                opacity: pagination.current_page >= pagination.last_page ? 0.45 : 1,
                cursor: pagination.current_page >= pagination.last_page ? 'not-allowed' : 'pointer',
              }}
            >
              <span>{isEn ? 'Next' : 'পরে'}</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 1: VIEW EMPLOYEE DETAIL MODAL
         ================================================================= */}
      {viewEmployee && (
        <div
          className="modal-backdrop"
          style={{ backdropFilter: 'blur(4px)', background: 'rgba(15, 23, 42, 0.55)', zIndex: 1000 }}
          onClick={() => setViewEmployee(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 580,
              maxHeight: '90vh',
              background: 'var(--surface)',
              borderRadius: 18,
              border: '1px solid var(--line)',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 15,
                    background: 'var(--grad)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    boxShadow: '0 6px 14px rgba(47, 91, 234, 0.28)',
                  }}
                >
                  {getInitials(viewEmployee.name)}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 700 }}>{viewEmployee.name}</h3>
                    <span className={`mc-status-badge ${statusMeta(viewEmployee.status).cls}`}>
                      <span className="dot" />
                      {statusMeta(viewEmployee.status).label}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: 3 }}>
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                      {viewEmployee.id_no || `#${viewEmployee.id}`}
                    </span>
                    {' · '}
                    {viewEmployee.designation || (isEn ? viewEmployee.type_label_en : viewEmployee.type_label_bn)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewEmployee(null)}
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

            {/* Body */}
            <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Wage, Salary & Activity Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 10 }}>
                <div className="mc-metric" style={{ padding: 12 }}>
                  <span>{isEn ? 'Daily Wage' : 'দৈনিক মজুরি'}</span>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--accent)' }}>
                    {viewEmployee.daily_wage > 0 ? formatTk(viewEmployee.daily_wage) : '—'}
                  </strong>
                </div>
                <div className="mc-metric" style={{ padding: 12 }}>
                  <span>{isEn ? 'Basic Salary' : 'মূল বেতন'}</span>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--ok)' }}>
                    {viewEmployee.basic_salary > 0 ? formatTk(viewEmployee.basic_salary) : '—'}
                  </strong>
                </div>
                <div className="mc-metric" style={{ padding: 12 }}>
                  <span>{isEn ? 'Est. Monthly' : 'মাসিক আনুমানিক'}</span>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--ink)' }}>
                    {viewEmployee.monthly_estimate_tk > 0 ? formatTk(viewEmployee.monthly_estimate_tk) : '—'}
                  </strong>
                </div>
                <div className="mc-metric" style={{ padding: 12 }}>
                  <span>{isEn ? 'Total Knitted' : 'মোট প্রোডাকশন'}</span>
                  <strong style={{ fontSize: '1.05rem' }}>
                    {viewLoading ? '…' : formatKg(viewEmployee.total_produced_kg || 0)}
                  </strong>
                </div>
              </div>

              {/* Structured Profile Fields */}
              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  fontSize: '0.86rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Employee Role' : 'কর্মচারীর ধরন'}
                  </div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>
                    {isEn ? viewEmployee.type_label_en : viewEmployee.type_label_bn}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Assigned Shift' : 'ডিউটি শিফট'}
                  </div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>
                    {isEn ? `Shift ${viewEmployee.shift}` : `শিফট ${viewEmployee.shift}`}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Mobile Number' : 'মোবাইল নম্বর'}
                  </div>
                  <div className="mono" style={{ fontWeight: 600, marginTop: 2 }}>
                    {viewEmployee.mobile || '—'}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Assigned Machine' : 'বরাদ্দকৃত মেশিন'}
                  </div>
                  <div className="mono" style={{ fontWeight: 700, color: 'var(--accent)', marginTop: 2 }}>
                    {viewEmployee.machine_assigned || (isEn ? 'Unassigned' : 'নির্ধারিত নেই')}
                    {viewEmployee.machine_info?.spec_label ? ` (${viewEmployee.machine_info.spec_label})` : ''}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Joining Date' : 'যোগদানের তারিখ'}
                  </div>
                  <div className="mono" style={{ fontWeight: 600, marginTop: 2 }}>
                    {viewEmployee.joining_date || '—'}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Production Entries' : 'প্রোডাকশন এন্ট্রি'}
                  </div>
                  <div className="mono" style={{ fontWeight: 600, marginTop: 2 }}>
                    {formatNum(viewEmployee.productions_count || 0)} {isEn ? 'logs' : 'বার'}
                  </div>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                    {isEn ? 'Address' : 'ঠিকানা'}
                  </div>
                  <div style={{ fontWeight: 500, marginTop: 2 }}>
                    {viewEmployee.address || '—'}
                  </div>
                </div>

                {viewEmployee.notes && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                      {isEn ? 'Notes' : 'নোট / মন্তব্য'}
                    </div>
                    <div className="mc-card-note" style={{ marginTop: 4 }}>
                      {viewEmployee.notes}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Status Switch inside View Modal */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--muted)' }}>
                  {isEn ? 'Quick Status Update:' : 'দ্রুত স্ট্যাটাস পরিবর্তন:'}
                </span>
                <div className="mc-seg-status">
                  <button
                    type="button"
                    className={viewEmployee.status === 'active' ? 'on-idle' : ''}
                    onClick={() => {
                      handleQuickStatus(viewEmployee, 'active');
                      setViewEmployee({ ...viewEmployee, status: 'active' });
                    }}
                  >
                    {isEn ? 'Active' : 'সক্রিয়'}
                  </button>
                  <button
                    type="button"
                    className={viewEmployee.status === 'on_leave' ? 'on-free' : ''}
                    onClick={() => {
                      handleQuickStatus(viewEmployee, 'on_leave');
                      setViewEmployee({ ...viewEmployee, status: 'on_leave' });
                    }}
                  >
                    {isEn ? 'On Leave' : 'ছুটিতে'}
                  </button>
                  <button
                    type="button"
                    className={viewEmployee.status === 'inactive' ? 'on-down' : ''}
                    onClick={() => {
                      handleQuickStatus(viewEmployee, 'inactive');
                      setViewEmployee({ ...viewEmployee, status: 'inactive' });
                    }}
                  >
                    {isEn ? 'Inactive' : 'নিষ্ক্রিয়'}
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div
              style={{
                padding: '14px 22px',
                borderTop: '1px solid var(--line)',
                background: 'var(--surface2)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {viewEmployee.mobile ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    openCallModal({
                      title: viewEmployee.name,
                      subtitle: viewEmployee.designation || viewEmployee.type_label_bn,
                      phone: viewEmployee.mobile,
                      whatsapp: viewEmployee.mobile,
                      name: viewEmployee.name,
                    })
                  }
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Phone size={14} />
                  {isEn ? 'Call / WhatsApp' : 'কল / WhatsApp'}
                </button>
              ) : (
                <div />
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn pri"
                  onClick={() => {
                    const target = viewEmployee;
                    setViewEmployee(null);
                    openEditModal(target);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Edit3 size={14} />
                  {isEn ? 'Edit Profile' : 'তথ্য এডিট করুন'}
                </button>
                <button type="button" className="btn" onClick={() => setViewEmployee(null)}>
                  {isEn ? 'Close' : 'বন্ধ করুন'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 2: ADD / EDIT EMPLOYEE MODAL (ALL DB COLUMNS)
         ================================================================= */}
      {isFormOpen && (
        <div
          className="modal-backdrop"
          style={{ backdropFilter: 'blur(4px)', background: 'rgba(15, 23, 42, 0.55)', zIndex: 1000 }}
          onClick={() => setIsFormOpen(false)}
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
            {/* Sticky Header */}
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
                  <UserPlus size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--ink)' }}>
                    {editingEmployee
                      ? isEn
                        ? `Edit Employee · ${editingEmployee.name}`
                        : `কর্মচারী এডিট করুন · ${editingEmployee.name}`
                      : isEn
                      ? 'Add New Employee'
                      : 'নতুন কর্মচারী যোগ করুন'}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {isEn
                      ? 'Fill employee role, shift, machine assignment, and daily wage details'
                      : 'কর্মচারীর পদ, শিফট, মেশিন অ্যাসাইনমেন্ট ও দৈনিক মজুরি সেট করুন'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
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
              id="employeeForm"
              onSubmit={handleSaveEmployee}
              style={{
                padding: '18px 22px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {/* Live Employee Preview Banner */}
              <div
                style={{
                  background: 'linear-gradient(135deg, var(--accent-soft) 0%, var(--surface2) 100%)',
                  border: '1px solid var(--line)',
                  borderLeft: '4px solid var(--accent)',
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
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: 'var(--surface)',
                      border: '1px solid var(--line)',
                      color: 'var(--accent)',
                      fontWeight: 800,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {getInitials(formName || 'EMP')}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ink)' }}>
                      {formName.trim() || (isEn ? 'New Employee Name' : 'নতুন কর্মচারীর নাম')}
                      <span className="mono" style={{ marginLeft: 8, fontSize: '0.8rem', color: 'var(--accent)' }}>
                        {previewIdNo}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 2 }}>
                      {formDesignation || formType} · {isEn ? `Shift ${formShift}` : `শিফট ${formShift}`}
                      {formMachine ? ` · ${formMachine}` : ''}
                      {(parseFloat(formDailyWage || '0') || 0) > 0 && (
                        <>
                          {' · '}
                          <strong className="mono" style={{ color: 'var(--ink)' }}>
                            {formatTk(parseFloat(formDailyWage || '0') || 0)}/{isEn ? 'day' : 'দিন'}
                          </strong>
                        </>
                      )}
                      {(parseFloat(formBasicSalary || '0') || 0) > 0 && (
                        <>
                          {' · '}
                          <strong className="mono" style={{ color: 'var(--ok)' }}>
                            {formatTk(parseFloat(formBasicSalary || '0') || 0)}/{isEn ? 'mo' : 'মাস'}
                          </strong>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <span className={`mc-status-badge ${statusMeta(formStatus).cls}`}>
                  <span className="dot" />
                  {statusMeta(formStatus).label}
                </span>
              </div>

              {/* Section 1: Role Type & Identity */}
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
                  <Briefcase size={14} style={{ color: 'var(--accent)' }} />
                  {isEn ? '1. Role Type & Identity' : '১. কর্মচারীর ধরন ও পরিচয়'}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  {EMPLOYEE_TYPES.map((et) => {
                    const active = formType === et.key;
                    return (
                      <button
                        key={et.key}
                        type="button"
                        onClick={() => handleSelectRoleType(et.key)}
                        style={{
                          padding: '9px 10px',
                          borderRadius: 10,
                          border: `1.5px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                          background: active ? 'var(--accent-soft)' : 'var(--surface2)',
                          color: active ? 'var(--accent)' : 'var(--ink)',
                          fontWeight: active ? 700 : 500,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 4,
                        }}
                      >
                        <span>{isEn ? et.en : et.bn}</span>
                        {active && <CheckCircle2 size={14} />}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Full Name *' : 'কর্মচারীর পুরো নাম *'}
                    </span>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder={isEn ? 'e.g. Md. Jasim Uddin' : 'যেমন: মোঃ জসিম উদ্দিন'}
                      required
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>

                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Employee ID' : 'আইডি নম্বর'}{' '}
                      <small className="muted">({isEn ? `auto: ${nextIds[formType] || 'OP-101'}` : `অটো: ${nextIds[formType] || 'OP-101'}`})</small>
                    </span>
                    <input
                      type="text"
                      value={formIdNo}
                      onChange={(e) => setFormIdNo(e.target.value.toUpperCase())}
                      placeholder={nextIds[formType] || 'OP-101'}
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
                </div>

                <label className="fld" style={{ margin: 0 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    {isEn ? 'Designation' : 'পদবি (Designation)'}
                  </span>
                  <input
                    type="text"
                    list="empDesignationList"
                    value={formDesignation}
                    onChange={(e) => setFormDesignation(e.target.value)}
                    placeholder={isEn ? 'e.g. Senior Knitting Operator' : 'যেমন: সিনিয়র অপারেটর'}
                    style={{
                      padding: '9px 11px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--surface2)',
                    }}
                  />
                  <datalist id="empDesignationList">
                    {COMMON_DESIGNATIONS.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </label>
              </div>

              {/* Section 2: Contact, Address & Joining */}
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
                  <Phone size={14} style={{ color: 'var(--accent)' }} />
                  {isEn ? '2. Contact & Joining Info' : '২. যোগাযোগ, ঠিকানা ও যোগদান'}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Mobile Number' : 'মোবাইল নম্বর'}
                    </span>
                    <input
                      type="text"
                      inputMode="tel"
                      value={formMobile}
                      onChange={(e) => setFormMobile(e.target.value)}
                      placeholder="017XX-XXXXXX"
                      className="mono"
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>

                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} />
                      {isEn ? 'Joining Date' : 'যোগদানের তারিখ'}
                    </span>
                    <input
                      type="date"
                      value={formJoiningDate}
                      onChange={(e) => setFormJoiningDate(e.target.value)}
                      style={{
                        padding: '8px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>

                  <label className="fld" style={{ margin: 0, gridColumn: '1 / -1' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Address' : 'ঠিকানা'}
                    </span>
                    <input
                      type="text"
                      value={formAddress}
                      onChange={(e) => setFormAddress(e.target.value)}
                      placeholder={isEn ? 'e.g. Konabari, Gazipur' : 'যেমন: কোনাবাড়ি, গাজীপুর / ফতুল্লা, নারায়ণগঞ্জ'}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Section 3: Shift, Machine Assignment, Wage & Status */}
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
                  <Banknote size={14} style={{ color: 'var(--accent)' }} />
                  {isEn ? '3. Shift, Machine & Daily Wage' : '৩. শিফট, মেশিন অ্যাসাইনমেন্ট ও মজুরি'}
                </div>

                {/* Shift Selector Pills */}
                <div>
                  <span style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
                    {isEn ? 'Duty Shift *' : 'ডিউটি শিফট *'}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {SHIFTS.map((sh) => {
                      const active = formShift === sh.key;
                      return (
                        <button
                          key={sh.key}
                          type="button"
                          onClick={() => setFormShift(sh.key)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 8,
                            fontSize: '0.8rem',
                            fontWeight: active ? 700 : 500,
                            cursor: 'pointer',
                            border: `1.5px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                            background: active ? 'var(--accent-soft)' : 'var(--surface2)',
                            color: active ? 'var(--accent)' : 'var(--ink)',
                          }}
                        >
                          <Clock size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                          {isEn ? sh.en : sh.bn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Assigned Machine (Dynamic from factory_machines!) */}
                <label className="fld" style={{ margin: 0 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Cpu size={12} />
                    {isEn ? 'Assigned Machine (optional)' : 'নির্ধারিত মেশিন (ঐচ্ছিক)'}
                  </span>
                  <select
                    value={formMachine}
                    onChange={(e) => setFormMachine(e.target.value)}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--surface2)',
                    }}
                  >
                    <option value="">{isEn ? '— Unassigned —' : '— কোনো মেশিন নির্ধারিত নয় —'}</option>
                    {factoryMachines.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.code} {m.spec_label ? `(${m.spec_label})` : ''} {m.brand ? `· ${m.brand}` : ''}
                      </option>
                    ))}
                    {formMachine && !factoryMachines.some((m) => m.code === formMachine) && (
                      <option value={formMachine}>{formMachine}</option>
                    )}
                  </select>
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  {/* Daily Wage */}
                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                      <span>{isEn ? 'Daily Wage' : 'দৈনিক মজুরি'}</span>
                      {previewMonthly > 0 && (
                        <small style={{ color: 'var(--ok)', fontWeight: 600 }}>
                          ≈ {formatTk(previewMonthly)}/{isEn ? 'mo' : 'মাস'}
                        </small>
                      )}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      step="10"
                      value={formDailyWage}
                      onChange={(e) => setFormDailyWage(e.target.value)}
                      placeholder={isEn ? 'e.g. 700' : 'যেমন: ৭০০'}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>

                  {/* Basic Salary */}
                  <label className="fld" style={{ margin: 0 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {isEn ? 'Basic Salary' : 'মূল বেতন'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      step="100"
                      value={formBasicSalary}
                      onChange={(e) => setFormBasicSalary(e.target.value)}
                      placeholder={isEn ? 'e.g. 15000' : 'যেমন: ১৫০০০'}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        background: 'var(--surface2)',
                      }}
                    />
                  </label>
                </div>

                {/* Status Selector */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { k: 'active', label: isEn ? 'Active' : 'সক্রিয় (Active)', color: 'var(--ok)' },
                    { k: 'on_leave', label: isEn ? 'On Leave' : 'ছুটিতে (Leave)', color: 'var(--warn)' },
                    { k: 'inactive', label: isEn ? 'Inactive' : 'নিষ্ক্রিয় (Inactive)', color: 'var(--bad)' },
                  ].map((st) => {
                    const active = formStatus === st.k;
                    return (
                      <button
                        key={st.k}
                        type="button"
                        onClick={() => setFormStatus(st.k as any)}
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

                {/* Notes */}
                <label className="fld" style={{ margin: 0 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <FileText size={12} />
                    {isEn ? 'Notes (optional)' : 'অতিরিক্ত নোট (ঐচ্ছিক)'}
                  </span>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g. Experienced in Lycra Jersey & Fleece, NID verified'
                        : 'যেমন: লাইক্রা ও ফ্লিস মেশিনে অভিজ্ঞ, এনআইডি জমা আছে'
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

            {/* Sticky Footer */}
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
              <span style={{ fontSize: '0.78rem', color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Activity size={13} />
                {isEn
                  ? 'Syncs with Production Entry & Dashboard'
                  : 'সংরক্ষণের সাথে সাথে প্রোডাকশন এন্ট্রি ও ড্যাশবোর্ডে যুক্ত হবে'}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setIsFormOpen(false)}>
                  {isEn ? 'Cancel' : 'বাতিল'}
                </button>
                <button
                  type="submit"
                  form="employeeForm"
                  className="btn pri"
                  disabled={submitting}
                  style={{ padding: '9px 20px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <UserPlus size={15} />
                  {submitting
                    ? isEn
                      ? 'Saving...'
                      : 'সংরক্ষণ হচ্ছে...'
                    : editingEmployee
                    ? isEn
                      ? 'Update Employee'
                      : 'তথ্য আপডেট করুন'
                    : isEn
                    ? 'Save Employee'
                    : 'কর্মচারী সংরক্ষণ করুন'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 3: DELETE CONFIRMATION MODAL
         ================================================================= */}
      {deleteTarget && (
        <div
          className="modal-backdrop"
          style={{ backdropFilter: 'blur(4px)', background: 'rgba(15, 23, 42, 0.55)', zIndex: 1000 }}
          onClick={() => setDeleteTarget(null)}
        >
          <div className="modal-content-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, color: 'var(--bad)' }}>
              {isEn ? 'Remove Employee?' : 'কর্মচারী মুছে ফেলবেন?'}
            </h3>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.5 }}>
              {isEn
                ? `Are you sure you want to remove ${deleteTarget.name} (${deleteTarget.id_no || `#${deleteTarget.id}`}) from your active employee list? Past production logs will remain safe.`
                : `আপনি কি নিশ্চিত যে ${deleteTarget.name} (${deleteTarget.id_no || `#${deleteTarget.id}`})–কে কর্মচারী তালিকা থেকে মুছে ফেলতে চান? পূর্বের প্রোডাকশন রেকর্ড সুরক্ষিত থাকবে।`}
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
                {submitting ? (isEn ? 'Removing...' : 'মুছা হচ্ছে...') : isEn ? 'Yes, Remove' : 'হ্যাঁ, মুছে ফেলুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
