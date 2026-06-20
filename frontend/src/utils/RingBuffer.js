export class RingBuffer {
  constructor(capacity) {
    this.capacity = capacity;
    this.buffer = new Array(capacity);
    this.head = 0;
    this.tail = 0;
    this.length = 0;
  }

  push(item) {
    if (this.length === this.capacity) {
      this.head = (this.head + 1) % this.capacity;
    } else {
      this.length++;
    }
    this.buffer[this.tail] = item;
    this.tail = (this.tail + 1) % this.capacity;
  }

  get(index) {
    if (index < 0 || index >= this.length) return undefined;
    return this.buffer[(this.head + index) % this.capacity];
  }

  toArray() {
    const result = new Array(this.length);
    for (let i = 0; i < this.length; i++) {
      result[i] = this.buffer[(this.head + i) % this.capacity];
    }
    return result;
  }

  getLast(n = 1) {
    const count = Math.min(n, this.length);
    const result = new Array(count);
    for (let i = 0; i < count; i++) {
      result[i] = this.get(this.length - count + i);
    }
    return result;
  }

  clear() {
    this.head = 0;
    this.tail = 0;
    this.length = 0;
  }
}

export function createHistoryBuffer(size = 500) {
  return new RingBuffer(size);
}
