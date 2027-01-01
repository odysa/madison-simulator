import './bucky.css';
import {Vector3} from 'three';
import {icon} from './interface.js';

const EDGE = 14;

/**
 * Floating 3D-projected mascot speech bubble and compact proximity prompt for Bucky Badger.
 * Reuses Madverse's proven `#door-actions` + `.sit-nearby` layout lane for the prompt pill
 * so it never collides with HUD controls on desktop or mobile viewports.
 */
export class BuckyUI {
  constructor({hud, actions, onInteract}) {
    this.onInteract = onInteract;
    this.at = new Vector3();

    const field = document.createElement('div');
    field.id = 'bucky-talk';
    field.setAttribute('aria-live', 'polite');
    this.bubble = document.createElement('p');
    this.bubble.hidden = true;
    field.append(this.bubble);
    hud.prepend(field);

    this.button = document.createElement('button');
    this.button.id = 'bucky-near';
    this.button.type = 'button';
    this.button.className = 'glass sit-nearby';
    this.button.hidden = true;
    this.button.setAttribute('aria-keyshortcuts', 'E');
    this.button.title = 'Say hi to Bucky (E)';
    this.button.innerHTML = icon('Hand', 18) + '<span>High five Bucky</span><kbd>E</kbd>';
    this.button.addEventListener('click', () => this.onInteract?.());
    actions.append(this.button);

    this.lastText = '';
    this.box = null;
  }

  hide() {
    if (!this.bubble.hidden) {
      this.bubble.hidden = true;
      this.lastText = '';
    }
    this.button.hidden = true;
  }

  update(bucky, camera, {eligible = false, allowPrompt = false} = {}) {
    if (!bucky || bucky.sleeping || !eligible) {
      this.hide();
      return;
    }

    // Compact interaction prompt inside #door-actions (never overlaps #stick, .modes, #chat-preview, #hint)
    const showPrompt = allowPrompt && bucky.nearInteract;
    this.button.hidden = !showPrompt;

    // 3D-projected speech bubble above Bucky's head
    const text = bucky.speech || '';
    if (!text) {
      if (!this.bubble.hidden) {
        this.bubble.hidden = true;
        this.lastText = '';
      }
      return;
    }

    if (text !== this.lastText || this.bubble.hidden) {
      this.lastText = text;
      this.bubble.textContent = text;
      this.bubble.hidden = false;
      this.box = this.bubble.getBoundingClientRect();
    }

    camera.updateMatrixWorld();
    const p = bucky.headPosition(this.at).project(camera);
    const inFront = p.z >= -1 && p.z < 1 && Math.abs(p.x) < 1.04 && Math.abs(p.y) < 1.04;
    if (!inFront) {
      this.bubble.classList.add('offscreen');
      return;
    }
    this.bubble.classList.remove('offscreen');

    const {width, height} = this.box || this.bubble.getBoundingClientRect();
    const wide = innerWidth, tall = innerHeight;
    const x = (p.x + 1) * wide * 0.5;
    const y = (1 - p.y) * tall * 0.5;
    const topSafe = tall < 460 ? 58 : 74;
    const bottomSafe = tall < 460 ? 116 : (wide < 665 ? 168 : 132);
    const left = Math.max(EDGE, Math.min(wide - width - EDGE, x - width * 0.5));
    const top = Math.max(topSafe, Math.min(tall - height - bottomSafe, y - height - 14));
    this.bubble.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
    this.bubble.style.setProperty('--tail', Math.max(18, Math.min(width - 18, x - left)) + 'px');
  }
}
