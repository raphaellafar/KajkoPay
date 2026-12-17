import { add, trim } from '../amounts.js';

export const menu = [
  { name: 'Espresso', price: '8' },
  { name: 'Cappuccino', price: '10' },
  { name: 'Latte', price: '12' },
];

export function salesTotal(sales) {
  return trim(sales.reduce((sum, sale) => add(sum, sale.amount), '0'));
}
