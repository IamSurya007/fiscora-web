import {
  BarChart3, Briefcase, Calculator, CalendarClock, Contact, CreditCard, Landmark, LayoutDashboard,
  PiggyBank, Receipt, Scale, Settings, TrendingUp, Users, type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const navGroups: { label?: string; items: NavItem[] }[] = [
  { items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    label: 'Money',
    items: [
      { href: '/expenses', label: 'Transactions', icon: Receipt },
      { href: '/accounts', label: 'Accounts', icon: CreditCard },
      { href: '/budgets', label: 'Budgets', icon: PiggyBank },
      { href: '/bills', label: 'Bills', icon: CalendarClock },
      { href: '/review', label: 'Month review', icon: BarChart3 },
    ],
  },
  {
    label: 'Wealth',
    items: [
      { href: '/networth', label: 'Net worth', icon: Scale },
      { href: '/investments', label: 'Investments', icon: TrendingUp },
      { href: '/loans', label: 'Loans', icon: Landmark },
    ],
  },
  {
    label: 'Business',
    items: [
      { href: '/business', label: 'Overview', icon: Briefcase },
      { href: '/customers', label: 'Customers', icon: Users },
      { href: '/tax', label: 'Tax', icon: Calculator },
      { href: '/business-card', label: 'Business card', icon: Contact },
    ],
  },
];

export const settingsItem: NavItem = { href: '/settings', label: 'Settings', icon: Settings };

/** Also selected on pages below the item, such as /customers/123. */
export const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
