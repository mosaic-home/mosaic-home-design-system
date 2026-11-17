import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createNavRail } from '../web/navigation/navRail.ts';
import { NavRail } from './index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ITEMS = [
  { id: 'home', label: 'Home', icon: 'home', iconSelected: 'home' },
  { id: 'lists', label: 'Lists', icon: 'list' },
];
const marked = (root: Element): string[] => [...root.querySelectorAll('[aria-current="page"]')].map((el) => el.textContent ?? '');

describe('nav rail with no current item', () => {
  it('marks nothing when value is null or missing (web)', () => {
    expect(marked(createNavRail({ items: ITEMS, value: null }).el)).toEqual([]);
    expect(marked(createNavRail({ items: ITEMS }).el)).toEqual([]);
  });

  it('clears and sets the current item (web)', () => {
    const rail = createNavRail({ items: ITEMS, value: 'home' });
    expect(marked(rail.el)).toEqual(['Home']);
    rail.setValue(null);
    expect(marked(rail.el)).toEqual([]);
    expect(rail.value()).toBe('');
    rail.setValue('lists');
    expect(marked(rail.el)).toEqual(['Lists']);
    rail.setValue('gone');
    expect(marked(rail.el)).toEqual(['Lists']);
  });

  it('still reports a press on an item while none is current', () => {
    const picked: string[] = [];
    const rail = createNavRail({ items: ITEMS, value: null, onChange: (id) => picked.push(id) });
    rail.el.querySelector<HTMLButtonElement>('.mh-nav-rail__item')!.click();
    expect(picked).toEqual(['home']);
    expect(marked(rail.el)).toEqual(['Home']);
  });

  it('renders the same DOM in React, with value null', async () => {
    const div = document.createElement('div');
    div.innerHTML = renderToStaticMarkup(<NavRail items={ITEMS} value={null} />);
    expect(marked(div)).toEqual([]);
    expect(div.firstElementChild!.outerHTML.replace(/ id="[^"]*"/g, '')).toBe(createNavRail({ items: ITEMS, value: null }).el.outerHTML.replace(/ id="[^"]*"/g, ''));

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => root.render(<NavRail items={ITEMS} value="lists" />));
    expect(marked(host)).toEqual(['Lists']);
    await act(async () => root.render(<NavRail items={ITEMS} value={null} />));
    expect(marked(host)).toEqual([]);
    await act(async () => root.unmount());
  });
});
