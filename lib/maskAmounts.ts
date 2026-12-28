import { HIDDEN_AMOUNT } from './formatters';

const MONEY = /(?:₹|\b(?:Rs\.?|INR))\s*-?\d[\d,]*(?:\.\d+)?(?:\s*(?:lakhs?|crores?|lacs?|cr|k|L)\b)?|-?\d[\d,]*(?:\.\d+)?\s*(?:rupees?|lakhs?|crores?|lacs?)\b/gi;
/** A table can hold bare figures with the rupee sign only in its heading. */
const BARE_FIGURE = /\d[\d,]*\d{2}(?:\.\d+)?/;

/** True if the text may show an amount; errs towards yes. */
export const mayHoldAmounts = (text: string) => text.search(MONEY) >= 0 || BARE_FIGURE.test(text);

export const maskAmounts = (text: string) => text.replace(MONEY, HIDDEN_AMOUNT);
