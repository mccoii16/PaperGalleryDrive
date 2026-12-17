import { Buffer } from "node:buffer";
// SQLite-backed synchronous KV. Separate the media list from frequently
// modified analytics. Unchanged chunks cost no database writes.
const CHUNK = 256 * 1024;
export class Studio {
  constructor(storage) {
    this.storage = storage;
    this.kv = storage.kv;
    this.saved = new Map();
  }

  load() {
    const manifest = this.kv.get('studio:v1');
    if (!manifest) return null;
    const data = {};
    for (const [field, count] of Object.entries(manifest)) {
      const chunks = [];
      for (let n = 0; n < count; n++) {
        const key = field + ':' + n;
        const value = this.kv.get(key);
        if (typeof value !== 'string') throw new Error('Missing studio data');
        this.saved.set(key, value);
        chunks.push(value);
      }
      data[field] = JSON.parse(chunks.join(''));
    }
    this.manifest = manifest;
    return data;
  }

  save(data) {
    const next = new Map();
    const manifest = {};
    for (const [field, rows] of Object.entries(data)) {
      const text = JSON.stringify(rows);
      let count = 0;
      for (let i = 0; i < text.length;) {
        let end = Math.min(i + CHUNK, text.length);
        if (end < text.length && /[\uD800-\uDBFF]/.test(text[end-1])) end--;
        next.set(field + ':' + count++, text.slice(i, end));
        i = end;
      }
      manifest[field] = count;
    }
    this.storage.transactionSync(() => {
      for (const [key, value] of next) {
        if (this.saved.get(key) !== value) this.kv.put(key, value);
      }
      for (const key of this.saved.keys()) if (!next.has(key)) this.kv.delete(key);
      if (JSON.stringify(manifest) !== JSON.stringify(this.manifest)) {
        this.kv.put('studio:v1', manifest);
      }
    });
    this.manifest = manifest;
    this.saved = next;
  }

  getLogo(id) {
    const count = this.kv.get('logo:' + id);
    if (!count) return null;
    const parts = [];
    for (let i = 0; i < count; i++) parts.push(this.kv.get('logo:' + id + ':' + i));
    return Buffer.concat(parts);
  }

  saveLogo(id, bytes) {
    this.storage.transactionSync(() => {
      let i = 0;
      for (let p = 0; p < bytes.length; p += CHUNK) {
        this.kv.put('logo:' + id + ':' + i++, Uint8Array.from(bytes.subarray(p, p + CHUNK)));
      }
      this.kv.put('logo:' + id, i);
    });
  }

  removeLogo(id) {
    const count = this.kv.get('logo:' + id);
    this.storage.transactionSync(() => {
      for (let i = 0; i < count; i++) this.kv.delete('logo:' + id + ':' + i);
      this.kv.delete('logo:' + id);
    });
  }
}
