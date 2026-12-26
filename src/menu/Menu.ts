/**
 * The escape menu, a grown-up's: a gear in the corner of the screen, and pages of buttons over a game that stands still
 * (./pause.ts). What is on the pages is ./gameMenu.ts's; nothing here is about what the game teaches.
 *
 * The mouse only. It is DOM over the canvas, so no controller reaches it, and a click the keyboard made (Enter on a
 * button) does not count. While it is open the keyboard reaches nothing behind it: Esc closes it, from any page, and every other
 * key is dropped but the browser's own. Keys let go still get through, so that none stays down.
 */

import { CornerTag } from '../ui/cornerTag';

export interface MenuButton {
  label: string;
  onPick: () => void;
}

/** A picture with a few buttons under it. */
export interface MenuCard {
  picture: string;
  name: string;
  picks: MenuButton[];
}

export interface MenuPage {
  /** The page's name, for the tests. */
  id: string;
  title?: string;
  cards?: MenuCard[];
  buttons: MenuButton[];
}

export interface MenuHost {
  /** The page it opens on. */
  first(): MenuPage;
  /** Is there something to open it over? */
  mayOpen(): boolean;
  /** The game stands still, and goes on. */
  freeze(): void;
  thaw(): void;
}

const FONT = '"Segoe UI", system-ui, sans-serif';
/** The browser's own: reload, full screen, its tools. */
const BROWSERS = new Set(['F5', 'F11', 'F12']);

const CSS = `
#menu { position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center; background: rgba(14, 11, 26, 0.72); font-family: ${FONT}; user-select: none; cursor: default; }
#menu .panel { box-sizing: border-box; max-width: 96vw; max-height: 96vh; overflow: auto; padding: 22px 26px; border-radius: 18px; background: #f6f2e8; color: #222; box-shadow: 0 12px 50px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; gap: 12px; }
#menu h1 { margin: 0; font-size: 24px; font-weight: 700; text-align: center; }
#menu button { font: 600 20px ${FONT}; color: #222; background: #fff; border: 2px solid #b9b2a2; border-radius: 12px; padding: 11px 30px; cursor: pointer; }
#menu button:hover { background: #ffe9a8; border-color: #c99a1e; }
#menu .buttons { display: flex; flex-direction: column; gap: 10px; }
#menu .cards { display: grid; grid-template-columns: repeat(8, minmax(128px, 1fr)); gap: 10px; }
#menu .card { background: #fff; border-radius: 12px; padding: 6px 8px; display: flex; flex-direction: column; align-items: center; gap: 2px; }
#menu .card .picture { font-size: 38px; line-height: 1.2; }
#menu .card .name { font-size: 15px; font-weight: 600; white-space: nowrap; }
#menu .card .picks { display: flex; gap: 5px; }
#menu .card button { padding: 5px 12px; }
#menu-gear:hover { opacity: 1 !important; }
@media (max-width: 1240px) { #menu .cards { grid-template-columns: repeat(5, minmax(120px, 1fr)); } }
@media (max-width: 760px) { #menu .cards { grid-template-columns: repeat(3, 1fr); } }
`;

/** A quiet cogwheel, drawn: the emoji is a different one in every browser. */
const GEAR = '<svg viewBox="-12 -12 24 24" width="24" height="24" style="display:block"><g fill="#fff" stroke="#2a2040" stroke-width="1">'
  + [0, 45, 90, 135].map((a) => `<rect x="-2.4" y="-11" width="4.8" height="22" rx="1.4" transform="rotate(${a})"/>`).join('')
  + '</g><circle r="7.6" fill="#fff"/><circle r="3.2" fill="#2a2040"/></svg>';

export class EscapeMenu {
  private root: HTMLElement | null = null;
  private pageId = '';
  private readonly gear = new CornerTag('menu-gear', 'bottom-left', { pointerEvents: 'auto', cursor: 'pointer', opacity: '0.4', lineHeight: '0' });

  constructor(private readonly host: MenuHost) {}

  /** Once, before anything else listens for keys. */
  install(): void {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    window.addEventListener('keydown', (e) => this.onKey(e), true);
    const gear = this.gear.element;
    gear.innerHTML = GEAR;
    gear.title = 'Menu (Esc)';
    gear.addEventListener('mousedown', (e) => e.preventDefault());
    gear.addEventListener('click', (e) => e.detail > 0 && this.open());
  }

  /** The gear is there wherever the menu can open. */
  showGear(on: boolean): void {
    if (on === this.gear.shown) return;
    if (on) this.gear.show();
    else this.gear.hide();
  }

  /** The page it is on, or null while it is closed. */
  get page(): string | null {
    return this.root ? this.pageId : null;
  }

  open(): void {
    if (this.root || !this.host.mayOpen()) return;
    this.host.freeze();
    this.root = document.createElement('div');
    this.root.id = 'menu';
    // No click takes the page's focus from the game, and none marks text.
    this.root.addEventListener('mousedown', (e) => e.preventDefault());
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.appendChild(this.root);
    this.show(this.host.first());
  }

  close(): void {
    if (!this.root) return;
    this.root.remove();
    this.root = null;
    this.host.thaw();
  }

  /** Another page in place of this one. */
  show(page: MenuPage): void {
    if (!this.root) return;
    this.pageId = page.id;
    const panel = div('panel');
    if (page.title) panel.appendChild(Object.assign(document.createElement('h1'), { textContent: page.title }));
    if (page.cards) {
      const cards = div('cards');
      for (const c of page.cards) {
        const card = div('card');
        const picks = div('picks');
        picks.append(...c.picks.map(button));
        card.append(div('picture', c.picture), div('name', c.name), picks);
        cards.appendChild(card);
      }
      panel.appendChild(cards);
    }
    const buttons = div('buttons');
    buttons.append(...page.buttons.map(button));
    panel.appendChild(buttons);
    this.root.replaceChildren(panel);
  }

  private onKey(e: KeyboardEvent): void {
    const esc = e.key === 'Escape';
    if (!this.root) {
      if (!esc || e.repeat || !this.host.mayOpen()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.open();
      return;
    }
    e.stopImmediatePropagation();
    if (BROWSERS.has(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (esc && !e.repeat) this.close();
  }
}

function div(className: string, text = ''): HTMLElement {
  return Object.assign(document.createElement('div'), { className, textContent: text });
}

function button({ label, onPick }: MenuButton): HTMLElement {
  const b = Object.assign(document.createElement('button'), { type: 'button', tabIndex: -1, textContent: label });
  // `detail` counts the mouse's clicks: 0 is a key's.
  b.addEventListener('click', (e) => e.detail > 0 && onPick());
  return b;
}
