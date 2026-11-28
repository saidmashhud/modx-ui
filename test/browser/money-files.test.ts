import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../packages/ui/src/index.js';
import { setKitStrings } from '../../packages/ui/src/base.js';
import type { MoneyChange, MxMoneyInput } from '../../packages/ui/src/money.js';
import type { FileRejection, MxFileDrop } from '../../packages/ui/src/file-drop.js';
import { active, expectAccessible, expectSubmitBlocked, mount, settle, shadow } from './helpers.js';

describe('mx-money-input', () => {
  it('groups digits as you type (caret kept), value is a decimal string, padded on blur', async () => {
    const { el } = await mount<MxMoneyInput>('<mx-money-input label="Amount"></mx-money-input>');
    const input = shadow<HTMLInputElement>(el, 'input');
    const onChange = vi.fn((e: Event) => (e as CustomEvent<MoneyChange>).detail);
    el.addEventListener('mx-change', onChange);
    await userEvent.click(input);
    await userEvent.keyboard('1234567.8');
    expect(input.value).toBe('1,234,567.8');
    expect(el.value).toBe('1234567.8');
    expect(input.selectionStart).toBe(input.value.length);
    input.blur();
    await settle();
    expect(input.value).toBe('1,234,567.80');
    expect(el.value).toBe('1234567.80');
    expect(el.minor).toBe(123456780);
    expect(onChange).toHaveReturnedWith({ value: '1234567.80', currency: 'TJS', minor: 123456780 });
  });

  it('ru-RU: a space groups, "," or "." start the fraction; extra fraction digits are refused', async () => {
    setKitStrings({ locale: 'ru-RU' });
    const { el } = await mount<MxMoneyInput>('<mx-money-input label="Сумма"></mx-money-input>');
    const input = shadow<HTMLInputElement>(el, 'input');
    await userEvent.click(input);
    await userEvent.keyboard('25000.509');
    expect(el.value).toBe('25000.50');
    expect(input.value.replace(/\s/gu, ' ')).toBe('25 000,50');
  });

  it('a value set from outside is shown formatted; minor writes the value; the currency picker changes the currency', async () => {
    const { el } = await mount<MxMoneyInput>('<mx-money-input label="Price" value="99.9" currency="USD"></mx-money-input>');
    const input = shadow<HTMLInputElement>(el, 'input');
    expect(input.value).toBe('99.90');
    el.minor = 150000;
    await settle();
    expect(el.value).toBe('1500.00');
    expect(input.value).toBe('1,500.00');
    const sel = shadow<HTMLSelectElement>(el, 'select');
    expect([...sel.options].map((o) => o.value)).toEqual(['TJS', 'USD', 'RUB', 'UZS', 'EUR']);
    expect(sel.value).toBe('USD');
    const onChange = vi.fn();
    el.addEventListener('mx-change', (e) => onChange((e as CustomEvent<MoneyChange>).detail.currency));
    await userEvent.selectOptions(sel, 'UZS');
    expect(el.currency).toBe('UZS');
    expect(onChange).toHaveBeenCalledWith('UZS');
  });

  it('one currency is shown as text', async () => {
    const { el } = await mount<MxMoneyInput>('<mx-money-input label="Fee" currencies="EUR"></mx-money-input>');
    expect(el.shadowRoot!.querySelector('select')).toBeNull();
    expect(shadow(el, '.code').textContent).toBe('EUR');
  });

  it('is form-associated: amount and currency under their names, required, min / max, reset', async () => {
    const { root } = await mount(`<form><mx-money-input name="amount" currency-name="currency" label="Amount" required min="1" max="1000" currency="RUB"></mx-money-input></form>`);
    const form = root.querySelector('form')!;
    const el = root.querySelector<MxMoneyInput>('mx-money-input')!;
    expect(el.validity?.valueMissing).toBe(true);
    expectSubmitBlocked(form);
    el.value = '5000';
    await settle();
    expect(el.validity?.rangeOverflow).toBe(true);
    expect(el.validationMessage).toContain('1,000.00 RUB');
    el.value = '0.5';
    await settle();
    expect(el.validity?.rangeUnderflow).toBe(true);
    el.value = '250';
    await settle();
    expect(el.checkValidity()).toBe(true);
    const fd = new FormData(form);
    expect([fd.get('amount'), fd.get('currency')]).toEqual(['250.00', 'RUB']);
    form.reset();
    await settle();
    expect(el.value).toBe('');
    expect(el.currency).toBe('RUB');
  });

  it('is accessible (label, error, single currency) in both themes', async () => {
    const { root } = await mount(`<mx-money-input label="Amount" value="1200"></mx-money-input>
      <mx-money-input label="Limit" error="Above the limit" value="9000" currencies="USD"></mx-money-input>`);
    await expectAccessible(root);
  });
});

const file = (name: string, size: number, type: string) => new File([new Uint8Array(size)], name, { type });

describe('mx-file-drop', () => {
  it('drops files: checks accept and max-size, lists the kept ones, reports the rest', async () => {
    const { el } = await mount<MxFileDrop>('<mx-file-drop label="Attachments" accept="image/*,.pdf" max-size="1000" multiple></mx-file-drop>');
    const changes: File[][] = [], rejects: FileRejection[][] = [];
    el.addEventListener('mx-change', (e) => changes.push((e as CustomEvent<File[]>).detail));
    el.addEventListener('mx-reject', (e) => rejects.push((e as CustomEvent<FileRejection[]>).detail));
    const zone = shadow(el, '.zone');
    const dt = new DataTransfer();
    for (const f of [file('a.png', 10, 'image/png'), file('spec.pdf', 200, 'application/pdf'), file('x.exe', 5, 'application/x-msdownload'), file('big.jpg', 5000, 'image/jpeg')]) dt.items.add(f);
    zone.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true, composed: true }));
    await settle();
    expect(zone.classList.contains('drag')).toBe(true);
    zone.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, composed: true }));
    await settle();
    expect(el.files.map((f) => f.name)).toEqual(['a.png', 'spec.pdf']);
    expect(changes).toHaveLength(1);
    expect(rejects[0]!.map((r) => [r.file.name, r.reason])).toEqual([['x.exe', 'type'], ['big.jpg', 'size']]);
    expect(shadow(el, '.errors').textContent).toContain('big.jpg is larger than 1 kB');
    expect(zone.classList.contains('drag')).toBe(false);
    await expectAccessible(el);
  });

  it('remove buttons are named per file; removing moves focus to the next one', async () => {
    const { el } = await mount<MxFileDrop>('<mx-file-drop multiple></mx-file-drop>');
    el.addFiles([file('one.txt', 1, 'text/plain'), file('two.txt', 2, 'text/plain')]);
    await settle();
    const rms = () => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.rm')];
    expect(rms().map((b) => b.getAttribute('aria-label'))).toEqual(['Remove one.txt', 'Remove two.txt']);
    await userEvent.click(rms()[0]!);
    await settle();
    expect(el.files.map((f) => f.name)).toEqual(['two.txt']);
    expect(active()).toBe(rms()[0]);
    await userEvent.click(rms()[0]!);
    await settle();
    expect(active()).toBe(shadow(el, '.browse'));
  });

  it('without multiple a new file replaces the old one', async () => {
    const { el } = await mount<MxFileDrop>('<mx-file-drop></mx-file-drop>');
    el.addFiles([file('a.txt', 1, 'text/plain')]);
    el.addFiles([file('b.txt', 1, 'text/plain')]);
    await settle();
    expect(el.files.map((f) => f.name)).toEqual(['b.txt']);
  });

  it('the browse button opens the native picker', async () => {
    const { el } = await mount<MxFileDrop>('<mx-file-drop accept=".csv"></mx-file-drop>');
    const input = shadow<HTMLInputElement>(el, 'input[type="file"]');
    const clicked = vi.fn((e: Event) => e.preventDefault());
    input.addEventListener('click', clicked);
    await userEvent.click(shadow(el, '.browse'));
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(input.accept).toBe('.csv');
  });

  it('is form-associated: submits the files under name; required; reset empties', async () => {
    const { root } = await mount('<form><mx-file-drop name="docs" multiple required></mx-file-drop></form>');
    const form = root.querySelector('form')!;
    const el = root.querySelector<MxFileDrop>('mx-file-drop')!;
    expectSubmitBlocked(form);
    el.addFiles([file('a.txt', 3, 'text/plain'), file('b.txt', 4, 'text/plain')]);
    await settle();
    expect(new FormData(form).getAll('docs').map((f) => (f as File).name)).toEqual(['a.txt', 'b.txt']);
    form.reset();
    await settle();
    expect(el.files).toEqual([]);
  });

  it('is accessible (empty, with a hint)', async () => {
    const { root } = await mount('<mx-file-drop label="Invoice" accept=".pdf">PDF, up to 10 MB</mx-file-drop>');
    await expectAccessible(root);
  });
});
