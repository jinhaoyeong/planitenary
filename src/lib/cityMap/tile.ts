/** Reads a vector map tile (Mapbox Vector Tile, version 2): just what the model needs of it. */
export interface TileFeature {
  /** 1 points, 2 lines, 3 areas. */
  type: number;
  /** Each line or ring as x, y, x, y…, 0 to the layer's extent over the tile. */
  parts: number[][];
  props: Record<string, string | number>;
}
export interface TileLayer { extent: number; features: TileFeature[] }

export const readTile = (bytes: Uint8Array): Record<string, TileLayer> => {
  let at = 0;
  const text = new TextDecoder();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = () => {
    let value = 0;
    let scale = 1;
    let byte: number;
    do {
      byte = bytes[at];
      at += 1;
      value += (byte & 127) * scale;
      scale *= 128;
    } while (byte > 127);
    return value;
  };
  const signed = () => {
    const value = count();
    return value % 2 ? -(value + 1) / 2 : value / 2;
  };
  const words = () => {
    const length = count();
    at += length;
    return text.decode(bytes.subarray(at - length, at));
  };
  /** Goes past a field that is not needed. */
  const skip = (kind: number) => {
    if (kind === 0) count();
    else if (kind === 1) at += 8;
    else if (kind === 5) at += 4;
    else at += count();
  };
  /** Reads every field of a message; whatever `read` does not take is passed over. */
  const fields = (end: number, read: (field: number) => boolean) => {
    while (at < end) {
      const tag = count();
      if (!read(tag >> 3)) skip(tag & 7);
    }
  };
  const until = () => {
    const length = count();
    return at + length;
  };

  const layers: Record<string, TileLayer> = {};
  fields(bytes.length, (field) => {
    if (field !== 3) return false;
    const end = until();
    let name = '';
    let extent = 4096;
    const keys: string[] = [];
    const values: (string | number)[] = [];
    const starts: [number, number][] = [];
    fields(end, (inner) => {
      if (inner === 1) name = words();
      else if (inner === 2) {
        const stop = until();
        starts.push([at, stop]);
        at = stop;
      } else if (inner === 3) keys.push(words());
      else if (inner === 4) {
        const stop = until();
        let value: string | number = 0;
        fields(stop, (kind) => {
          if (kind === 1) value = words();
          else if (kind === 2) {
            value = view.getFloat32(at, true);
            at += 4;
          } else if (kind === 3) {
            value = view.getFloat64(at, true);
            at += 8;
          } else if (kind === 6) value = signed();
          else value = count();
          return true;
        });
        values.push(value);
      } else if (inner === 5) extent = count();
      else return false;
      return true;
    });
    const features = starts.map(([start, stop]): TileFeature => {
      at = start;
      const feature: TileFeature = { type: 0, parts: [], props: {} };
      fields(stop, (inner) => {
        if (inner === 2) {
          const last = until();
          while (at < last) {
            const key = keys[count()];
            feature.props[key] = values[count()];
          }
        } else if (inner === 3) feature.type = count();
        else if (inner === 4) {
          const last = until();
          let [x, y] = [0, 0];
          let part: number[] = [];
          while (at < last) {
            const command = count();
            // 1 lifts the pen, 2 draws on, 7 closes the ring.
            if ((command & 7) === 7) continue;
            for (let i = command >> 3; i > 0; i -= 1) {
              x += signed();
              y += signed();
              if ((command & 7) === 1) {
                part = [];
                feature.parts.push(part);
              }
              part.push(x, y);
            }
          }
        } else return false;
        return true;
      });
      return feature;
    });
    layers[name] = { extent, features };
    at = end;
    return true;
  });
  return layers;
};
