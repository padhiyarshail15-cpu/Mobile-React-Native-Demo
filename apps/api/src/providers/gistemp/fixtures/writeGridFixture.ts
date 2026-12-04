// Test helper: writes a tiny NetCDF3 classic file shaped like GISTEMP's gridded files.
// Spec: https://docs.unidata.ucar.edu/netcdf-c/current/file_format_specifications.html
// Only what the GISTEMP reader needs is supported: char/short/float/double, one record dimension.

type NcType = 'char' | 'short' | 'float' | 'double';

const TYPE_CODE: Record<NcType, number> = {
  char: 2,
  short: 3,
  float: 5,
  double: 6,
};
const TYPE_SIZE: Record<NcType, number> = {
  char: 1,
  short: 2,
  float: 4,
  double: 8,
};

const NC_DIMENSION = 0x0a;
const NC_VARIABLE = 0x0b;
const NC_ATTRIBUTE = 0x0c;

interface Attr {
  name: string;
  type: NcType;
  value: number | string;
}

interface Var {
  name: string;
  dims: number[];
  attrs: Attr[];
  type: NcType;
  values: number[];
  record: boolean;
}

const pad4 = (n: number) => Math.ceil(n / 4) * 4;

function int32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeInt32BE(value);
  return buffer;
}

function name(text: string): Buffer {
  const bytes = Buffer.from(text, 'utf8');
  const padded = Buffer.alloc(pad4(bytes.length));
  bytes.copy(padded);
  return Buffer.concat([int32(bytes.length), padded]);
}

function values(type: NcType, list: number[]): Buffer {
  const size = TYPE_SIZE[type];
  const buffer = Buffer.alloc(list.length * size);
  list.forEach((value, i) => {
    if (type === 'short') buffer.writeInt16BE(value, i * size);
    else if (type === 'float') buffer.writeFloatBE(value, i * size);
    else if (type === 'double') buffer.writeDoubleBE(value, i * size);
    else buffer.writeUInt8(value, i * size);
  });
  return buffer;
}

function attribute(attr: Attr): Buffer {
  const data =
    typeof attr.value === 'string'
      ? Buffer.from(attr.value, 'utf8')
      : values(attr.type, [attr.value]);
  const count = typeof attr.value === 'string' ? data.length : 1;
  const padded = Buffer.alloc(pad4(data.length));
  data.copy(padded);
  return Buffer.concat([
    name(attr.name),
    int32(TYPE_CODE[attr.type]),
    int32(count),
    padded,
  ]);
}

function attributeList(attrs: Attr[]): Buffer {
  if (attrs.length === 0) {
    return Buffer.concat([int32(0), int32(0)]);
  }
  return Buffer.concat([
    int32(NC_ATTRIBUTE),
    int32(attrs.length),
    ...attrs.map(attribute),
  ]);
}

export interface GridFixtureOptions {
  lat: number[];
  lon: number[];
  startYear: number;
  monthCount: number;
  // °C for (month index, lat index, lon index); null becomes the fill value.
  value: (t: number, i: number, j: number) => number | null;
  units?: string;
  timeUnits?: string;
  scale?: number;
  fill?: number;
  // Lets a test break the layout on purpose.
  dimensionOrder?: Array<'time' | 'lat' | 'lon'>;
  // Lets a test break the month sequence on purpose.
  timeValues?: number[];
}

// Builds the bytes of a file with variables lat, lon, time and tempanomaly(time, lat, lon).
export function writeGridFixture(options: GridFixtureOptions): Uint8Array {
  const {
    lat,
    lon,
    startYear,
    monthCount,
    value,
    units = 'K',
    timeUnits = 'days since 1800-01-01 00:00:00',
    scale = 0.01,
    fill = 32767,
    dimensionOrder = ['time', 'lat', 'lon'],
  } = options;

  const origin = Date.UTC(1800, 0, 1);
  const time =
    options.timeValues ??
    Array.from({ length: monthCount }, (_, t) => {
      const year = startYear + Math.floor(t / 12);
      const month = t % 12;
      return (Date.UTC(year, month, 15) - origin) / 86_400_000;
    });

  // Dimension ids: 0 = lat, 1 = lon, 2 = time (the record dimension, length 0 in the header).
  const dims: Array<{ name: string; size: number }> = [
    { name: 'lat', size: lat.length },
    { name: 'lon', size: lon.length },
    { name: 'time', size: 0 },
  ];
  const dimId = { lat: 0, lon: 1, time: 2 };

  const anomalies: number[] = [];
  for (let t = 0; t < monthCount; t += 1) {
    for (let i = 0; i < lat.length; i += 1) {
      for (let j = 0; j < lon.length; j += 1) {
        const v = value(t, i, j);
        anomalies.push(v === null ? fill : Math.round(v / scale));
      }
    }
  }

  const vars: Var[] = [
    {
      name: 'lat',
      dims: [dimId.lat],
      attrs: [{ name: 'units', type: 'char', value: 'degrees_north' }],
      type: 'float',
      values: lat,
      record: false,
    },
    {
      name: 'lon',
      dims: [dimId.lon],
      attrs: [{ name: 'units', type: 'char', value: 'degrees_east' }],
      type: 'float',
      values: lon,
      record: false,
    },
    {
      name: 'time',
      dims: [dimId.time],
      attrs: [{ name: 'units', type: 'char', value: timeUnits }],
      type: 'double',
      values: time,
      record: true,
    },
    {
      name: 'tempanomaly',
      dims: dimensionOrder.map(d => dimId[d]),
      attrs: [
        { name: 'units', type: 'char', value: units },
        { name: 'scale_factor', type: 'float', value: scale },
        { name: '_FillValue', type: 'short', value: fill },
      ],
      type: 'short',
      values: anomalies,
      record: true,
    },
  ];

  const cells = lat.length * lon.length;
  const vsize = (v: Var) =>
    pad4(
      v.record
        ? (v.name === 'time' ? 1 : cells) * TYPE_SIZE[v.type]
        : v.values.length * TYPE_SIZE[v.type]
    );

  const header = (begins: number[]) =>
    Buffer.concat([
      Buffer.from([0x43, 0x44, 0x46, 0x01]),
      int32(monthCount),
      int32(NC_DIMENSION),
      int32(dims.length),
      ...dims.flatMap(d => [name(d.name), int32(d.size)]),
      attributeList([]),
      int32(NC_VARIABLE),
      int32(vars.length),
      ...vars.flatMap((v, k) => [
        name(v.name),
        int32(v.dims.length),
        ...v.dims.map(int32),
        attributeList(v.attrs),
        int32(TYPE_CODE[v.type]),
        int32(vsize(v)),
        int32(begins[k]),
      ]),
    ]);

  // The header has a fixed size whatever the offsets are, so measure it once with zeros.
  const headerSize = header(vars.map(() => 0)).length;
  const fixed = vars.filter(v => !v.record);
  const records = vars.filter(v => v.record);

  const begins: number[] = [];
  let offset = headerSize;
  for (const v of fixed) {
    begins[vars.indexOf(v)] = offset;
    offset += vsize(v);
  }
  let inRecord = offset;
  for (const v of records) {
    begins[vars.indexOf(v)] = inRecord;
    inRecord += vsize(v);
  }

  const body: Buffer[] = [];
  for (const v of fixed) {
    const data = values(v.type, v.values);
    body.push(data, Buffer.alloc(vsize(v) - data.length));
  }
  for (let t = 0; t < monthCount; t += 1) {
    for (const v of records) {
      const per = v.name === 'time' ? 1 : cells;
      const data = values(v.type, v.values.slice(t * per, (t + 1) * per));
      body.push(data, Buffer.alloc(vsize(v) - data.length));
    }
  }

  return new Uint8Array(Buffer.concat([header(begins), ...body]));
}
