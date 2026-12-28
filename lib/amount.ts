export type ParsedAmount = { value: number; error?: undefined } | { value?: undefined; error: string };

const MAX = 1e12;

export interface AmountRules {
  allowZero?: boolean;
  allowNegative?: boolean;
  /** An example for the message: "5,000" gives "Enter an amount, such as 5,000". */
  such?: string;
}

/**
 * Reads an amount the way people type it: "1,23,456.50", "₹500". Anything that
 * is not plainly an amount is refused with a reason; nothing turns into 0.
 */
export function parseAmount(text: string, { allowZero, allowNegative, such }: AmountRules = {}): ParsedAmount {
  const plain = text.replace(/[₹,\s]/g, '');
  if (!plain) return { error: such ? `Enter an amount, such as ${such}` : 'Enter an amount' };
  const value = /^-?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : NaN;
  if (Number.isNaN(value) || (value < 0 && !allowNegative) || (value === 0 && !allowZero)) {
    return { error: such ? `Enter an amount, such as ${such}` : 'Enter an amount above 0, such as 1,250 or 99.50' };
  }
  if (/\.\d{3,}$/.test(plain)) return { error: 'Use at most two digits after the point' };
  if (Math.abs(value) > MAX) return { error: 'This amount is too large' };
  return { value: value === 0 ? 0 : value };
}

/** Like parseAmount, but blank is fine and gives undefined. */
export function parseOptionalAmount(
  text: string,
  options: AmountRules = { allowZero: true },
): { value?: number; error?: string } {
  return text.trim() ? parseAmount(text, options) : {};
}

/** Whole paise, so 0.1 + 0.2 is 0.3 and three times 33.33 is 99.99. */
export const toPaise = (n: number) => {
  const v = Math.round((n + Number.EPSILON) * 100) / 100;
  return v === 0 ? 0 : v;
};

export const sumAmounts = (values: number[]) => toPaise(values.reduce((t, v) => t + v, 0));

/** Adds Indian commas to what has been typed so far: "123456.5" is "1,23,456.5". Anything else is left as it is. */
export function groupAmount(text: string): string {
  const plain = text.replace(/[₹,\s]/g, '');
  const m = /^(-?)(\d*)(\.\d*)?$/.exec(plain);
  if (!m) return text;
  const digits = m[2].replace(/^0+(?=\d)/, '');
  return `${m[1]}${digits.replace(/\B(?=(\d{2})*\d{3}$)/g, ',')}${m[3] ?? ''}`;
}

/** Where the cursor goes so that it stays behind the same digit. */
export function caretAfterGrouping(before: string, caret: number, after: string): number {
  const behind = before.slice(caret).replace(/[₹,\s]/g, '').length;
  let at = after.length;
  for (let left = behind; left > 0 && at > 0; at--) if (after[at - 1] !== ',') left--;
  // Before a comma, not after it: there Backspace would only take the comma, which comes straight back.
  return after[at - 1] === ',' ? at - 1 : at;
}

/** A stored amount as text for a field; blank for nothing. */
export const amountText = (n: number | null | undefined) => (n === null || n === undefined ? '' : groupAmount(String(toPaise(n))));

/** Reads a whole number or a rate; undefined when blank, NaN when it is not one. */
export function parseNumber(text: string): number | undefined {
  const plain = text.replace(/[,\s%]/g, '');
  if (!plain) return undefined;
  return /^\d+(\.\d*)?$|^\.\d+$/.test(plain) ? Number(plain) : NaN;
}
