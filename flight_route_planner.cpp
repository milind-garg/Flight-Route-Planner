/*
 * ============================================================
 *   FLIGHT ROUTE PLANNER — C++ Project
 *   DSA Concepts: Bellman-Ford, BFS, Adjacency List,
 *                 File I/O, Graph Visualization (Console)
 * ============================================================
 */

#include <iostream>
#include <fstream>
#include <sstream>
#include <vector>
#include <unordered_map>
#include <map>
#include <queue>
#include <limits>
#include <iomanip>
#include <algorithm>
#include <string>

using namespace std;

// ─────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────
const int INF = numeric_limits<int>::max();

// ─────────────────────────────────────────────
//  Data Structures
// ─────────────────────────────────────────────
struct Edge {
    string from, to;
    int distance;   // in km
    int cost;       // in USD
    int duration;   // in minutes
};

struct FlightGraph {
    // city name -> index mapping
    map<string, int> cityIndex;
    vector<string>   cityName;
    vector<Edge>     edges;           // all edges (for Bellman-Ford)
    unordered_map<string, vector<pair<string, int>>> adjList; // city -> {neighbor, cost}

    int numCities() { return (int)cityName.size(); }

    // Add a new city
    bool addCity(const string& city) {
        if (cityIndex.count(city)) return false;
        cityIndex[city] = (int)cityName.size();
        cityName.push_back(city);
        adjList[city]; // initialize empty
        return true;
    }

    // Remove a city and all its edges
    bool removeCity(const string& city) {
        if (!cityIndex.count(city)) return false;

        // Remove from adjacency list
        adjList.erase(city);
        for (auto& entry : adjList) {
            entry.second.erase(
                remove_if(entry.second.begin(), entry.second.end(),
                    [&](const pair<string,int>& p){ return p.first == city; }),
                entry.second.end());
        }

        // Remove edges
        edges.erase(
            remove_if(edges.begin(), edges.end(),
                [&](const Edge& e){ return e.from == city || e.to == city; }),
            edges.end());

        // Rebuild index
        int idx = cityIndex[city];
        cityName.erase(cityName.begin() + idx);
        cityIndex.clear();
        for (int i = 0; i < (int)cityName.size(); i++)
            cityIndex[cityName[i]] = i;

        return true;
    }

    // Add a directed edge (route)
    bool addRoute(const string& from, const string& to, int dist, int cost, int dur) {
        if (!cityIndex.count(from) || !cityIndex.count(to)) return false;
        edges.push_back({from, to, dist, cost, dur});
        adjList[from].push_back({to, cost});
        return true;
    }

    // Remove a directed edge
    bool removeRoute(const string& from, const string& to) {
        bool found = false;
        edges.erase(
            remove_if(edges.begin(), edges.end(),
                [&](const Edge& e){
                    if (e.from == from && e.to == to) { found = true; return true; }
                    return false;
                }),
            edges.end());

        auto& nbrs = adjList[from];
        nbrs.erase(
            remove_if(nbrs.begin(), nbrs.end(),
                [&](const pair<string,int>& p){ return p.first == to; }),
            nbrs.end());
        return found;
    }
};

// ─────────────────────────────────────────────
//  Bellman-Ford: Shortest path by COST
// ─────────────────────────────────────────────
pair<vector<int>, vector<string>> bellmanFord(FlightGraph& g, const string& src) {
    int n = g.numCities();
    vector<int> dist(n, INF);
    vector<string> prev(n, "");

    if (!g.cityIndex.count(src)) return {dist, prev};

    int s = g.cityIndex[src];
    dist[s] = 0;

    // Relax V-1 times
    for (int i = 0; i < n - 1; i++) {
        for (auto& e : g.edges) {
            int u = g.cityIndex[e.from];
            int v = g.cityIndex[e.to];
            if (dist[u] != INF && dist[u] + e.cost < dist[v]) {
                dist[v] = dist[u] + e.cost;
                prev[v] = e.from;
            }
        }
    }

    // Check for negative cycles
    for (auto& e : g.edges) {
        int u = g.cityIndex[e.from];
        int v = g.cityIndex[e.to];
        if (dist[u] != INF && dist[u] + e.cost < dist[v]) {
            cout << "\n[WARNING] Negative cycle detected!\n";
        }
    }

    return {dist, prev};
}

// Reconstruct path from Bellman-Ford result
vector<string> getPath(FlightGraph& g, const vector<string>& prev,
                        const string& src, const string& dst) {
    vector<string> path;
    if (!g.cityIndex.count(dst)) return path;
    string cur = dst;
    while (cur != src && cur != "") {
        path.push_back(cur);
        int idx = g.cityIndex[cur];
        cur = prev[idx];
    }
    if (cur == src) {
        path.push_back(src);
        reverse(path.begin(), path.end());
    } else {
        path.clear(); // no path found
    }
    return path;
}

// ─────────────────────────────────────────────
//  BFS: Fewest Stops
// ─────────────────────────────────────────────
vector<string> bfsFewestStops(FlightGraph& g, const string& src, const string& dst) {
    if (!g.cityIndex.count(src) || !g.cityIndex.count(dst)) return {};

    map<string, string> visited;
    queue<string> q;
    q.push(src);
    visited[src] = "";

    while (!q.empty()) {
        string cur = q.front(); q.pop();
        if (cur == dst) break;
        for (auto& nbPair : g.adjList[cur]) {
            string nb = nbPair.first;
            if (!visited.count(nb)) {
                visited[nb] = cur;
                q.push(nb);
            }
        }
    }

    if (!visited.count(dst)) return {};
    vector<string> path;
    string cur = dst;
    while (cur != "") {
        path.push_back(cur);
        cur = visited[cur];
    }
    reverse(path.begin(), path.end());
    return path;
}

// ─────────────────────────────────────────────
//  Visualization (Console ASCII graph)
// ─────────────────────────────────────────────
void visualizeGraph(FlightGraph& g) {
    if (g.numCities() == 0) {
        cout << "\n  (No cities in graph)\n";
        return;
    }
    cout << "\n";
    cout << "  +----------------------------------------------+\n";
    cout << "  |           FLIGHT NETWORK MAP                 |\n";
    cout << "  +----------------------------------------------+\n";
    cout << "  |  Cities (" << setw(2) << g.numCities() << "):                              |\n";
    for (auto& city : g.cityName)
        cout << "  |    *  " << left << setw(38) << city << "|\n";
    cout << "  +----------------------------------------------+\n";
    cout << "  |  Routes (" << setw(2) << g.edges.size() << "):                             |\n";
    cout << "  |  " << left << setw(14) << "FROM" << setw(14) << "TO"
         << setw(8) << "KM" << setw(8) << "$USD" << "  |\n";
    cout << "  |  " << string(42, '-') << "  |\n";
    for (auto& e : g.edges) {
        cout << "  |  " << left
             << setw(14) << e.from.substr(0,13)
             << setw(14) << e.to.substr(0,13)
             << setw(8)  << e.distance
             << setw(8)  << e.cost
             << "  |\n";
    }
    cout << "  +----------------------------------------------+\n";
}

// ─────────────────────────────────────────────
//  File I/O
// ─────────────────────────────────────────────
void saveGraph(FlightGraph& g, const string& filename) {
    ofstream f(filename);
    if (!f) { cout << "  [ERROR] Could not open file: " << filename << "\n"; return; }

    // Save cities
    f << "CITIES\n";
    for (auto& c : g.cityName) f << c << "\n";

    // Save edges
    f << "ROUTES\n";
    for (auto& e : g.edges)
        f << e.from << "," << e.to << "," << e.distance << "," << e.cost << "," << e.duration << "\n";

    f.close();
    cout << "  [OK] Graph saved to " << filename << "\n";
}

void loadGraph(FlightGraph& g, const string& filename) {
    ifstream f(filename);
    if (!f) { cout << "  [ERROR] File not found: " << filename << "\n"; return; }

    g = FlightGraph(); // reset
    string line, section = "";

    while (getline(f, line)) {
        if (line == "CITIES")  { section = "CITIES";  continue; }
        if (line == "ROUTES")  { section = "ROUTES";  continue; }
        if (line.empty())      continue;

        if (section == "CITIES") {
            g.addCity(line);
        } else if (section == "ROUTES") {
            stringstream ss(line);
            string from, to, d, c, dur;
            getline(ss, from, ',');
            getline(ss, to,   ',');
            getline(ss, d,    ',');
            getline(ss, c,    ',');
            getline(ss, dur,  ',');
            g.addRoute(from, to, stoi(d), stoi(c), stoi(dur));
        }
    }
    f.close();
    cout << "  [OK] Graph loaded from " << filename << " ("
         << g.numCities() << " cities, " << g.edges.size() << " routes)\n";
}

// ─────────────────────────────────────────────
//  Pretty print path
// ─────────────────────────────────────────────
void printPath(const vector<string>& path, FlightGraph& g, const string& mode) {
    if (path.empty()) {
        cout << "  [ERROR] No route found.\n";
        return;
    }
    cout << "\n  Route: ";
    for (int i = 0; i < (int)path.size(); i++) {
        cout << path[i];
        if (i < (int)path.size()-1) cout << " --> ";
    }
    cout << "\n";
    cout << "  Stops: " << (int)path.size()-2 << " layover(s)\n";

    if (mode == "cost") {
        int totalCost = 0, totalDist = 0, totalDur = 0;
        for (int i = 0; i < (int)path.size()-1; i++) {
            for (auto& e : g.edges) {
                if (e.from == path[i] && e.to == path[i+1]) {
                    totalCost += e.cost;
                    totalDist += e.distance;
                    totalDur  += e.duration;
                    break;
                }
            }
        }
        cout << "  Total Cost    : $" << totalCost << " USD\n";
        cout << "  Total Distance: " << totalDist << " km\n";
        cout << "  Total Duration: " << totalDur/60 << "h " << totalDur%60 << "m\n";
    }
}

// ─────────────────────────────────────────────
//  Seed default data
// ─────────────────────────────────────────────
void loadDefaultData(FlightGraph& g) {
    vector<string> cities = {
        "Delhi", "Mumbai", "Dubai", "London", "New York",
        "Tokyo", "Singapore", "Paris", "Sydney", "Toronto"
    };
    for (auto& c : cities) g.addCity(c);

    // from, to, dist(km), cost($), duration(min)
    vector<tuple<string,string,int,int,int>> routes = {
        {"Delhi",     "Dubai",     2194,  180, 195},
        {"Delhi",     "Singapore", 4152,  300, 330},
        {"Delhi",     "London",    6740,  550, 510},
        {"Mumbai",    "Dubai",     1939,  160, 180},
        {"Mumbai",    "London",    7194,  520, 540},
        {"Dubai",     "London",    5500,  400, 420},
        {"Dubai",     "New York",  11020, 750, 810},
        {"Dubai",     "Tokyo",     7960,  620, 600},
        {"London",    "New York",  5570,  450, 420},
        {"London",    "Paris",     340,    80,  75},
        {"London",    "Toronto",   5726,  500, 480},
        {"New York",  "Toronto",   551,   150, 100},
        {"New York",  "Tokyo",     10836, 700, 780},
        {"Singapore", "Tokyo",     5313,  400, 390},
        {"Singapore", "Sydney",    6310,  450, 450},
        {"Tokyo",     "Sydney",    7823,  580, 570},
        {"Paris",     "New York",  5837,  470, 450},
        {"Toronto",   "London",    5726,  510, 490},
    };
    for (int i = 0; i < (int)routes.size(); i++) {
        string f = get<0>(routes[i]);
        string t = get<1>(routes[i]);
        int    d = get<2>(routes[i]);
        int    c = get<3>(routes[i]);
        int  dur = get<4>(routes[i]);
        g.addRoute(f, t, d, c, dur);
    }
}

// ─────────────────────────────────────────────
//  MENU HELPERS
// ─────────────────────────────────────────────
void printHeader() {
    cout << "\n";
    cout << "  +----------------------------------------------+\n";
    cout << "  |         FLIGHT ROUTE PLANNER                 |\n";
    cout << "  |      Powered by Bellman-Ford & BFS           |\n";
    cout << "  +----------------------------------------------+\n";
}

void printMenu() {
    cout << "\n";
    cout << "  +-------------------------------------+\n";
    cout << "  |           MAIN MENU                 |\n";
    cout << "  +-------------------------------------+\n";
    cout << "  |  1. Find Cheapest Route (Bellman-Ford) |\n";
    cout << "  |  2. Find Fewest Stops  (BFS)            |\n";
    cout << "  |  3. View All Routes    (Visualize)      |\n";
    cout << "  |  4. Add City                            |\n";
    cout << "  |  5. Remove City                         |\n";
    cout << "  |  6. Add Route                           |\n";
    cout << "  |  7. Remove Route                        |\n";
    cout << "  |  8. Save Graph to File                  |\n";
    cout << "  |  9. Load Graph from File                |\n";
    cout << "  |  0. Exit                                |\n";
    cout << "  +-------------------------------------+\n";
    cout << "  Enter choice: ";
}

void listCities(FlightGraph& g) {
    cout << "\n  Available cities:\n";
    for (int i = 0; i < (int)g.cityName.size(); i++)
        cout << "    [" << i+1 << "] " << g.cityName[i] << "\n";
}

// ─────────────────────────────────────────────
//  MAIN
// ─────────────────────────────────────────────
int main() {
    FlightGraph graph;
    loadDefaultData(graph);

    printHeader();
    cout << "\n  [OK] Default flight network loaded ("
         << graph.numCities() << " cities, "
         << graph.edges.size() << " routes)\n";

    int choice;
    while (true) {
        printMenu();
        cin >> choice;
        cin.ignore();

        if (choice == 0) {
            cout << "\n  Thank you for using Flight Route Planner!\n\n";
            break;

        } else if (choice == 1) {
            // ── Cheapest Route (Bellman-Ford) ──
            listCities(graph);
            string src, dst;
            cout << "  Enter source city      : "; getline(cin, src);
            cout << "  Enter destination city : "; getline(cin, dst);

            if (!graph.cityIndex.count(src) || !graph.cityIndex.count(dst)) {
                cout << "  [ERROR] One or both cities not found.\n"; continue;
            }

            pair<vector<int>, vector<string>> bfResult = bellmanFord(graph, src);
            vector<int>    dist = bfResult.first;
            vector<string> prev = bfResult.second;
            int dstIdx = graph.cityIndex[dst];

            if (dist[dstIdx] == INF) {
                cout << "  [ERROR] No route from " << src << " to " << dst << "\n";
            } else {
                cout << "\n  [OK] Cheapest route found (Bellman-Ford):\n";
                auto path = getPath(graph, prev, src, dst);
                printPath(path, graph, "cost");
            }

        } else if (choice == 2) {
            // ── Fewest Stops (BFS) ──
            listCities(graph);
            string src, dst;
            cout << "  Enter source city      : "; getline(cin, src);
            cout << "  Enter destination city : "; getline(cin, dst);

            auto path = bfsFewestStops(graph, src, dst);
            cout << "\n  [OK] Fewest stops route found (BFS):\n";
            printPath(path, graph, "stops");

        } else if (choice == 3) {
            // ── Visualize ──
            visualizeGraph(graph);

        } else if (choice == 4) {
            // ── Add City ──
            string city;
            cout << "  Enter city name: "; getline(cin, city);
            if (graph.addCity(city))
                cout << "  [OK] City '" << city << "' added.\n";
            else
                cout << "  [WARNING] City already exists.\n";

        } else if (choice == 5) {
            // ── Remove City ──
            listCities(graph);
            string city;
            cout << "  Enter city name to remove: "; getline(cin, city);
            if (graph.removeCity(city))
                cout << "  [OK] City '" << city << "' and its routes removed.\n";
            else
                cout << "  [ERROR] City not found.\n";

        } else if (choice == 6) {
            // ── Add Route ──
            listCities(graph);
            string from, to;
            int dist, cost, dur;
            cout << "  From city    : "; getline(cin, from);
            cout << "  To city      : "; getline(cin, to);
            cout << "  Distance (km): "; cin >> dist;
            cout << "  Cost ($USD)  : "; cin >> cost;
            cout << "  Duration (min): "; cin >> dur;
            cin.ignore();
            if (graph.addRoute(from, to, dist, cost, dur))
                cout << "  [OK] Route added: " << from << " -> " << to << "\n";
            else
                cout << "  [ERROR] One or both cities not found. Add cities first.\n";

        } else if (choice == 7) {
            // ── Remove Route ──
            string from, to;
            cout << "  From city: "; getline(cin, from);
            cout << "  To city  : "; getline(cin, to);
            if (graph.removeRoute(from, to))
                cout << "  [OK] Route removed: " << from << " -> " << to << "\n";
            else
                cout << "  [ERROR] Route not found.\n";

        } else if (choice == 8) {
            // ── Save ──
            string filename;
            cout << "  Enter filename (e.g. flights.txt): "; getline(cin, filename);
            saveGraph(graph, filename);

        } else if (choice == 9) {
            // ── Load ──
            string filename;
            cout << "  Enter filename to load: "; getline(cin, filename);
            loadGraph(graph, filename);

        } else {
            cout << "  [ERROR] Invalid choice. Try again.\n";
        }
    }
    return 0;
}