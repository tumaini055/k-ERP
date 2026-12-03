export interface User {
  id: string;
  employee_id?: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  department?: string;
  position?: string;
  avatar_url?: string;
  language: 'en' | 'sw';
  is_active: boolean;
  company_id?: string;
  branch_id?: string;
  must_change_password?: boolean;
  last_login?: string;
  created_at: string;
}

export type UserRole =
  | 'super_admin'
  | 'ceo'
  | 'managing_director'
  | 'accountant'
  | 'project_manager'
  | 'engineer'
  | 'sales_officer'
  | 'marketing_officer'
  | 'customer';

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message?: string;
  type: 'email' | 'sms' | 'whatsapp' | 'in_app';
  reference_type?: string;
  reference_id?: string;
  is_read: boolean;
  read_at?: string;
  created_at: string;
}

export interface Customer {
  id: string;
  customer_code: string;
  company_name?: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  region?: string;
  is_active: boolean;
  created_at: string;
}

export interface Project {
  id: string;
  project_code: string;
  name: string;
  description?: string;
  category?: string;
  status: ProjectStatus;
  priority: string;
  start_date?: string;
  end_date?: string;
  budget?: number;
  actual_cost?: number;
  customer_id?: string;
  manager_id?: string;
  customer?: Customer;
  manager?: Partial<User>;
  tasks?: ProjectTask[];
  milestones?: ProjectMilestone[];
  created_at: string;
}

export type ProjectStatus = 'planning' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled';

export interface ProjectTask {
  id: string;
  project_id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: string;
  assigned_to?: string;
  assignee?: Partial<User>;
  due_date?: string;
  completed_at?: string;
  created_at: string;
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export interface ProjectMilestone {
  id: string;
  name: string;
  due_date?: string;
  is_completed: boolean;
}

export interface SupportTicket {
  id: string;
  ticket_code: string;
  subject: string;
  description?: string;
  category?: string;
  priority: TicketPriority;
  status: TicketStatus;
  customer_id?: string;
  assigned_to?: string;
  customer?: Customer;
  assigned?: Partial<User>;
  responses?: TicketResponse[];
  created_at: string;
  updated_at?: string;
  resolved_at?: string;
  due_date?: string;
}

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed' | 'on_hold';

export interface TicketResponse {
  id: string;
  ticket_id: string;
  user_id: string;
  message: string;
  is_internal: boolean;
  user?: Partial<User>;
  created_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  invoice_type: string;
  issue_date: string;
  due_date?: string;
  status: InvoiceStatus;
  subtotal: number;
  tax_amount: number;
  tax_rate?: number;
  discount_amount?: number;
  total_amount: number;
  paid_amount: number;
  balance: number;
  notes?: string;
  terms?: string;
  customer_id?: string;
  project_id?: string;
  customer?: Customer;
  items?: InvoiceItem[];
  payments?: Payment[];
  created_at: string;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

export interface InvoiceItem {
  id: string;
  invoice_id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate?: number;
  tax_amount?: number;
  total_price: number;
  sort_order?: number;
}

export interface Payment {
  id: string;
  invoice_id?: string;
  payment_number?: string;
  amount: number;
  payment_method: string;
  reference_number?: string;
  notes?: string;
  payment_date: string;
  received_by?: string;
}

export interface Expense {
  id: string;
  category: string;
  description?: string;
  amount: number;
  expense_date: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  unit_price: number;
  cost_price: number;
  category_id?: string;
  category?: { name: string };
  inventory?: InventoryItem[];
}

export interface InventoryItem {
  id: string;
  product_id: string;
  branch_id?: string;
  quantity: number;
  location?: string;
}

export interface ISPPackage {
  id: string;
  name: string;
  type: 'home' | 'business' | 'enterprise';
  bandwidth_download: number;
  bandwidth_upload: number;
  bandwidth_unit: string;
  price: number;
  cost_price?: number;
  setup_fee: number;
  billing_cycle: string;
  is_active: boolean;
}

export interface ISPSubscriber {
  id: string;
  subscriber_code: string;
  customer_id?: string;
  package_id?: string;
  service_status: string;
  installation_address?: string;
  installation_date?: string;
  connection_type?: string;
  static_ip?: string;
  notes?: string;
  paid_through_date?: string;
  customer?: Customer;
  package?: ISPPackage;
  created_at: string;
}

export interface ISPBilling {
  id: string;
  subscriber_id: string;
  invoice_id?: string;
  billing_date: string;
  due_date: string;
  amount: number;
  paid_amount: number;
  status: string;
  description?: string;
  paid_at?: string;
  subscriber?: { subscriber_code: string; customer?: { company_name?: string } };
  created_at: string;
}

export interface ServiceContract {
  id: string;
  contract_number: string;
  title: string;
  description?: string;
  contract_type: string;
  start_date: string;
  end_date: string;
  renewal_date?: string;
  value?: number;
  sla_response_hours?: number;
  sla_resolution_hours?: number;
  status: ContractStatus;
  notes?: string;
  customer_id?: string;
  customer?: Customer;
  renewals?: ContractRenewal[];
  created_at: string;
  updated_at?: string;
}

export interface ContractRenewal {
  id: string;
  contract_id: string;
  renewed_from?: string;
  renewed_to?: string;
  renewal_date: string;
  new_value?: number;
  notes?: string;
  created_at: string;
}

export type ContractStatus = 'active' | 'expired' | 'terminated' | 'pending';

export interface PayrollRecord {
  id: string;
  company_id?: string;
  user_id: string;
  period_month: number;
  period_year: number;
  basic_salary: number;
  allowances: number;
  deductions: number;
  tax: number;
  gross_salary?: number;
  net_salary: number;
  payment_date?: string;
  status: 'pending' | 'approved' | 'paid' | 'cancelled';
  payslip_number?: string;
  notes?: string;
  working_days?: number;
  present_days?: number;
  absent_days?: number;
  leave_days?: number;
  created_by?: string;
  approved_by?: string;
  paid_by?: string;
  created_at: string;
  updated_at?: string;
  employee?: Partial<User>;
  creator?: Partial<User>;
  approver?: Partial<User>;
  payer?: Partial<User>;
}

export interface PayrollSummary {
  total_records: number;
  total_gross: number;
  total_deductions: number;
  total_tax: number;
  total_net: number;
  pending_count: number;
  approved_count: number;
  paid_count: number;
  cancelled_count: number;
}

export interface DashboardStats {
  total_customers: number;
  active_projects: number;
  completed_projects: number;
  open_tickets: number;
  total_employees: number;
  total_revenue: number;
  monthly_revenue: { month: string; revenue: number }[];
  project_statuses: Record<string, number>;
  recent_activities: any[];
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface Lead {
  id: string;
  title: string;
  description?: string;
  source?: string;
  status: LeadStatus;
  value?: number;
  assigned_to?: string;
  customer_id?: string;
  customer?: Customer;
  created_at: string;
}

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';

export interface CompanySettings {
  logo_url?: string;
  company_name?: string;
  company_email?: string;
  company_phone?: string;
  company_address?: string;
  company_website?: string;
  tax_id?: string;
  currency?: string;
  date_format?: string;
  timezone?: string;
  language?: string;
  invoice_prefix?: string;
  invoice_terms?: string;
  default_tax_rate?: number;
  bank_name?: string;
  bank_account_name?: string;
  bank_account_number?: string;
  beam_africa_api_key?: string;
  beam_africa_sender_name?: string;
  beam_africa_secret_key?: string;
}

export interface CalendarEvent {
  id: string;
  source: 'event' | 'task' | 'milestone' | 'contract' | 'leave' | 'ticket';
  title: string;
  description?: string;
  start: string;
  end?: string;
  allDay?: boolean;
  color?: string;
  type?: string;
  location?: string;
  meta?: Record<string, any>;
}

export interface AppDocument {
  id: string;
  name: string;
  description?: string;
  type?: string;
  file_url: string;
  file_size?: number;
  file_type?: string;
  version: number;
  tags?: string[];
  folder_id?: string;
  folder?: DocumentFolder;
  uploader?: Partial<User>;
  uploaded_by?: string;
  versions?: DocumentVersion[];
  created_at: string;
  updated_at?: string;
}

export interface DocumentFolder {
  id: string;
  name: string;
  parent_id?: string;
  created_at: string;
}

export interface DocumentVersion {
  id: string;
  document_id: string;
  version: number;
  file_url: string;
  file_size?: number;
  change_notes?: string;
  uploader?: Partial<User>;
  created_at: string;
}

export interface CashRequest {
  id: string;
  company_id?: string;
  reference_number: string;
  requested_by: string;
  amount: number;
  purpose: string;
  category: string;
  payment_method: string;
  status: CashRequestStatus;
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  disbursed_at?: string;
  disbursed_by?: string;
  notes?: string;
  requested_by_user?: { first_name: string; last_name: string; email?: string; phone?: string };
  approved_by_user?: { first_name: string; last_name: string };
  disbursed_by_user?: { first_name: string; last_name: string };
  created_at: string;
  updated_at?: string;
}

export type CashRequestStatus = 'pending' | 'approved' | 'rejected' | 'disbursed' | 'cancelled';

export interface VfdConfig {
  id?: string;
  company_id?: string;
  tin?: string;
  vrn?: string;
  business_name?: string;
  business_address?: string;
  tax_office?: string;
  tax_region?: string;
  efd_serial?: string;
  certkey?: string;
  regid?: string;
  uin?: string;
  receipt_code?: string;
  cert_serial?: string;
  cert_private_key?: string;
  environment?: 'test' | 'production';
  api_username?: string;
  api_password?: string;
  token?: string;
  token_expires_at?: string;
  routing_key?: string;
  gc?: number;
  dc?: number;
  z_date?: string;
  next_receipt_number?: number;
  receipt_prefix?: string;
  auto_submit?: boolean;
  default_tax_rate?: number;
  currency?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface VfdReceipt {
  id: string;
  company_id?: string;
  sale_id?: string;
  source_type?: string;
  receipt_number: string;
  rctnum?: string;
  dc?: number;
  gc?: number;
  znum?: string;
  rctvnum?: string;
  receipt_date?: string;
  receipt_time?: string;
  tin?: string;
  vrn?: string;
  efd_serial?: string;
  regid?: string;
  uin?: string;
  verification_code?: string;
  verification_url?: string;
  customer_name?: string;
  customer_tin?: string;
  customer_mobile?: string;
  customer_id_type?: number;
  customer_id?: string;
  subtotal?: number;
  discount?: number;
  tax_amount?: number;
  total_amount?: number;
  currency?: string;
  payment_type?: string;
  status: 'pending' | 'submitted' | 'accepted' | 'rejected' | 'failed' | 'voided';
  ack_code?: number;
  ack_message?: string;
  request_payload?: string;
  response_payload?: string;
  retry_count?: number;
  last_attempt_at?: string;
  void_reason?: string;
  created_by?: string;
  items?: VfdReceiptItem[];
  created_at: string;
  updated_at?: string;
}

export interface VfdReceiptItem {
  id: string;
  receipt_id: string;
  item_id?: string;
  description: string;
  quantity: number;
  unit_price?: number;
  tax_code?: number;
  tax_rate?: string;
  amount?: number;
  sort_order?: number;
}

export interface VfdTaxRate {
  id: string;
  company_id?: string;
  code: string;
  name: string;
  rate: number;
  tra_tax_code: number;
  description?: string;
  is_active?: boolean;
}

export interface VfdApiLog {
  id: string;
  company_id?: string;
  action: string;
  endpoint?: string;
  request_payload?: string;
  response_payload?: string;
  status?: string;
  ack_code?: number;
  ack_message?: string;
  error_message?: string;
  duration_ms?: number;
  created_at: string;
}

export interface DeliveryNote {
  id: string;
  delivery_number: string;
  delivery_date: string;
  status: DeliveryNoteStatus;
  customer_id?: string;
  project_id?: string;
  invoice_id?: string;
  delivery_address?: string;
  delivery_contact_name?: string;
  delivery_contact_phone?: string;
  dispatch_date?: string;
  received_date?: string;
  received_by_name?: string;
  notes?: string;
  prepared_by?: string;
  created_by?: string;
  company_id?: string;
  customer?: Customer;
  project?: Project;
  invoice?: Invoice;
  items?: DeliveryNoteItem[];
  created_at: string;
  updated_at?: string;
}

export type DeliveryNoteStatus = 'pending' | 'dispatched' | 'delivered' | 'cancelled';

export interface DeliveryNoteItem {
  id: string;
  delivery_note_id: string;
  description: string;
  quantity: number;
  unit?: string;
  notes?: string;
  sort_order?: number;
  created_at: string;
}

export interface MailConfig {
  id?: string;
  company_id?: string;
  provider?: string;
  username: string;
  password: string;
  from_name?: string;
  from_address?: string;
  imap_host?: string;
  imap_port?: number;
  imap_secure?: boolean;
  smtp_host?: string;
  smtp_port?: number;
  smtp_secure?: boolean;
  is_active?: boolean;
  is_configured?: boolean;
  last_error?: string | null;
  last_connected_at?: string | null;
}

export interface MailAddress {
  name: string;
  address: string;
}

export interface MailAttachmentInfo {
  index?: number;
  filename: string;
  mimeType: string;
  size: number;
  contentId?: string;
  inline?: boolean;
}

export interface MailAttachmentUpload {
  filename: string;
  content: string;
  mimeType: string;
  size: number;
}

export interface MailContact {
  name: string;
  address: string;
  count: number;
  lastDate: string | null;
  lastSubject: string;
}

export interface MailMessage {
  id: string;
  company_id?: string;
  folder: string;
  uid: number;
  message_id?: string;
  subject: string;
  from_name?: string;
  from_address?: string;
  to_addresses?: MailAddress[];
  cc_addresses?: MailAddress[];
  date?: string;
  snippet?: string;
  body_text?: string;
  body_html?: string;
  attachments?: MailAttachmentInfo[];
  flags?: string[];
  is_read: boolean;
  has_attachments: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface MailFolder {
  name: string;
  path: string;
  specialUse?: string;
}
