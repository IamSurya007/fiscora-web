export interface Account {
  id: string;
  name: string;
  type: 'bank' | 'credit_card' | 'cash' | 'wallet';
  currentBalance: number;
  creditLimit?: number;
  /** Credit cards: day of month the payment is due (1-31). */
  dueDay?: number | null;
  /** 'personal' (default), 'business' or 'mixed'. */
  ownership?: 'personal' | 'business' | 'mixed';
  accountNumberLast4?: string;
  colorValue?: number;
  clientId?: string;
  version?: number;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Expense {
  id: string;
  amount: number;
  /** Set for a transfer between the user's own accounts: the receiving account. */
  transferAccountId?: string | null;
  /** 'personal' (default) or 'business'. */
  scope?: 'personal' | 'business';
  /** Auto-captured (SMS) and not yet confirmed. */
  needsReview?: boolean;
  /** Category lines of a split transaction. */
  splits?: { categoryId: string; subcategoryId?: string; amount: number }[] | null;
  /** Budgets count this cost over this many months. */
  spreadMonths?: number;
  /** TDS deducted on a business receipt. */
  tdsAmount?: number | null;
  /** Display name of the parent category when written. */
  category: string;
  /** Parent category id, e.g. `food`. */
  categoryId?: string | null;
  /** Subcategory id, e.g. `food.delivery`. */
  subcategoryId?: string | null;
  subcategory?: string | null;
  note?: string;
  date: string;
  method: 'CASH' | 'UPI' | 'CARD' | 'NETBANKING' | string;
  source: 'MANUAL' | 'SMS' | 'OCR' | string;
  merchant?: string;
  accountId?: string;
  isCountedAsSpend?: boolean;
  is_counted_as_spend?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExpenseSummary {
  totalExpenses: number;
  totalIncome?: number;
  balance?: number;
}

export interface Loan {
  id: string;
  type: 'TAKEN' | 'GIVEN';
  name: string;
  principal: number;
  total: number;
  repaymentDate?: string;
  notes?: string;
  status: 'ACTIVE' | 'PAID' | 'OVERDUE' | 'PARTIAL';
  /** Annual interest rate in percent. */
  interestRate?: number;
  isEmi?: boolean;
  /** Override EMI; null = computed from principal, rate and tenure. */
  emiAmount?: number | null;
  tenureMonths?: number | null;
  /** First instalment's due date, 'YYYY-MM-DD'. */
  emiStartDate?: string | null;
  emiDayOfMonth?: number | null;
  repayments?: LoanRepayment[] | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoanRepayment {
  id: string;
  /** 'YYYY-MM-DD' */
  date: string;
  amount: number;
  note?: string | null;
}

export interface LoanSummary {
  totalOwed: number;
  totalReceivable: number;
}

export interface Investment {
  id: string;
  clientId?: string | null;
  type: string;
  name?: string;
  monthlyAmount?: number;
  principal?: number;
  durationMonths?: number;
  interestRate?: number;
  startDate?: string;
  maturityDate?: string;
  maturityAmount?: number;
  /** Latest market/current value, if the user tracks it. */
  currentValue?: number | null;
  institution?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvestmentSummary {
  totalInvested: number;
  totalMaturityValue: number;
}

export interface BudgetStatus {
  category: string;
  /** Parent category id the budget applies to. */
  categoryId?: string;
  /** 'YYYY-MM', or 'all' for limits set in the mobile app that apply every month. */
  month?: string;
  limit: number;
  /** What is left (or overspent) moves into the next month. */
  rollover?: boolean;
  carry?: number;
  available?: number;
  spent: number;
  remaining: number;
  status: 'OK' | 'WARNING' | 'EXCEEDED';
}
