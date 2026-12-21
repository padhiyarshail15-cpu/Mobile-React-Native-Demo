import { NetCDFReader } from 'netcdfjs';

import { CruError } from './errors';

// Reads a CRU TS gridded NetCDF file (NetCDF3 classic; see docs/climatelens/CRU_TS_SPIKE.md).
// netcdfjs parses the header; values are read straight from the bytes, one cell at a time, because
// decoding a whole decade would build tens of millions of JavaScript numbers.

export interface RainCell {
  latIndex: number;
  lonIndex: number;
  // The centre of the cell, in degrees.
  lat: number;
  lon: number;
}

export interface RainMonth {
  year: number;
  month: number;
  // Total rain in mm; null where CRU has no value.
  value: number | null;
  // How many rain gauges contributed. 0 means CRU filled in the long-term average.
  stations: number;
}

export interface RainGrid {
  // The nearest cell with data within MAX_CELL_DEGREES, or null when there is none.
  nearestCell(lat: number, lon: number): RainCell | null;
  series(cell: RainCell): RainMonth[];
}

// How far a coastal place may look for a land cell, in degrees of latitude or longitude.
export const MAX_CELL_DEGREES = 1;

const CELL_BYTES = 4;
// CRU marks "no value" with about 9.97e36.
const FILL_THRESHOLD = 1e35;
const TIME_UNITS = /^days since (\d{4})-(\d{1,2})-(\d{1,2})/;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Attribute {
  name: string;
  value: number | string;
}

const invalid = (message: string) =>
  new CruError('invalid_file', `CRU file: ${message}`);

function attribute(
  variable: { attributes: unknown },
  name: string
): number | string | undefined {
  return (variable.attributes as Attribute[]).find(a => a.name === name)?.value;
}

export function readRainGrid(data: Uint8Array): RainGrid {
  let reader: NetCDFReader;
  try {
    reader = new NetCDFReader(data);
  } catch {
    throw invalid('not a NetCDF3 file');
  }

  const variable = (name: string) => {
    const found = reader.variables.find(v => v.name === name);
    if (!found) {
      throw invalid(`variable "${name}" is missing`);
    }
    return found;
  };
  const rain = variable('pre');
  const gauges = variable('stn');
  const time = variable('time');

  const dimensions = rain.dimensions.map(id => reader.dimensions[id]?.name);
  if (dimensions.join(',') !== 'time,lat,lon') {
    throw invalid(`pre has dimensions (${dimensions.join(', ')})`);
  }
  if (rain.type !== 'float' || gauges.type !== 'int') {
    throw invalid(`pre is ${rain.type} and stn is ${gauges.type}`);
  }
  const units = attribute(rain, 'units');
  if (units !== 'mm/month') {
    throw invalid(`pre is in "${String(units)}", expected "mm/month"`);
  }
  const origin = TIME_UNITS.exec(String(attribute(time, 'units') ?? ''));
  if (!origin) {
    throw invalid('time is not in days since a date');
  }
  const originMs = Date.UTC(
    Number(origin[1]),
    Number(origin[2]) - 1,
    Number(origin[3])
  );

  const numbers = (name: string) =>
    reader.getDataVariable(name).map(value => Number(value));
  const lats = numbers('lat');
  const lons = numbers('lon');
  const months = numbers('time').map(days => {
    const date = new Date(originMs + days * DAY_MS);
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
  });

  const step = reader.recordDimension.recordStep;
  if (!step) {
    throw invalid('the record size is unknown');
  }
  const recordBytes: number = step;
  const lastByte =
    Math.max(rain.offset, gauges.offset) +
    (months.length - 1) * recordBytes +
    lats.length * lons.length * CELL_BYTES;
  if (months.length > 0 && lastByte > data.byteLength) {
    throw invalid('the file is shorter than its header says');
  }
  // NetCDF3 stores numbers big-endian.
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const position = (offset: number, record: number, cell: RainCell) =>
    offset +
    record * recordBytes +
    (cell.latIndex * lons.length + cell.lonIndex) * CELL_BYTES;

  const rainAt = (record: number, cell: RainCell): number | null => {
    const value = view.getFloat32(position(rain.offset, record, cell), false);
    return value > FILL_THRESHOLD ? null : value;
  };

  function nearestCell(lat: number, lon: number): RainCell | null {
    // Longitude wraps around: 179.75 and -179.75 are 0.5° apart.
    const lonDistance = (value: number) => {
      const d = Math.abs(value - lon) % 360;
      return Math.min(d, 360 - d);
    };
    const candidates: (RainCell & { distance: number })[] = [];
    lats.forEach((cellLat, latIndex) => {
      const dLat = Math.abs(cellLat - lat);
      if (dLat > MAX_CELL_DEGREES) {
        return;
      }
      lons.forEach((cellLon, lonIndex) => {
        const dLon = lonDistance(cellLon);
        if (dLon > MAX_CELL_DEGREES) {
          return;
        }
        // A degree of longitude is shorter away from the equator.
        const east = dLon * Math.cos((lat * Math.PI) / 180);
        candidates.push({
          latIndex,
          lonIndex,
          lat: cellLat,
          lon: cellLon,
          distance: dLat ** 2 + east ** 2,
        });
      });
    });
    const found = candidates
      .sort((a, b) => a.distance - b.distance)
      .find(cell => rainAt(0, cell) !== null);
    return found
      ? {
          latIndex: found.latIndex,
          lonIndex: found.lonIndex,
          lat: found.lat,
          lon: found.lon,
        }
      : null;
  }

  function series(cell: RainCell): RainMonth[] {
    return months.map((month, record) => {
      const value = rainAt(record, cell);
      return {
        ...month,
        // CRU is precise to 0.1 mm; the rest is float noise.
        value: value === null ? null : Math.round(value * 10) / 10,
        stations: view.getInt32(position(gauges.offset, record, cell), false),
      };
    });
  }

  return { nearestCell, series };
}
