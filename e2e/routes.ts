export const signedIn: [string, string][] = [
  ['dashboard', '/dashboard'], ['transactions', '/expenses'], ['accounts', '/accounts'], ['bills', '/bills'], ['review', '/review'], ['budgets', '/budgets'],
  ['networth', '/networth'], ['investments', '/investments'], ['loans', '/loans'], ['customers', '/customers'], ['customer', '/customers/c1'], ['invoice', '/customers/invoices/i1'],
  ['business', '/business'], ['business-card', '/business-card'], ['tax', '/tax'], ['settings', '/settings'],
];
export const signedOut: [string, string][] = [['login', '/login'], ['landing', '/'], ['card', '/c/asha-nair'], ['card-missing', '/c/nobody'], ['not-found', '/nothing-here']];
export const isPublic = (name: string) => signedOut.some(([n]) => n === name);
export const all = [...signedIn, ...signedOut];
/** The 14 pages of the menu. */
export const menu = signedIn.filter(([n]) => n !== 'customer' && n !== 'invoice');

/** Every form and dialog that opens from a page, and how. */
export const dialogs: [string, string, string[]][] = [
  ['add transaction', '/expenses', ['#add-expense-btn']],
  ['add account', '/accounts', ['#add-account-btn']],
  ['restore account', '/accounts', ['#restore-account-btn']],
  ['add loan', '/loans', ['#add-loan-btn']],
  ['add investment', '/investments', ['#add-investment-btn']],
  ['set limits', '/budgets', ['#edit-budgets-btn']],
  ['add customer', '/customers', ['#add-party-btn']],
  ['business profile', '/customers', ['button:has-text("Business profile")']],
  ['add entry', '/customers/c1', ['button:has-text("You gave")']],
  ['new invoice', '/customers/c1', ['button:has-text("New invoice")']],
  ['transaction details', '/expenses', ['button[aria-label^="Third Wave Coffee"]']],
  ['loan details', '/loans', ['button[aria-label^="HDFC car loan"]']],
  ['repayment', '/loans', ['button[aria-label^="Record repayment"], button:has-text("Record repayment")']],
  ['investment details', '/investments', ['button[aria-label^="Parag Parikh"]']],
  ['investment value', '/investments', ['button:has-text("Add value")']],
  ['budget details', '/budgets', ['button[aria-label^="Groceries"]']],
  ['delete account', '/settings', ['button:has-text("Delete my account")']],
];
