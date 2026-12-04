import { LitElement } from 'lit';

/** Components render into the light DOM so the shared stylesheets in src/styles apply.
 * Reactive properties are declared with `static properties` and `declare` fields (no decorators). */
export class LightElement extends LitElement {
  protected createRenderRoot(): HTMLElement { return this }

  /** Dispatches a bubbling event other components can listen to. */
  protected emit<T>(name: string, detail?: T): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}
