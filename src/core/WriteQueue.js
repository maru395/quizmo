/** Runs background writes one at a time, in order, so quick answers never race each other. */
export class WriteQueue {
  #tail = Promise.resolve();
  #onError;

  constructor(onError = () => {}) {
    this.#onError = onError;
  }

  /** @param {() => Promise<unknown>} task */
  enqueue(task) {
    this.#tail = this.#tail.then(task).catch((err) => this.#onError(err));
    return this.#tail;
  }
}
