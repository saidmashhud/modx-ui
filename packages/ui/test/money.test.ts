import { describe, expect, it } from 'vitest';
import { currencyDigits, formatMoney, fromMinor, numberSeparators, parseMoney, toMinor, MONEY_CURRENCIES } from '../src/money.js';

describe('money helpers', () => {
  it('default currencies and their minor digits', () => {
    expect(MONEY_CURRENCIES).toEqual(['TJS', 'USD', 'RUB', 'UZS', 'EUR']);
    for (const c of MONEY_CURRENCIES) expect(currencyDigits(c), c).toBe(2);
    expect(currencyDigits('JPY')).toBe(0);
    expect(currencyDigits('not a code')).toBe(2);
  });

  it('separators by locale', () => {
    expect(numberSeparators('en-US')).toEqual({ group: ',', decimal: '.' });
    expect(numberSeparators('de-DE')).toEqual({ group: '.', decimal: ',' });
    expect(numberSeparators('ru-RU').decimal).toBe(',');
    expect(numberSeparators('ru-RU').group).toMatch(/\s/u);
  });

  it('parses what people type into a decimal string', () => {
    expect(parseMoney('1,234.5', 'en-US')).toBe('1234.5');
    expect(parseMoney('1 234,5', 'ru-RU')).toBe('1234.5');
    expect(parseMoney('1234.56', 'ru-RU')).toBe('1234.56'); /* "." also starts the fraction where it is not the group separator */
    expect(parseMoney('1.234,56', 'de-DE')).toBe('1234.56');
    expect(parseMoney('12.345', 'en-US')).toBe('12.34'); /* cut at the currency's digits */
    expect(parseMoney('007', 'en-US')).toBe('7');
    expect(parseMoney(',5', 'ru-RU')).toBe('0.5');
    expect(parseMoney('', 'en-US')).toBe('');
    expect(parseMoney('abc', 'en-US')).toBeNull();
    expect(parseMoney('-12', 'en-US')).toBe('12');
    expect(parseMoney('-12', 'en-US', 2, true)).toBe('-12');
    expect(parseMoney('1500.7', 'en-US', 0)).toBe('15007');
  });

  it('formats with grouping and pads the fraction', () => {
    expect(formatMoney('1234.5', 'en-US')).toBe('1,234.50');
    expect(formatMoney('1234.5', 'ru-RU')).toBe(`1${numberSeparators('ru-RU').group}234,50`);
    expect(formatMoney('1234567', 'de-DE', 2, false)).toBe('1.234.567');
    expect(formatMoney('12.', 'en-US', 2, false)).toBe('12.');
    expect(formatMoney('-5', 'en-US')).toBe('-5.00');
    expect(formatMoney('', 'en-US')).toBe('');
  });

  it('minor units both ways', () => {
    expect(toMinor('1234.50')).toBe(123450);
    expect(toMinor('1234.5')).toBe(123450);
    expect(toMinor('0.07')).toBe(7);
    expect(toMinor('-1.5')).toBe(-150);
    expect(toMinor('')).toBeNull();
    expect(fromMinor(123450)).toBe('1234.50');
    expect(fromMinor(7)).toBe('0.07');
    expect(fromMinor(-150)).toBe('-1.50');
    expect(fromMinor(500, 0)).toBe('500');
  });
});
