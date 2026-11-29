// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { applyFormState, attachFormInternals, formDataOf, type FormInternals, type FormValue } from '../src/form-control.js';
import '../src/form.js';
import '../src/pickers.js';
import '../src/button.js';
import '../src/choice.js';
import '../src/combobox.js';
import '../src/money.js';
import '../src/file-drop.js';
import type { MxButton } from '../src/button.js';
import type { MxCheckbox, MxRadioGroup } from '../src/choice.js';
import type { MxCombobox, MxMultiselect } from '../src/combobox.js';
import type { MxMoneyInput } from '../src/money.js';
import type { MxFileDrop } from '../src/file-drop.js';
import type { MxDateRangePicker } from '../src/pickers.js';
import type { MxInput, MxSwitch } from '../src/form.js';
import type { MxDatePicker, MxSelect } from '../src/pickers.js';

/** ElementInternals stand-in: happy-dom has none, so the wiring is checked against what the kit calls. */
class FakeInternals implements FormInternals {
  value: FormValue = null;
  state: FormValue = null;
  flags: ValidityStateFlags = {};
  message = '';
  formOverride: HTMLFormElement | null | undefined;
  constructor(private host: HTMLElement) {}
  get form() { return this.formOverride !== undefined ? this.formOverride : this.host.closest('form'); }
  setFormValue(v: FormValue, s?: FormValue) { this.value = v; this.state = s ?? v; }
  setValidity(f: ValidityStateFlags = {}, m = '') { this.flags = f; this.message = m; }
  checkValidity() { return !Object.values(this.flags).some(Boolean); }
}
const fake = (el: Element) => (el as unknown as { fc: { internals: FakeInternals } }).fc.internals;

async function mount<T extends HTMLElement>(html: string): Promise<{ form: HTMLFormElement; el: T }> {
  const form = document.createElement('form');
  form.innerHTML = html;
  document.body.append(form);
  const el = form.firstElementChild as T & { updateComplete: Promise<unknown> };
  await el.updateComplete;
  return { form, el };
}

describe('form-control helpers', () => {
  it('attachFormInternals is null without platform support (the control still works, outside forms)', () => {
    expect(attachFormInternals(document.createElement('div'))).toBeNull();
  });
  it('applyFormState sets value, state and the required validity', () => {
    const i = new FakeInternals(document.createElement('div'));
    applyFormState(i, { value: '', missing: true, message: 'Fill me' });
    expect(i.flags).toEqual({ valueMissing: true });
    expect(i.message).toBe('Fill me');
    applyFormState(i, { value: 'x', state: 's', missing: false, message: 'Fill me' });
    expect([i.value, i.state, i.flags]).toEqual(['x', 's', {}]);
    expect(() => applyFormState(null, { value: 'x', missing: false, message: '' })).not.toThrow();
  });
  it('formDataOf repeats the name for every value', () => {
    expect(formDataOf('tags', ['a', 'b'])!.getAll('tags')).toEqual(['a', 'b']);
  });
});

describe('form-associated controls', () => {
  const proto = HTMLElement.prototype as unknown as { attachInternals?: unknown };
  beforeAll(() => { proto.attachInternals = function (this: HTMLElement) { return new FakeInternals(this); }; });
  afterAll(() => { delete proto.attachInternals; });

  it('every control declares formAssociated', () => {
    for (const t of ['mx-input', 'mx-select', 'mx-date-picker', 'mx-switch', 'mx-button', 'mx-checkbox', 'mx-radio-group', 'mx-combobox',
      'mx-multiselect', 'mx-money-input', 'mx-date-range-picker', 'mx-file-drop'])
      expect((customElements.get(t) as unknown as { formAssociated?: boolean }).formAssociated, t).toBe(true);
  });

  it('mx-input: value, required, reset, fieldset disable, state restore', async () => {
    const { form, el } = await mount<MxInput>('<mx-input name="title" value="Draft" required></mx-input>');
    const i = fake(el);
    expect(el.form).toBe(form);
    expect(i.value).toBe('Draft');
    expect(el.checkValidity()).toBe(true);
    el.value = '';
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(i.flags.valueMissing).toBe(true);
    expect(el.checkValidity()).toBe(false);
    el.formResetCallback();
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(el.value).toBe('Draft');
    expect(i.value).toBe('Draft');
    el.formDisabledCallback(true);
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    expect(el.shadowRoot!.querySelector('input')!.disabled).toBe(true);
    el.formStateRestoreCallback('Back');
    expect(el.value).toBe('Back');
  });

  it('mx-select: single value, multiple values as repeated entries, required', async () => {
    const { el } = await mount<MxSelect>('<mx-select name="state" required></mx-select>');
    const i = fake(el);
    el.options = [{ value: 'todo', label: 'Todo' }, { value: 'done', label: 'Done' }];
    await el.updateComplete;
    expect(i.flags.valueMissing).toBe(true);
    el.value = 'done';
    await el.updateComplete;
    expect(i.value).toBe('done');
    expect(i.flags).toEqual({});
    el.multiple = true;
    el.values = ['todo', 'done'];
    await el.updateComplete;
    expect((i.value as FormData).getAll('state')).toEqual(['todo', 'done']);
    el.formResetCallback();
    await el.updateComplete;
    expect(el.values).toEqual([]);
    expect(i.flags.valueMissing).toBe(true);
  });

  it('mx-date-picker: submits YYYY-MM-DD; a range submits both ends', async () => {
    const day = Date.UTC(2026, 10, 21);
    const { el } = await mount<MxDatePicker>(`<mx-date-picker name="due" value="${day}" required></mx-date-picker>`);
    const i = fake(el);
    expect(i.value).toBe('2026-11-21');
    el.value = null;
    await el.updateComplete;
    expect(i.value).toBe('');
    expect(i.flags.valueMissing).toBe(true);
    el.formResetCallback();
    await el.updateComplete;
    expect(el.value).toBe(day);
    el.range = true;
    el.start = day;
    el.end = null;
    await el.updateComplete;
    expect(i.flags.valueMissing).toBe(true);
    el.end = Date.UTC(2026, 10, 28);
    await el.updateComplete;
    expect((i.value as FormData).getAll('due')).toEqual(['2026-11-21', '2026-11-28']);
    expect(i.flags).toEqual({});
  });

  it('mx-switch: like a checkbox', async () => {
    const { el } = await mount<MxSwitch>('<mx-switch name="notify" checked></mx-switch>');
    const i = fake(el);
    expect(i.value).toBe('on');
    el.checked = false;
    await el.updateComplete;
    expect(i.value).toBeNull();
    el.required = true;
    await el.updateComplete;
    expect(i.flags.valueMissing).toBe(true);
    el.formResetCallback();
    expect(el.checked).toBe(true);
    el.formDisabledCallback(true);
    await el.updateComplete;
    el.shadowRoot!.querySelector('button')!.click();
    expect(el.checked).toBe(true); /* a disabled fieldset keeps it as it is */
  });

  it('mx-button: submits the form ElementInternals names (its form attribute), resets with type=reset', async () => {
    const { form, el } = await mount<MxButton>('<mx-button type="submit">Save</mx-button>');
    const other = document.createElement('form');
    document.body.append(other);
    const own = vi.spyOn(form, 'requestSubmit').mockImplementation(() => {});
    const elsewhere = vi.spyOn(other, 'requestSubmit').mockImplementation(() => {});
    el.shadowRoot!.querySelector('button')!.click();
    expect(own).toHaveBeenCalledTimes(1);
    fake(el).formOverride = other; /* <mx-button form="other"> */
    el.shadowRoot!.querySelector('button')!.click();
    expect(elsewhere).toHaveBeenCalledTimes(1);
    const reset = vi.spyOn(other, 'reset');
    el.type = 'reset';
    await el.updateComplete;
    el.shadowRoot!.querySelector('button')!.click();
    expect(reset).toHaveBeenCalledTimes(1);
    el.formDisabledCallback(true);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('button')!.disabled).toBe(true);
  });

  it('mx-button without ElementInternals falls back to the nearest form', async () => {
    delete proto.attachInternals;
    try {
      const { form, el } = await mount<MxButton>('<mx-button type="submit">Save</mx-button>');
      const spy = vi.spyOn(form, 'requestSubmit').mockImplementation(() => {});
      el.shadowRoot!.querySelector('button')!.click();
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      proto.attachInternals = function (this: HTMLElement) { return new FakeInternals(this); };
    }
  });

  it('mx-checkbox: like a checkbox; reset to the checked attribute; a disabled fieldset keeps it', async () => {
    const { el } = await mount<MxCheckbox>('<mx-checkbox name="agree" value="yes" required></mx-checkbox>');
    const i = fake(el);
    expect(i.value).toBeNull();
    expect(i.flags.valueMissing).toBe(true);
    el.toggle();
    await el.updateComplete;
    expect([i.value, i.state, i.flags]).toEqual(['yes', 'on', {}]);
    el.formResetCallback();
    await el.updateComplete;
    expect(el.checked).toBe(false);
    el.formDisabledCallback(true);
    el.toggle();
    expect(el.checked).toBe(false);
    el.formStateRestoreCallback('on');
    expect(el.checked).toBe(true);
  });

  it('mx-radio-group: the value of a radio it has, required, reset', async () => {
    const { el } = await mount<MxRadioGroup>('<mx-radio-group name="size" value="m" required><mx-radio value="s"></mx-radio><mx-radio value="m"></mx-radio></mx-radio-group>');
    const i = fake(el);
    await el.updateComplete;
    expect(i.value).toBe('m');
    el.value = 'xl'; /* not one of the radios: nothing chosen */
    await el.updateComplete;
    expect(i.value).toBeNull();
    expect(i.flags.valueMissing).toBe(true);
    el.formResetCallback();
    await el.updateComplete;
    expect(el.value).toBe('m');
  });

  it('mx-combobox and mx-multiselect: value / repeated values, required, reset', async () => {
    const opts = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
    const { el } = await mount<MxCombobox>('<mx-combobox name="pick" value="a" required></mx-combobox>');
    el.options = opts;
    await el.updateComplete;
    const i = fake(el);
    expect(i.value).toBe('a');
    el.value = '';
    await el.updateComplete;
    expect(i.flags.valueMissing).toBe(true);
    el.formResetCallback();
    expect(el.value).toBe('a');
    const m = (await mount<MxMultiselect>('<mx-multiselect name="tags" required></mx-multiselect>')).el;
    m.options = opts;
    m.values = ['a', 'b'];
    await m.updateComplete;
    expect((fake(m).value as FormData).getAll('tags')).toEqual(['a', 'b']);
    m.formResetCallback();
    await m.updateComplete;
    expect(fake(m).flags.valueMissing).toBe(true);
  });

  it('mx-money-input: the decimal string, the currency under currency-name, range validity', async () => {
    const { el } = await mount<MxMoneyInput>('<mx-money-input name="sum" currency-name="cur" value="12.5" currency="UZS" max="100"></mx-money-input>');
    const i = fake(el);
    expect(el.value).toBe('12.50');
    expect([(i.value as FormData).get('sum'), (i.value as FormData).get('cur')]).toEqual(['12.50', 'UZS']);
    el.value = '150';
    await el.updateComplete;
    expect(i.flags).toEqual({ rangeOverflow: true });
    expect(i.message).toContain('100');
    el.formResetCallback();
    await el.updateComplete;
    expect(el.value).toBe('12.50');
    el.formStateRestoreCallback('3.00|EUR');
    expect([el.value, el.currency]).toEqual(['3.00', 'EUR']);
  });

  it('mx-date-range-picker: start-name / end-name', async () => {
    const { el } = await mount<MxDateRangePicker>('<mx-date-range-picker start-name="from" end-name="to"></mx-date-range-picker>');
    el.startDay = '2026-01-01';
    el.endDay = '2026-01-31';
    await el.updateComplete;
    const v = fake(el).value as FormData;
    expect([v.get('from'), v.get('to')]).toEqual(['2026-01-01', '2026-01-31']);
  });

  it('mx-file-drop: files under the name, required, reset', async () => {
    const { el } = await mount<MxFileDrop>('<mx-file-drop name="f" required multiple></mx-file-drop>');
    const i = fake(el);
    expect(i.flags.valueMissing).toBe(true);
    el.addFiles([new File(['x'], 'a.txt', { type: 'text/plain' })]);
    await el.updateComplete;
    expect(((i.value as FormData).get('f') as File).name).toBe('a.txt');
    el.formResetCallback();
    await el.updateComplete;
    expect(el.files).toEqual([]);
  });
});
