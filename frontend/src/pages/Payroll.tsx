import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Wallet, RefreshCw, Plus, Search, Download, CheckCircle2, CircleDollarSign,
  FileText, Users, Pencil, Trash2, X, CalendarDays, ChevronLeft, ChevronRight,
  Loader2, Check, Banknote,
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { useAuth } from '../context/AuthContext';
import { PayrollRecord, PayrollSummary } from '../types';
import { formatCurrency, formatDate, getStatusColor, getStatusLabel } from '../lib/utils';

const emptySummary: PayrollSummary = {
  total_records: 0,
  total_gross: 0,
  total_deductions: 0,
  total_tax: 0,
  total_net: 0,
  pending_count: 0,
  approved_count: 0,
  paid_count: 0,
  cancelled_count: 0,
};

const monthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const today = new Date();
const currentMonth = today.getMonth() + 1;
const currentYear = today.getFullYear();
const yearOptions = Array.from({ length: 7 }, (_, idx) => currentYear + 2 - idx);

export default function Payroll() {
  const { user } = useAuth();
  const canManage = ['super_admin', 'ceo', 'managing_director', 'accountant'].includes(user?.role || '');

  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [summary, setSummary] = useState<PayrollSummary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [showGenerate, setShowGenerate] = useState(false);
  const [generateForm, setGenerateForm] = useState({
    period_month: currentMonth,
    period_year: currentYear,
    allowances: '0',
    deductions: '0',
    tax_rate: '0',
    notes: '',
  });

  const [editing, setEditing] = useState<PayrollRecord | null>(null);
  const [editForm, setEditForm] = useState({
    basic_salary: '',
    allowances: '',
    deductions: '',
    payment_date: '',
    notes: '',
  });

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const params = { period_month: month, period_year: year, status, search, page, limit: 10 };
      const [payrollRes, summaryRes] = await Promise.all([
        dataService.getPayroll(params),
        dataService.getPayrollSummary({ period_month: month, period_year: year }),
      ]);
      setRecords(payrollRes?.data || []);
      setPagination(payrollRes?.pagination || { total: 0, page: 1, limit: 10, totalPages: 0 });
      setSummary(summaryRes?.data || emptySummary);
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to load payroll records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchRecords();
  }, [month, year, status, search, page]);

  const resetPageAndFetch = () => {
    if (page !== 1) setPage(1);
    else void fetchRecords();
  };

  const handleGenerate = async () => {
    setSubmitting(true);
    try {
      const response = await dataService.generatePayroll({
        period_month: Number(generateForm.period_month),
        period_year: Number(generateForm.period_year),
        allowances: Number(generateForm.allowances) || 0,
        deductions: Number(generateForm.deductions) || 0,
        tax_rate: Number(generateForm.tax_rate) || 0,
        notes: generateForm.notes,
      });
      const generated = Number(response?.generated || response?.data?.length || 0);
      const skipped = Number(response?.skipped || 0);
      toast.success(`${generated} payslip${generated === 1 ? '' : 's'} generated${skipped ? `, ${skipped} skipped` : ''}`);
      setShowGenerate(false);
      setMonth(Number(generateForm.period_month));
      setYear(Number(generateForm.period_year));
      setPage(1);
      void fetchRecords();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to generate payroll');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (record: PayrollRecord) => {
    setEditing(record);
    setEditForm({
      basic_salary: String(record.basic_salary ?? 0),
      allowances: String(record.allowances ?? 0),
      deductions: String(record.deductions ?? 0),
      payment_date: record.payment_date || '',
      notes: record.notes || '',
    });
  };

  const handleUpdate = async () => {
    if (!editing) return;
    setSubmitting(true);
    try {
      await dataService.updatePayroll(editing.id, {
        basic_salary: Number(editForm.basic_salary) || 0,
        allowances: Number(editForm.allowances) || 0,
        deductions: Number(editForm.deductions) || 0,
        payment_date: editForm.payment_date || null,
        notes: editForm.notes,
      });
      toast.success('Payslip updated');
      setEditing(null);
      void fetchRecords();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to update payslip');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (record: PayrollRecord) => {
    try {
      await dataService.approvePayroll(record.id);
      toast.success('Payslip approved');
      void fetchRecords();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to approve payslip');
    }
  };

  const handlePay = async (record: PayrollRecord) => {
    try {
      await dataService.markPayrollPaid(record.id, { payment_date: new Date().toISOString().split('T')[0] });
      toast.success('Payment recorded');
      void fetchRecords();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to record payment');
    }
  };

  const handleDelete = async (record: PayrollRecord) => {
    if (!window.confirm(`Delete payslip ${record.payslip_number || ''} for ${record.employee?.first_name || 'this employee'}?`)) return;
    try {
      await dataService.deletePayroll(record.id);
      toast.success('Payslip deleted');
      void fetchRecords();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to delete payslip');
    }
  };

  const handleDownload = async (record: PayrollRecord) => {
    try {
      await dataService.downloadPayrollPdf(record.id);
      toast.success('Payslip downloaded');
    } catch {
      toast.error('Failed to download payslip');
    }
  };

  const employeeName = (record: PayrollRecord) => {
    const first = record.employee?.first_name || '';
    const last = record.employee?.last_name || '';
    return `${first} ${last}`.trim() || 'Unknown employee';
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Payroll</h1>
          <p className="page-subtitle">Generate monthly payslips, approve payroll, and record payments</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void fetchRecords()} className="btn-secondary" disabled={loading}>
            <RefreshCw size={16} className={`mr-1 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          {canManage && (
            <button onClick={() => setShowGenerate(true)} className="btn-primary">
              <Plus size={16} className="mr-1" /> Generate Payroll
            </button>
          )}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-center gap-2 text-xs font-medium text-surface-500">
            <Users size={15} /> Payslips
          </div>
          <p className="mt-2 text-xl font-bold text-surface-900 dark:text-surface-50">{summary.total_records}</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-center gap-2 text-xs font-medium text-surface-500">
            <CircleDollarSign size={15} /> Gross Pay
          </div>
          <p className="mt-2 text-lg font-bold text-surface-900 dark:text-surface-50">{formatCurrency(summary.total_gross)}</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-center gap-2 text-xs font-medium text-surface-500">
            <Banknote size={15} /> Net Pay
          </div>
          <p className="mt-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(summary.total_net)}</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-center gap-2 text-xs font-medium text-surface-500">
            <FileText size={15} /> Pending
          </div>
          <p className="mt-2 text-xl font-bold text-amber-600 dark:text-amber-400">{summary.pending_count}</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-center gap-2 text-xs font-medium text-surface-500">
            <CheckCircle2 size={15} /> Approved
          </div>
          <p className="mt-2 text-xl font-bold text-blue-600 dark:text-blue-400">{summary.approved_count}</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-center gap-2 text-xs font-medium text-surface-500">
            <Wallet size={15} /> Paid
          </div>
          <p className="mt-2 text-xl font-bold text-emerald-600 dark:text-emerald-400">{summary.paid_count}</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <CalendarDays size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
          <select
            value={month}
            onChange={(e) => { setMonth(Number(e.target.value)); resetPageAndFetch(); }}
            className="input appearance-none pl-10 pr-8"
          >
            {monthNames.map((name, idx) => (
              <option key={name} value={idx + 1}>{name}</option>
            ))}
          </select>
        </div>
        <select
          value={year}
          onChange={(e) => { setYear(Number(e.target.value)); resetPageAndFetch(); }}
          className="input w-auto"
        >
          {yearOptions.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); resetPageAndFetch(); }}
          className="input w-auto"
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <div className="relative min-w-[220px] flex-1 md:max-w-sm">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPageAndFetch(); }}
            placeholder="Search employee or ID"
            className="input pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={28} className="animate-spin text-surface-400" />
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Payslip / Period</th>
                  <th className="text-right">Basic</th>
                  <th className="text-right">Allowances</th>
                  <th className="text-right">Deductions</th>
                  <th className="text-right">Tax</th>
                  <th className="text-right">Net Pay</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-surface-400">
                      No payroll records found for {monthNames[month - 1]} {year}
                    </td>
                  </tr>
                ) : records.map((record) => {
                  const color = getStatusColor(record.status);
                  return (
                    <tr key={record.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-900/30">
                            {(record.employee?.first_name || '?').charAt(0)}{(record.employee?.last_name || '').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-surface-900 dark:text-surface-50">{employeeName(record)}</p>
                            <p className="text-xs text-surface-400">
                              {record.employee?.employee_id || record.employee?.department || 'Employee'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="text-sm font-medium text-surface-800 dark:text-surface-100">{record.payslip_number || '-'}</p>
                        <p className="text-xs text-surface-400">{record.payment_date ? `Paid ${formatDate(record.payment_date)}` : `${monthNames[(record.period_month || 1) - 1]} ${record.period_year}`}</p>
                      </td>
                      <td className="text-right text-sm">{formatCurrency(record.basic_salary)}</td>
                      <td className="text-right text-sm">{formatCurrency(record.allowances)}</td>
                      <td className="text-right text-sm text-red-600 dark:text-red-400">{formatCurrency(record.deductions)}</td>
                      <td className="text-right text-sm text-red-600 dark:text-red-400">{formatCurrency(record.tax)}</td>
                      <td className="text-right text-sm font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(record.net_salary)}</td>
                      <td><span className={`badge badge-${color}`}>{getStatusLabel(record.status)}</span></td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => void handleDownload(record)} className="icon-btn" title="Download payslip">
                            <Download size={16} />
                          </button>
                          {canManage && record.status !== 'paid' && (
                            <>
                              <button onClick={() => openEdit(record)} className="icon-btn" title="Edit payslip">
                                <Pencil size={16} />
                              </button>
                              {record.status === 'pending' && (
                                <button onClick={() => void handleApprove(record)} className="icon-btn text-blue-600" title="Approve payslip">
                                  <Check size={18} />
                                </button>
                              )}
                              {record.status === 'approved' && (
                                <button onClick={() => void handlePay(record)} className="icon-btn text-emerald-600" title="Record payment">
                                  <Banknote size={17} />
                                </button>
                              )}
                              <button onClick={() => void handleDelete(record)} className="icon-btn text-red-600" title="Delete payslip">
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-surface-500">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                  className="icon-btn disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs text-surface-500">Page {pagination.page} of {pagination.totalPages}</span>
                <button
                  onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                  disabled={page >= pagination.totalPages}
                  className="icon-btn disabled:opacity-40"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {showGenerate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4" onClick={() => setShowGenerate(false)}>
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl dark:bg-surface-800" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-surface-900 dark:text-surface-50">Generate Payroll</h2>
                <p className="text-sm text-surface-500">Creates pending payslips for active employees with contracts</p>
              </div>
              <button onClick={() => setShowGenerate(false)} className="icon-btn"><X size={18} /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Month</span>
                <select
                  value={generateForm.period_month}
                  onChange={(e) => setGenerateForm({ ...generateForm, period_month: Number(e.target.value) })}
                  className="input"
                >
                  {monthNames.map((name, idx) => <option key={name} value={idx + 1}>{name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Year</span>
                <select
                  value={generateForm.period_year}
                  onChange={(e) => setGenerateForm({ ...generateForm, period_year: Number(e.target.value) })}
                  className="input"
                >
                  {yearOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Allowances per employee</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={generateForm.allowances}
                  onChange={(e) => setGenerateForm({ ...generateForm, allowances: e.target.value })}
                  className="input"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Deductions per employee</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={generateForm.deductions}
                  onChange={(e) => setGenerateForm({ ...generateForm, deductions: e.target.value })}
                  className="input"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-surface-500">Tax rate (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={generateForm.tax_rate}
                  onChange={(e) => setGenerateForm({ ...generateForm, tax_rate: e.target.value })}
                  className="input"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-surface-500">Notes</span>
                <textarea
                  rows={3}
                  value={generateForm.notes}
                  onChange={(e) => setGenerateForm({ ...generateForm, notes: e.target.value })}
                  className="input resize-none"
                  placeholder="Optional payroll run notes"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowGenerate(false)} className="btn-secondary">Cancel</button>
              <button onClick={() => void handleGenerate()} className="btn-primary" disabled={submitting}>
                {submitting ? <Loader2 size={16} className="mr-1 animate-spin" /> : <Wallet size={16} className="mr-1" />}
                Generate
              </button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl dark:bg-surface-800" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-surface-900 dark:text-surface-50">Edit Payslip</h2>
                <p className="text-sm text-surface-500">{employeeName(editing)} · {editing.payslip_number}</p>
              </div>
              <button onClick={() => setEditing(null)} className="icon-btn"><X size={18} /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Basic salary</span>
                <input type="number" min="0" step="0.01" value={editForm.basic_salary} onChange={(e) => setEditForm({ ...editForm, basic_salary: e.target.value })} className="input" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Allowances</span>
                <input type="number" min="0" step="0.01" value={editForm.allowances} onChange={(e) => setEditForm({ ...editForm, allowances: e.target.value })} className="input" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Deductions</span>
                <input type="number" min="0" step="0.01" value={editForm.deductions} onChange={(e) => setEditForm({ ...editForm, deductions: e.target.value })} className="input" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-surface-500">Payment date</span>
                <input type="date" value={editForm.payment_date} onChange={(e) => setEditForm({ ...editForm, payment_date: e.target.value })} className="input" />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-surface-500">Notes</span>
                <textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="input resize-none" />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button onClick={() => void handleUpdate()} className="btn-primary" disabled={submitting}>
                {submitting ? <Loader2 size={16} className="mr-1 animate-spin" /> : <Check size={16} className="mr-1" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
