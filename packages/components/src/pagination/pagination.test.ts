import { afterEach, describe, expect, it, vi } from 'vitest';
import './pagination.js';
import type { LmPagination } from './pagination.js';

function createPagination(): LmPagination {
  const pagination = document.createElement('lm-pagination') as LmPagination;
  document.body.append(pagination);
  return pagination;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('lm-pagination', () => {
  it('renders boundary pages, siblings and ellipses', async () => {
    const pagination = createPagination();
    pagination.total = 12;
    pagination.page = 6;
    await pagination.updateComplete;

    expect(pagination.items).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 12]);
  });

  it('shows every page when the range is small', async () => {
    const pagination = createPagination();
    pagination.total = 5;
    pagination.page = 3;
    await pagination.updateComplete;

    expect(pagination.items).toEqual([1, 2, 3, 4, 5]);
  });

  it('changes page and emits lm-change', async () => {
    const pagination = createPagination();
    pagination.total = 12;
    pagination.page = 1;
    await pagination.updateComplete;
    const onChange = vi.fn();
    pagination.addEventListener('lm-change', onChange);

    const pageTwo = [
      ...(pagination.shadowRoot?.querySelectorAll<HTMLButtonElement>('.button') ?? []),
    ].find((button) => button.textContent?.trim() === '2');
    pageTwo?.click();
    await pagination.updateComplete;

    expect(pagination.page).toBe(2);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { page: 2, previousPage: 1 } }),
    );
  });

  it('disables previous, next and every control at the limits', async () => {
    const pagination = createPagination();
    pagination.total = 2;
    pagination.page = 1;
    await pagination.updateComplete;

    const prev = pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part="prev"]');
    const next = pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part="next"]');
    expect(prev?.disabled).toBe(true);
    expect(next?.disabled).toBe(false);

    pagination.page = 2;
    await pagination.updateComplete;
    expect(prev?.disabled).toBe(false);
    expect(next?.disabled).toBe(true);

    pagination.disabled = true;
    await pagination.updateComplete;
    for (const button of pagination.shadowRoot?.querySelectorAll<HTMLButtonElement>('button') ??
      []) {
      expect(button.disabled).toBe(true);
    }
  });

  it('clamps the page to the available range', async () => {
    const pagination = createPagination();
    pagination.total = 3;
    pagination.page = 99;
    await pagination.updateComplete;

    expect(pagination.page).toBe(3);
    pagination.page = -5;
    await pagination.updateComplete;
    expect(pagination.page).toBe(1);
  });

  it('ignores disabled or same-page clicks', async () => {
    const pagination = createPagination();
    pagination.total = 3;
    pagination.page = 1;
    await pagination.updateComplete;
    const onChange = vi.fn();
    pagination.addEventListener('lm-change', onChange);

    pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part="prev"]')?.click();
    await pagination.updateComplete;
    expect(onChange).not.toHaveBeenCalled();

    pagination.disabled = true;
    await pagination.updateComplete;
    pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part="next"]')?.click();
    await pagination.updateComplete;
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clamps invalid total, page, boundary and siblings values', async () => {
    const pagination = createPagination();
    pagination.total = Number.NaN;
    pagination.page = Number.NaN;
    pagination.boundary = Number.NaN;
    pagination.siblings = Number.NaN;
    await pagination.updateComplete;

    expect(pagination.items).toEqual([1]);
    expect(pagination.page).toBe(1);
  });

  it('handles prev, next, current and disabled clicks', async () => {
    const pagination = createPagination();
    pagination.total = 3;
    pagination.page = 2;
    await pagination.updateComplete;
    const onChange = vi.fn();
    pagination.addEventListener('lm-change', onChange);

    pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part="prev"]')?.click();
    await pagination.updateComplete;
    expect(pagination.page).toBe(1);

    pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part="next"]')?.click();
    await pagination.updateComplete;
    expect(pagination.page).toBe(2);

    pagination.shadowRoot?.querySelector<HTMLButtonElement>('[part~="current"]')?.click();
    await pagination.updateComplete;
    expect(onChange).toHaveBeenCalledTimes(2);

    pagination.disabled = true;
    await pagination.updateComplete;
    pagination.shadowRoot
      ?.querySelector<HTMLButtonElement>('[part~="button"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    (pagination as unknown as { setPage(page: number): void }).setPage(2);
    await pagination.updateComplete;
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
