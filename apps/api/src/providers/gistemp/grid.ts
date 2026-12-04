import { NetCDFReader } from 'netcdfjs';

import { GistempError } from './errors';

// Reads a GISTEMP gridded NetCDF file (NetCDF3 classic; see docs/climatelens/GISTEMP_SPIKE.md).
// netcdfjs parses the header; the anomalies themselves are read straight from the bytes, one cell
// at a time, because decoding the whole variable would build ~28 million JavaScript numbers.

export interface YearMonth {
  year: number;
  month: number;
}

export interface GridCell {
  latIndex: number;
  lonIndex: number;
  // The centre of the cell, in degrees.
  lat: number;
  lon: number;
}

export interface AnomalyGrid {
  months: YearMonth[];
  nearestCell(lat: number, lon: number): GridCell;
  // One value per entry of `months`, in °C; null where GISTEMP has no value.
  series(cell: GridCell): Array<number | null>;
}

const SHORT_BYTES = 2;
const TIME_UNITS = /^days since (\d{4})-(\d{2})-(\d{2})/;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Attribute {
  name: string;
  value: number | string;
}

const invalid = (message: string) =>
  new GistempError('invalid_file', `GISTEMP file: ${message}`);

function attribute(
  variable: { attributes: unknown },
  name: string
): number | string | undefined {
  return (variable.attributes as Attribute[]).find(a => a.name === name)?.value;
}

function numbers(reader: NetCDFReader, name: string): number[] {
  return reader.getDataVariable(name).map(value => Number(value));
}

export function readAnomalyGrid(data: Uint8Array): AnomalyGrid {
  let reader: NetCDFReader;
  try {
    reader = new NetCDFReader(data);
  } catch {
    throw invalid('not a NetCDF3 file');
  }

  const byName = new Map(reader.variables.map(v => [v.name, v]));
  for (const name of ['lat', 'lon', 'time', 'tempanomaly']) {
    if (!byName.has(name)) {
      throw invalid(`variable "${name}" is missing`);
    }
  }
  const anomaly = byName.get('tempanomaly')!;

  const dimensionNames = anomaly.dimensions.map(
    id => reader.dimensions[id]?.name
  );
  if (dimensionNames.join(',') !== 'time,lat,lon') {
    throw invalid(
      `tempanomaly has dimensions (${dimensionNames.join(
        ', '
      )}), expected (time, lat, lon)`
    );
  }
  if (anomaly.type !== 'short') {
    throw invalid(`tempanomaly is ${anomaly.type}, expected short`);
  }
  // GISS reports anomalies in K. A difference of 1 K is a difference of 1 °C.
  const units = attribute(anomaly, 'units');
  if (units !== 'K') {
    throw invalid(`tempanomaly is in "${String(units)}", expected "K"`);
  }
  const scale = Number(attribute(anomaly, 'scale_factor') ?? 1);
  const fillAttribute = attribute(anomaly, '_FillValue');
  const fill = fillAttribute === undefined ? null : Number(fillAttribute);
  if (!Number.isFinite(scale) || scale <= 0) {
    throw invalid('tempanomaly has no usable scale_factor');
  }

  const timeUnits = attribute(byName.get('time')!, 'units');
  const origin = TIME_UNITS.exec(String(timeUnits ?? ''));
  if (!origin) {
    throw invalid(
      `time is in "${String(timeUnits)}", expected days since a date`
    );
  }
  const originMs = Date.UTC(
    Number(origin[1]),
    Number(origin[2]) - 1,
    Number(origin[3])
  );

  const lat = numbers(reader, 'lat');
  const lon = numbers(reader, 'lon');
  const months = numbers(reader, 'time').map(days => {
    const date = new Date(originMs + days * DAY_MS);
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
  });

  // The series code relies on one entry per month, with no gaps and no repeats.
  for (let i = 1; i < months.length; i += 1) {
    const previous = months[i - 1];
    const expected =
      previous.month === 12
        ? { year: previous.year + 1, month: 1 }
        : { year: previous.year, month: previous.month + 1 };
    if (
      months[i].year !== expected.year ||
      months[i].month !== expected.month
    ) {
      throw invalid('the months in "time" are not consecutive');
    }
  }

  const cellsPerMonth = lat.length * lon.length;
  const recordStep = anomaly.record
    ? reader.recordDimension.recordStep
    : cellsPerMonth * SHORT_BYTES;
  if (!recordStep) {
    throw invalid('the record size is unknown');
  }
  const step: number = recordStep;
  const lastByte =
    anomaly.offset + (months.length - 1) * step + cellsPerMonth * SHORT_BYTES;
  if (months.length > 0 && lastByte > data.byteLength) {
    throw invalid('the file is shorter than its header says');
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);

  function nearestCell(pointLat: number, pointLon: number): GridCell {
    let latIndex = 0;
    lat.forEach((value, index) => {
      if (Math.abs(value - pointLat) < Math.abs(lat[latIndex] - pointLat)) {
        latIndex = index;
      }
    });
    // Longitude wraps around: 179 and -179 are 2° apart, not 358°.
    const lonDistance = (value: number) => {
      const d = Math.abs(value - pointLon) % 360;
      return Math.min(d, 360 - d);
    };
    let lonIndex = 0;
    lon.forEach((value, index) => {
      if (lonDistance(value) < lonDistance(lon[lonIndex])) {
        lonIndex = index;
      }
    });
    return { latIndex, lonIndex, lat: lat[latIndex], lon: lon[lonIndex] };
  }

  function series(cell: GridCell): Array<number | null> {
    const within = (cell.latIndex * lon.length + cell.lonIndex) * SHORT_BYTES;
    return months.map((_, index) => {
      // NetCDF3 stores numbers big-endian.
      const raw = view.getInt16(anomaly.offset + index * step + within, false);
      if (fill !== null && raw === fill) {
        return null;
      }
      // scale_factor is a float32 (0.0099999998), so the product is rounded back to its real precision.
      return Math.round(raw * scale * 10_000) / 10_000;
    });
  }

  return { months, nearestCell, series };
}
