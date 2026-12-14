import { Router, Response } from 'express';
import { supabase } from '../config/supabase';
import { authenticate, checkPermission, AuthRequest } from '../middleware/auth';
import path from 'path';

const router = Router();

router.use(authenticate);

type PayrollRow = {
  id: string;
  company_id?: string | null;
  user_id: string;
  period_month: number;
  period_year: number;
  basic_salary: number | string | null;
  allowances: number | string | null;
  deductions: number | string | null;
  tax: number | string | null;
  gross_salary?: number | string | null;
  net_salary: number | string | null;
  status: string;
  payment_date?: string | null;
  notes?: string | null;
  working_days?: number | string | null;
  present_days?: number | string | null;
  absent_days?: number | string | null;
  leave_days?: number | string | null;
  payslip_number?: string | null;
  created_by?: string | null;
  approved_by?: string | null;
  paid_by?: string | null;
  created_at: string;
  updated_at?: string | null;
  employee?: Record<string, unknown>;
};

async function resolveCompanyId(userId: string, currentCompanyId?: string): Promise<string | null> {
  if (currentCompanyId) return currentCompanyId;
  const { data: company } = await supabase.from('companies').select('id').limit(1).single();
  if (company?.id) {
    await supabase.from('users').update({ company_id: company.id }).eq('id', userId);
    return company.id;
  }
  return null;
}

function isSelfServiceRole(role: string): boolean {
  return role === 'engineer' || role === 'marketing_officer';
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getPeriod(req: AuthRequest): { month: number; year: number } {
  const now = new Date();
  const rawMonth = req.query.period_month ?? req.body?.period_month;
  const rawYear = req.query.period_year ?? req.body?.period_year;
  const month = Number(rawMonth);
  const year = Number(rawYear);
  return {
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : now.getMonth() + 1,
    year: Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : now.getFullYear(),
  };
}

function monthStart(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toISOString().split('T')[0];
}

function monthEnd(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 1)).toISOString().split('T')[0];
}

function workingDaysInMonth(year: number, month: number): number {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let count = 0;
  for (let day = 1; day <= days; day++) {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count++;
  }
  return count;
}

function overlapLeaveDays(startDate: string, endDate: string, from: string, until: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const periodStart = new Date(`${from}T00:00:00Z`);
  const periodEnd = new Date(`${until}T23:59:59Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return 0;

  let count = 0;
  const cursor = start < periodStart ? periodStart : start;
  const limit = end > periodEnd ? periodEnd : end;
  while (cursor <= limit) {
    const weekday = cursor.getUTCDay();
    if (weekday !== 0 && weekday !== 6) count++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

async function findPayroll(req: AuthRequest, id: string): Promise<PayrollRow | null> {
  const companyId = await resolveCompanyId(req.user!.id, req.user?.company_id);
  let query = supabase.from('payroll').select('*').eq('id', id);
  if (companyId) query = query.eq('company_id', companyId);
  if (isSelfServiceRole(req.user!.role)) query = query.eq('user_id', req.user!.id);
  const { data, error } = await query.single();
  if (error) return null;
  return data as PayrollRow;
}

async function attachPeople(rows: PayrollRow[]): Promise<PayrollRow[]> {
  if (!rows.length) return rows;
  const ids = Array.from(new Set(rows.flatMap((row) => [
    row.user_id,
    row.created_by,
    row.approved_by,
    row.paid_by,
  ].filter(Boolean) as string[])));

  const { data: users } = await supabase
    .from('users')
    .select('id, employee_id, first_name, last_name, email, department, position, avatar_url, role')
    .in('id', ids);

  const byId = new Map((users || []).map((user: any) => [user.id, user]));
  return rows.map((row) => ({
    ...row,
    employee: byId.get(row.user_id) || null,
    creator: byId.get(row.created_by || '') || null,
    approver: byId.get(row.approved_by || '') || null,
    payer: byId.get(row.paid_by || '') || null,
  }));
}

async function loadCompanySettings(companyId: string | null): Promise<Record<string, any>> {
  if (!companyId) return {};
  const { data } = await supabase
    .from('company_settings')
    .select('settings')
    .eq('company_id', companyId)
    .single();
  return (data?.settings as Record<string, any>) || {};
}

function formatMoney(amount: number, currencySymbol = 'TSh '): string {
  return `${currencySymbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatPeriod(month: number, year: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

router.get('/employees', checkPermission('payroll', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const { month, year } = getPeriod(req);
    const allowances = Math.max(0, toNumber(req.query.allowances));
    const deductions = Math.max(0, toNumber(req.query.deductions));
    const taxRate = Math.min(100, Math.max(0, toNumber(req.query.tax_rate)));
    const from = monthStart(year, month);
    const until = monthEnd(year, month);
    const workingDays = workingDaysInMonth(year, month);
    const companyId = await resolveCompanyId(req.user!.id, req.user?.company_id);

    let usersQuery = supabase
      .from('users')
      .select('id, employee_id, first_name, last_name, email, department, position, company_id')
      .eq('is_active', true)
      .neq('role', 'customer');
    if (companyId) usersQuery = usersQuery.or(`company_id.eq.${companyId},company_id.is.null`);
    if (isSelfServiceRole(req.user!.role)) usersQuery = usersQuery.eq('id', req.user!.id);
    const { data: employees, error: usersError } = await usersQuery.order('first_name', { ascending: true });
    if (usersError) throw usersError;

    const employeeRows = (employees || []) as any[];
    const ids = employeeRows.map((employee) => employee.id);
    const { data: contracts } = ids.length
      ? await supabase
        .from('employee_contracts')
        .select('user_id, salary, is_active, start_date')
        .in('user_id', ids)
      : { data: [] };
    const { data: attendance } = ids.length
      ? await supabase
        .from('attendance')
        .select('user_id, date, status')
        .gte('date', from)
        .lt('date', until)
        .in('user_id', ids)
      : { data: [] };
    const { data: leaves } = ids.length
      ? await supabase
        .from('leave_requests')
        .select('user_id, start_date, end_date, status')
        .eq('status', 'approved')
        .in('user_id', ids)
      : { data: [] };
    const { data: existing } = ids.length
      ? await supabase
        .from('payroll')
        .select('user_id')
        .eq('period_month', month)
        .eq('period_year', year)
        .in('user_id', ids)
      : { data: [] };

    const contractsByUser = new Map<string, any>();
    (contracts || []).forEach((contract: any) => {
      if (!contract.is_active) return;
      const current = contractsByUser.get(contract.user_id);
      if (!current || String(contract.start_date || '') > String(current.start_date || '')) {
        contractsByUser.set(contract.user_id, contract);
      }
    });

    const attendanceByUser = new Map<string, Map<string, string>>();
    (attendance || []).forEach((record: any) => {
      if (!record.date) return;
      if (!attendanceByUser.has(record.user_id)) attendanceByUser.set(record.user_id, new Map());
      attendanceByUser.get(record.user_id)!.set(String(record.date).slice(0, 10), String(record.status || '').toLowerCase());
    });

    const leaveDaysByUser = new Map<string, number>();
    (leaves || []).forEach((leave: any) => {
      if (!leave.start_date || !leave.end_date) return;
      const days = overlapLeaveDays(leave.start_date, leave.end_date, from, until);
      leaveDaysByUser.set(leave.user_id, (leaveDaysByUser.get(leave.user_id) || 0) + days);
    });

    const existingIds = new Set((existing || []).map((row: any) => row.user_id));
    const rows = employeeRows.map((employee) => {
      const salary = roundMoney(toNumber(contractsByUser.get(employee.id)?.salary));
      const records = attendanceByUser.get(employee.id) || new Map<string, string>();
      let presentDays = 0;
      records.forEach((status) => {
        if (status === 'present' || status === 'late') presentDays += 1;
        else if (status === 'half_day') presentDays += 0.5;
      });
      const absentDays = Array.from(records.values()).filter((status) => status === 'absent').length;
      const leaveDays = leaveDaysByUser.get(employee.id) || 0;
      if (!records.size) presentDays = Math.max(0, workingDays - leaveDays - absentDays);
      const gross = roundMoney(salary + allowances);
      const tax = roundMoney(Math.max(0, gross - deductions) * taxRate / 100);
      const net = roundMoney(Math.max(0, gross - deductions - tax));
      return {
        id: employee.id,
        employee_id: employee.employee_id || null,
        first_name: employee.first_name,
        last_name: employee.last_name,
        email: employee.email,
        department: employee.department || null,
        position: employee.position || null,
        salary,
        has_contract: Boolean(contractsByUser.get(employee.id)),
        payslip_exists: existingIds.has(employee.id),
        working_days: workingDays,
        present_days: presentDays,
        absent_days: absentDays,
        leave_days: leaveDays,
        gross,
        tax,
        net,
      };
    });

    res.json({
      data: rows,
      summary: {
        total_staff: rows.length,
        staff_with_salary: rows.filter((row) => row.salary > 0).length,
        staff_without_salary: rows.filter((row) => row.salary <= 0).length,
        estimated_net: roundMoney(rows.reduce((sum, row) => sum + row.net, 0)),
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payroll employees' });
  }
});

router.post('/salaries', checkPermission('payroll', 'canEdit'), async (req: AuthRequest, res: Response) => {
  try {
    const input = Array.isArray(req.body.salaries) ? req.body.salaries : [req.body];
    const salaries = input
      .map((item: any) => ({ user_id: String(item?.user_id || ''), salary: roundMoney(Math.max(0, toNumber(item?.salary))) }))
      .filter((item: any) => item.user_id);
    if (!salaries.length) {
      res.status(400).json({ error: 'No staff salaries were provided' });
      return;
    }

    const companyId = await resolveCompanyId(req.user!.id, req.user?.company_id);
    const ids = salaries.map((item: any) => item.user_id);
    let usersQuery = supabase.from('users').select('id').in('id', ids);
    if (companyId) usersQuery = usersQuery.eq('company_id', companyId);
    const { data: users } = await usersQuery;
    const allowedIds = new Set((users || []).map((user: any) => user.id));
    const allowedSalaries = salaries.filter((item: any) => allowedIds.has(item.user_id));
    if (!allowedSalaries.length) {
      res.status(404).json({ error: 'No matching employees found' });
      return;
    }

    const { data: existingContracts } = await supabase
      .from('employee_contracts')
      .select('id, user_id, salary, start_date')
      .in('user_id', allowedSalaries.map((item: any) => item.user_id));
    const contractsByUser = new Map<string, any>();
    (existingContracts || []).forEach((contract: any) => {
      const current = contractsByUser.get(contract.user_id);
      if (!current || String(contract.start_date || '') > String(current.start_date || '')) {
        contractsByUser.set(contract.user_id, contract);
      }
    });

    const { month, year } = getPeriod(req);
    for (const item of allowedSalaries) {
      const contract = contractsByUser.get(item.user_id);
      if (contract) {
        const { error } = await supabase
          .from('employee_contracts')
          .update({ salary: item.salary, is_active: true, updated_at: new Date().toISOString() })
          .eq('id', contract.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('employee_contracts').insert({
          user_id: item.user_id,
          contract_number: `ECT-${year}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          contract_type: 'permanent',
          start_date: monthStart(year, month),
          salary: item.salary,
          is_active: true,
        });
        if (error) throw error;
      }
    }

    res.json({ data: { updated: allowedSalaries.length }, message: 'Staff salaries saved' });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Failed to save staff salaries' });
  }
});

router.get('/summary', checkPermission('payroll', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const { month, year } = getPeriod(req);
    const companyId = await resolveCompanyId(req.user!.id, req.user?.company_id);
    let query = supabase
      .from('payroll')
      .select('basic_salary, allowances, deductions, tax, gross_salary, net_salary, status')
      .eq('period_month', month)
      .eq('period_year', year);
    if (companyId) query = query.eq('company_id', companyId);
    if (isSelfServiceRole(req.user!.role)) query = query.eq('user_id', req.user!.id);

    const { data, error } = await query.limit(10000);
    if (error) throw error;

    const rows = (data || []) as PayrollRow[];
    res.json({
      data: {
        total_records: rows.length,
        total_gross: roundMoney(rows.reduce((sum, row) => sum + toNumber(row.gross_salary ?? (toNumber(row.basic_salary) + toNumber(row.allowances))), 0)),
        total_deductions: roundMoney(rows.reduce((sum, row) => sum + toNumber(row.deductions), 0)),
        total_tax: roundMoney(rows.reduce((sum, row) => sum + toNumber(row.tax), 0)),
        total_net: roundMoney(rows.reduce((sum, row) => sum + toNumber(row.net_salary), 0)),
        pending_count: rows.filter((row) => row.status === 'pending').length,
        approved_count: rows.filter((row) => row.status === 'approved').length,
        paid_count: rows.filter((row) => row.status === 'paid').length,
        cancelled_count: rows.filter((row) => row.status === 'cancelled').length,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payroll summary' });
  }
});

router.get('/', checkPermission('payroll', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const rawMonth = String(req.query.period_month || '');
    const rawYear = String(req.query.period_year || '');
    const hasPeriod = rawMonth !== 'all' && rawYear !== 'all';
    const { month, year } = getPeriod(req);
    const { status, search, page = 1, limit = 10 } = req.query;
    const companyId = await resolveCompanyId(req.user!.id, req.user?.company_id);

    let employeeIds: string[] | undefined;
    if (search) {
      const term = String(search).replace(/[%,()]/g, ' ').trim();
      const { data: matchedUsers } = await supabase
        .from('users')
        .select('id')
        .or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,email.ilike.%${term}%,employee_id.ilike.%${term}%`);
      employeeIds = (matchedUsers || []).map((user: any) => user.id);
      if (!employeeIds.length) {
        res.json({ data: [], pagination: { total: 0, page: Number(page), limit: Number(limit), totalPages: 0 } });
        return;
      }
    }

    let query = supabase.from('payroll').select('*', { count: 'exact' });
    if (hasPeriod) {
      query = query.eq('period_month', month).eq('period_year', year);
    }
    if (companyId) query = query.eq('company_id', companyId);
    if (status) query = query.eq('status', String(status));
    if (employeeIds) query = query.in('user_id', employeeIds);
    if (isSelfServiceRole(req.user!.role)) query = query.eq('user_id', req.user!.id);

    const from = (Number(page) - 1) * Number(limit);
    const to = from + Number(limit) - 1;
    const { data, error, count } = await query
      .order('period_year', { ascending: false })
      .order('period_month', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;

    const rows = await attachPeople((data || []) as PayrollRow[]);
    res.json({
      data: rows,
      pagination: {
        total: count || 0,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil((count || 0) / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payroll records' });
  }
});

router.post('/generate', checkPermission('payroll', 'canCreate'), async (req: AuthRequest, res: Response) => {
  try {
    const { month, year } = getPeriod(req);
    const allowances = Math.max(0, toNumber(req.body.allowances));
    const deductions = Math.max(0, toNumber(req.body.deductions));
    const taxRate = Math.min(100, Math.max(0, toNumber(req.body.tax_rate)));
    const notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : '';
    const employeeIds = Array.isArray(req.body.employee_ids) ? req.body.employee_ids.filter(Boolean) : [];
    const companyId = await resolveCompanyId(req.user!.id, req.user?.company_id);
    const from = monthStart(year, month);
    const until = monthEnd(year, month);
    const workingDays = workingDaysInMonth(year, month);

    let usersQuery = supabase
      .from('users')
      .select('id, employee_id, first_name, last_name, department, position, company_id')
      .eq('is_active', true)
      .neq('role', 'customer');
    if (companyId) usersQuery = usersQuery.or(`company_id.eq.${companyId},company_id.is.null`);
    if (employeeIds.length) usersQuery = usersQuery.in('id', employeeIds);
    const { data: employees, error: usersError } = await usersQuery.order('first_name', { ascending: true });
    if (usersError) throw usersError;

    const employeeRows = (employees || []) as any[];
    if (!employeeRows.length) {
      res.status(400).json({ error: 'No active employees are available for payroll generation' });
      return;
    }

    const ids = employeeRows.map((employee) => employee.id);
    const { data: contracts } = await supabase
      .from('employee_contracts')
      .select('user_id, salary, is_active, start_date, end_date')
      .in('user_id', ids);
    const { data: attendance } = await supabase
      .from('attendance')
      .select('user_id, date, status')
      .gte('date', from)
      .lt('date', until)
      .in('user_id', ids);
    const { data: leaves } = await supabase
      .from('leave_requests')
      .select('user_id, start_date, end_date, status')
      .eq('status', 'approved')
      .in('user_id', ids);

    const contractsByUser = new Map<string, any>();
    (contracts || []).forEach((contract: any) => {
      if (!contract.is_active) return;
      const existing = contractsByUser.get(contract.user_id);
      if (!existing || String(contract.start_date || '') > String(existing.start_date || '')) {
        contractsByUser.set(contract.user_id, contract);
      }
    });

    const attendanceByUser = new Map<string, Map<string, string>>();
    (attendance || []).forEach((record: any) => {
      if (!record.date) return;
      if (!attendanceByUser.has(record.user_id)) attendanceByUser.set(record.user_id, new Map());
      attendanceByUser.get(record.user_id)!.set(String(record.date).slice(0, 10), String(record.status || '').toLowerCase());
    });

    const leaveDaysByUser = new Map<string, number>();
    (leaves || []).forEach((leave: any) => {
      if (!leave.start_date || !leave.end_date) return;
      const days = overlapLeaveDays(leave.start_date, leave.end_date, from, until);
      leaveDaysByUser.set(leave.user_id, (leaveDaysByUser.get(leave.user_id) || 0) + days);
    });

    let existingQuery = supabase
      .from('payroll')
      .select('user_id')
      .eq('period_month', month)
      .eq('period_year', year);
    if (companyId) existingQuery = existingQuery.eq('company_id', companyId);
    const { data: existing } = await existingQuery;
    const existingIds = new Set((existing || []).map((row: any) => row.user_id));

    const records: any[] = [];
    employeeRows.forEach((employee) => {
      if (existingIds.has(employee.id)) return;
      const contract = contractsByUser.get(employee.id);
      const basicSalary = roundMoney(toNumber(contract?.salary));
      if (basicSalary <= 0) return;

      const recordsForUser = attendanceByUser.get(employee.id) || new Map<string, string>();
      let presentDays = 0;
      recordsForUser.forEach((status) => {
        if (status === 'present' || status === 'late') presentDays += 1;
        else if (status === 'half_day') presentDays += 0.5;
      });
      const absentDays = Array.from(recordsForUser.values()).filter((status) => status === 'absent').length;
      const leaveDays = leaveDaysByUser.get(employee.id) || 0;
      if (!recordsForUser.size) presentDays = Math.max(0, workingDays - leaveDays - absentDays);

      const gross = roundMoney(basicSalary + allowances);
      const tax = roundMoney(Math.max(0, gross - deductions) * taxRate / 100);
      const net = roundMoney(gross - deductions - tax);
      const code = String(employee.employee_id || employee.id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12).toUpperCase();

      records.push({
        company_id: companyId,
        user_id: employee.id,
        period_month: month,
        period_year: year,
        basic_salary: basicSalary,
        allowances,
        deductions,
        tax,
        gross_salary: gross,
        net_salary: net,
        status: 'pending',
        payslip_number: `PAY-${year}${String(month).padStart(2, '0')}-${code || employee.id.slice(0, 8).toUpperCase()}`,
        working_days: workingDays,
        present_days: presentDays,
        absent_days: absentDays,
        leave_days: leaveDays,
        notes: notes || null,
        created_by: req.user!.id,
      });
    });

    if (!records.length) {
      res.json({ data: [], generated: 0, skipped: employeeRows.length, message: 'Payslips already exist for this period' });
      return;
    }

    const { data, error } = await supabase.from('payroll').insert(records).select('*');
    if (error) throw error;

    const rows = await attachPeople((data || []) as PayrollRow[]);
    res.status(201).json({
      data: rows,
      generated: rows.length,
      skipped: employeeRows.length - rows.length,
    });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Failed to generate payroll' });
  }
});

router.get('/:id/pdf', checkPermission('payroll', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await findPayroll(req, req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }

    const { data: employee } = await supabase
      .from('users')
      .select('employee_id, first_name, last_name, department, position, email, phone')
      .eq('id', record.user_id)
      .single();

    const companyId = record.company_id || await resolveCompanyId(req.user!.id, req.user?.company_id);
    const settings = await loadCompanySettings(companyId);
    let companyName = settings.company_name || 'K-Connect Technologies';
    let companyEmail = settings.company_email || 'info@kconnect.co.tz';
    let companyPhone = settings.company_phone || '';
    let companyAddress = settings.company_address || '';
    let taxId = settings.tax_id || '';
    let logoUrl = settings.logo_url || '';
    let currencySymbol = 'TSh ';
    if (settings.currency === 'USD') currencySymbol = '$ ';
    else if (settings.currency === 'EUR') currencySymbol = '€ ';
    else if (settings.currency === 'GBP') currencySymbol = '£ ';

    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${record.payslip_number || 'payslip'}.pdf"`);
    doc.pipe(res);

    const lm = 45;
    const rm = doc.page.width - 45;
    const pw = rm - lm;
    let y = 0;

    doc.rect(0, 0, doc.page.width, 52).fill('#dc2626');
    doc.fillColor('#fff').fontSize(18).font('Helvetica-Bold').text('PAYSLIP', lm, 14, { width: pw, align: 'center' });

    y = 68;
    if (logoUrl) {
      try {
        const logoPath = logoUrl.startsWith('/uploads') ? path.join(__dirname, '../..', logoUrl) : logoUrl;
        const img = doc.openImage(logoPath);
        const scale = Math.min(58 / img.width, 58 / img.height);
        doc.image(logoPath, lm, y, { width: img.width * scale, height: img.height * scale });
      } catch {
        logoUrl = '';
      }
    }

    const textX = logoUrl ? lm + 70 : lm;
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(15).text(companyName, textX, y, { width: rm - textX });
    doc.font('Helvetica').fontSize(9).fillColor('#4b5563');
    doc.text(companyAddress, textX, y + 22, { width: rm - textX });
    doc.text(`${companyEmail}${companyPhone ? `  |  ${companyPhone}` : ''}`, textX, y + 37, { width: rm - textX });
    if (taxId) doc.text(`TIN: ${taxId}`, textX, y + 52, { width: rm - textX });

    y = 160;
    doc.roundedRect(lm, y, pw, 74, 6).fillAndStroke('#f9fafb', '#e5e7eb');
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(12)
      .text(`${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || 'Employee', lm + 14, y + 12);
    doc.font('Helvetica').fontSize(9).fillColor('#4b5563');
    doc.text(employee?.employee_id || 'N/A', lm + 14, y + 32);
    doc.text(`${employee?.department || 'General'} / ${employee?.position || 'Staff'}`, lm + 14, y + 47);
    doc.text(employee?.email || '', rm - 170, y + 17, { width: 156, align: 'right' });
    doc.text(employee?.phone || '', rm - 170, y + 32, { width: 156, align: 'right' });
    doc.text(`Period: ${formatPeriod(record.period_month, record.period_year)}`, rm - 170, y + 51, { width: 156, align: 'right' });

    y = 252;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827').text('PAYSLIP DETAILS', lm, y);
    y += 20;
    doc.font('Helvetica').fontSize(9);
    const details: Array<[string, string]> = [
      ['Payslip number', record.payslip_number || '-'],
      ['Working days', String(toNumber(record.working_days))],
      ['Present days', String(toNumber(record.present_days))],
      ['Absent days', String(toNumber(record.absent_days))],
      ['Approved leave days', String(toNumber(record.leave_days))],
      ['Status', String(record.status || '').toUpperCase()],
      ['Payment date', record.payment_date ? new Date(record.payment_date).toLocaleDateString('en-GB') : '-'],
    ];
    details.forEach(([label, value]) => {
      doc.fillColor('#6b7280').text(label, lm, y, { width: 180 });
      doc.fillColor('#111827').text(value, lm + 190, y, { width: pw - 190 });
      y += 16;
    });

    y += 12;
    const tableWidth = pw;
    const col1 = tableWidth * 0.62;
    const col2 = tableWidth * 0.38;
    doc.rect(lm, y, tableWidth, 26).fill('#dc2626');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text('EARNINGS', lm + 10, y + 8);
    doc.text('AMOUNT', lm + col1 + 10, y + 8, { width: col2 - 20, align: 'right' });
    y += 26;

    const basic = roundMoney(toNumber(record.basic_salary));
    const allowances = roundMoney(toNumber(record.allowances));
    const deductions = roundMoney(toNumber(record.deductions));
    const tax = roundMoney(toNumber(record.tax));
    const gross = roundMoney(toNumber(record.gross_salary ?? basic + allowances));
    const net = roundMoney(toNumber(record.net_salary));
    const earnings: Array<[string, number]> = [
      ['Basic salary', basic],
      ['Allowances', allowances],
    ];
    const deductionRows: Array<[string, number]> = [
      ['Deductions', deductions],
      ['Tax', tax],
    ];

    earnings.forEach(([label, amount], index) => {
      if (index % 2 === 1) doc.rect(lm, y, tableWidth, 20).fill('#f9fafb');
      doc.fillColor('#111827').font('Helvetica').fontSize(9).text(label, lm + 10, y + 6);
      doc.text(formatMoney(amount, currencySymbol), lm + col1 + 10, y + 6, { width: col2 - 20, align: 'right' });
      y += 20;
    });
    doc.rect(lm, y, tableWidth, 1).fill('#e5e7eb');
    y += 1;
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9).text('Gross pay', lm + 10, y + 6);
    doc.text(formatMoney(gross, currencySymbol), lm + col1 + 10, y + 6, { width: col2 - 20, align: 'right' });
    y += 22;

    doc.rect(lm, y, tableWidth, 26).fill('#374151');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text('DEDUCTIONS', lm + 10, y + 8);
    doc.text('AMOUNT', lm + col1 + 10, y + 8, { width: col2 - 20, align: 'right' });
    y += 26;
    deductionRows.forEach(([label, amount], index) => {
      if (index % 2 === 1) doc.rect(lm, y, tableWidth, 20).fill('#f9fafb');
      doc.fillColor('#111827').font('Helvetica').fontSize(9).text(label, lm + 10, y + 6);
      doc.text(formatMoney(amount, currencySymbol), lm + col1 + 10, y + 6, { width: col2 - 20, align: 'right' });
      y += 20;
    });
    doc.rect(lm, y, tableWidth, 32).fill('#f3f4f6');
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(11).text('NET PAY', lm + 10, y + 10);
    doc.text(formatMoney(net, currencySymbol), lm + col1 + 10, y + 10, { width: col2 - 20, align: 'right' });
    y += 48;

    if (record.notes) {
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#111827').text('Notes', lm, y);
      doc.font('Helvetica').fontSize(9).fillColor('#4b5563').text(record.notes, lm, y + 14, { width: pw });
      y += 34;
    }

    if (y > doc.page.height - 120) doc.addPage();
    y = Math.max(y, doc.page.height - 120);
    doc.moveTo(lm, y).lineTo(lm + 160, y).strokeColor('#9ca3af').stroke();
    doc.moveTo(rm - 160, y).lineTo(rm, y).strokeColor('#9ca3af').stroke();
    doc.font('Helvetica').fontSize(8).fillColor('#6b7280');
    doc.text('Prepared by', lm, y + 6, { width: 160, align: 'center' });
    doc.text('Approved / Paid by', rm - 160, y + 6, { width: 160, align: 'center' });

    doc.fontSize(7).fillColor('#9ca3af')
      .text(`Generated from K-CONNECT ERP  |  ${new Date().toLocaleString('en-GB')}`, lm, doc.page.height - 35, { width: pw, align: 'center' });
    doc.end();
  } catch (error) {
    if (!res.headersSent) res.status(500).json({ error: 'Failed to generate payslip PDF' });
  }
});

router.get('/:id', checkPermission('payroll', 'canView'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await findPayroll(req, req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }
    const [row] = await attachPeople([record]);
    res.json({ data: row });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payroll record' });
  }
});

router.put('/:id', checkPermission('payroll', 'canEdit'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await findPayroll(req, req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }
    if (record.status === 'paid') {
      res.status(400).json({ error: 'Paid payroll records cannot be edited' });
      return;
    }

    const basicSalary = Math.max(0, toNumber(req.body.basic_salary ?? record.basic_salary));
    const allowances = Math.max(0, toNumber(req.body.allowances ?? record.allowances));
    const deductions = Math.max(0, toNumber(req.body.deductions ?? record.deductions));
    const gross = roundMoney(basicSalary + allowances);
    const net = roundMoney(Math.max(0, gross - deductions - toNumber(record.tax)));

    const { data, error } = await supabase
      .from('payroll')
      .update({
        basic_salary: basicSalary,
        allowances,
        deductions,
        gross_salary: gross,
        net_salary: net,
        notes: typeof req.body.notes === 'string' ? req.body.notes.trim() || null : record.notes || null,
        payment_date: req.body.payment_date || record.payment_date || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw error;

    const [row] = await attachPeople([data as PayrollRow]);
    res.json({ data: row });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update payroll record' });
  }
});

router.post('/:id/approve', checkPermission('payroll', 'canEdit'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await findPayroll(req, req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }
    if (record.status === 'paid') {
      res.status(400).json({ error: 'Paid payroll records cannot be changed' });
      return;
    }

    const { data, error } = await supabase
      .from('payroll')
      .update({
        status: 'approved',
        approved_by: req.user!.id,
        approved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw error;

    const [row] = await attachPeople([data as PayrollRow]);
    res.json({ data: row });
  } catch (error) {
    res.status(500).json({ error: 'Failed to approve payroll record' });
  }
});

router.post('/:id/pay', checkPermission('payroll', 'canEdit'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await findPayroll(req, req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }
    if (record.status !== 'approved') {
      res.status(400).json({ error: 'Only approved payroll records can be marked as paid' });
      return;
    }

    const { data, error } = await supabase
      .from('payroll')
      .update({
        status: 'paid',
        payment_date: req.body.payment_date || new Date().toISOString().split('T')[0],
        paid_by: req.user!.id,
        paid_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw error;

    const [row] = await attachPeople([data as PayrollRow]);
    res.json({ data: row });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark payroll record as paid' });
  }
});

router.delete('/:id', checkPermission('payroll', 'canDelete'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await findPayroll(req, req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }
    if (record.status === 'paid') {
      res.status(400).json({ error: 'Paid payroll records cannot be deleted' });
      return;
    }

    const { error } = await supabase.from('payroll').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Payroll record deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete payroll record' });
  }
});

export default router;
