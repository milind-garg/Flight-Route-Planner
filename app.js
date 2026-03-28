const STORAGE_KEY = "flightRoutePlanner.graph.v1";

class FlightGraph {
  constructor() {
    this.cityIndex = new Map();
    this.cityName = [];
    this.edges = [];
    this.adjList = new Map();
  }

  rebuildCityIndex() {
    this.cityIndex.clear();
    this.cityName.forEach((city, idx) => this.cityIndex.set(city, idx));
  }

  rebuildAdjList() {
    this.adjList = new Map();
    this.cityName.forEach((city) => this.adjList.set(city, []));

    for (const edge of this.edges) {
      if (this.adjList.has(edge.from) && this.adjList.has(edge.to)) {
        this.adjList.get(edge.from).push({ to: edge.to, cost: edge.cost });
      }
    }
  }

  addCity(city) {
    if (this.cityIndex.has(city)) {
      return false;
    }

    this.cityIndex.set(city, this.cityName.length);
    this.cityName.push(city);
    this.adjList.set(city, []);
    return true;
  }

  removeCity(city) {
    if (!this.cityIndex.has(city)) {
      return false;
    }

    this.cityName = this.cityName.filter((c) => c !== city);
    this.edges = this.edges.filter((e) => e.from !== city && e.to !== city);

    this.rebuildCityIndex();
    this.rebuildAdjList();
    return true;
  }

  addRoute(from, to, distance, cost, duration) {
    if (!this.cityIndex.has(from) || !this.cityIndex.has(to)) {
      return false;
    }

    this.edges.push({ from, to, distance, cost, duration });
    this.adjList.get(from).push({ to, cost });
    return true;
  }

  removeRoute(from, to) {
    const before = this.edges.length;
    this.edges = this.edges.filter((e) => !(e.from === from && e.to === to));

    if (this.edges.length === before) {
      return false;
    }

    this.rebuildAdjList();
    return true;
  }

  numCities() {
    return this.cityName.length;
  }

  toSerializable() {
    return {
      cities: [...this.cityName],
      routes: this.edges.map((edge) => ({ ...edge })),
    };
  }

  loadFromObject(data) {
    if (!data || !Array.isArray(data.cities) || !Array.isArray(data.routes)) {
      return false;
    }

    const nextCities = [];
    const citySet = new Set();
    for (const rawCity of data.cities) {
      if (typeof rawCity !== "string") {
        continue;
      }
      const city = rawCity.trim();
      if (!city || citySet.has(city)) {
        continue;
      }
      citySet.add(city);
      nextCities.push(city);
    }

    if (nextCities.length === 0) {
      return false;
    }

    const nextEdges = [];
    for (const rawEdge of data.routes) {
      const from = rawEdge?.from;
      const to = rawEdge?.to;
      const distance = Number(rawEdge?.distance);
      const cost = Number(rawEdge?.cost);
      const duration = Number(rawEdge?.duration);

      if (
        typeof from !== "string" ||
        typeof to !== "string" ||
        !citySet.has(from) ||
        !citySet.has(to) ||
        !Number.isFinite(distance) ||
        !Number.isFinite(cost) ||
        !Number.isFinite(duration) ||
        distance <= 0 ||
        cost <= 0 ||
        duration <= 0
      ) {
        continue;
      }

      nextEdges.push({
        from,
        to,
        distance: Math.trunc(distance),
        cost: Math.trunc(cost),
        duration: Math.trunc(duration),
      });
    }

    this.cityName = nextCities;
    this.edges = nextEdges;
    this.rebuildCityIndex();
    this.rebuildAdjList();
    return true;
  }
}

function loadDefaultData(graph) {
  const cities = [
    "Delhi",
    "Mumbai",
    "Dubai",
    "London",
    "New York",
    "Tokyo",
    "Singapore",
    "Paris",
    "Sydney",
    "Toronto",
  ];

  for (const city of cities) {
    graph.addCity(city);
  }

  const routes = [
    ["Delhi", "Dubai", 2194, 180, 195],
    ["Delhi", "Singapore", 4152, 300, 330],
    ["Delhi", "London", 6740, 550, 510],
    ["Mumbai", "Dubai", 1939, 160, 180],
    ["Mumbai", "London", 7194, 520, 540],
    ["Dubai", "London", 5500, 400, 420],
    ["Dubai", "New York", 11020, 750, 810],
    ["Dubai", "Tokyo", 7960, 620, 600],
    ["London", "New York", 5570, 450, 420],
    ["London", "Paris", 340, 80, 75],
    ["London", "Toronto", 5726, 500, 480],
    ["New York", "Toronto", 551, 150, 100],
    ["New York", "Tokyo", 10836, 700, 780],
    ["Singapore", "Tokyo", 5313, 400, 390],
    ["Singapore", "Sydney", 6310, 450, 450],
    ["Tokyo", "Sydney", 7823, 580, 570],
    ["Paris", "New York", 5837, 470, 450],
    ["Toronto", "London", 5726, 510, 490],
  ];

  for (const [from, to, d, c, dur] of routes) {
    graph.addRoute(from, to, d, c, dur);
  }
}

function bellmanFord(graph, src) {
  const n = graph.numCities();
  const inf = Number.MAX_SAFE_INTEGER;
  const dist = Array(n).fill(inf);
  const prev = Array(n).fill("");

  if (!graph.cityIndex.has(src)) {
    return { dist, prev };
  }

  dist[graph.cityIndex.get(src)] = 0;

  for (let i = 0; i < n - 1; i += 1) {
    for (const edge of graph.edges) {
      const u = graph.cityIndex.get(edge.from);
      const v = graph.cityIndex.get(edge.to);
      if (dist[u] !== inf && dist[u] + edge.cost < dist[v]) {
        dist[v] = dist[u] + edge.cost;
        prev[v] = edge.from;
      }
    }
  }

  return { dist, prev };
}

function reconstructPath(graph, prev, src, dst) {
  const path = [];
  if (!graph.cityIndex.has(dst)) {
    return path;
  }

  let cur = dst;
  while (cur !== src && cur !== "") {
    path.push(cur);
    cur = prev[graph.cityIndex.get(cur)];
  }

  if (cur === src) {
    path.push(src);
    path.reverse();
    return path;
  }

  return [];
}

function bfsFewestStops(graph, src, dst) {
  if (!graph.cityIndex.has(src) || !graph.cityIndex.has(dst)) {
    return [];
  }

  const visited = new Map();
  const queue = [];
  queue.push(src);
  visited.set(src, "");

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === dst) {
      break;
    }

    const neighbors = graph.adjList.get(cur) || [];
    for (const n of neighbors) {
      if (!visited.has(n.to)) {
        visited.set(n.to, cur);
        queue.push(n.to);
      }
    }
  }

  if (!visited.has(dst)) {
    return [];
  }

  const path = [];
  let cur = dst;
  while (cur !== "") {
    path.push(cur);
    cur = visited.get(cur);
  }
  path.reverse();
  return path;
}

function calculateMetrics(graph, path) {
  let totalCost = 0;
  let totalDistance = 0;
  let totalDuration = 0;

  for (let i = 0; i < path.length - 1; i += 1) {
    const from = path[i];
    const to = path[i + 1];
    const edge = graph.edges.find((e) => e.from === from && e.to === to);
    if (edge) {
      totalCost += edge.cost;
      totalDistance += edge.distance;
      totalDuration += edge.duration;
    }
  }

  return { totalCost, totalDistance, totalDuration };
}

function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

function saveToLocalStorage(graph) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(graph.toSerializable()));
}

function loadFromLocalStorage(graph) {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return false;
  }

  try {
    const parsed = JSON.parse(raw);
    return graph.loadFromObject(parsed);
  } catch {
    return false;
  }
}

const graph = new FlightGraph();
if (!loadFromLocalStorage(graph)) {
  loadDefaultData(graph);
  saveToLocalStorage(graph);
}

const sourceEl = document.getElementById("source");
const destinationEl = document.getElementById("destination");
const resultPanel = document.getElementById("resultPanel");
const routesBody = document.getElementById("routesBody");
const graphSvg = document.getElementById("graphSvg");

const btnCheapest = document.getElementById("btnCheapest");
const btnFewest = document.getElementById("btnFewest");
const btnRefresh = document.getElementById("btnRefresh");
const btnRefreshViz = document.getElementById("btnRefreshViz");
const btnSaveFile = document.getElementById("btnSaveFile");
const loadGraphFile = document.getElementById("loadGraphFile");

const addCityForm = document.getElementById("addCityForm");
const newCityName = document.getElementById("newCityName");
const removeCityForm = document.getElementById("removeCityForm");
const removeCityName = document.getElementById("removeCityName");

const addRouteForm = document.getElementById("addRouteForm");
const routeFrom = document.getElementById("routeFrom");
const routeTo = document.getElementById("routeTo");
const routeDistance = document.getElementById("routeDistance");
const routeCost = document.getElementById("routeCost");
const routeDuration = document.getElementById("routeDuration");

const removeRouteForm = document.getElementById("removeRouteForm");
const removeRouteFrom = document.getElementById("removeRouteFrom");
const removeRouteTo = document.getElementById("removeRouteTo");

const manageFeedback = document.getElementById("manageFeedback");

function showMessage(html) {
  resultPanel.innerHTML = `<h2>Result</h2>${html}`;
}

function showManageFeedback(message, isError = false) {
  manageFeedback.textContent = message;
  manageFeedback.style.color = isError ? "#9f1239" : "#166534";
}

function fillSelect(selectElement, values, preferredValue) {
  selectElement.innerHTML = "";

  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    selectElement.appendChild(option);
  }

  if (values.length === 0) {
    return;
  }

  selectElement.value = values.includes(preferredValue)
    ? preferredValue
    : values[0];
}

function fillCitySelects() {
  const prev = {
    source: sourceEl.value,
    destination: destinationEl.value,
    routeFrom: routeFrom.value,
    routeTo: routeTo.value,
    removeCity: removeCityName.value,
    removeRouteFrom: removeRouteFrom.value,
    removeRouteTo: removeRouteTo.value,
  };

  fillSelect(sourceEl, graph.cityName, prev.source || "Delhi");
  fillSelect(destinationEl, graph.cityName, prev.destination || "New York");
  fillSelect(routeFrom, graph.cityName, prev.routeFrom || sourceEl.value);
  fillSelect(routeTo, graph.cityName, prev.routeTo || destinationEl.value);
  fillSelect(
    removeCityName,
    graph.cityName,
    prev.removeCity || graph.cityName[0],
  );
  fillSelect(
    removeRouteFrom,
    graph.cityName,
    prev.removeRouteFrom || routeFrom.value || graph.cityName[0],
  );
  fillSelect(
    removeRouteTo,
    graph.cityName,
    prev.removeRouteTo || routeTo.value || graph.cityName[0],
  );
}

function renderRoutesTable() {
  routesBody.innerHTML = "";

  if (graph.edges.length === 0) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="5" class="muted">No routes in graph.</td>';
    routesBody.appendChild(row);
    return;
  }

  for (const edge of graph.edges) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${edge.from}</td>
      <td>${edge.to}</td>
      <td>${edge.distance}</td>
      <td>${edge.cost}</td>
      <td>${edge.duration}</td>
    `;
    routesBody.appendChild(row);
  }
}

function renderPathResult(title, path, withMetrics) {
  if (path.length === 0) {
    showMessage('<p class="muted">No route found for this pair.</p>');
    return;
  }

  const stops = Math.max(0, path.length - 2);
  const routeText = path.join(" -> ");

  let html = `<p><strong>${title}</strong></p>`;
  html += `<p class="route-line">${routeText}</p>`;
  html += `<p class="muted">Stops: ${stops}</p>`;

  if (withMetrics) {
    const m = calculateMetrics(graph, path);
    html += `
      <div class="metrics">
        <div class="metric">Total Cost: $${m.totalCost} USD</div>
        <div class="metric">Total Distance: ${m.totalDistance} km</div>
        <div class="metric">Total Duration: ${formatDuration(m.totalDuration)}</div>
      </div>
    `;
  }

  showMessage(html);
}

function renderGraphVisualization() {
  const svgNS = "http://www.w3.org/2000/svg";
  graphSvg.innerHTML = "";

  if (graph.cityName.length === 0) {
    const text = document.createElementNS(svgNS, "text");
    text.setAttribute("x", "490");
    text.setAttribute("y", "260");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("class", "node-label");
    text.textContent = "No cities available";
    graphSvg.appendChild(text);
    return;
  }

  const defs = document.createElementNS(svgNS, "defs");
  const marker = document.createElementNS(svgNS, "marker");
  marker.setAttribute("id", "arrowHead");
  marker.setAttribute("viewBox", "0 0 10 10");
  marker.setAttribute("refX", "9");
  marker.setAttribute("refY", "5");
  marker.setAttribute("markerWidth", "7");
  marker.setAttribute("markerHeight", "7");
  marker.setAttribute("orient", "auto-start-reverse");

  const arrowPath = document.createElementNS(svgNS, "path");
  arrowPath.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
  arrowPath.setAttribute("fill", "rgba(21,18,15,0.45)");
  marker.appendChild(arrowPath);
  defs.appendChild(marker);
  graphSvg.appendChild(defs);

  const width = 980;
  const height = 520;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.max(130, Math.min(width, height) * 0.34);

  const positions = new Map();
  graph.cityName.forEach((city, idx) => {
    const angle = (2 * Math.PI * idx) / graph.cityName.length - Math.PI / 2;
    positions.set(city, {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    });
  });

  const edgeGroup = document.createElementNS(svgNS, "g");
  const labelGroup = document.createElementNS(svgNS, "g");

  for (const edge of graph.edges) {
    const fromPos = positions.get(edge.from);
    const toPos = positions.get(edge.to);
    if (!fromPos || !toPos) {
      continue;
    }

    const dx = toPos.x - fromPos.x;
    const dy = toPos.y - fromPos.y;
    const len = Math.hypot(dx, dy) || 1;

    const nodePadding = 18;
    const arrowPadding = 22;

    const x1 = fromPos.x + (dx / len) * nodePadding;
    const y1 = fromPos.y + (dy / len) * nodePadding;
    const x2 = toPos.x - (dx / len) * arrowPadding;
    const y2 = toPos.y - (dy / len) * arrowPadding;

    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", x1);
    line.setAttribute("y1", y1);
    line.setAttribute("x2", x2);
    line.setAttribute("y2", y2);
    line.setAttribute("class", "edge-line");
    line.setAttribute("marker-end", "url(#arrowHead)");
    edgeGroup.appendChild(line);

    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", (x1 + x2) / 2 + 3);
    label.setAttribute("y", (y1 + y2) / 2 - 3);
    label.setAttribute("class", "edge-label");
    label.textContent = `$${edge.cost}`;
    labelGroup.appendChild(label);
  }

  graphSvg.appendChild(edgeGroup);
  graphSvg.appendChild(labelGroup);

  const nodeGroup = document.createElementNS(svgNS, "g");
  const nodeLabelGroup = document.createElementNS(svgNS, "g");

  for (const city of graph.cityName) {
    const pos = positions.get(city);
    const node = document.createElementNS(svgNS, "circle");
    node.setAttribute("cx", pos.x);
    node.setAttribute("cy", pos.y);
    node.setAttribute("r", "17");
    node.setAttribute("class", "node-circle");
    nodeGroup.appendChild(node);

    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", pos.x);
    label.setAttribute("y", pos.y + 33);
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("class", "node-label");
    label.textContent = city;
    nodeLabelGroup.appendChild(label);
  }

  graphSvg.appendChild(nodeGroup);
  graphSvg.appendChild(nodeLabelGroup);
}

function refreshUI() {
  fillCitySelects();
  renderRoutesTable();
  renderGraphVisualization();
}

btnCheapest.addEventListener("click", () => {
  const src = sourceEl.value;
  const dst = destinationEl.value;

  if (!src || !dst) {
    showMessage('<p class="muted">Please choose both cities.</p>');
    return;
  }

  const { dist, prev } = bellmanFord(graph, src);
  const dstIdx = graph.cityIndex.get(dst);
  if (dist[dstIdx] === Number.MAX_SAFE_INTEGER) {
    showMessage('<p class="muted">No route found for this pair.</p>');
    return;
  }

  const path = reconstructPath(graph, prev, src, dst);
  renderPathResult("Cheapest route found (Bellman-Ford)", path, true);
});

btnFewest.addEventListener("click", () => {
  const src = sourceEl.value;
  const dst = destinationEl.value;
  const path = bfsFewestStops(graph, src, dst);
  renderPathResult("Fewest-stops route found (BFS)", path, false);
});

btnRefresh.addEventListener("click", () => {
  renderRoutesTable();
  renderGraphVisualization();
});

btnRefreshViz.addEventListener("click", renderGraphVisualization);

addCityForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = newCityName.value.trim();

  if (!city) {
    showManageFeedback("Enter a valid city name.", true);
    return;
  }

  if (!graph.addCity(city)) {
    showManageFeedback(`City '${city}' already exists.`, true);
    return;
  }

  newCityName.value = "";
  refreshUI();
  saveToLocalStorage(graph);
  showManageFeedback(`City '${city}' added.`);
});

removeCityForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const city = removeCityName.value;
  if (!city) {
    showManageFeedback("Select a city to remove.", true);
    return;
  }

  if (!graph.removeCity(city)) {
    showManageFeedback(`City '${city}' was not found.`, true);
    return;
  }

  refreshUI();
  saveToLocalStorage(graph);
  showManageFeedback(`City '${city}' and its routes were removed.`);
});

addRouteForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const from = routeFrom.value;
  const to = routeTo.value;
  const distance = Number(routeDistance.value);
  const cost = Number(routeCost.value);
  const duration = Number(routeDuration.value);

  if (!from || !to) {
    showManageFeedback("Select both source and destination cities.", true);
    return;
  }

  if (from === to) {
    showManageFeedback("Source and destination must be different.", true);
    return;
  }

  if (distance <= 0 || cost <= 0 || duration <= 0) {
    showManageFeedback(
      "Distance, cost, and duration must be positive numbers.",
      true,
    );
    return;
  }

  if (!graph.addRoute(from, to, distance, cost, duration)) {
    showManageFeedback("Could not add route. Ensure cities exist.", true);
    return;
  }

  routeDistance.value = "";
  routeCost.value = "";
  routeDuration.value = "";
  refreshUI();
  saveToLocalStorage(graph);
  showManageFeedback(`Route added: ${from} -> ${to}.`);
});

removeRouteForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const from = removeRouteFrom.value;
  const to = removeRouteTo.value;

  if (!from || !to) {
    showManageFeedback("Select both From and To for route removal.", true);
    return;
  }

  if (!graph.removeRoute(from, to)) {
    showManageFeedback(`No route found from ${from} to ${to}.`, true);
    return;
  }

  refreshUI();
  saveToLocalStorage(graph);
  showManageFeedback(`Route(s) removed: ${from} -> ${to}.`);
});

btnSaveFile.addEventListener("click", () => {
  const payload = JSON.stringify(graph.toSerializable(), null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "flight_graph.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  showManageFeedback("Graph exported to flight_graph.json.");
});

loadGraphFile.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!graph.loadFromObject(parsed)) {
        showManageFeedback("Invalid file format. Could not load graph.", true);
        return;
      }

      refreshUI();
      saveToLocalStorage(graph);
      showManageFeedback(`Graph loaded from ${file.name}.`);
    } catch {
      showManageFeedback("Invalid JSON file. Could not load graph.", true);
    } finally {
      loadGraphFile.value = "";
    }
  };

  reader.readAsText(file);
});

refreshUI();
