import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { dataService } from '../services/dataService';
import { User } from '../types';
import { formatDate, formatDateTime, formatCurrency, getUserInitials, getStatusLabel } from '../lib/utils';
import {
  UserCircle, Plus, Users, CalendarDays, Award, Search,
  X, RefreshCw, Edit2, Check, Trash2,
  Briefcase, Clock, CheckCircle2, Send, Download, Save, KeyRound, Eye, EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  ceo: 'CEO',
  managing_director: 'Managing Director',
  accountant: 'Accountant',
  engineer: 'Engineer / Technician',
  marketing_officer: 'Marketing Officer',
  customer: 'Customer',
};

const leaveStatusColors: Record<string, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-danger',
  cancelled: 'badge-info',
};

const attendanceStatusColors: Record<string, string> = {
  present: 'badge-success',
  absent: 'badge-danger',
  late: 'badge-warning',
  half_day: 'badge-info',
};

export default function Employees() {
  const { user } = useAuth();
  const isPasswordAdmin = ['super_admin', 'ceo', 'managing_director', 'accountant'].includes(user?.role || '');
  const [employees, setEmployees] = useState<User[]>([]);
  const [allLeaves, setAllLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [selectedEmployee, setSelectedEmployee] = useState<User | null>(null);
  const [employeeDetail, setEmployeeDetail] = useState<any>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'contract' | 'attendance' | 'leave'>('overview');

  const [showAddModal, setShowAddModal] = useState(false);
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);
  const [positionsList, setPositionsList] = useState<any[]>([]);
  const generateEmployeeId = () => `EMP-${Date.now().toString().slice(-6)}`;
  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pwd = '';
    for (let i = 0; i < 10; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
    return pwd;
  };
  const [addForm, setAddForm] = useState({
    first_name: '', last_name: '', email: '', phone: '', password: generatePassword(),
    role: 'engineer', department: '', position: '', employee_id: generateEmployeeId(),
  });

  const fetchDepartmentsAndPositions = async () => {
    try {
      const [deptRes, posRes] = await Promise.all([
        dataService.getDepartments(),
        dataService.getPositions(),
      ]);
      setDepartmentsList(deptRes.data || []);
      setPositionsList(posRes.data || []);
    } catch (error) { console.error(error); }
  };

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    role: '', department: '', position: '', is_active: true,
  });

  const [attendanceMonth, setAttendanceMonth] = useState(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  );

  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'annual', start_date: '', end_date: '', reason: '',
  });
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const contractTypes = ['permanent', 'fixed_term', 'probationary', 'internship', 'contract'];
  const employmentTypes = ['full_time', 'part_time', 'remote', 'shift'];
  const [editingContract, setEditingContract] = useState(false);
  const [contractForm, setContractForm] = useState({
    contract_type: 'permanent', employment_type: 'full_time', start_date: '', end_date: '',
    salary: '', probation_months: 3, notice_period_months: 1, working_hours: '',
    leave_entitlement: '', duties: '', benefits: '', terms: '', signed_date: '', is_active: true,
  });
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  const [showResetModal, setShowResetModal] = useState(false);
  const [resetTarget, setResetTarget] = useState<{ user_id: string; name: string } | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isTemporary, setIsTemporary] = useState(true);
  const [pwRequests, setPwRequests] = useState<any[]>([]);
  const [showPwRequests, setShowPwRequests] = useState(false);
  const [requestsLoading, setRequestsLoading] = useState(false);

  const fetchPasswordRequests = async () => {
    setRequestsLoading(true);
    try {
      const res = await authService.getPasswordRequests();
      setPwRequests(res?.data || []);
    } catch (e) { toast.error('Failed to load password reset requests'); }
    finally { setRequestsLoading(false); }
  };

  const openResetPassword = (emp: any) => {
    setResetTarget({ user_id: emp.id, name: `${emp.first_name} ${emp.last_name}` });
    setResetPassword('');
    setShowResetPassword(false);
    setIsTemporary(true);
    setShowResetModal(true);
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    if (!resetPassword || resetPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    try {
      await authService.adminResetPassword(resetTarget.user_id, resetPassword, undefined, isTemporary);
      toast.success(isTemporary
        ? `Temporary password set for ${resetTarget.name}. They must change it on next login.`
        : `Password reset for ${resetTarget.name}`);
      setShowResetModal(false);
      setResetTarget(null);
      setResetPassword('');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to reset password');
    }
  };

  const roles = [...new Set(employees.map(e => e.role).filter(r => r !== 'customer'))] as string[];

  useEffect(() => { fetchAll(); fetchDepartmentsAndPositions(); }, [search, departmentFilter, roleFilter]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const params: any = { limit: 100 };
      if (search) params.search = search;
      if (departmentFilter) params.department = departmentFilter;
      if (roleFilter) params.role = roleFilter;
      const { data } = await dataService.getEmployees(params);
      setEmployees(data);
    } catch (error) { console.error(error); }
    setLoading(false);
  };

  const fetchLeaves = async () => {
    try {
      const data = await dataService.getLeaveRequests();
      setAllLeaves(Array.isArray(data) ? data : data?.data || []);
    } catch (error) {}
  };

  useEffect(() => { fetchLeaves(); }, []);

  const onLeaveNow = allLeaves.filter((l: any) => {
    if (l.status !== 'approved') return false;
    const today = new Date().toISOString().split('T')[0];
    return today >= l.start_date && today <= l.end_date;
  }).length;

  const attendanceRate = employees.length > 0
    ? Math.round(((employees.length - onLeaveNow) / employees.length) * 100)
    : 0;

  const openEmployeeDetail = async (emp: User) => {
    setSelectedEmployee(emp);
    setDetailTab('overview');
    setEditing(false);
    try {
      const [empRes] = await Promise.all([
        dataService.getEmployee(emp.id),
        fetchDepartmentsAndPositions(),
      ]);
      const data = empRes.data;
      setEmployeeDetail(data);
      setEditForm({
        first_name: data.first_name || '', last_name: data.last_name || '',
        email: data.email || '', phone: data.phone || '',
        role: data.role || '', department: data.department || '',
        position: data.position || '', is_active: data.is_active ?? true,
      });
    } catch (error) { console.error(error); }
  };

  const closeDetail = () => {
    setSelectedEmployee(null);
    setEmployeeDetail(null);
    setEditing(false);
    setEditingContract(false);
    setShowLeaveForm(false);
  };

  const handleDeleteEmployee = async (id: string) => {
    if (!confirm('Delete this employee permanently?')) return;
    try {
      await dataService.deleteEmployee(id);
      toast.success('Employee deleted');
      closeDetail();
      fetchAll();
    } catch (error: any) { toast.error(error?.response?.data?.error || 'Failed to delete'); }
  };

  const saveEdit = async () => {
    if (!selectedEmployee) return;
    try {
      await dataService.updateEmployee(selectedEmployee.id, editForm);
      toast.success('Employee updated');
      setEditing(false);
      openEmployeeDetail(selectedEmployee);
      fetchAll();
    } catch (error) { toast.error('Failed to update'); }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dataService.createEmployee(addForm);
      setShowAddModal(false);
      setAddForm({ first_name: '', last_name: '', email: '', phone: '', password: generatePassword(), role: 'engineer', department: '', position: '', employee_id: generateEmployeeId() });
      toast.success('Employee added successfully');
      fetchAll();
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Failed to add employee');
    }
  };

  const loadAttendance = async (userId: string) => {
    setAttendanceLoading(true);
    try {
      const [y, m] = attendanceMonth.split('-');
      const { data } = await dataService.getAttendance(userId, { month: m, year: y });
      setAttendanceRecords(data || []);
    } catch (error) { setAttendanceRecords([]); }
    setAttendanceLoading(false);
  };

  useEffect(() => {
    if (selectedEmployee && detailTab === 'attendance') {
      loadAttendance(selectedEmployee.id);
    }
  }, [selectedEmployee, detailTab, attendanceMonth]);

  const handleApproveLeave = async (leaveId: string) => {
    try {
      await dataService.approveLeave(leaveId);
      toast.success('Leave approved');
      if (selectedEmployee) openEmployeeDetail(selectedEmployee);
      fetchLeaves();
    } catch (error) { toast.error('Failed to approve'); }
  };

  const handleCreateLeave = async () => {
    if (!leaveForm.start_date || !leaveForm.end_date || !leaveForm.leave_type) return;
    if (!selectedEmployee) return;
    setSubmitting(true);
    try {
      await dataService.createLeaveRequest({
        leave_type: leaveForm.leave_type,
        start_date: leaveForm.start_date,
        end_date: leaveForm.end_date,
        reason: leaveForm.reason,
        user_id: selectedEmployee.id,
      });
      toast.success('Leave request created');
      setShowLeaveForm(false);
      setLeaveForm({ leave_type: 'annual', start_date: '', end_date: '', reason: '' });
      openEmployeeDetail(selectedEmployee);
      fetchLeaves();
    } catch (error) { toast.error('Failed to create leave'); }
    setSubmitting(false);
  };

  const openContractForm = (c: any) => {
    setEditingContract(true);
    setContractForm({
      contract_type: c?.contract_type || 'permanent',
      employment_type: c?.employment_type || 'full_time',
      start_date: c?.start_date || '',
      end_date: c?.end_date || '',
      salary: c?.salary ?? '',
      probation_months: c?.probation_months ?? 3,
      notice_period_months: c?.notice_period_months ?? 1,
      working_hours: c?.working_hours || '',
      leave_entitlement: c?.leave_entitlement || '',
      duties: c?.duties || '',
      benefits: c?.benefits || '',
      terms: c?.terms || '',
      signed_date: c?.signed_date || '',
      is_active: c?.is_active ?? true,
    });
  };

  const saveContract = async () => {
    if (!selectedEmployee) return;
    try {
      const body = {
        ...contractForm,
        salary: contractForm.salary ? Number(contractForm.salary) : null,
        probation_months: Number(contractForm.probation_months) || 0,
        notice_period_months: Number(contractForm.notice_period_months) || 0,
      };
      if (contract) {
        await dataService.updateEmployeeContract(selectedEmployee.id, body);
      } else {
        await dataService.createEmployeeContract(selectedEmployee.id, body);
      }
      toast.success('Contract saved');
      setEditingContract(false);
      openEmployeeDetail(selectedEmployee);
    } catch (error) { toast.error('Failed to save contract'); }
  };

  const ed = employeeDetail;
  const leaves: any[] = ed?.leave_requests || [];
  const contract = ed?.contract;
  const evaluations: any[] = ed?.evaluations || [];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Employee Management</h1>
          <p className="page-subtitle">Manage staff, contracts, attendance, and leave</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {isPasswordAdmin && (
            <button onClick={() => { setShowPwRequests(!showPwRequests); if (!showPwRequests) fetchPasswordRequests(); }} className="btn-secondary">
              <KeyRound size={16} className="mr-1" /> Password Requests
            </button>
          )}
          <button onClick={() => { fetchAll(); fetchLeaves(); }} className="btn-secondary">
            <RefreshCw size={16} className="mr-1" /> Refresh
          </button>
          <button onClick={() => { setShowAddModal(true); fetchDepartmentsAndPositions(); }} className="btn-primary">
            <Plus size={18} className="mr-1" /> Add Employee
          </button>
        </div>
      </div>

      {showPwRequests && (
        <div className="mb-6 rounded-xl border border-surface-200 p-4 dark:border-surface-700">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-surface-900 dark:text-surface-50">Password Reset Requests</h3>
            <button onClick={fetchPasswordRequests} className="btn-secondary min-h-11 text-xs px-3">
              <RefreshCw size={12} className="mr-1" /> Refresh
            </button>
          </div>
          {requestsLoading ? (
            <p className="text-sm text-surface-400 text-center py-4">Loading...</p>
          ) : pwRequests.length === 0 ? (
            <p className="text-sm text-surface-400 text-center py-4">No password reset requests</p>
          ) : (
            <div className="space-y-2">
              {pwRequests.map((r: any) => {
                const pending = r.status === 'pending';
                const emp = r.user;
                return (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-200 p-3 dark:border-surface-700">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-surface-900 dark:text-surface-50">
                        {emp ? `${emp.first_name} ${emp.last_name}` : r.email}
                        {emp?.employee_id && <span className="ml-2 text-xs text-surface-400 font-mono">{emp.employee_id}</span>}
                      </p>
                      <p className="text-xs text-surface-400">{emp?.email || r.email} Â· {emp?.role ? roleLabels[emp.role] || emp.role : ''}</p>
                      <p className="text-xs text-surface-400 mt-0.5">Requested {formatDateTime(r.created_at)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {pending ? (
                        <span className="badge-warning">Pending</span>
                      ) : (
                        <span className={r.status === 'completed' ? 'badge-success' : 'badge-info'}>{getStatusLabel(r.status)}</span>
                      )}
                      {pending && (
                        <button onClick={() => openResetPassword({ id: r.user_id, first_name: emp?.first_name || '', last_name: emp?.last_name || '' })} className="btn-primary min-h-11 text-xs px-3">
                          <KeyRound size={12} className="mr-1" /> Reset
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="stat-card">
          <div className="stat-icon shrink-0 bg-blue-100 text-blue-600"><Users size={22} /></div>
          <div className="min-w-0 overflow-hidden"><p className="stat-value">{employees.length}</p><p className="stat-label">Total Employees</p></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon shrink-0 bg-orange-100 text-orange-600"><CalendarDays size={22} /></div>
          <div className="min-w-0 overflow-hidden"><p className="stat-value">{onLeaveNow}</p><p className="stat-label">On Leave Now</p></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon shrink-0 bg-purple-100 text-purple-600"><Award size={22} /></div>
          <div className="min-w-0 overflow-hidden"><p className="stat-value">{departmentsList.length}</p><p className="stat-label">Departments</p></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon shrink-0 bg-accent-100 text-accent-600"><CheckCircle2 size={22} /></div>
          <div className="min-w-0 overflow-hidden"><p className="stat-value">{attendanceRate}%</p><p className="stat-label">Attendance Rate</p></div>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
        <div className="relative flex-1 max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
          <input className="input pl-9" placeholder="Search employees..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto min-w-0 sm:min-w-[160px]" value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)}>
          <option value="">All Departments</option>
          {departmentsList.map((d: any) => <option key={d.id} value={d.name}>{d.name}</option>)}
        </select>
        <select className="input w-auto min-w-0 sm:min-w-[140px]" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          {roles.map(r => <option key={r} value={r}>{roleLabels[r] || r}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <p className="col-span-full text-center py-12"><RefreshCw size={20} className="mx-auto animate-spin text-surface-400" /></p>
        ) : employees.length === 0 ? (
          <p className="col-span-full text-center py-12 text-surface-400">No employees found</p>
        ) : (
          employees.map((emp) => {
            const c = (emp as any).contract;
            return (
              <div key={emp.id} onClick={() => openEmployeeDetail(emp)}
                className="card flex items-center gap-4 cursor-pointer transition-all hover:shadow-md">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm font-bold text-primary-700 dark:bg-primary-900/30 dark:text-primary-400">
                  {getUserInitials(emp.first_name, emp.last_name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-surface-900 dark:text-surface-50 truncate">
                    {emp.first_name} {emp.last_name}
                  </p>
                  <p className="text-xs text-surface-500 truncate">{emp.position || roleLabels[emp.role] || emp.role}</p>
                  <p className="text-xs text-surface-400 truncate">{emp.department || '-'}{c?.salary ? ` Â· ${formatCurrency(c.salary)}` : ''}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={emp.is_active ? 'badge-success' : 'badge-danger'}>
                    {emp.is_active ? 'Active' : 'Inactive'}
                  </span>
                  {c?.is_active && <span className="badge-info text-[10px]">Contracted</span>}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Side Panel */}
      {selectedEmployee && employeeDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="w-full max-w-xl bg-white shadow-xl overflow-y-auto dark:bg-surface-800">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100 text-sm font-bold text-primary-700 dark:bg-primary-900/30 dark:text-primary-400">
                  {getUserInitials(ed.first_name, ed.last_name)}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-50">{ed.first_name} {ed.last_name}</h2>
                  <p className="text-xs text-surface-500">{ed.employee_id || ed.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => handleDeleteEmployee(ed.id)} className="icon-btn text-red-400 hover:text-red-600"><Trash2 size={16} /></button>
                <button onClick={closeDetail} className="icon-btn"><X size={20} /></button>
              </div>
            </div>

            <div className="flex overflow-x-auto whitespace-nowrap border-b border-surface-200 dark:border-surface-700">
              {(['overview', 'contract', 'attendance', 'leave'] as const).map((t) => (
                <button key={t} onClick={() => { setDetailTab(t); setEditing(false); setEditingContract(false); }}
                  className={`shrink-0 px-4 py-3 text-sm font-medium capitalize transition-colors border-b-2 ${
                    detailTab === t ? 'border-primary-600 text-primary-600' : 'border-transparent text-surface-500 hover:text-surface-700'
                  }`}>
                  {t === 'overview' && <><UserCircle size={14} className="inline mr-1" />Overview</>}
                  {t === 'contract' && <><Briefcase size={14} className="inline mr-1" />Contract</>}
                  {t === 'attendance' && <><Clock size={14} className="inline mr-1" />Attendance</>}
                  {t === 'leave' && <><CalendarDays size={14} className="inline mr-1" />Leave</>}
                </button>
              ))}
            </div>

            <div className="p-5">
              {/* Overview Tab */}
              {detailTab === 'overview' && (
                <div className="space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className={ed.is_active ? 'badge-success' : 'badge-danger'}>
                      {ed.is_active ? 'Active' : 'Inactive'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {isPasswordAdmin && (
                        <button onClick={() => openResetPassword(ed)} className="btn-secondary text-xs py-1.5 px-3">
                          <KeyRound size={14} className="mr-1" /> Reset Password
                        </button>
                      )}
                      <button onClick={() => setEditing(!editing)} className="btn-secondary text-xs py-1.5 px-3">
                        <Edit2 size={14} className="mr-1" /> {editing ? 'Cancel' : 'Edit'}
                      </button>
                    </div>
                  </div>

                  {editing ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="label">First Name</label><input className="input" value={editForm.first_name} onChange={e => setEditForm({...editForm, first_name: e.target.value})} /></div>
                        <div><label className="label">Last Name</label><input className="input" value={editForm.last_name} onChange={e => setEditForm({...editForm, last_name: e.target.value})} /></div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="label">Email</label><input className="input" value={editForm.email} onChange={e => setEditForm({...editForm, email: e.target.value})} /></div>
                        <div><label className="label">Phone</label><input className="input" value={editForm.phone} onChange={e => setEditForm({...editForm, phone: e.target.value})} /></div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="label">Role</label>
                          <select className="input" value={editForm.role} onChange={e => setEditForm({...editForm, role: e.target.value})}>
                            {Object.entries(roleLabels).filter(([k]) => k !== 'customer').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                        </div>
                        <div><label className="label">Department</label>
                          <select className="input" value={editForm.department} onChange={e => setEditForm({...editForm, department: e.target.value})}>
                            <option value="">Select department</option>
                            {departmentsList.map((d: any) => <option key={d.id} value={d.name}>{d.name}</option>)}
                          </select>
                        </div>
                      </div>
                      <div><label className="label">Position</label>
                        <select className="input" value={editForm.position} onChange={e => setEditForm({...editForm, position: e.target.value})}>
                          <option value="">Select position</option>
                          {positionsList
                            .filter((p: any) => !editForm.department || p.department_id === departmentsList.find((d: any) => d.name === editForm.department)?.id)
                            .map((p: any) => <option key={p.id} value={p.name}>{p.name}</option>)}
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="checkbox" id="is_active" checked={editForm.is_active} onChange={e => setEditForm({...editForm, is_active: e.target.checked})} className="rounded border-surface-300" />
                        <label htmlFor="is_active" className="text-sm text-surface-700 dark:text-surface-300">Active</label>
                      </div>
                      <div className="flex justify-end">
                        <button onClick={saveEdit} className="btn-primary"><Check size={14} className="mr-1" />Save Changes</button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div><p className="text-xs text-surface-500">Employee ID</p><p className="text-sm font-medium">{ed.employee_id || '-'}</p></div>
                        <div><p className="text-xs text-surface-500">Role</p><p className="text-sm font-medium">{roleLabels[ed.role] || ed.role}</p></div>
                        <div><p className="text-xs text-surface-500">Department</p><p className="text-sm font-medium">{ed.department || '-'}</p></div>
                        <div><p className="text-xs text-surface-500">Position</p><p className="text-sm font-medium">{ed.position || '-'}</p></div>
                        <div><p className="text-xs text-surface-500">Email</p><p className="text-sm font-medium">{ed.email}</p></div>
                        <div><p className="text-xs text-surface-500">Phone</p><p className="text-sm font-medium">{ed.phone || '-'}</p></div>
                        <div><p className="text-xs text-surface-500">Language</p><p className="text-sm font-medium capitalize">{ed.language || 'en'}</p></div>
                        <div><p className="text-xs text-surface-500">Joined</p><p className="text-sm font-medium">{ed.created_at ? formatDate(ed.created_at) : '-'}</p></div>
                      </div>
                    </div>
                  )}

                  {evaluations.length > 0 && !editing && (
                    <div>
                      <p className="text-sm font-medium text-surface-700 dark:text-surface-300 mb-2">Performance Evaluations</p>
                      <div className="space-y-2">
                        {evaluations.map((ev: any) => (
                          <div key={ev.id} className="rounded-lg border border-surface-200 p-3 dark:border-surface-700">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <span className="text-sm font-medium">{ev.review_period || 'Review'}</span>
                              <span className="text-sm font-bold text-primary-600">{ev.rating}/5</span>
                            </div>
                            {ev.comments && <p className="text-xs text-surface-500 mt-1">{ev.comments}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Contract Tab */}
              {detailTab === 'contract' && (
                <div className="space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-medium text-surface-700 dark:text-surface-300">
                      {contract ? 'Employment Contract' : 'No Contract Yet'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {contract && (
                        <button onClick={() => dataService.downloadEmployeeContractPdf(ed.id).catch(() => toast.error('Failed to download contract'))} className="btn-secondary text-xs py-1.5 px-3">
                          <Download size={14} className="mr-1" /> PDF
                        </button>
                      )}
                      <button onClick={() => { setEditingContract(!editingContract); if (!editingContract) openContractForm(contract); }} className="btn-primary text-xs py-1.5 px-3">
                        <Edit2 size={14} className="mr-1" /> {contract ? 'Edit' : 'Create'}
                      </button>
                    </div>
                  </div>

                  {editingContract ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="label">Contract Type</label>
                          <select className="input" value={contractForm.contract_type} onChange={e => setContractForm({...contractForm, contract_type: e.target.value})}>
                            {contractTypes.map(t => <option key={t} value={t}>{getStatusLabel(t)}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="label">Employment Type</label>
                          <select className="input" value={contractForm.employment_type} onChange={e => setContractForm({...contractForm, employment_type: e.target.value})}>
                            {employmentTypes.map(t => <option key={t} value={t}>{getStatusLabel(t)}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="label">Start Date *</label>
                          <input type="date" className="input" value={contractForm.start_date} onChange={e => setContractForm({...contractForm, start_date: e.target.value})} required />
                        </div>
                        <div>
                          <label className="label">End Date {contractForm.contract_type === 'permanent' ? '(optional)' : ''}</label>
                          <input type="date" className="input" value={contractForm.end_date} onChange={e => setContractForm({...contractForm, end_date: e.target.value})} />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="label">Salary (TSh)</label>
                          <input type="number" className="input" value={contractForm.salary} onChange={e => setContractForm({...contractForm, salary: e.target.value})} />
                        </div>
                        <div>
                          <label className="label">Probation (months)</label>
                          <input type="number" className="input" value={contractForm.probation_months} onChange={e => setContractForm({...contractForm, probation_months: Number(e.target.value)})} />
                        </div>
                        <div>
                          <label className="label">Notice (months)</label>
                          <input type="number" className="input" value={contractForm.notice_period_months} onChange={e => setContractForm({...contractForm, notice_period_months: Number(e.target.value)})} />
                        </div>
                      </div>
                      <div>
                        <label className="label">Working Hours</label>
                        <input className="input" value={contractForm.working_hours} onChange={e => setContractForm({...contractForm, working_hours: e.target.value})} placeholder="e.g. Mondayâ€“Friday, 8:00 AM â€“ 5:00 PM" />
                      </div>
                      <div>
                        <label className="label">Leave Entitlement</label>
                        <input className="input" value={contractForm.leave_entitlement} onChange={e => setContractForm({...contractForm, leave_entitlement: e.target.value})} placeholder="e.g. 28 working days per year" />
                      </div>
                      <div>
                        <label className="label">Duties & Responsibilities</label>
                        <textarea className="input" rows={3} value={contractForm.duties} onChange={e => setContractForm({...contractForm, duties: e.target.value})} />
                      </div>
                      <div>
                        <label className="label">Benefits & Allowances</label>
                        <textarea className="input" rows={2} value={contractForm.benefits} onChange={e => setContractForm({...contractForm, benefits: e.target.value})} />
                      </div>
                      <div>
                        <label className="label">Additional Terms & Conditions</label>
                        <textarea className="input" rows={3} value={contractForm.terms} onChange={e => setContractForm({...contractForm, terms: e.target.value})} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="label">Signed Date</label>
                          <input type="date" className="input" value={contractForm.signed_date} onChange={e => setContractForm({...contractForm, signed_date: e.target.value})} />
                        </div>
                        <div className="flex items-end">
                          <label className="flex items-center gap-2 text-sm text-surface-700 dark:text-surface-300">
                            <input type="checkbox" className="rounded border-surface-300" checked={contractForm.is_active} onChange={e => setContractForm({...contractForm, is_active: e.target.checked})} />
                            Active Contract
                          </label>
                        </div>
                      </div>
                      <div className="flex justify-end gap-3 pt-2">
                        <button onClick={() => setEditingContract(false)} className="btn-secondary">Cancel</button>
                        <button onClick={saveContract} disabled={!contractForm.start_date} className="btn-primary">
                          <Save size={14} className="mr-1" /> {contract ? 'Update Contract' : 'Create Contract'}
                        </button>
                      </div>
                    </div>
                  ) : contract ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div><p className="text-xs text-surface-500">Contract No</p><p className="text-sm font-mono">{contract.contract_number || '-'}</p></div>
                      <div><p className="text-xs text-surface-500">Status</p><span className={contract.is_active ? 'badge-success' : 'badge-danger'}>{contract.is_active ? 'Active' : 'Inactive'}</span></div>
                      <div><p className="text-xs text-surface-500">Contract Type</p><p className="text-sm font-medium capitalize">{getStatusLabel(contract.contract_type)}</p></div>
                      <div><p className="text-xs text-surface-500">Employment Type</p><p className="text-sm font-medium capitalize">{getStatusLabel(contract.employment_type)}</p></div>
                      <div><p className="text-xs text-surface-500">Salary</p><p className="text-sm font-bold text-accent-600">{contract.salary ? formatCurrency(contract.salary) : '-'}</p></div>
                      <div><p className="text-xs text-surface-500">Probation</p><p className="text-sm font-medium">{contract.probation_months ? `${contract.probation_months} months` : 'None'}</p></div>
                      <div><p className="text-xs text-surface-500">Start Date</p><p className="text-sm font-medium">{contract.start_date ? formatDate(contract.start_date) : '-'}</p></div>
                      <div><p className="text-xs text-surface-500">End Date</p><p className="text-sm font-medium">{contract.end_date ? formatDate(contract.end_date) : 'Indefinite'}</p></div>
                      {contract.notice_period_months > 0 && <div><p className="text-xs text-surface-500">Notice Period</p><p className="text-sm font-medium">{contract.notice_period_months} months</p></div>}
                      {contract.signed_date && <div><p className="text-xs text-surface-500">Signed Date</p><p className="text-sm font-medium">{formatDate(contract.signed_date)}</p></div>}
                      {contract.working_hours && <div className="col-span-2"><p className="text-xs text-surface-500">Working Hours</p><p className="text-sm">{contract.working_hours}</p></div>}
                      {contract.leave_entitlement && <div className="col-span-2"><p className="text-xs text-surface-500">Leave Entitlement</p><p className="text-sm">{contract.leave_entitlement}</p></div>}
                      {contract.duties && <div className="col-span-2"><p className="text-xs text-surface-500">Duties & Responsibilities</p><p className="text-sm">{contract.duties}</p></div>}
                      {contract.benefits && <div className="col-span-2"><p className="text-xs text-surface-500">Benefits & Allowances</p><p className="text-sm">{contract.benefits}</p></div>}
                      {contract.terms && <div className="col-span-2"><p className="text-xs text-surface-500">Additional Terms</p><p className="text-sm">{contract.terms}</p></div>}
                      {contract.created_at && <div><p className="text-xs text-surface-500">Created</p><p className="text-sm font-medium">{formatDate(contract.created_at)}</p></div>}
                    </div>
                  ) : (
                    <p className="text-center text-surface-400 py-8">No contract information available. Click <span className="font-medium">Create</span> to add an employment contract.</p>
                  )}
                </div>
              )}

              {/* Attendance Tab */}
              {detailTab === 'attendance' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input type="month" className="input w-full sm:w-auto" value={attendanceMonth} onChange={e => setAttendanceMonth(e.target.value)} />
                    <span className="text-xs text-surface-500">{attendanceRecords.length} records</span>
                  </div>
                  {attendanceLoading ? (
                    <p className="text-center py-8 text-surface-400"><RefreshCw size={16} className="inline animate-spin mr-2" />Loading...</p>
                  ) : attendanceRecords.length === 0 ? (
                    <p className="text-center py-8 text-surface-400">No attendance records for this month</p>
                  ) : (
                    <div className="table-container">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Check In</th>
                            <th>Check Out</th>
                            <th>Status</th>
                            <th>Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {attendanceRecords.map((a: any) => (
                            <tr key={a.id}>
                              <td className="text-xs font-medium">{formatDate(a.date)}</td>
                              <td className="text-xs">{a.check_in ? formatDateTime(a.check_in) : '-'}</td>
                              <td className="text-xs">{a.check_out ? formatDateTime(a.check_out) : '-'}</td>
                              <td><span className={attendanceStatusColors[a.status]}>{getStatusLabel(a.status)}</span></td>
                              <td className="text-xs text-surface-400">{a.notes || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Leave Tab */}
              {detailTab === 'leave' && (
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-medium text-surface-700 dark:text-surface-300">Leave Requests</p>
                    <button onClick={() => setShowLeaveForm(!showLeaveForm)} className="btn-primary text-xs py-1.5 px-3">
                      <Plus size={14} className="mr-1" /> {showLeaveForm ? 'Cancel' : 'New Leave'}
                    </button>
                  </div>

                  {showLeaveForm && (
                    <div className="rounded-lg border border-surface-200 p-4 space-y-3 dark:border-surface-700">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="label">Leave Type</label>
                          <select className="input" value={leaveForm.leave_type} onChange={e => setLeaveForm({...leaveForm, leave_type: e.target.value})}>
                            <option value="annual">Annual</option>
                            <option value="sick">Sick</option>
                            <option value="personal">Personal</option>
                            <option value="maternity">Maternity</option>
                            <option value="paternity">Paternity</option>
                            <option value="unpaid">Unpaid</option>
                          </select>
                        </div>
                        <div>
                          <label className="label">Start Date</label>
                          <input type="date" className="input" value={leaveForm.start_date} onChange={e => setLeaveForm({...leaveForm, start_date: e.target.value})} />
                        </div>
                        <div>
                          <label className="label">End Date</label>
                          <input type="date" className="input" value={leaveForm.end_date} onChange={e => setLeaveForm({...leaveForm, end_date: e.target.value})} />
                        </div>
                      </div>
                      <div>
                        <label className="label">Reason</label>
                        <textarea className="input" rows={2} value={leaveForm.reason} onChange={e => setLeaveForm({...leaveForm, reason: e.target.value})} />
                      </div>
                      <div className="flex justify-end">
                        <button onClick={handleCreateLeave} disabled={submitting || !leaveForm.start_date || !leaveForm.end_date} className="btn-primary">
                          <Send size={14} className="mr-1" /> {submitting ? 'Submitting...' : 'Submit Request'}
                        </button>
                      </div>
                    </div>
                  )}

                  {leaves.length === 0 ? (
                    <p className="text-center py-8 text-surface-400">No leave requests</p>
                  ) : (
                    <div className="space-y-2">
                      {leaves.map((l: any) => (
                        <div key={l.id} className="rounded-lg border border-surface-200 p-3 dark:border-surface-700">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium capitalize">{l.leave_type} Leave</span>
                                <span className={leaveStatusColors[l.status]}>{getStatusLabel(l.status)}</span>
                              </div>
                              <p className="text-xs text-surface-500 mt-0.5">
                                {formatDate(l.start_date)} â†’ {formatDate(l.end_date)}
                              </p>
                              {l.reason && <p className="text-xs text-surface-500 mt-1">{l.reason}</p>}
                              {l.approver && <p className="text-xs text-surface-400 mt-1">Approved by: {l.approver.first_name} {l.approver.last_name}</p>}
                            </div>
                            {l.status === 'pending' && (
                              <button onClick={() => handleApproveLeave(l.id)} className="btn-primary text-xs py-1 px-2">
                                <Check size={12} className="mr-1" />Approve
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:bg-surface-800 max-h-[90vh] overflow-y-auto">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-50">Add Employee</h2>
              <button onClick={() => setShowAddModal(false)} className="rounded-lg p-2 text-surface-400 hover:bg-surface-100"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddEmployee} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">First Name *</label>
                  <input className="input" value={addForm.first_name} onChange={e => setAddForm({...addForm, first_name: e.target.value})} required />
                </div>
                <div>
                  <label className="label">Last Name *</label>
                  <input className="input" value={addForm.last_name} onChange={e => setAddForm({...addForm, last_name: e.target.value})} required />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Email *</label>
                  <input type="email" className="input" value={addForm.email} onChange={e => setAddForm({...addForm, email: e.target.value})} required />
                </div>
                <div>
                  <label className="label">Phone</label>
                  <input className="input" value={addForm.phone} onChange={e => setAddForm({...addForm, phone: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Employee ID</label>
                  <input className="input" value={addForm.employee_id} onChange={e => setAddForm({...addForm, employee_id: e.target.value})} />
                </div>
                <div>
                  <label className="label">Password *</label>
                  <div className="flex flex-wrap gap-2">
                    <input type="text" className="input flex-1 font-mono text-xs" value={addForm.password} onChange={e => setAddForm({...addForm, password: e.target.value})} required />
                    <button type="button" onClick={() => setAddForm({...addForm, password: generatePassword()})} className="btn-secondary text-xs shrink-0 px-2" title="Generate new password">
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Role</label>
                  <select className="input" value={addForm.role} onChange={e => setAddForm({...addForm, role: e.target.value})}>
                    {Object.entries(roleLabels).filter(([k]) => k !== 'customer').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Department</label>
                  <select className="input" value={addForm.department} onChange={e => { setAddForm({...addForm, department: e.target.value, position: '' }); }}>
                    <option value="">Select department</option>
                    {departmentsList.map((d: any) => <option key={d.id} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Position</label>
                <select className="input" value={addForm.position} onChange={e => setAddForm({...addForm, position: e.target.value})}>
                  <option value="">Select position</option>
                  {positionsList
                    .filter((p: any) => !addForm.department || p.department_id === departmentsList.find((d: any) => d.name === addForm.department)?.id)
                    .map((p: any) => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Add Employee</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {showResetModal && resetTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-surface-800">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-50">Reset Password</h2>
              <button onClick={() => setShowResetModal(false)} className="rounded-lg p-2 text-surface-400 hover:bg-surface-100"><X size={20} /></button>
            </div>
            <p className="text-sm text-surface-500 mb-4">
              Set a new password for <strong className="text-surface-900 dark:text-surface-50">{resetTarget.name}</strong>. Give them this password directly (by phone or in person).
            </p>
            <div>
              <label className="label">New Password *</label>
              <div className="relative">
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  className="input w-full pr-11"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Enter new password (min 6 chars)"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword(!showResetPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-surface-400 hover:bg-surface-100 hover:text-surface-700"
                >
                  {showResetPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <label className="mt-3 flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isTemporary}
                onChange={(e) => setIsTemporary(e.target.checked)}
                className="mt-0.5 rounded border-surface-300"
              />
              <span className="text-sm text-surface-600 dark:text-surface-300">
                Temporary password â€” user must set their own new password on next login.
              </span>
            </label>
            {!isTemporary && (
              <p className="mt-2 text-xs text-surface-400">
                Choosing a permanent password lets the user keep this password without being forced to change it.
              </p>
            )}
            <div className="flex justify-end gap-3 pt-5">
              <button onClick={() => setShowResetModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleResetPassword} className="btn-primary">
                <KeyRound size={14} className="mr-1" /> Reset Password
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
