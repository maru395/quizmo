/** Minimal publish/subscribe hub. Services emit facts; views and components decide how to react. */
export class EventBus {
  #handlers = new Map();

  /** @returns {() => void} unsubscribe function */
  on(event, handler) {
    if (!this.#handlers.has(event)) this.#handlers.set(event, new Set());
    this.#handlers.get(event).add(handler);
    return () => this.#handlers.get(event)?.delete(handler);
  }

  emit(event, payload) {
    this.#handlers.get(event)?.forEach((handler) => {
      try { handler(payload); } catch (err) { console.error(`[bus] handler for "${event}" failed`, err); }
    });
  }
}
