import CRC32 from 'crc-32';

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

function arrayBufferToUint8Array(buffer: ArrayBuffer): Uint8Array {
  return new Uint8Array(buffer);
}

function uint8ArrayToArrayBuffer(uint8Array: Uint8Array): ArrayBuffer {
  return uint8Array.buffer.slice(uint8Array.byteOffset, uint8Array.byteOffset + uint8Array.byteLength) as ArrayBuffer;
}

function getUint32(data: Uint8Array, offset: number): number {
  return (data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3];
}

function setUint32(data: Uint8Array, offset: number, value: number) {
  data[offset] = (value >>> 24) & 0xFF;
  data[offset + 1] = (value >>> 16) & 0xFF;
  data[offset + 2] = (value >>> 8) & 0xFF;
  data[offset + 3] = value & 0xFF;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  setUint32(chunk, 0, data.length);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  
  // CRC32
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(typeBytes, 0);
  crcData.set(data, 4);
  const crc = CRC32.buf(crcData) >>> 0;
  setUint32(chunk, 8 + data.length, crc);
  
  return chunk;
}

export function writeMessageToPng(pngData: ArrayBuffer, message: string): ArrayBuffer {
  const raw = new Uint8Array(pngData);
  if (raw.length < 8 || !PNG_SIGNATURE.every((b, i) => b === raw[i])) {
    throw new Error("Arquivo não é um PNG válido.");
  }

  let offset = 8;
  let ihdrEnd = -1;

  while (offset + 12 <= raw.length) {
    const length = getUint32(raw, offset);
    const type = new TextDecoder().decode(raw.slice(offset + 4, offset + 8));
    const chunkEnd = offset + 12 + length;

    if (type === 'IHDR') {
      ihdrEnd = chunkEnd;
      break;
    }
    offset = chunkEnd;
  }

  if (ihdrEnd === -1) {
    throw new Error("PNG sem chunk IHDR.");
  }

  const payload = new TextEncoder().encode(message);
  const prstChunk = makeChunk('prSt', payload);

  const newRaw = new Uint8Array(raw.length + prstChunk.length);
  newRaw.set(raw.slice(0, ihdrEnd), 0);
  newRaw.set(prstChunk, ihdrEnd);
  newRaw.set(raw.slice(ihdrEnd), ihdrEnd + prstChunk.length);

  return uint8ArrayToArrayBuffer(newRaw);
}

export function readMessageFromPng(pngData: ArrayBuffer): string | null {
  const raw = new Uint8Array(pngData);
  if (raw.length < 8 || !PNG_SIGNATURE.every((b, i) => b === raw[i])) {
    throw new Error("Arquivo não é um PNG válido.");
  }

  let offset = 8;
  while (offset + 12 <= raw.length) {
    const length = getUint32(raw, offset);
    const type = new TextDecoder().decode(raw.slice(offset + 4, offset + 8));
    const chunkEnd = offset + 12 + length;

    if (type === 'prSt') {
      const data = raw.slice(offset + 8, offset + 8 + length);
      return new TextDecoder().decode(data);
    }
    offset = chunkEnd;
  }
  return null;
}
