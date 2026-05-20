const express = require("express");
const fs = require("fs");
const path = require("path");
const axios = require("axios");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "visitors.json");

app.set("trust proxy", true);
app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadVisitors() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    }
  } catch (e) {
    console.error("Failed to load visitors:", e.message);
  }
  return [];
}

function saveVisitors(visitors) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(visitors, null, 2));
  } catch (e) {
    console.error("Failed to save visitors:", e.message);
  }
}

function getClientIp(req) {
  return req.ip || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "127.0.0.1";
}

async function getGeoLocation(ip) {
  try {
    if (ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1") {
      return { lat: 40.7128, lng: -74.006, city: "New York", country: "US", ip: ip };
    }
    const res = await axios.get(`http://ip-api.com/json/${ip}?fields=status,lat,lon,city,country,query`, { timeout: 5000 });
    if (res.data.status === "success") {
      return { lat: res.data.lat, lng: res.data.lon, city: res.data.city, country: res.data.country, ip: res.data.query };
    }
  } catch (e) {
    console.error("GeoIP error:", e.message);
  }
  return { lat: 40.7128, lng: -74.006, city: "Unknown", country: "Unknown", ip: ip };
}

app.get("/", async (req, res) => {
  const ip = getClientIp(req);
  const geo = await getGeoLocation(ip);

  const visitors = loadVisitors();
  const existing = visitors.find((v) => v.ip === ip);
  if (!existing) {
    visitors.push({
      ip: ip,
      lat: geo.lat,
      lng: geo.lng,
      city: geo.city,
      country: geo.country,
      timestamp: new Date().toISOString(),
    });
    saveVisitors(visitors);
  }

  res.render("index", { ip: geo.ip, lat: geo.lat, lng: geo.lng, city: geo.city, country: geo.country });
});

app.get("/admin", (req, res) => {
  const visitors = loadVisitors();
  res.render("admin", { visitors });
});

app.get("/api/visitors", (req, res) => {
  const visitors = loadVisitors();
  res.json(visitors);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
