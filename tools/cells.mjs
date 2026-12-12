import {createHash} from "node:crypto";
import {readFile, writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";

export const SOURCE = {
  url: "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_admin_0_countries.geojson",
  sha256: "239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255",
};
export const COUNTRY = "DEU";
export const TARGET = fileURLToPath(new URL("../ansible/roles/web-app-weather/files/german-cells.json", import.meta.url));

export function verified(bytes, sha256) {
  const digest = createHash("sha256").update(bytes).digest("hex");
  if (digest !== sha256) {
    throw new Error(`sha256 ${digest}, expected ${sha256}`);
  }
  return bytes;
}

export function country(collection, code) {
  const feature = collection.features.find((candidate) => candidate.properties?.ADM0_A3 === code);
  if (!feature) {
    throw new Error(`no feature with ADM0_A3 ${code}`);
  }
  return feature;
}

export function rings(geometry) {
  return (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates).flat();
}

export const cellKey = (latitude, longitude) => `${(latitude / 10).toFixed(1)}/${(longitude / 10).toFixed(1)}`;

function crossings(edges, latitude) {
  return edges
    .filter(([[, y1], [, y2]]) => y1 > latitude !== y2 > latitude)
    .map(([[x1, y1], [x2, y2]]) => x1 + ((latitude - y1) * (x2 - x1)) / (y2 - y1));
}

const inside = (row, longitude) => row.filter((x) => x > longitude).length % 2 === 1;

const span = (values) => [
  Math.ceil(values.reduce((low, value) => Math.min(low, value), Infinity) * 10),
  Math.floor(values.reduce((high, value) => Math.max(high, value), -Infinity) * 10),
];

const steps = ([from, to]) => Array.from({length: Math.max(0, to - from + 1)}, (_, index) => from + index);

const sides = (index) => [(2 * index - 1) / 20, (2 * index + 1) / 20];

const around = (one, other) => steps([
  Math.ceil((20 * Math.min(one, other) - 1) / 2) - 1,
  Math.floor((20 * Math.max(one, other) + 1) / 2) + 1,
]);

function meets([[x1, y1], [x2, y2]], [west, east], [south, north]) {
  let [from, to] = [0, 1];
  for (const [p, q] of [[x1 - x2, x1 - west], [x2 - x1, east - x1], [y1 - y2, y1 - south], [y2 - y1, north - y1]]) {
    if (p === 0 && q < 0) {
      return false;
    }
    if (p < 0) {
      from = Math.max(from, q / p);
    } else if (p > 0) {
      to = Math.min(to, q / p);
    }
  }
  return from <= to;
}

function touched(edges) {
  const keys = new Set();
  for (const edge of edges) {
    const [[x1, y1], [x2, y2]] = edge;
    for (const latitude of around(y1, y2)) {
      for (const longitude of around(x1, x2)) {
        if (meets(edge, sides(longitude), sides(latitude))) {
          keys.add(cellKey(latitude, longitude));
        }
      }
    }
  }
  return keys;
}

export function cells(geometry) {
  const all = rings(geometry);
  const edges = all.flatMap((ring) => ring.map((point, index) => [point, ring[(index + 1) % ring.length]]));
  const points = all.flat();
  const border = touched(edges);
  const longitudes = steps(span(points.map(([longitude]) => longitude)));
  return steps(span(points.map(([, latitude]) => latitude))).flatMap((latitude) => {
    const row = crossings(edges, (2 * latitude - 1) / 20);
    return longitudes
      .map((longitude) => [longitude, cellKey(latitude, longitude)])
      .filter(([longitude, key]) => !border.has(key) && inside(row, (2 * longitude - 1) / 20))
      .map(([, key]) => key);
  });
}

export const listing = (keys) => `[\n${keys.map((key) => `  ${JSON.stringify(key)}`).join(",\n")}\n]\n`;

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function generate(path) {
  const bytes = path ? await readFile(path) : await download(SOURCE.url);
  const collection = JSON.parse(verified(bytes, SOURCE.sha256).toString("utf8"));
  return cells(country(collection, COUNTRY).geometry);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--fetch") {
    await writeFile(process.argv[3], verified(await download(SOURCE.url), SOURCE.sha256));
    console.log(`${process.argv[3]}: ${SOURCE.url}`);
  } else {
    const keys = await generate(process.argv[2]);
    await writeFile(TARGET, listing(keys));
    console.log(`${TARGET}: ${keys.length} cells of ${COUNTRY}`);
  }
}
