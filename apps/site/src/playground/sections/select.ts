// Generated from the playground demo sections. Each module owns its imports.
import '@lumbre-ui/components/option';
import '@lumbre-ui/components/select';
import type { LmSelect } from '@lumbre-ui/components';

const markup = `
    <section class="section" data-page="select">
      <h2>Select</h2>
      <div class="fields">
        <lm-select label="Plan" name="plan">
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="team" disabled>Team</option>
        </lm-select>
        <lm-select
          label="Plan"
          name="plan-placeholder"
          placeholder="Choose a plan"
          help-text="You can change this later."
        >
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </lm-select>
        <lm-select label="Required plan" name="plan-required" required>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </lm-select>
        <lm-select
          label="Plan"
          name="plan-invalid"
          invalid
          error-message="Select a plan to continue."
        >
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </lm-select>
        <lm-select label="Contact" name="contact">
          <lm-option value="ada" label="Ada Lovelace">
            <span slot="media" class="avatar">A</span>
            <span slot="label">Ada Lovelace</span>
            <span slot="description">ada@example.com</span>
            <span slot="selected"><strong>AL</strong> · ada@example.com</span>
          </lm-option>
          <lm-option value="alan" label="Alan Turing">
            <span slot="media" class="avatar">B</span>
            <span slot="label">Alan Turing</span>
            <span slot="description">alan@example.com</span>
            <span slot="selected"><strong>AT</strong> · alan@example.com</span>
          </lm-option>
        </lm-select>
      </div>
    </section>

    <section class="section" data-page="select">
      <h2>Configuration</h2>
      <div class="demo-controls">
        <lm-select id="select-size" label="Size" value="md">
          <option value="sm">Small</option>
          <option value="md">Medium</option>
          <option value="lg">Large</option>
        </lm-select>
        <lm-select id="select-presentation" label="Presentation" value="auto">
          <option value="auto">Auto</option>
          <option value="popover">Popover</option>
          <option value="sheet">Sheet</option>
        </lm-select>
        <lm-select id="select-state" label="State" value="normal">
          <option value="normal">Normal</option>
          <option value="disabled">Disabled</option>
          <option value="invalid">Invalid</option>
        </lm-select>
        <lm-select id="select-required" label="Required" value="no">
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </lm-select>
        <lm-select id="select-value" label="Value" value="free">
          <option value="">Placeholder</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="team">Team</option>
        </lm-select>
        <lm-select id="select-placeholder" label="Placeholder" value="Choose a plan">
          <option value="Choose a plan">Choose a plan</option>
          <option value="Select…">Select…</option>
        </lm-select>
        <lm-select id="select-help" label="Help text" value="You can change this later.">
          <option value="You can change this later.">Help text</option>
          <option value="none">None</option>
        </lm-select>
        <lm-select id="select-error" label="Error message" value="none">
          <option value="none">None</option>
          <option value="Select a plan to continue.">Custom error</option>
        </lm-select>
        <lm-select id="select-open" label="Open" value="no">
          <option value="no">Closed</option>
          <option value="yes">Open</option>
        </lm-select>
      </div>
      <div class="fields" style="margin-block-start: var(--lm-space-3)">
        <lm-select id="select-demo" label="Plan" name="plan">
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="team">Team</option>
        </lm-select>
      </div>
      <p id="select-status" class="muted"></p>
      <div class="fields" style="margin-block-start: var(--lm-space-4)">
        <lm-select label="Contact" name="contact">
          <lm-option value="ada" label="Ada Lovelace">
            <span slot="label">Ada Lovelace</span>
            <span slot="description">ada@example.com</span>
            <span slot="selected"><strong>AL</strong> · ada@example.com</span>
          </lm-option>
          <lm-option value="grace" label="Grace Hopper">
            <span slot="label">Grace Hopper</span>
            <span slot="description">grace@example.com</span>
            <span slot="selected"><strong>GH</strong> · grace@example.com</span>
          </lm-option>
        </lm-select>
      </div>
    </section>

`;

export function render(): string {
  return markup;
}

export function setup(): void {
  const selectDemo = document.querySelector<LmSelect>('#select-demo');
  const selectSize = document.querySelector<LmSelect>('#select-size');
  const selectPresentation = document.querySelector<LmSelect>('#select-presentation');
  const selectState = document.querySelector<LmSelect>('#select-state');
  const selectRequired = document.querySelector<LmSelect>('#select-required');
  const selectValue = document.querySelector<LmSelect>('#select-value');
  const selectPlaceholder = document.querySelector<LmSelect>('#select-placeholder');
  const selectHelp = document.querySelector<LmSelect>('#select-help');
  const selectError = document.querySelector<LmSelect>('#select-error');
  const selectOpen = document.querySelector<LmSelect>('#select-open');
  const selectStatus = document.querySelector<HTMLElement>('#select-status');

  function updateSelectDemo(): void {
    if (!selectDemo) return;
    const state = selectState?.value ?? 'normal';
    selectDemo.size = (selectSize?.value ?? 'md') as LmSelect['size'];
    selectDemo.presentation = (selectPresentation?.value ?? 'auto') as LmSelect['presentation'];
    selectDemo.disabled = state === 'disabled';
    selectDemo.invalid = state === 'invalid';
    selectDemo.required = selectRequired?.value === 'yes';
    selectDemo.value = selectValue?.value || '';
    selectDemo.placeholder = selectPlaceholder?.value || '';
    selectDemo.helpText = selectHelp?.value === 'none' ? '' : selectHelp?.value || '';
    selectDemo.errorMessage = selectError?.value === 'none' ? '' : selectError?.value || '';
    const shouldOpen = selectOpen?.value === 'yes';
    if (shouldOpen && !selectDemo.open) selectDemo.open = true;
    else if (!shouldOpen && selectDemo.open) selectDemo.open = false;
    if (selectStatus) {
      selectStatus.textContent = `${selectDemo.size} · ${selectDemo.presentation} · ${state} · value ${
        selectDemo.value || 'none'
      } · ${selectDemo.required ? 'required' : 'optional'} · ${
        selectDemo.helpText ? 'help' : 'no help'
      } · ${selectDemo.errorMessage || 'no custom error'} · ${selectDemo.open ? 'open' : 'closed'}`;
    }
  }

  for (const select of [
    selectSize,
    selectPresentation,
    selectState,
    selectRequired,
    selectValue,
    selectPlaceholder,
    selectHelp,
    selectError,
    selectOpen,
  ]) {
    select?.addEventListener('lm-change', updateSelectDemo);
  }
  updateSelectDemo();

  selectDemo?.addEventListener('lm-change', (event) => {
    if (selectStatus) {
      selectStatus.textContent = `selected: ${(event as CustomEvent<{ value: string }>).detail.value}`;
    }
  });
  selectDemo?.addEventListener('lm-open', (event) => {
    if (selectOpen) selectOpen.value = 'yes';
    if (selectStatus) {
      selectStatus.textContent = `open · ${(event as CustomEvent<{ presentation: string }>).detail.presentation}`;
    }
  });
  selectDemo?.addEventListener('lm-close', () => {
    if (selectOpen) selectOpen.value = 'no';
  });
}
