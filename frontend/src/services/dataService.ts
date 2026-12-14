import api from '../lib/api';
import { CompanySettings } from '../types';

export const dataService = {
  // Customers
  async getCustomers(params?: any) {
    const { data } = await api.get('/customers', { params });
    return data;
  },
  async getCustomer(id: string) {
    const { data } = await api.get(`/customers/${id}`);
    return data;
  },
  async createCustomer(body: any) {
    const { data } = await api.post('/customers', body);
    return data;
  },
  async updateCustomer(id: string, body: any) {
    const { data } = await api.put(`/customers/${id}`, body);
    return data;
  },
  async deleteCustomer(id: string) {
    const { data } = await api.delete(`/customers/${id}`);
    return data;
  },
  async getCustomerProjects(id: string) {
    const { data } = await api.get(`/customers/${id}/projects`);
    return data;
  },

  // Projects
  async getProjects(params?: any) {
    const { data } = await api.get('/projects', { params });
    return data;
  },
  async getProject(id: string) {
    const { data } = await api.get(`/projects/${id}`);
    return data;
  },
  async createProject(body: any) {
    const { data } = await api.post('/projects', body);
    return data;
  },
  async updateProject(id: string, body: any) {
    const { data } = await api.put(`/projects/${id}`, body);
    return data;
  },
  async deleteProject(id: string) {
    const { data } = await api.delete(`/projects/${id}`);
    return data;
  },
  async getProjectTasks(id: string) {
    const { data } = await api.get(`/projects/${id}/tasks`);
    return data;
  },
  async createTask(projectId: string, body: any) {
    const { data } = await api.post(`/projects/${projectId}/tasks`, body);
    return data;
  },
  async updateTask(taskId: string, body: any) {
    const { data } = await api.put(`/projects/tasks/${taskId}`, body);
    return data;
  },

  // Tickets
  async getTickets(params?: any) {
    const { data } = await api.get('/tickets', { params });
    return data;
  },
  async getTicket(id: string) {
    const { data } = await api.get(`/tickets/${id}`);
    return data;
  },
  async createTicket(body: any) {
    const { data } = await api.post('/tickets', body);
    return data;
  },
  async updateTicket(id: string, body: any) {
    const { data } = await api.put(`/tickets/${id}`, body);
    return data;
  },
  async addTicketResponse(ticketId: string, body: any) {
    const { data } = await api.post(`/tickets/${ticketId}/responses`, body);
    return data;
  },

  // Inventory
  async getProducts(params?: any) {
    const { data } = await api.get('/inventory/products', { params });
    return data;
  },
  async createProduct(body: any) {
    const { data } = await api.post('/inventory/products', body);
    return data;
  },
  async updateProduct(id: string, body: any) {
    const { data } = await api.put(`/inventory/products/${id}`, body);
    return data;
  },
  async stockIn(body: any) {
    const { data } = await api.post('/inventory/stock-in', body);
    return data;
  },
  async stockOut(body: any) {
    const { data } = await api.post('/inventory/stock-out', body);
    return data;
  },
  async getInventoryTransactions(params?: any) {
    const { data } = await api.get('/inventory/transactions', { params });
    return data;
  },
  async getCategories() {
    const { data } = await api.get('/inventory/categories');
    return data;
  },

  // Finance
  async getInvoices(params?: any) {
    const { data } = await api.get('/finance/invoices', { params });
    return data;
  },
  async getInvoice(id: string) {
    const { data } = await api.get(`/finance/invoices/${id}`);
    return data;
  },
  async createInvoice(body: any) {
    const { data } = await api.post('/finance/invoices', body);
    return data;
  },
  async updateInvoice(id: string, body: any) {
    const { data } = await api.put(`/finance/invoices/${id}`, body);
    return data;
  },
  async recordPayment(invoiceId: string, body: any) {
    const { data } = await api.post(`/finance/invoices/${invoiceId}/payments`, body);
    return data;
  },
  async downloadInvoicePdf(invoiceId: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/finance/invoices/${invoiceId}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `document-${invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF download failed:', err);
      throw err;
    }
  },
  async downloadReceiptPdf(invoiceId: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/finance/invoices/${invoiceId}/receipt`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `receipt-${invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Receipt PDF download failed:', err);
      throw err;
    }
  },
  async getExpenses(params?: any) {
    const { data } = await api.get('/finance/expenses', { params });
    return data;
  },
  async createExpense(body: any) {
    const { data } = await api.post('/finance/expenses', body);
    return data;
  },
  async deleteExpense(id: string) {
    const { data } = await api.delete(`/finance/expenses/${id}`);
    return data;
  },
  async getRevenue(params?: any) {
    const { data } = await api.get('/finance/revenue', { params });
    return data;
  },

  // Cash Requests
  async getCashRequests(params?: any) {
    const { data } = await api.get('/finance/cash-requests', { params });
    return data;
  },
  async getCashRequest(id: string) {
    const { data } = await api.get(`/finance/cash-requests/${id}`);
    return data;
  },
  async createCashRequest(body: any) {
    const { data } = await api.post('/finance/cash-requests', body);
    return data;
  },
  async approveCashRequest(id: string) {
    const { data } = await api.put(`/finance/cash-requests/${id}/approve`);
    return data;
  },
  async rejectCashRequest(id: string, reason?: string) {
    const { data } = await api.put(`/finance/cash-requests/${id}/reject`, { rejection_reason: reason });
    return data;
  },
  async disburseCashRequest(id: string) {
    const { data } = await api.put(`/finance/cash-requests/${id}/disburse`);
    return data;
  },
  async cancelCashRequest(id: string) {
    const { data } = await api.put(`/finance/cash-requests/${id}/cancel`);
    return data;
  },
  async deleteCashRequest(id: string) {
    const { data } = await api.delete(`/finance/cash-requests/${id}`);
    return data;
  },
  async getCashRequestSummary() {
    const { data } = await api.get('/finance/cash-requests/summary');
    return data;
  },
  async downloadCashRequestPdf(cashRequestId: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/finance/cash-requests/${cashRequestId}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `cash-request-${cashRequestId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Cash request PDF download failed:', err);
      throw err;
    }
  },

  // Dashboard
  async getDashboardStats() {
    const { data } = await api.get('/dashboard/stats');
    return data;
  },
  async getFinancialSummary() {
    const { data } = await api.get('/dashboard/financial-summary');
    return data;
  },

  // Employees
  async getEmployees(params?: any) {
    const { data } = await api.get('/employees', { params });
    return data;
  },
  async getEmployee(id: string) {
    const { data } = await api.get(`/employees/${id}`);
    return data;
  },
  async createEmployee(body: any) {
    const { data } = await api.post('/employees', body);
    return data;
  },
  async updateEmployee(id: string, body: any) {
    const { data } = await api.put(`/employees/${id}`, body);
    return data;
  },
  async getAttendance(userId: string, params?: any) {
    const { data } = await api.get(`/employees/${userId}/attendance`, { params });
    return data;
  },
  async getEmployeeContract(userId: string) {
    const { data } = await api.get(`/employees/${userId}/contract`);
    return data;
  },
  async createEmployeeContract(userId: string, body: any) {
    const { data } = await api.post(`/employees/${userId}/contract`, body);
    return data;
  },
  async updateEmployeeContract(userId: string, body: any) {
    const { data } = await api.put(`/employees/${userId}/contract`, body);
    return data;
  },
  async downloadEmployeeContractPdf(userId: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/employees/${userId}/contract/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `employment-contract-${userId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Employment contract PDF download failed:', err);
      throw err;
    }
  },
  async recordAttendance(body: any) {
    const { data } = await api.post('/employees/attendance', body);
    return data;
  },
  async getLeaveRequests(params?: any) {
    const { data } = await api.get('/employees/leave-requests', { params });
    return data;
  },
  async createLeaveRequest(body: any) {
    const { data } = await api.post('/employees/leave-requests', body);
    return data;
  },
  async approveLeave(id: string) {
    const { data } = await api.put(`/employees/leave-requests/${id}/approve`);
    return data;
  },

  // Payroll
  async getPayroll(params?: any) {
    const { data } = await api.get('/payroll', { params });
    return data;
  },
  async getPayrollSummary(params?: any) {
    const { data } = await api.get('/payroll/summary', { params });
    return data;
  },
  async getPayrollEmployees(params?: any) {
    const { data } = await api.get('/payroll/employees', { params });
    return data;
  },
  async savePayrollSalaries(body: any) {
    const { data } = await api.post('/payroll/salaries', body);
    return data;
  },
  async generatePayroll(body: any) {
    const { data } = await api.post('/payroll/generate', body);
    return data;
  },
  async updatePayroll(id: string, body: any) {
    const { data } = await api.put(`/payroll/${id}`, body);
    return data;
  },
  async approvePayroll(id: string) {
    const { data } = await api.post(`/payroll/${id}/approve`);
    return data;
  },
  async markPayrollPaid(id: string, body?: any) {
    const { data } = await api.post(`/payroll/${id}/pay`, body || {});
    return data;
  },
  async deletePayroll(id: string) {
    const { data } = await api.delete(`/payroll/${id}`);
    return data;
  },
  async downloadPayrollPdf(id: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/payroll/${id}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `payslip-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Payslip PDF download failed:', err);
      throw err;
    }
  },

  // ISP
  async getISPPackages(params?: any) {
    const { data } = await api.get('/isp/packages', { params });
    return data;
  },
  async createISPPackage(body: any) {
    const { data } = await api.post('/isp/packages', body);
    return data;
  },
  async updateISPPackage(id: string, body: any) {
    const { data } = await api.put(`/isp/packages/${id}`, body);
    return data;
  },
  async getISPSubscribers(params?: any) {
    const { data } = await api.get('/isp/subscribers', { params });
    return data;
  },
  async createISPSubscriber(body: any) {
    const { data } = await api.post('/isp/subscribers', body);
    return data;
  },
  async updateISPSubscriber(id: string, body: any) {
    const { data } = await api.put(`/isp/subscribers/${id}`, body);
    return data;
  },
  async getISPBilling(params?: any) {
    const { data } = await api.get('/isp/billing', { params });
    return data;
  },
  async createISPBilling(body: any) {
    const { data } = await api.post('/isp/billing', body);
    return data;
  },
  async getISPBillingReceipts(params?: any) {
    const { data } = await api.get('/isp/billing/receipts', { params });
    return data;
  },
  async updateISPBilling(id: string, body: any) {
    const { data } = await api.put(`/isp/billing/${id}`, body);
    return data;
  },
  async payISPBilling(id: string, body?: any) {
    const { data } = await api.put(`/isp/billing/${id}/pay`, body || {});
    return data;
  },
  async deleteISPBilling(id: string) {
    const { data } = await api.delete(`/isp/billing/${id}`);
    return data;
  },
  async getISPSubscriptions(params?: any) {
    const { data } = await api.get('/isp/subscriptions', { params });
    return data;
  },
  async getISPStats() {
    const { data } = await api.get('/isp/stats');
    return data;
  },
  async getISPMonthlyCollections() {
    const { data } = await api.get('/isp/monthly-collections');
    return data;
  },
  async finalizeISPMonthlyCollection(yearMonth: string) {
    const { data } = await api.post(`/isp/monthly-collections/${yearMonth}/finalize`);
    return data;
  },
  async deleteISPMonthlyCollection(id: string) {
    const { data } = await api.delete(`/isp/monthly-collections/${id}`);
    return data;
  },
  async sendISPBulkSms(body: { subscriber_ids: string[]; message: string }) {
    const { data } = await api.post('/isp/send-bulk-sms', body);
    return data;
  },
  async getISPExpiryAlertSummary(within_days = 7) {
    const { data } = await api.get('/isp/expiry-alert-summary', { params: { within_days } });
    return data;
  },
  async sendISPExpirySms(body?: { within_days?: number; force?: boolean }) {
    const { data } = await api.post('/isp/send-expiry-sms', body || { within_days: 7, force: true });
    return data;
  },
  async downloadISPBillingPdf(billingId: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/isp/billing/${billingId}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `isp-invoice-${billingId.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF download failed:', err);
      throw err;
    }
  },
  async downloadISPBillingReceiptPdf(billingId: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/isp/billing/${billingId}/receipt`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `isp-receipt-${billingId.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Receipt PDF download failed:', err);
      throw err;
    }
  },

  // Contracts
  async getContracts(params?: any) {
    const { data } = await api.get('/contracts', { params });
    return data;
  },
  async getContract(id: string) {
    const { data } = await api.get(`/contracts/${id}`);
    return data;
  },
  async createContract(body: any) {
    const { data } = await api.post('/contracts', body);
    return data;
  },
  async updateContract(id: string, body: any) {
    const { data } = await api.put(`/contracts/${id}`, body);
    return data;
  },
  async getExpiringContracts() {
    const { data } = await api.get('/contracts/expiring');
    return data;
  },
  async deleteContract(id: string) {
    const { data } = await api.delete(`/contracts/${id}`);
    return data;
  },
  async createRenewal(contractId: string, body: any) {
    const { data } = await api.post(`/contracts/${contractId}/renewals`, body);
    return data;
  },

  // Leads
  async getLeads(params?: any) {
    const { data } = await api.get('/leads', { params });
    return data;
  },
  async getLeadStats() {
    const { data } = await api.get('/leads/stats');
    return data;
  },
  async getLead(id: string) {
    const { data } = await api.get(`/leads/${id}`);
    return data;
  },
  async createLead(body: any) {
    const { data } = await api.post('/leads', body);
    return data;
  },
  async updateLead(id: string, body: any) {
    const { data } = await api.put(`/leads/${id}`, body);
    return data;
  },
  async deleteLead(id: string) {
    const { data } = await api.delete(`/leads/${id}`);
    return data;
  },
  async convertLead(id: string, body?: any) {
    const { data } = await api.post(`/leads/${id}/convert`, body || {});
    return data;
  },

  // Customer Contacts
  async getCustomerContacts(customerId: string) {
    const { data } = await api.get(`/customers/${customerId}/contacts`);
    return data;
  },
  async createCustomerContact(customerId: string, body: any) {
    const { data } = await api.post(`/customers/${customerId}/contacts`, body);
    return data;
  },

  // Project Milestones
  async getMilestones(projectId: string) {
    const { data } = await api.get(`/projects/${projectId}/milestones`);
    return data;
  },
  async createMilestone(projectId: string, body: any) {
    const { data } = await api.post(`/projects/${projectId}/milestones`, body);
    return data;
  },
  async updateMilestone(milestoneId: string, body: any) {
    const { data } = await api.put(`/projects/milestones/${milestoneId}`, body);
    return data;
  },
  async deleteMilestone(milestoneId: string) {
    const { data } = await api.delete(`/projects/milestones/${milestoneId}`);
    return data;
  },

  // Time Entries
  async getTimeEntries(projectId: string) {
    const { data } = await api.get(`/projects/${projectId}/time-entries`);
    return data;
  },
  async createTimeEntry(body: any) {
    const { data } = await api.post('/projects/time-entries', body);
    return data;
  },

  // Project Stats
  async getProjectStats() {
    const { data } = await api.get('/projects/stats/summary');
    return data;
  },

  // Project Expenses
  async getProjectExpenses(projectId: string) {
    const { data } = await api.get(`/projects/${projectId}/expenses`);
    return data;
  },
  async createProjectExpense(projectId: string, body: any) {
    const { data } = await api.post(`/projects/${projectId}/expenses`, body);
    return data;
  },
  async deleteProjectExpense(projectId: string, expenseId: string) {
    const { data } = await api.delete(`/projects/${projectId}/expenses/${expenseId}`);
    return data;
  },

  // Project Financials
  async getProjectFinancials(projectId: string) {
    const { data } = await api.get(`/projects/${projectId}/financials`);
    return data;
  },

  // Project Invoices (income from invoices linked to project)
  async getProjectInvoices(projectId: string) {
    const { data } = await api.get(`/projects/${projectId}/invoices`);
    return data;
  },

  // All project income summary (for Finance Revenue tab)
  async getProjectIncomeSummary() {
    const { data } = await api.get('/projects/income/summary');
    return data;
  },

  // Download Project Financial Report
  async downloadProjectReport(projectId: string) {
    const response = await api.get(`/projects/${projectId}/report`, { responseType: 'blob' as any });
    const url = window.URL.createObjectURL(new Blob([response.data as BlobPart]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `project-${projectId}-report.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  // Download Project Handover Document
  async downloadProjectHandover(projectId: string, quotationId?: string) {
    try {
      const token = localStorage.getItem('token');
      const query = quotationId ? `?quotation_id=${quotationId}` : '';
      const res = await fetch(`/api/projects/${projectId}/handover${query}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `project-${projectId}-handover.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Handover download failed:', err);
      throw err;
    }
  },

  // Upload Handover Photos (up to 4)
  async uploadHandoverPhotos(projectId: string, files: File[]) {
    const token = localStorage.getItem('token');
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    const res = await fetch(`/api/projects/${projectId}/handover/photos`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `Upload failed: ${res.status}`);
    }
    return res.json();
  },

  // List Handover Photos for a project
  async getHandoverPhotos(projectId: string): Promise<string[]> {
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/projects/${projectId}/handover/photos`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(`Failed to load photos: ${res.status}`);
    const data = await res.json();
    return data.photos || [];
  },

  // Reports
  async getProfitLoss(params?: any) {
    const { data } = await api.get('/reports/profit-loss', { params });
    return data;
  },
  async getRevenueReport(params?: any) {
    const { data } = await api.get('/reports/revenue', { params });
    return data;
  },
  async getExpenseReport(params?: any) {
    const { data } = await api.get('/reports/expenses', { params });
    return data;
  },
  async getCustomerReport() {
    const { data } = await api.get('/reports/customers');
    return data;
  },
  async getLeadReport() {
    const { data } = await api.get('/reports/leads');
    return data;
  },
  async getCustomerActivityReport() {
    const { data } = await api.get('/reports/customer-activity');
    return data;
  },
  async getProjectReport() {
    const { data } = await api.get('/reports/projects');
    return data;
  },
  async getProjectBudgetReport() {
    const { data } = await api.get('/reports/project-budget');
    return data;
  },
  async getResourceAllocationReport() {
    const { data } = await api.get('/reports/resource-allocation');
    return data;
  },
  async getInventoryReport() {
    const { data } = await api.get('/reports/inventory');
    return data;
  },
  async getISPReport() {
    const { data } = await api.get('/reports/isp');
    return data;
  },
  async getTicketReport() {
    const { data } = await api.get('/reports/tickets');
    return data;
  },
  async getEmployeeReport() {
    const { data } = await api.get('/reports/employees');
    return data;
  },
  async getFinancialReport(params?: any) {
    const { data } = await api.get('/reports/financial', { params });
    return data;
  },
  async downloadFinancialReportPdf(params?: any) {
    try {
      const token = localStorage.getItem('token');
      const query = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => { if (v != null) query.set(k, String(v)); });
      }
      const res = await fetch(`/api/reports/financial/pdf?${query.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) { const errText = await res.text(); throw new Error(errText || `Download failed: ${res.status}`); }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : 'financial-report.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Financial report PDF download failed:', err);
      throw err;
    }
  },

  // Events
  async getEvents(params?: any) {
    const { data } = await api.get('/events', { params });
    return data;
  },
  async getCalendarFeed(params?: any) {
    const { data } = await api.get('/events/feed', { params });
    return data;
  },
  async createEvent(body: any) {
    const { data } = await api.post('/events', body);
    return data;
  },
  async updateEvent(id: string, body: any) {
    const { data } = await api.put(`/events/${id}`, body);
    return data;
  },
  async deleteEvent(id: string) {
    const { data } = await api.delete(`/events/${id}`);
    return data;
  },

  // Documents
  async getDocuments(params?: any) {
    const { data } = await api.get('/documents', { params });
    return data;
  },
  async updateDocument(id: string, body: any) {
    const { data } = await api.put(`/documents/${id}`, body);
    return data;
  },
  async deleteDocument(id: string) {
    const { data } = await api.delete(`/documents/${id}`);
    return data;
  },
  async getFolders() {
    const { data } = await api.get('/documents/folders');
    return data;
  },
  async createFolder(body: any) {
    const { data } = await api.post('/documents/folders', body);
    return data;
  },
  async deleteFolder(id: string) {
    const { data } = await api.delete(`/documents/folders/${id}`);
    return data;
  },
  async getDocument(id: string) {
    const { data } = await api.get(`/documents/${id}`);
    return data;
  },
  uploadDocument(formData: FormData) {
    return api.post('/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadVersion(id: string, formData: FormData) {
    return api.post(`/documents/${id}/versions`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Attendance
  async getAttendanceByDate(date: string) {
    const { data } = await api.get('/attendance', { params: { date } });
    return data;
  },
  async saveAttendance(body: { user_id: string; date: string; status: string; check_in?: string; check_out?: string; notes?: string }) {
    const { data } = await api.put('/attendance', body);
    return data;
  },

  // Settings
  async getSettings() {
    const { data } = await api.get('/settings');
    return data;
  },
  async updateSettings(settings: CompanySettings) {
    const { data } = await api.put('/settings', { settings });
    return data;
  },
  async getBeemSenderNames() {
    const { data } = await api.get('/settings/beem-sender-names');
    return data;
  },

  // Departments
  async getDepartments() {
    const { data } = await api.get('/company/departments');
    return data;
  },
  async createDepartment(body: any) {
    const { data } = await api.post('/company/departments', body);
    return data;
  },
  async updateDepartment(id: string, body: any) {
    const { data } = await api.put(`/company/departments/${id}`, body);
    return data;
  },
  async deleteDepartment(id: string) {
    const { data } = await api.delete(`/company/departments/${id}`);
    return data;
  },

  // Positions
  async getPositions(params?: any) {
    const { data } = await api.get('/company/positions', { params });
    return data;
  },
  async createPosition(body: any) {
    const { data } = await api.post('/company/positions', body);
    return data;
  },
  async updatePosition(id: string, body: any) {
    const { data } = await api.put(`/company/positions/${id}`, body);
    return data;
  },
  async deletePosition(id: string) {
    const { data } = await api.delete(`/company/positions/${id}`);
    return data;
  },

  // Organization Chart
  async deleteEmployee(id: string) {
    const { data } = await api.delete(`/employees/${id}`);
    return data;
  },
  async deleteInvoice(id: string) {
    const { data } = await api.delete(`/finance/invoices/${id}`);
    return data;
  },

  async getOrganizationChart() {
    const { data } = await api.get('/company/organization-chart');
    return data;
  },

  // Notifications
  async getNotifications(params?: any) {
    const { data } = await api.get('/notifications', { params });
    return data;
  },
  async getUnreadCount() {
    const { data } = await api.get('/notifications/unread-count');
    return data;
  },
  async markNotificationRead(id: string) {
    const { data } = await api.put(`/notifications/${id}/read`);
    return data;
  },
  async markAllNotificationsRead() {
    const { data } = await api.put('/notifications/read-all');
    return data;
  },

  // Official Letters
  async generateOfficialLetter(body: {
    subject?: string;
    content: string;
    reference_number?: string;
    customer_id?: string;
    recipient?: {
      company_name?: string;
      contact_person?: string;
      address?: string;
      city?: string;
      region?: string;
    };
  }) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/letters/generate', {
        method: 'POST',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Generation failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `official-letter-${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Letter PDF generation failed:', err);
      throw err;
    }
  },

  // Company Presentations (PDF / PowerPoint)
  async generatePresentation(body: any, format: 'pdf' | 'pptx') {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/letters/presentation/${format}`, {
        method: 'POST',
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Presentation generation failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `presentation-${Date.now()}.${format === 'pdf' ? 'pdf' : 'pptx'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Company presentation generation failed:', err);
      throw err;
    }
  },

  async convertPdfToPptx(formData: FormData) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/letters/presentation/from-pdf', {
        method: 'POST',
        headers: { 'Authorization': token ? `Bearer ${token}` : '' },
        body: formData,
      });
      if (!res.ok) {
        const errText = await res.text();
        let msg = errText || `Conversion failed: ${res.status}`;
        try { const j = JSON.parse(errText); if (j?.error) msg = j.error; } catch { /* ignore */ }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `presentation-${Date.now()}.pptx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF to PowerPoint conversion failed:', err);
      throw err;
    }
  },

  // Delivery Notes
  async getDeliveryNotes(params?: any) {
    const { data } = await api.get('/delivery-notes', { params });
    return data;
  },
  async getDeliveryNote(id: string) {
    const { data } = await api.get(`/delivery-notes/${id}`);
    return data;
  },
  async createDeliveryNote(body: any) {
    const { data } = await api.post('/delivery-notes', body);
    return data;
  },
  async updateDeliveryNote(id: string, body: any) {
    const { data } = await api.put(`/delivery-notes/${id}`, body);
    return data;
  },
  async deleteDeliveryNote(id: string) {
    const { data } = await api.delete(`/delivery-notes/${id}`);
    return data;
  },
  async downloadDeliveryNotePdf(id: string) {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/delivery-notes/${id}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Download failed: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const contentDisp = res.headers.get('content-disposition');
      const match = contentDisp?.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `delivery-note-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Delivery note PDF download failed:', err);
      throw err;
    }
  },

  // TRA VFD Fiscal Receipts
  async getVfdStatus() {
    const { data } = await api.get('/vfd/status');
    return data;
  },
  async getVfdConfig() {
    const { data } = await api.get('/vfd/config');
    return data;
  },
  async saveVfdConfig(body: any) {
    const { data } = await api.put('/vfd/config', body);
    return data;
  },
  async fetchTraToken() {
    const { data } = await api.post('/vfd/token');
    return data;
  },
  async registerVfd() {
    const { data } = await api.post('/vfd/register');
    return data;
  },
  async testTraConnection() {
    const { data } = await api.post('/vfd/test-connection');
    return data;
  },
  async getVfdTaxRates() {
    const { data } = await api.get('/vfd/tax-rates');
    return data;
  },
  async createVfdTaxRate(body: any) {
    const { data } = await api.post('/vfd/tax-rates', body);
    return data;
  },
  async updateVfdTaxRate(id: string, body: any) {
    const { data } = await api.put(`/vfd/tax-rates/${id}`, body);
    return data;
  },
  async getVfdReceipts(params?: any) {
    const { data } = await api.get('/vfd/receipts', { params });
    return data;
  },
  async getVfdReceipt(id: string) {
    const { data } = await api.get(`/vfd/receipts/${id}`);
    return data;
  },
  async createVfdReceipt(body: any) {
    const { data } = await api.post('/vfd/receipts', body);
    return data;
  },
  async submitVfdReceipt(id: string, body?: any) {
    const { data } = await api.post(`/vfd/receipts/${id}/submit`, body || {});
    return data;
  },
  async voidVfdReceipt(id: string, reason: string) {
    const { data } = await api.post(`/vfd/receipts/${id}/void`, { reason });
    return data;
  },
  async getVfdLogs(params?: any) {
    const { data } = await api.get('/vfd/logs', { params });
    return data;
  },

  // Zoho Mail
  async getMailConfig() {
    const { data } = await api.get('/mail/config');
    return data;
  },
  async saveMailConfig(body: any) {
    const { data } = await api.put('/mail/config', body);
    return data;
  },
  async testMailConnection(body?: any) {
    const { data } = await api.post('/mail/test', body || {});
    return data;
  },
  async getMailFolders() {
    const { data } = await api.get('/mail/folders');
    return data;
  },
  async getMailMessages(params?: any) {
    const { data } = await api.get('/mail/messages', { params });
    return data;
  },
  async getMailMessage(uid: number, params?: any) {
    const { data } = await api.get(`/mail/messages/${uid}`, { params });
    return data;
  },
  async setMailMessageRead(uid: number, isRead: boolean, params?: any) {
    const { data } = await api.post(`/mail/messages/${uid}/read`, { is_read: isRead }, { params });
    return data;
  },
  async getMailContacts() {
    const { data } = await api.get('/mail/contacts');
    return data;
  },
  async downloadMailAttachment(uid: number, index: number, params?: any) {
    const { data } = await api.get(`/mail/messages/${uid}/attachments/${index}`, { params, responseType: 'blob' });
    return data as Blob;
  },
  async sendMailMessage(body: any) {
    const { data } = await api.post('/mail/send', body);
    return data;
  },
};
