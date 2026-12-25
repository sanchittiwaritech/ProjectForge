/* PROJECTFORGE — blueprint generator (vanilla JS, no dependencies) */
"use strict";

/* ---------- utilities ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");
const titleCase = s => s.replace(/\b\w/g, c => c.toUpperCase());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function deriveTitle(idea) {
  let t = idea.split(/ that | which | with a | using /i)[0].trim();
  t = t.replace(/^(a|an|the)\s+/i, "").replace(/[.!?]+$/, "");
  const words = t.split(/\s+/).slice(0, 8).join(" ");
  return titleCase(words.charAt(0).toUpperCase() + words.slice(1)) || "Untitled Project";
}

/* ---------- state ---------- */
let selectedType = "hardware";
let lastBlueprint = null;
const view3d = { angle: 45, step: 1, explode: 0, labels: true, dims: true, style: "shaded", section: 100, mode: "2d", selected: -1, playTimer: null, modules: [], bp: null, t3: null, raf: null, onResize: null };

const PRESETS = {
  irrigation: { idea: "Smart plant irrigation system that reads soil moisture and waters my terrace garden automatically using IoT", type: "hardware", field: "Electronics & Communication", budget: 8000, weeks: "8", skill: "beginner" },
  drone: { idea: "DIY camera drone with GPS auto-hover and FPV video streaming for aerial photography", type: "hardware", field: "Electronics & Communication", budget: 25000, weeks: "12", skill: "intermediate" },
  solarbank: { idea: "Solar powered fast charging power bank with battery health display for rural users", type: "hardware", field: "Electrical", budget: 6000, weeks: "6", skill: "beginner" },
  smarthome: { idea: "Smart home energy monitoring and automation system with mobile app control of lights and fans", type: "both", field: "Electronics & Communication", budget: 15000, weeks: "8", skill: "intermediate" },
  weather: { idea: "IoT weather station measuring temperature, humidity, rainfall and air quality for my school", type: "hardware", field: "Electronics & Communication", budget: 10000, weeks: "8", skill: "intermediate" },
  health: { idea: "Wearable health monitor tracking heart rate, SpO2 and fall detection for elderly people", type: "both", field: "Bio-Medical", budget: 12000, weeks: "12", skill: "intermediate" },
  robot: { idea: "Line follower robot that follows a black path and avoids obstacles carrying a small payload", type: "hardware", field: "Mechanical", budget: 7000, weeks: "6", skill: "beginner" },
  software: { idea: "Library management app for a college with book search, issue tracking and fine calculation", type: "software", field: "Computer / IT", budget: 3000, weeks: "8", skill: "intermediate", sw: { platform: "Web app", style: "Modern & clean", login: "yes", features: ["Dashboard & charts", "Search & filters"] } }
};

/* ---------- component & domain data ---------- */
function C(name, qty, use, price, eff, power, buy) { return { name, qty, use, price, eff, power: power || 0, buy: buy || name }; }
function Mt(name, qty, use, price) { return { name, qty, use, price }; }

const BASE_HW = [
  C("ESP32 Development Board", 1, "Main controller — Wi-Fi/BLE for IoT + sensor processing", 449, 88, 0.5, "ESP32 development board"),
  C("18650 Battery Pack 3.7V 2600mAh with protection", 1, "Portable power source", 650, 82, 0, "18650 battery pack"),
  C("TP4056 Lithium Charging Module", 1, "Safe charging of the Li-ion pack", 120, 85, 0.2, "TP4056 charging module"),
  C("0.96 inch OLED Display (I2C)", 1, "On-device live status readout", 320, 90, 0.1, "0.96 OLED display I2C"),
  C("Buck Converter 5V 2A (LM2596)", 1, "Stable 5V rail from battery", 180, 84, 0, "LM2596 buck converter"),
  C("FR4 PCB / Zero PCB + connectors kit", 1, "Permanent compact wiring (no loose jumpers)", 300, 95, 0, "FR4 PCB prototyping"),
  C("Jumper wires, screws & fastener kit", 1, "Prototyping connections and assembly", 250, 98, 0, "jumper wires kit")
];

const BASE_MATERIALS = [
  Mt("Acrylic / plywood sheet for chassis", 1, "Base plate and mounting structure", 400),
  Mt("Heat-shrink sleeves + zip ties", 1, "Insulation and cable management", 150),
  Mt("Solder wire 100g + flux", 1, "Joining components on PCB", 250)
];

const SOFTWARE_STACK = app => [
  C("Frontend app (React / HTML-CSS-JS)", 1, "User interface students/users interact with", 0, 90, 0, "react course"),
  C("Backend API server (Node.js / Express)", 1, "Business logic + APIs for " + app, 0, 87, 0, "node express"),
  C("Database (PostgreSQL / MongoDB Atlas free tier)", 1, "Stores users, records and project data", 0, 92, 0, "mongodb atlas"),
  C("Authentication (JWT / Firebase Auth)", 1, "Login, roles and secure access", 0, 85, 0, "firebase auth"),
  C("Hosting — VPS / Render free tier", 1, "Deploys the app so anyone can open it", 499, 80, 0, "vps hosting india"),
  C("Domain name (.in)", 1, "Professional web address (optional for demo)", 800, 100, 0, "domain registration"),
  C("Version control + project board (GitHub)", 1, "Code backup, issues and progress tracking", 0, 96, 0, "github")
];

const DOMAINS = [
  {
    id: "drone", keys: ["drone", "uav", "quadcopter", "fpv", "aerial"], label: "Aerial Robotics",
    problem: "Affordable aerial photography and inspection is usually locked behind expensive ready-made drones, and hobbyists lack a guided, budget build they can learn from.",
    components: [
      C("Brushless Motor 2212 920KV", 4, "Lift/thrust — 4 motors for stable quadcopter flight", 1100, 78, 45, "2212 brushless motor"),
      C("ESC 30A Brushless Speed Controller", 4, "Controls each motor speed from flight controller", 650, 84, 0, "30A ESC brushless"),
      C("F450 Drone Frame Kit", 1, "Carbon/nylon frame holding motors and battery", 900, 95, 0, "F450 drone frame"),
      C("Flight Controller (F4 / Pixhawk-class)", 1, "Gyro+accel fusion, stabilisation and GPS hold", 1800, 90, 0.4, "flight controller drone"),
      C("LiPo Battery 3S 2200mAh 25C", 1, "High-discharge power for motors", 1450, 80, 0, "3S 2200 lipo battery"),
      C("Propellers 1045 (pair set)", 2, "CW + CCW props matched to motor direction", 350, 88, 0, "1045 propellers"),
      C("NEO-M8N GPS Module", 1, "Position hold, return-to-home, telemetry", 1400, 86, 0.2, "NEO M8N GPS"),
      C("FPV Camera + 5.8GHz VTX Kit", 1, "Live video downlink to pilot", 2200, 82, 1.2, "FPV camera VTX kit")
    ],
    materials: [Mt("Carbon fibre arms / F450 frame plates", 1, "Lightweight rigid airframe", 900), Mt("Anti-vibration landing skids", 1, "Protects camera on landing", 300)],
    wiring: [["Flight Controller M1–M4", "ESC ×4 signal", "Motor outputs in X configuration"], ["ESC battery pads", "LiPo 3S via XT60", "Thick wires, never reverse polarity"], ["FC GPS port", "NEO-M8N GPS TX/RX", "5V supply, TX→RX crossed"], ["VTX 5V out", "FPV camera in", "Video out to monitor/goggles"], ["Receiver SBUS/PPM", "Flight Controller RC in", "Bind TX first on bench"]],
    tests: ["Bench-test each motor spinning direction WITHOUT props fitted", "Calibrate gyro/accelerometer on a flat surface", "ESC calibration and radio endpoint check", "Hover test at 1 m with a spotter before GPS modes", "Failsafe test: motors stop when TX is switched off", "Flight time measurement vs battery size"],
    risks: ["⚠ NEVER bench-test with props on — remove props for all motor checks.", "LiPo batteries: charge on a fireproof surface, never leave unattended.", "Check prop CW/CCW pairing — reversed props = no lift and crashes."],
    future: ["Add obstacle avoidance with ultrasonic/LiDAR sensors", "Camera gimbal + object tracking for following subjects", "Waypoint autonomous missions from a ground-station app"],
    swModules: ["Telemetry dashboard (altitude, battery, GPS map)", "Flight-log viewer and battery health alerts", "Mobile app for mode selection and pre-flight checklist"]
  },
  {
    id: "ev", keys: ["electric vehicle", "e-bike", "ebike", "electric scooter", "electric bike", "ev conversion"], label: "Electric Mobility",
    problem: "Fuel costs and emissions make short city trips expensive; a safe, low-cost electric conversion or e-bike drivetrain is within student reach.",
    components: [
      C("BLDC Hub Motor 350W 48V", 1, "Direct-drive rear wheel power", 4500, 85, 350, "48V BLDC hub motor 350W"),
      C("BLDC Controller 48V 350W", 1, "Throttle control, cruise and protection", 2200, 86, 0, "BLDC controller"),
      C("Li-ion Battery Pack 48V 12Ah (BMS)", 1, "Range c. 25–35 km per charge", 8500, 84, 0, "48V lithium battery pack"),
      C("Throttle with key switch + display", 1, "Rider input and state-of-charge readout", 900, 90, 0.1, "ebike throttle display"),
      C("48V to 12V DC-DC converter", 1, "Powers lights/horn/DC accessories", 650, 88, 0, "48V to 12V converter"),
      C("Disc brake conversion kit", 1, "Reliable stopping power for added weight", 1400, 92, 0, "disc brake kit bicycle")
    ],
    materials: [Mt("Torque arms + steel mounting plates", 1, "Prevent hub motor spinning in dropouts", 600), Mt("Heavy-duty spokes / rim reinforcement", 1, "Handles hub motor torque", 700)],
    wiring: [["Battery 48V ±", "Controller main power", "Fuse on +ve within 15 cm of battery"], ["Controller phase wires (3)", "Hub motor phases", "Match colours; swap two if running reverse"], ["Hall sensor connector", "Motor hall plug", "MUST connect for sensor-mode start"], ["Throttle 3-wire", "Controller throttle port", "Signal wire is usually white/green"]],
    tests: ["No-load spin test on a stand before riding", "Range test: km per full charge at constant speed", "Brake distance check at 20, 25, 30 km/h", "Battery temperature after 30 min continuous run", "Regen / hill-climb current measurement"],
    risks: ["Total system budget here exceeds small budgets — phase the build (controller+motor first).", "⚠ 48V lithium packs can deliver large fault currents: always fuse and insulate terminals.", "Do not exceed frame/fork ratings; get brakes tested before road use."],
    future: ["Solar-assist charging dock", "IoT anti-theft GPS tracking", "Regenerative braking tuning and ride analytics app"],
    swModules: ["Ride-data logger (speed, distance, battery %)", "App showing range remaining and charge history"]
  },
  {
    id: "solar", keys: ["solar", "power bank", "powerbank"], label: "Renewable Energy",
    problem: "Power cuts and off-grid charging are daily problems; a student-built solar charger teaches energy harvesting while staying genuinely useful.",
    components: [
      C("Solar Panel 10W 18V polycrystalline", 1, "Harvests sunlight — ~4–5 hrs sun ≈ 40–50Wh/day", 1100, 74, 0, "10W solar panel"),
      C("MPPT/CCkv Charge Controller 10A", 1, "Maximises harvest and protects battery", 850, 90, 0, "MPPT charge controller"),
      C("18650 Li-ion Cells 2600mAh (set of 4)", 1, "Stores harvested energy for devices", 1200, 84, 0, "18650 battery cells"),
      C("Fast-charge boost module (QC3.0/PD)", 1, "5V/9V/12V fast output for phones", 450, 88, 1.5, "QC3.0 boost module"),
      C("Battery management + fuse box", 1, "Over-charge/discharge and short protection", 250, 92, 0, "battery management board")
    ],
    materials: [Mt("Waterproof junction box + MC4 connectors", 1, "Outdoor-safe panel connections", 350), Mt("Aluminium stand / tilting frame", 1, "Angle panel ~latitude for max sun", 500)],
    wiring: [["Solar panel +/− (MC4)", "Charge controller PV in", "Reverse polarity = damaged controller"], ["Controller battery port", "Battery pack via BMS", "Fuse the positive lead"], ["Boost module out", "USB-C/USB-A port", "Check 5V before plugging a phone"]],
    tests: ["Measure panel open-circuit voltage in full sun (expect ~18V)", "Log charge Wh over one sunny day", "Load test: charge a phone 0→80% and time it", "Sun-angle test: flat vs 20° tilt harvest comparison"],
    risks: ["A 10W panel is for top-ups/emergencies, not full fast charging — size honestly in your report.", "Never mix old/new 18650 cells in one pack."],
    future: ["Add a small inverter for AC devices", "IoT dashboard showing harvest history", "Scale to a 50W mini home-backup system"],
    swModules: ["Harvest logger graph (Wh per hour/day)", "Battery-health and efficiency report"]
  },
  {
    id: "irrigation", keys: ["irrigat", "plant", "garden", "agriculture", "farm", "soil moisture", "crop"], label: "Smart Agriculture / IoT",
    problem: "Water is wasted by fixed-schedule watering and plants suffer when nobody is home to check them. Soil-based demand watering can save 30–50% water.",
    components: [
      C("Capacitive Soil Moisture Sensor v1.2", 2, "Reads soil water content (no corrosion like resistive probes)", 220, 88, 0.05, "capacitive soil moisture sensor"),
      C("Mini Submersible Water Pump 5V", 1, "Pumps water from tank to plants", 350, 76, 1.5, "mini submersible pump"),
      C("4-Channel Relay Module", 1, "ESP32 safely switches pump/valves (5V logic)", 380, 90, 0.3, "4 channel relay module"),
      C("Solenoid Valve 12V 1/2 inch", 1, "Zone-wise water control for drip lines", 450, 86, 2, "solenoid valve 12v"),
      C("DHT22 Temperature & Humidity Sensor", 1, "Weather context + heat-stress alerts", 350, 87, 0.1, "DHT22 sensor"),
      C("Water Level Sensor (tank)", 1, "Stops pump when tank is empty (dry-run protection)", 180, 90, 0.05, "water level sensor"),
      C("18650 Battery Pack (backup)", 1, "Keeps monitoring during power cuts", 650, 82, 0, "18650 battery pack")
    ],
    materials: [Mt("PVC pipes + drip fittings kit", 1, "Distributes water to each pot/bed", 400), Mt("Food-grade water tank 10–20L", 1, "Reservoir with level marks", 600), Mt("Mulch / shade net (optional)", 1, "Reduces evaporation loss", 250)],
    wiring: [["ESP32 GPIO 34", "Soil sensor 1 analog out", "Capacitive probe buried in soil"], ["ESP32 GPIO 32", "Soil sensor 2 analog out", "Second zone/bed"], ["ESP32 GPIO 26", "Relay IN1", "Relay switches pump supply"], ["Relay COM/NO", "Pump +ve (5V)", "Common = pump, NO = live"], ["ESP32 3V3/GND", "DHT22 VCC/GND, data→GPIO 15", "Add 10k pull-up on data if flickery"]],
    tests: ["Calibrate soil sensors: dry value vs saturated value, record both", "Pump dry-run protection test (empty tank auto-stops)", "24-hr logging test: pump only runs below moisture threshold", "Water-saving comparison vs manual watering for 1 week"],
    risks: ["Keep all electronics ABOVE water level and in a sealed box outdoors.", "Never let the pump run dry — it burns out in minutes.", "Use capacitive (not resistive) probes or the sensor corrodes in weeks."],
    future: ["Add NPK/fertiliser sensing and auto dosing", "Weather-API based rain skip (don't water before rain)", "Per-plant app dashboard with photo health diary"],
    swModules: ["Live moisture chart per zone + watering history", "Push alert when tank is low or a plant is stressed", "Schedule override (manual / holiday mode) in app"]
  },
  {
    id: "weather", keys: ["weather", "climate", "temperature", "humidity", "rainfall", "air quality", "aqi"], label: "Environmental Monitoring",
    problem: "Schools, farms and cities need hyper-local weather data — commercial stations are costly and their data isn't hyper-local to your campus.",
    components: [
      C("BME280 Temperature/Humidity/Pressure Sensor", 1, "Core weather sensing, I2C precision part", 650, 91, 0.05, "BME280 sensor"),
      C("Rain Drop Sensor Module", 1, "Detects rainfall start/intensity", 200, 84, 0.1, "rain drop sensor module"),
      C("MQ-135 Air Quality Sensor", 1, "CO₂/smoke/AQI estimation", 320, 72, 0.8, "MQ135 sensor"),
      C("Wind Speed Anemometer (cup type)", 1, "Wind measurement for storm alerts", 1200, 85, 0, "anemometer wind speed"),
      C("Solar Panel 5W + charge controller", 1, "Self-powered outdoor operation", 550, 74, 0, "5W solar panel"),
      C("IP65 Waterproof Enclosure", 1, "Survives monsoon outdoors", 650, 96, 0, "IP65 enclosure box electronics")
    ],
    materials: [Mt("PVC pole / mounting bracket", 1, "Street-height or rooftop mounting", 400), Mt("Breathable radiation shield (stacked plates)", 1, "Stops sun heating the sensor (false temp)", 300)],
    wiring: [["ESP32 I2C (21/22)", "BME280 SDA/SCL", "Address usually 0x76"], ["ESP32 GPIO 34", "Rain sensor analog out", "Threshold tuned with pot"], ["ESP32 GPIO 35", "Anemometer pulse out", "Interrupt counting pulses"], ["Solar controller", "Battery + ESP32 via buck 5V→3.3V", "Never feed 5V into ESP32 3V3 pin"]],
    tests: ["Compare temperature vs a reference thermometer in shade", "Rain sensor response test with a spray bottle", "7-day outdoor survival test through rain", "Data-gap check: does it upload hourly without fail?"],
    risks: ["Direct sun on the sensor box reads 3–5°C high — always use a radiation shield.", "MQ sensors drift: recalibrate in clean air monthly."],
    future: ["Add PM2.5 laser dust sensor for true AQI", "Heat-map of sensors across campus", "SMS storm warning for the school/farm"],
    swModules: ["Public dashboard with graphs + last-24h extremes", "Daily weather summary / alert rules"]
  },
  {
    id: "health", keys: ["health", "heart", "pulse", "spo2", "medical", "patient", "elderly", "fall detection"], label: "Bio-Medical / Health Tech",
    problem: "Families of elderly patients need continuous, unobtrusive monitoring — hospital devices are expensive and not made for home use.",
    components: [
      C("MAX30102 Heart Rate + SpO2 Sensor", 1, "Optical pulse + blood-oxygen sensing", 550, 86, 0.3, "MAX30102 pulse oximeter sensor"),
      C("MPU6050 Accelerometer/Gyroscope", 1, "Fall detection from movement signatures", 280, 89, 0.1, "MPU6050 gyroscope"),
      C("DS18B20 / MLX90614 Temperature Sensor", 1, "Body/skin temperature tracking", 450, 87, 0.2, "MLX90614 temperature sensor"),
      C("SOS Button + Buzzer", 1, "One-press emergency alert to family", 200, 95, 0.2, "push button buzzer kit"),
      C("LiPo Battery 1000mAh slim", 1, "Wearable-size power for a full day", 480, 83, 0, "lipo battery 1000mah")
    ],
    materials: [Mt("3D-printed / silicone wrist strap enclosure", 1, "Comfortable wearable housing", 500), Mt("Conductive gel pads (spare)", 1, "Stable sensor contact", 150)],
    wiring: [["ESP32 I2C", "MAX30102 SDA/SCL", "Finger on sensor window, LED side down"], ["ESP32 I2C", "MPU6050 SDA/SCL", "Mount flat on wrist board"], ["GPIO 13", "SOS button to GND", "Use internal pull-up"], ["GPIO 25", "Buzzer +ve", "3.3V buzzer only"]],
    tests: ["Heart-rate accuracy vs a phone oximeter app (resting + after exercise)", "Fall-detection false-positive test: walking, sitting, stairs", "SpO2 stability test over 5 minutes still vs moving", "Battery runtime test from 100% to shutdown"],
    risks: ["⚠ This is a student prototype, NOT a certified medical device — state this clearly in your report/demo.", "Optical sensors fail with nail polish/dark skin tones vary — test on multiple users.", "Never present readings as medical diagnosis."],
    future: ["ECG monitoring (AD8232) for richer cardiac data", "Family app with fall alerts + location", "Doctor-shareable weekly PDF health report"],
    swModules: ["Caregiver app with live vitals + fall alerts", "Trend graphs and anomaly notifications"]
  },
  {
    id: "smarthome", keys: ["smart home", "home automation", "energy monitor", "smart meter", "lights and fans"], label: "Smart Home / IoT",
    problem: "Households waste electricity on forgotten lights/fans and have no visibility into which appliance costs what. One dashboard + automation fixes both.",
    components: [
      C("PZEM-004T Energy Meter Module", 1, "Measures V, A, W, kWh of the home circuit", 850, 90, 0.3, "PZEM-004T energy meter"),
      C("4-Channel Relay Module (opto-isolated)", 1, "Switches lights/fans safely from ESP32", 380, 90, 0.3, "4 channel relay optocoupler"),
      C("PIR Motion Sensor HC-SR501", 1, "Auto lights when someone enters", 150, 88, 0.1, "PIR motion sensor HC-SR501"),
      C("DHT22 Temperature/Humidity", 1, "Room climate for fan/AC automation", 350, 87, 0.1, "DHT22 sensor"),
      C("Current Transformer clamp (SCT-013)", 1, "Non-invasive current sensing option", 450, 89, 0, "SCT013 current transformer")
    ],
    materials: [Mt("Fire-retardant DIN-rail enclosure", 1, "Safe mounting inside/near distribution board", 500), Mt("Insulated copper wire 1.5mm² + MCBs", 1, "Mains wiring — sized correctly", 600)],
    wiring: [["ESP32 Serial2 (16/17)", "PZEM-004T TX/RX", "Modbus — cross TX/RX"], ["ESP32 GPIO 26/27", "Relay IN1/IN2", "Relay contacts switch the LOAD live wire"], ["ESP32 GPIO 14", "PIR OUT", "3.3V logic — OK direct"], ["⚠ MAINS SIDE", "Licensed electrician only", "Breaker OFF, test with tester before touching"]],
    tests: ["Meter accuracy vs a plug-in energy meter on a known load (kettle)", "Relay click + load test with a desk lamp first — never mains first", "App control latency: tap→relay < 1 second", "Power-fail recovery: relays return to safe state on reboot"],
    risks: ["⚠ MAINS ELECTRICITY CAN KILL. A qualified electrician must do all AC wiring; students only work on the low-voltage side.", "Never exceed relay rating (typically 10A/250V resistive, less for motors).", "Add fusing on every switched live line."],
    future: ["Per-appliance cost breakdown in ₹/day", "Solar rooftop generation + net-meter dashboard", "Voice control (Alexa/Home Assistant integration)"],
    swModules: ["Mobile app: switch control + live power graph", "Monthly bill estimate and wastage alerts"]
  },
  {
    id: "robot", keys: ["robot", "line follower", "rover", "bot", "obstacle"], label: "Robotics",
    problem: "Hands-on robotics teaches sensing, control and mechanics together — but beginners need a structured, affordable first autonomous robot.",
    components: [
      C("DC Geared Motors 100RPM (pair)", 2, "Differential drive wheels with gearbox torque", 360, 80, 3, "100RPM DC geared motor"),
      C("L298N Motor Driver", 1, "Speed + direction control for both motors", 280, 82, 0.2, "L298N motor driver"),
      C("IR Line Sensor Array (5-channel)", 1, "Reads black line position precisely", 350, 88, 0.2, "IR line follower sensor array"),
      C("HC-SR04 Ultrasonic Sensor", 1, "Obstacle detection and avoidance", 180, 86, 0.2, "HC-SR04 ultrasonic"),
      C("Servo Motor SG90", 1, "Scanning head / gripper actuation", 180, 84, 0.5, "SG90 servo motor"),
      C("Wheels 65mm + caster kit", 1, "Traction and balance", 300, 95, 0, "robot wheels kit")
    ],
    materials: [Mt("Acrylic chassis plates (laser-cut)", 2, "Light rigid two-deck structure", 450), Mt("PLA filament for brackets (250g)", 1, "Custom motor/sensor mounts", 300)],
    wiring: [["Arduino/ESP32 PWM pins", "L298N ENA/ENB + IN pins", "Direction pins set H-bridge logic"], ["Sensor array D1–D5", "Digital pins 2–6", "Sensors 15mm above track"], ["HC-SR04 Trig/Echo", "Pins 9/10 via divider on Echo", "Echo is 5V — divide to 3.3V for ESP32"], ["L298N 12V in", "Battery pack", "Common GND with controller — MUST join"]],
    tests: ["Motor direction test on blocks before fitting wheels", "Line calibration: white/black threshold per sensor", "Lap timing on a 3 m track — target < 30 s", "Obstacle stop-distance repeatability (10 runs)"],
    risks: ["Forgetting common GND between driver and controller = erratic behaviour.", "Use a separate battery for motors — motor noise resets the controller."],
    future: ["PID control for smooth high-speed laps", "Bluetooth app remote + telemetry", "Maze-solving with wall-following logic"],
    swModules: ["Bluetooth remote-control app", "Lap-timer and telemetry logger"]
  },
  {
    id: "water", keys: ["water quality", "purifier", "water filter", "drinking water"], label: "Water Tech",
    problem: "Users can't see if their water is safe. A live quality display for pH/turbidity/TDS turns invisible risk into a simple green/red answer.",
    components: [
      C("pH Sensor Module + electrode", 1, "Acidity — safe drinking range 6.5–8.5", 1200, 85, 0.2, "pH sensor arduino"),
      C("Turbidity Sensor", 1, "Cloudiness/particle load (NTU)", 800, 82, 0.2, "turbidity sensor"),
      C("TDS Sensor Module", 1, "Total dissolved solids in ppm", 650, 84, 0.2, "TDS sensor module"),
      C("Flow Sensor YF-S201", 1, "Litres dispensed tracking", 380, 88, 0.2, "YF-S201 flow sensor")
    ],
    materials: [Mt("Food-safe sample chamber / pipe tee", 1, "Sensors in flowing water safely", 350), Mt("Calibration buffers pH 4/7/10 (small set)", 1, "Required for pH accuracy", 400)],
    wiring: [["ESP32 ADC1 pin", "pH module Po output", "Calibrate with buffer solutions"], ["ESP32 ADC pin", "Turbidity analog out", "Vendor voltage→NTU formula"], ["GPIO interrupt pin", "Flow sensor pulse out", "YF-S201 ≈ 450 pulses/litre"]],
    tests: ["pH calibration at 4, 7, 10 buffers — error < ±0.2", "Turbidity vs muddy-water dilutions curve", "Leak test for 24 hrs before electronics go live"],
    risks: ["pH electrodes dry out and die — store in KCl solution, never in air.", "Electronics and water: seal everything, use GFCI-protected supply near taps."],
    future: ["Auto shut-off valve when quality fails", "Cloud log for a housing society's shared supply"],
    swModules: ["Quality score dashboard (green/amber/red)", "Monthly water-quality report"]
  }
];

function detectDomain(ideaLower) {
  for (const d of DOMAINS) if (d.keys.some(k => ideaLower.includes(k))) return d;
  return null;
}

/* ---------- blueprint builder ---------- */
function buildBlueprint(opts) {
  const { idea, type, field, budget, weeks, skill } = opts;
  const lower = idea.toLowerCase();
  const domain = detectDomain(lower);
  const title = deriveTitle(idea);
  const isHW = type !== "software";
  const isSW = type !== "hardware";

  let components = [], materials = [];
  if (isHW) {
    components = [...BASE_HW];
    materials = [...BASE_MATERIALS];
    if (lower.includes("esp32") || lower.includes("iot") || lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("app") || domain) {
      // ESP32 already in base
    } else if (skill === "beginner" && !lower.includes("wifi")) {
      components[0] = C("Arduino Uno (compatible)", 1, "Main controller — simplest for beginners", 649, 82, 0.5, "arduino uno compatible");
    }
    if (domain) {
      domain.components.forEach(c => pushUnique(components, c));
      domain.materials.forEach(m => materials.push(m));
    } else {
      // generic hardware additions by field
      if (field.includes("Mechanical")) {
        pushUnique(components, C("DC Geared Motor 100RPM", 2, "Motion / actuation for the mechanism", 360, 80, 3, "100RPM DC motor"));
        pushUnique(components, C("L298N Motor Driver", 1, "Motor speed/direction control", 280, 82, 0.2, "L298N motor driver"));
        materials.push(Mt("Steel shafts, bearings & couplers kit", 1, "Mechanical transmission parts", 650));
      } else if (field.includes("Civil")) {
        pushUnique(components, C("Load / force sensor + HX711 amplifier", 1, "Measures weight/stress on structure", 550, 85, 0.1, "load cell HX711"));
        materials.push(Mt("Concrete cubes / beam test specimens", 4, "Specimens for strength testing", 800));
      } else {
        pushUnique(components, C("Ultrasonic Distance Sensor HC-SR04", 1, "Distance/obstacle sensing", 180, 86, 0.2, "HC-SR04 ultrasonic"));
        pushUnique(components, C("Servo Motor SG90", 1, "Small actuation / pointing mechanism", 180, 84, 0.5, "SG90 servo"));
      }
      pushUnique(components, C("DHT22 Temperature & Humidity Sensor", 1, "Environmental context sensing", 350, 87, 0.1, "DHT22 sensor"));
    }
  }
  if (isSW) {
    SOFTWARE_STACK(title).forEach(c => pushUnique(components, c));
    if (domain && domain.swModules) domain.swModules.forEach(m => pushUnique(components, C(m, 1, "Software module", 0, 88, 0, m)));
    if (!isHW) {
      materials = [
        Mt("GitHub repository + README/docs", 1, "Code, setup guide and screenshots", 0),
        Mt("UI mockups (Figma free tier)", 1, "Screens designed before coding", 0),
        Mt("Test data set / sample records", 1, "Realistic data for demo & testing", 0)
      ];
    } else {
      materials.push(Mt("GitHub repository + README/docs", 1, "Code, setup guide and screenshots", 0));
    }
  }

  // Software-only: tailored language/design/code plan drives the stack names.
  let swPlan = null;
  if (isSW && !isHW) {
    swPlan = buildSoftwarePlan(opts, domain);
    if (components[0]) { components[0].name = swPlan.frontend; components[0].use = "Screens the user sees and taps"; }
    if (components[1]) { components[1].name = swPlan.backend; components[1].use = "Server logic + APIs the screens call"; }
    if (components[2]) { components[2].name = swPlan.database; components[2].use = "Stores your tables: " + swPlan.entities.map(e => e.name).join(", "); }
    if (!swPlan.login) {
      const ai = components.findIndex(c => c.name.toLowerCase().includes("authentication"));
      if (ai >= 0) components.splice(ai, 1);
    }
  }

  const months = Math.max(1, Math.round(weeks / 4));
  const compTotal = components.reduce((s, c) => s + c.qty * c.price, 0);
  const matTotal = materials.reduce((s, m) => s + m.qty * m.price, 0);
  const subtotal = compTotal + matTotal;
  const contingency = Math.round(subtotal * 0.10);
  const tools = isHW ? (skill === "beginner" ? 1500 : 800) : 0;
  const grandTotal = subtotal + contingency;
  const weightedEff = compTotal > 0
    ? Math.round(components.reduce((s, c) => s + c.eff * c.qty * c.price, 0) / Math.max(1, compTotal))
    : Math.round(components.reduce((s, c) => s + c.eff, 0) / Math.max(1, components.length));
  const powerTotal = components.reduce((s, c) => s + (c.power || 0) * c.qty, 0);
  const overBudget = grandTotal > budget;

  const bp = {
    title, idea, type, field, budget, weeks, skill,
    domainLabel: domain ? domain.label : field,
    problem: domain ? domain.problem : "This project addresses a real, everyday problem faced by its users. PROJECTFORGE has structured it into a buildable student project with a clear sensor→controller→output chain, a safe power design and a testable outcome.",
    components, materials, compTotal, matTotal, subtotal, contingency, tools, grandTotal,
    overBudget, overBy: grandTotal - budget, weightedEff, powerTotal,
    difficulty: skill === "beginner" ? "Beginner friendly" : skill === "advanced" ? "Advanced" : "Intermediate",
    buildHours: Math.round(14 + components.length * 1.6 + (isHW && isSW ? 8 : 0)),
    months,
    wiring: buildWiring(domain, isHW, isSW, components),
    phases: buildRoadmap(isHW, isSW, weeks, domain),
    tests: buildTests(domain, isHW, isSW),
    risks: buildRisks(domain, isHW, isSW, lower),
    future: domain ? domain.future : ["Add IoT remote monitoring + mobile notifications", "Solar/backup power option for field deployment", "AI prediction on collected sensor data"],
    swModules: domain && domain.swModules ? domain.swModules : (isSW ? ["User dashboard with charts and history", "Admin panel for managing records", "Export reports (PDF/CSV) of project data"] : []),
    firmwareNotes: domain ? domain.firmwareNotes : null,
    domainId: domain ? domain.id : "generic"
  };
  bp.swPlan = swPlan;
  bp.modules3d = buildModules(bp, domain);
  bp.overallL = Math.max(...bp.modules3d.map(m => m.x + m.w)) - Math.min(...bp.modules3d.map(m => m.x));
  bp.overallD = Math.max(...bp.modules3d.map(m => m.y + m.d)) - Math.min(...bp.modules3d.map(m => m.y));
  bp.overallH = Math.max(...bp.modules3d.map(m => m.z + m.h)) - Math.min(...bp.modules3d.map(m => m.z));
  bp.techDrawing = buildTechDrawingSVG(bp.modules3d, title);
  bp.skeleton = buildSkeleton(bp, isHW, isSW);
  bp.innovation = buildInnovation(bp, domain, lower);
  bp.features = buildFeatures(bp, domain);
  bp.flowSteps = buildFlowSteps(bp, domain);
  bp.batteryRec = buildBatteryRec(bp, isHW);
  bp.savings = overBudget ? buildSavings(bp) : [];
  return bp;
}

function pushUnique(arr, item) {
  const ex = arr.find(x => x.name.toLowerCase() === item.name.toLowerCase());
  if (ex) ex.qty += item.qty; else arr.push({ ...item });
}
function buildWiring(domain, isHW, isSW, components) {
  if (!isHW) return [
    ["User browser/app", "Frontend (HTTPS)", "Responsive UI, PWA-capable"],
    ["Frontend", "Backend REST API", "JSON over HTTPS, JWT token in header"],
    ["Backend API", "Database", "Parameterised queries only — no raw SQL strings"],
    ["Backend", "External services", "Email/SMS/payment APIs with keys in .env"],
    ["Admin", "Admin panel", "Role-based access, audit log"]
  ];
  if (domain && domain.wiring) {
    const extra = isSW ? [["ESP32 firmware", "Cloud API / MQTT broker", "Telemetry every 5–30 s, buffered offline"]] : [];
    return [...domain.wiring, ...extra];
  }
  const rows = components.slice(0, 6).map(c => ["ESP32 / Controller", c.name, c.use]);
  return rows.length ? rows : [["Controller", "Peripherals", "Wire per datasheet, common GND"] ];
}

function buildRoadmap(isHW, isSW, weeks, domain) {
  let phases;
  if (isHW && isSW) phases = [
    ["Research & System Design", ["Study 3 existing products/papers and note gaps", "Draw block diagram + app wireframes", "Freeze component list and budget"], "Design doc v1 + block diagram"],
    ["Procurement & Setup", ["Order components (use buy links), note delivery dates", "Set up GitHub repo + firmware folder structure", "Bench-test power supply first"], "All parts received & power rail verified"],
    ["Mechanical Build", ["Cut/print chassis and mounts", "Dry-fit motors/sensors before gluing", "Cable routing with strain relief"], "Chassis assembled, parts dry-fitted"],
    ["Electronics Assembly", ["Solder on PCB, continuity-test every joint", "Wire sensor by sensor, test each alone", "Power-on smoke test at current-limited supply"], "Board boots, each sensor reads sanely"],
    ["Frontend / App", ["Build dashboard screens from wireframes", "Connect to live sensor/API data", "Add history charts and alerts"], "App shows live data on phone/browser"],
    ["Firmware + Backend", ["Implement sense→decide→actuate loop", "Backend API + database for history/alerts", "Offline buffering if Wi-Fi drops"], "End-to-end data flow works"],
    ["Integration & Testing", ["Full-system run for 24 hrs", "Run the testing checklist below", "Fix the top-3 failures, retest"], "Test report with photos/graphs"],
    ["Documentation & Demo", ["Write report: design, BOM, efficiency, results", "2-min demo video/script", "Future-scope slide"], "Report + working demo ready"]
  ];
  else if (isHW) phases = [
    ["Research & Design", ["Study existing products and note what you will do differently", "Finalise block diagram and specifications", "Select components within budget"], "Design document & block diagram"],
    ["Component Procurement", ["Order from the component list (buy links provided)", "Verify every part on arrival vs BOM", "Buy solder/tools kit if you don't own one"], "Kit complete, parts verified"],
    ["Mechanical Fabrication", ["Build chassis/frame (acrylic, wood or 3D print)", "Mount motors, sensors, battery with screws — not glue", "Check alignment and clearances"], "Frame assembled, moving parts free"],
    ["Electronics Assembly", ["Solder PCB/vero board neatly", "Wire one module at a time and test it", "Label every wire"], "Each module works standalone"],
    ["Firmware Development", ["Write sense → decide → actuate loop", "Add thresholds, calibration constants at top of code", "Split code into 3–4 named functions"], "Firmware running on bench setup"],
    ["Integration", ["Combine mechanics + electronics + firmware", "Full dry run without load, then with load", "Tune thresholds/PID from observations"], "Project works end-to-end"],
    ["Testing & Calibration", ["Run every test in the checklist below", "Record readings/photos for your report", "Measure actual power draw and runtime"], "Test data table complete"],
    ["Documentation & Demo", ["Report: problem, design, BOM, efficiency, results", "Photos of each build stage", "2-minute demo script"], "Report + demo ready"]
  ];
  else phases = [
    ["Requirements & Planning", ["Interview 3–5 real users of the current manual process", "List must-have vs nice-to-have features", "Choose stack and create GitHub repo"], "Feature list + wireframe"],
    ["UI/UX Design", ["Design all screens in Figma (free)", "Make a clickable prototype", "Get feedback from 2 users, revise"], "Approved clickable prototype"],
    ["Frontend Development", ["Build screens from the prototype", "Reusable components (table, form, chart)", "Responsive for mobile + desktop"], "All screens work with mock data"],
    ["Backend & Database", ["Design database tables/collections", "Build REST APIs with validation", "Add login + role-based access"], "APIs return correct data"],
    ["Integrations & Logic", ["Connect frontend to real APIs", "Business rules (e.g. fines, alerts, reports)", "Email/notifications if needed"], "End-to-end flow works"],
    ["Testing", ["Test every user journey + edge cases (empty, wrong input)", "Fix bugs, retest fixed ones", "Test on phone + desktop browsers"], "Bug list cleared, test report"],
    ["Deployment", ["Deploy frontend + backend + DB", "Add README: setup, screenshots, demo login", "Custom domain if budget allows"], "Live URL anyone can open"],
    ["Documentation & Demo", ["Project report with architecture diagram", "User manual (1 page) + demo video", "Future-scope slide"], "Report + live demo ready"]
  ];
  const P = phases.length;
  return phases.map((p, i) => {
    let start = Math.floor(i * weeks / P) + 1;
    let end = Math.floor((i + 1) * weeks / P);
    if (end < start) end = start;
    return { name: p[0], tasks: p[1], deliverable: p[2], weekLabel: start === end ? "Week " + start : "Weeks " + start + "–" + end };
  });
}

function buildTests(domain, isHW, isSW) {
  const baseHW = ["Power-on test: correct voltages at every rail before connecting the controller", "Each sensor/module tested alone before integration", "Full-system run for at least 2 continuous hours", "Accuracy check against a reference instrument/app", "Failure test: what happens on power cut, sensor disconnect, empty battery?"];
  const baseSW = ["Every form tested with empty, wrong and extreme inputs", "Login/logout + wrong-password behaviour verified", "Main user journey tested end-to-end on a phone", "Data survives a page refresh and server restart"];
  const dom = domain ? domain.tests : [];
  return [...new Set([...(isHW ? baseHW : []), ...(isSW ? baseSW : []), ...dom])];
}

function buildRisks(domain, isHW, isSW, lower) {
  const r = [];
  if (isHW) r.push("Solder bridging / dry joints are the #1 student fault — inspect every joint under light before powering up.");
  if (isHW) r.push("Always power from a current-limited supply or fuse the first power-on.");
  if (domain && domain.risks) r.push(...domain.risks);
  if (lower.includes("solar") || lower.includes("battery")) r.push("Lithium cells: never solder directly to cells, never mix old/new cells, charge supervised.");
  if (isSW) r.push("Keep API keys in a .env file — never commit secrets to GitHub.");
  r.push("Budget slippage: the 10% contingency in the BOM covers spares and courier damage — don't spend it early.");
  return [...new Set(r)];
}

function buildInnovation(bp, domain, lower) {
  const pts = [];
  if (bp.type !== "software") pts.push("Demand-based operation: the system acts on live sensor data instead of fixed schedules — the core innovation that saves power/water/time.");
  if (bp.type !== "hardware") pts.push("Mobile-first dashboard with history graphs turns raw readings into decisions a non-technical user can act on.");
  pts.push("Modular design: every sensor/actuator sits on a standard connector, so the project can grow (new sensors, new outputs) without rewiring.");
  if (lower.includes("solar")) pts.push("Solar-assist trickle charging size-honestly: quote real Wh/day measured, not panel sticker watts.");
  if (domain && domain.id === "irrigation") pts.push("Rain-skip + tank dry-run protection make it safe unattended — a feature most hobby kits lack.");
  if (domain && domain.id === "drone") pts.push("Document failsafe and pre-flight checklist as part of the build — examiners reward safety engineering.");
  return pts.slice(0, 4);
}

function buildFeatures(bp, domain) {
  const f = [];
  if (bp.type !== "software") f.push("Live sensor sensing with calibration constants you can tune", "Automatic actuation (motor / pump / relay / display alerts)", "Battery-backed operation with low-battery warning");
  if (bp.type !== "hardware") f.push("Beautiful dashboard: live values, history charts, exportable reports", "User accounts with roles (admin/user)", "Works on any phone browser — no installation");
  if (bp.type !== "software") f.push("On-device OLED/keypad-free status readout for field use");
  if (domain && domain.swModules) f.push(...domain.swModules.slice(0, 1));
  return [...new Set(f)].slice(0, 6);
}

function buildFlowSteps(bp, domain) {
  const steps = [];
  if (bp.type !== "hardware") steps.push(
    ["Sense / Input", (domain ? domain.label + " data is captured from sensors/users" : "User/sensor input is captured")],
    ["Decide", "Controller applies thresholds & logic"],
    ["Act", "Motor / pump / relay / display responds"],
    ["Notify", "App/dashboard alerts the user with history"]);
  else steps.push(["Capture", "Users enter or system reads project data"], ["Process", "APIs apply business logic & store records"], ["Present", "Dashboard shows charts, lists and reports"], ["Act", "Notifications / exports complete the workflow"]);
  return steps;
}

function buildBatteryRec(bp, isHW) {
  if (!isHW) return "Runs on free-tier cloud hosting — no battery sizing needed. Budget ₹" + bp.months * 499 + " covers " + bp.months + " month(s) of VPS hosting if you outgrow free tier.";
  const p = bp.powerTotal;
  if (p >= 100) return "High-power system (~" + Math.round(p) + "W peak): use a fused battery pack sized for your runtime target — e.g. 48V/12V pack with a BMS, and a buck converter for 5V logic rails. Budget a proper charger, never a bare bench supply.";
  if (p >= 5) return "Peak draw ≈ " + p.toFixed(1) + "W. A 12V 5Ah-class pack (or your BOM's Li-ion pack) with a 5V/3A buck converter is a safe choice; expect roughly 2–4 hours of active runtime — measure your real runtime and record it.";
  if (p > 0) return "Peak draw ≈ " + p.toFixed(1) + "W — very efficient. The BOM's 2600mAh pack + 5V/2A buck gives many hours of operation; a 5W solar top-up can make it near self-sustaining.";
  return "Low-power electronics: the included battery pack and 5V/2A buck converter are comfortably sized. Prefer USB-C power-bank style supplies for demos.";
}

function buildSavings(bp) {
  return [
    "Swap the display for a cheaper 16×2 LCD (−₹200) if live readout is not critical.",
    "Buy the electronics as a combo kit — usually 15–25% cheaper than individual parts.",
    "3D-print or laser-cut the enclosure locally instead of buying a branded IP box (−₹300+).",
    "Phase the build: ship core v1 within budget, add premium sensors (GPS/camera) as v2 upgrades.",
    "Ask your lab/department — most colleges already stock ESP32s, sensors and motors for student issue."
  ];
}

function buildModules(bp, domain) {
  const M = (label, sub, color, x, y, z, w, d, h, instr) => ({ label, sub, color, x, y, z, w, d, h, instr });
  const baseHW = [
    M("Base Chassis", "Acrylic plate", "#2a9d8f", -3.2, -2.2, 0, 6.4, 4.4, 0.35, "Cut the base plate to size, sand edges, and mark every mounting hole before drilling."),
    M("Power Pack", "Battery + holder", "#f4a259", -2.9, 0.9, 0.35, 2.2, 1.1, 0.8, "Seat the battery pack in its holder on the rear-left. Wire through a fuse — never solder directly to cells."),
    M("Controller Board", "ESP32 / Arduino", "#4da3ff", -0.9, -1.5, 0.35, 2.5, 1.7, 0.35, "Mount the controller centrally on standoffs. This is the brain — connect its ground first in every later step."),
    M("Sensor Array", "Front sensors", "#3dd68c", -2.6, -2.0, 0.7, 3.4, 0.8, 0.6, "Fit sensors facing the outside world (soil, air, obstacles). Keep them away from motor wiring noise."),
    M("Actuator Module", "Motor / pump / relay", "#e76f51", 1.6, 0.7, 0.35, 1.5, 1.5, 0.9, "Mount motors/pump/relay bank. Double-check rotation direction and connector polarity before power."),
    M("Display + Top Cover", "OLED + enclosure", "#9aa3b2", -0.9, 1.3, 0.35, 2.4, 0.9, 0.3, "Add the display where the user can read it, then fit the top cover last — after final testing, not before.")
  ];
  const softTower = [
    M("Database Layer", "PostgreSQL / MongoDB", "#3dd68c", -1.6, -1.1, 0, 3.2, 2.2, 0.7, "Design tables/collections first. Every record the app shows lives here — backups on day one."),
    M("Backend API", "Node / Express", "#4da3ff", -1.6, -1.1, 0.7, 3.2, 2.2, 0.7, "REST APIs with validation and JWT auth. No database access from the browser, ever."),
    M("Frontend App", "React / Web UI", "#ff7a1a", -1.6, -1.1, 1.4, 3.2, 2.2, 0.7, "Screens from your Figma prototype, wired to the APIs. Mobile-first."),
    M("Users & Admin", "Roles + services", "#e76f51", -1.6, -1.1, 2.1, 3.2, 2.2, 0.7, "Login, roles and notification services sit on top — they depend on everything below."),
    M("Cloud Hosting", "Live URL", "#9aa3b2", -1.6, -1.1, 2.8, 3.2, 2.2, 0.7, "Deploy frontend, backend and DB. Add your .in domain when ready.")
  ];
  if (domain && domain.id === "drone") return [
    M("F450 Frame", "Airframe base", "#2a9d8f", -2.6, -2.6, 0, 5.2, 5.2, 0.35, "Assemble the X frame and arms. Thread-lock every screw — vibration loosens plain screws in flight."),
    M("Motors ×4", "Brushless 2212", "#e76f51", -2.2, -2.2, 0.35, 0.9, 0.9, 0.9, "Fit motors at the four arm ends. Spin-test direction NOW, without props: corners must match the X layout."),
    M("ESCs ×4", "30A speed controllers", "#f4a259", -2.2, -2.2, 1.25, 0.9, 0.9, 0.35, "Mount one ESC per motor near each arm. Solder thick pads carefully; heat-shrink every joint."),
    M("Flight Controller", "Gyro + GPS", "#4da3ff", -0.9, -0.9, 0.35, 1.8, 1.8, 0.4, "Mount dead-centre, arrow pointing forward. Isolate from vibration with foam pads or it drifts."),
    M("LiPo Battery 3S", "2200mAh power", "#ffd23f", -1.1, 0.4, 0.75, 2.2, 1.1, 0.55, "Strap the LiPo on top with the balance lead free. Centre of gravity must sit at the FC — shift until balanced."),
    M("FPV Camera + VTX", "Video downlink", "#9aa3b2", -0.7, -1.9, 0.75, 1.4, 0.7, 0.5, "Camera faces forward, VTX antenna clear of carbon fibre. Props go on LAST, after all bench tests.")
  ];
  if (domain && domain.id === "robot") return [
    M("Lower Chassis", "Acrylic plate", "#2a9d8f", -2.6, -1.8, 0, 5.2, 3.6, 0.35, "Cut both decks. Drill motor and caster holes first — alignment here decides straight tracking."),
    M("Motors + Wheels", "Geared DC pair", "#e76f51", -2.3, -1.2, 0.35, 1.4, 3.0, 1.1, "Bolt motors exactly opposite each other. Wheels must spin freely with no wobble."),
    M("Motor Driver + Battery", "L298N + pack", "#f4a259", 0.6, 0.5, 0.35, 1.8, 1.4, 0.7, "Driver centre-low, battery low for a low centre of gravity. Common ground to the controller is mandatory."),
    M("Controller", "ESP32 / Arduino", "#4da3ff", -0.7, -1.2, 0.35, 2.2, 1.6, 0.35, "Mount on the upper deck. Keep motor wires twisted and away from sensor wires."),
    M("Line Sensor Bar", "IR array ×5", "#3dd68c", -2.4, -2.0, 1.0, 4.4, 0.7, 0.4, "Sensor bar at the FRONT, 10–15mm above ground. This height is calibrated in your tests."),
    M("Upper Deck + Servo", "Top plate", "#9aa3b2", -2.4, -1.5, 1.4, 4.8, 3.2, 0.3, "Top deck carries the payload/servo. Leave the sensor bar exposed underneath the front edge.")
  ];
  if (bp.type === "software") return softTower;
  if (bp.type === "both") return [...baseHW.slice(0, 5), M("Display + Top Cover", "OLED + enclosure", "#9aa3b2", -0.9, 1.3, 0.35, 2.4, 0.9, 0.3, "Add the display where the user can read it, then fit the top cover last — after final testing, not before."), M("Mobile / Web App", "Cloud dashboard", "#b388ff", -1.1, -0.6, 2.2, 2.2, 1.6, 0.6, "Your app layer floats above the hardware: telemetry up, commands down. Build it after the bench prototype works.")];
  return baseHW;
}

/* ---------- software-only planning: language, design, database, code ---------- */
function swPalette(style) {
  const P = {
    "Modern & clean": { name: "Modern & clean", primary: "#2563eb", accent: "#f97316", bg: "#f8fafc", card: "#ffffff", text: "#0f172a", muted: "#94a3b8", radius: "14px", font: "Inter / system sans (clean, highly readable)" },
    "Dark premium": { name: "Dark premium", primary: "#22d3ee", accent: "#ff7a1a", bg: "#0b0f17", card: "#151b29", text: "#e5e9f0", muted: "#5b6b82", radius: "16px", font: "Inter / system sans, bold headings, generous spacing" },
    "Colorful & friendly": { name: "Colorful & friendly", primary: "#ff5d8f", accent: "#ffb020", bg: "#fff7ed", card: "#ffffff", text: "#292524", muted: "#a8a29e", radius: "20px", font: "Rounded sans (e.g. Nunito / Poppins), big friendly buttons" },
    "Minimal simple": { name: "Minimal simple", primary: "#111827", accent: "#6b7280", bg: "#ffffff", card: "#f9fafb", text: "#111827", muted: "#9ca3af", radius: "8px", font: "System sans, lots of white space, no decoration" }
  };
  return P[style] || P["Modern & clean"];
}
function recommendStack(sw, skill) {
  const beginner = skill === "beginner";
  const p = sw.platform;
  if (p === "Mobile app") return {
    language: "Dart with Flutter", frontend: "Flutter app (one codebase for Android + iOS)",
    backend: sw.login ? "Node.js + Express API (or Firebase to start faster)" : "Node.js + Express API (or Firebase)",
    database: "PostgreSQL (or Firebase / Firestore for a fast start)",
    reasons: ["Flutter builds both Android and iOS from one codebase — best value for a student app.", "Widgets make good-looking screens (buttons, cards, bottom nav) with very little CSS pain.", "Hot reload shows changes instantly while you learn.", "Play Store needs a little setup; you can also share the APK directly for demos."],
    alt: "Prefer JavaScript? Use React Native + TypeScript instead."
  };
  if (p === "Desktop app") {
    if (beginner) return {
      language: "Python", frontend: "Python desktop GUI (Tkinter built-in, or PySide6 for nicer widgets)",
      backend: "Built into the same Python app (no server needed)", database: "SQLite (one file in the app folder, zero setup)",
      reasons: ["Python is the friendliest first language and tkinter ships with it — nothing to install.", "Runs on Windows/Mac/Linux from a single .py file; PyInstaller can pack it into an .exe.", "SQLite needs no database server, perfect for offline desktop tools."],
      alt: "Want a web-style UI on desktop? Use Electron + JavaScript."
    };
    return {
      language: "JavaScript with Electron", frontend: "Electron desktop app (HTML/CSS/JS interface)",
      backend: "Node.js inside the Electron main process", database: "SQLite via better-sqlite3",
      reasons: ["You design screens once in HTML/CSS like a website, and Electron wraps it as a desktop app.", "Easy file access and local database for offline-first tools."],
      alt: "For a native feel on Windows only, C# + WPF is the classic choice."
    };
  }
  if (p === "Web + Mobile (PWA)") return {
    language: beginner ? "JavaScript" : "TypeScript", frontend: "React PWA (installable web app) + Capacitor when you need store apps",
    backend: "Node.js + Express API", database: "PostgreSQL",
    reasons: ["One React codebase becomes an installable web app today and a Play Store app later via Capacitor.", "No separate mobile codebase to maintain while learning."],
    alt: "If the app is mobile-first with heavy phone features, Flutter may fit better."
  };
  // Web app (default)
  return {
    language: beginner ? "JavaScript" : "TypeScript", frontend: beginner ? "React + Vite (fast, huge tutorial ecosystem)" : "React + Vite + TypeScript",
    backend: "Node.js + Express API", database: beginner ? "SQLite while learning, then PostgreSQL for go-live" : "PostgreSQL",
    reasons: ["JavaScript/TypeScript runs in both the browser and the server — you learn one language end to end.", "React + Vite gives instant feedback and has the most student-friendly tutorials and free hosting options.", "Express APIs are tiny to start: one file can serve your whole backend on day one."],
    alt: beginner ? "Prefer Python? Use Flask/FastAPI for the backend with the same frontend." : "Prefer Python everywhere? FastAPI + a lightweight frontend is a strong alternative."
  };
}
function softwareEntities(ideaLower, login) {
  let ents = null;
  const E = (name, title, fields, note) => ({ name, title, fields, note });
  if (/librar|book/.test(ideaLower)) ents = [
    E("books", "Books", ["id (PK)", "title", "author", "isbn (unique)", "category", "copies_total", "copies_available"], "The catalogue students search"),
    E("members", "Members", ["id (PK)", "name", "roll_no (unique)", "email", "member_type", "joined_on"], "Students/teachers who can borrow"),
    E("issues", "Issue Records", ["id (PK)", "book_id (FK)", "member_id (FK)", "issued_on", "due_on", "returned_on", "fine_amount"], "One row per borrow; drives fine calculation"),
    E("fines", "Fines", ["id (PK)", "issue_id (FK)", "amount", "paid (0/1)", "paid_on"], "Fine amounts collected at return")
  ];
  else if (/hospital|clinic|patient|doctor/.test(ideaLower)) ents = [
    E("patients", "Patients", ["id (PK)", "name", "age", "phone", "blood_group", "first_visit_on"], "Patient profile"),
    E("doctors", "Doctors", ["id (PK)", "name", "specialization", "phone", "available_days"], "Doctors and departments"),
    E("appointments", "Appointments", ["id (PK)", "patient_id (FK)", "doctor_id (FK)", "date", "time_slot", "status"], "Bookings with confirm/cancel states"),
    E("prescriptions", "Prescriptions", ["id (PK)", "appointment_id (FK)", "medicines_notes", "advice", "follow_up_on"], "Visit notes")
  ];
  else if (/hostel/.test(ideaLower)) ents = [
    E("rooms", "Rooms", ["id (PK)", "room_no (unique)", "capacity", "occupied"], "Room inventory"),
    E("residents", "Residents", ["id (PK)", "name", "room_id (FK)", "phone", "course"], "Students living in hostel"),
    E("complaints", "Complaints", ["id (PK)", "resident_id (FK)", "category", "description", "status", "created_at"], "Maintenance requests tracker"),
    E("fee_records", "Fee Records", ["id (PK)", "resident_id (FK)", "month", "amount", "paid_on"], "Monthly hostel fee")
  ];
  else if (/shop|store|e-?commerce|sell|product/.test(ideaLower)) ents = [
    E("products", "Products", ["id (PK)", "name", "price", "stock", "category", "image_url"], "Catalogue"),
    E("customers", "Customers", ["id (PK)", "name", "phone", "address"], "Buyers"),
    E("orders", "Orders", ["id (PK)", "customer_id (FK)", "total_amount", "status", "ordered_on"], "Each purchase"),
    E("order_items", "Order Items", ["id (PK)", "order_id (FK)", "product_id (FK)", "quantity", "unit_price"], "Line items"),
    E("payments", "Payments", ["id (PK)", "order_id (FK)", "amount", "method", "status", "paid_on"], "Payment tracking")
  ];
  else if (/restaurant|food|menu|cafe/.test(ideaLower)) ents = [
    E("menu_items", "Menu Items", ["id (PK)", "name", "price", "category", "available (0/1)"], "What can be ordered"),
    E("tables", "Tables", ["id (PK)", "label", "seats"], "Seating"),
    E("orders", "Orders", ["id (PK)", "table_id (FK)", "status", "placed_at", "total_amount"], "Running orders")
  ];
  else if (/attendance/.test(ideaLower)) ents = [
    E("students", "Students", ["id (PK)", "name", "roll_no (unique)", "class_name"], "Class roster"),
    E("attendance_records", "Attendance", ["id (PK)", "student_id (FK)", "date", "present (0/1)", "marked_by"], "One row per student per day"),
    E("classes", "Classes", ["id (PK)", "name", "timing"], "Timetable blocks")
  ];
  else ents = [
    E("records", "Records", ["id (PK)", "title", "description", "category", "created_by (FK)", "created_at"], "The main things your app manages — rename to your domain item"),
    E("categories", "Categories", ["id (PK)", "name"], "Grouping/labels for records"),
    E("activity_log", "Activity Log", ["id (PK)", "user_id (FK)", "action", "details", "created_at"], "Audit trail of who did what")
  ];
  if (login) {
    const hasUsers = ents.some(e => e.name === "users");
    if (!hasUsers) ents.unshift(E("users", "Users", ["id (PK)", "name", "email (unique)", "password_hash", "role", "created_at"], "Login accounts — role decides what each user can do"));
  }
  return ents;
}
function softwareScreens(domain, sw, entities) {
  const feats = sw.features || [];
  const mainEnt = entities.find(e => e.name !== "users") || entities[0];
  const screens = [];
  const push = s => { if (!screens.some(x => x.name === s.name) && screens.length < 6) screens.push(s); };
  if (feats.includes("Dashboard & charts") || feats.length === 0) {
    push({ name: "Home Dashboard", mock: "dashboard", purpose: "First screen after opening: key numbers at a glance so users know the software is alive and useful.", elements: ["Greeting header with user name", "2–4 stat cards (totals from your database)", "Chart of recent activity", "Quick-action buttons"] });
  } else {
    push({ name: "Home", mock: "list", purpose: "Landing screen that introduces the app and links to the main feature.", elements: ["App title + short tagline", "Main call-to-action button", "Shortcut cards to each feature"] });
  }
  push({
    name: feats.includes("Search & filters") ? "Search & Browse " + mainEnt.title : mainEnt.title,
    mock: "list",
    purpose: "Where the core work happens: list, search and open " + mainEnt.title.toLowerCase() + ".",
    elements: ["Search box" + (feats.includes("Search & filters") ? " + filter chips" : ""), "List of " + mainEnt.title.toLowerCase() + " (from the " + mainEnt.name + " table)", "Add-new button opening a form", "Tap a row to view/edit details"]
  });
  const featScreens = {
    "Payments": { name: "Checkout & Payments", mock: "checkout", purpose: "Collect money safely through a payment gateway (Razorpay/Stripe) — never handle card numbers yourself.", elements: ["Amount summary", "UPI/card payment options", "Pay button", "Success confirmation screen"] },
    "Notifications": { name: "Notifications", mock: "list", purpose: "Alerts for important events (due dates, approvals, payments) by in-app list and email.", elements: ["Unread dot/badge", "Alert list with time", "Tap to open the related record"] },
    "Reports & PDF export": { name: "Reports & Export", mock: "dashboard", purpose: "Turns app data into charts and downloadable reports for teachers/managers.", elements: ["Date-range picker", "Summary chart", "Download PDF / CSV buttons"] },
    "Chat / Messages": { name: "Messages", mock: "chat", purpose: "Direct conversation between users inside the app instead of scattered WhatsApp threads.", elements: ["Conversation list", "Chat bubbles", "Message input + send button"] },
    "Maps & location": { name: "Map View", mock: "map", purpose: "Shows records/places on a real map so users can find what is near them.", elements: ["Full-screen map", "Tap a marker for details card", "My-location button"] },
    "File upload": { name: "Upload Files", mock: "form", purpose: "Attach documents/photos to records (store files in cloud storage, keep only the URL in your database).", elements: ["Drag-and-drop / pick-file zone", "Upload progress bar", "List of uploaded files with delete"] }
  };
  feats.forEach(f => { if (featScreens[f]) push(featScreens[f]); });
  if (sw.login) {
    push({ name: "Login / Register", mock: "form", purpose: "Creates the account gate: email + password, hashed on the server, session token issued.", elements: ["Email + password fields", "Login button", "Register + forgot-password links"] });
    push({ name: "Profile & Settings", mock: "profile", purpose: "User sees/edits their own details and (for admins) manages other users.", elements: ["Avatar + name + email", "Role badge (admin/user)", "Logout button"] });
  }
  return screens;
}
function sqlForEntity(e) {
  const cols = e.fields.map((f, i) => {
    const col = f.split(" ")[0].toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (i === 0) return "  " + col + " INTEGER PRIMARY KEY AUTOINCREMENT";
    if (/amount|price|fee|fine|total/.test(col)) return "  " + col + " NUMERIC DEFAULT 0";
    return "  " + col + " TEXT";
  });
  return "CREATE TABLE IF NOT EXISTS " + e.name + " (\n" + cols.join(",\n") + "\n);";
}
function buildSwFiles(title, sw, stack, entities, screens) {
  title = String(title || "Software Project").replace(/"/g, "");
  const files = [];
  const pascal = s => s.replace(/[^a-zA-Z0-9]+(.)/g, (m, c) => c.toUpperCase()).replace(/^./, c => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, "");
  if (sw.platform === "Mobile app") {
    files.push({ path: "pubspec.yaml", code: [
      "name: projectforge_app",
      "description: " + title + " (generated by PROJECTFORGE)",
      "publish_to: \"none\"",
      "version: 1.0.0",
      "",
      "environment:",
      "  sdk: \"^3.5.0\"",
      "",
      "dependencies:",
      "  flutter:",
      "    sdk: flutter",
      "  http: ^1.2.0        # talk to your Node backend",
      "",
      "flutter:",
      "  uses-material-design: true"
    ].join("\n") });
    const seed = "0xFF" + (sw._palette ? sw._palette.primary.slice(1).toUpperCase() : "2563EB");
    const tiles = screens.map(s => "          ListTile(title: Text(\"" + s.name + "\"), subtitle: Text(\"" + s.purpose.slice(0, 44) + "…\"), trailing: Icon(Icons.arrow_forward)),").join("\n");
    files.push({ path: "lib/main.dart", code: [
      "// " + title + " — Flutter starter (PROJECTFORGE)",
      "import \"package:flutter/material.dart\";",
      "",
      "void main() { runApp(const ForgeApp()); }",
      "",
      "class ForgeApp extends StatelessWidget {",
      "  const ForgeApp({super.key});",
      "  @override",
      "  Widget build(BuildContext context) {",
      "    return MaterialApp(",
      "      title: \"" + title.slice(0, 40) + "\",",
      "      theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Color(" + seed + "))),",
      "      home: const HomeShell(),",
      "    );",
      "  }",
      "}",
      "",
      "// TODO: replace each ListTile below with a real screen widget (or open a named route)",
      "class HomeShell extends StatelessWidget {",
      "  const HomeShell({super.key});",
      "  @override",
      "  Widget build(BuildContext context) {",
      "    return Scaffold(",
      "      appBar: AppBar(title: const Text(\"" + title.slice(0, 34) + "\")),",
      "      body: ListView(children: [",
      tiles,
      "      ]),",
      "    );",
      "  }",
      "}"
    ].join("\n") });
  } else if (sw.platform === "Desktop app") {
    const buttons = screens.map(s => "        ttk.Button(sidebar, text=\"" + s.name + "\", command=lambda n=\"" + s.name + "\": self.show(n)).pack(fill=\"x\", pady=3)").join("\n");
    files.push({ path: "main.py", code: [
      "# " + title + " — Python desktop starter (PROJECTFORGE)",
      "# Run:  python main.py     (tkinter ships with Python)",
      "import tkinter as tk",
      "from tkinter import ttk",
      "",
      "class ForgeApp(tk.Tk):",
      "    def __init__(self):",
      "        super().__init__()",
      "        self.title(\"" + title.slice(0, 44) + "\")",
      "        self.geometry(\"1024x640\")",
      "",
      "        sidebar = ttk.Frame(self, padding=10)",
      "        sidebar.pack(side=\"left\", fill=\"y\")",
      "        self.content = ttk.Frame(self, padding=16)",
      "        self.content.pack(side=\"right\", fill=\"both\", expand=True)",
      "",
      "        # TODO: one button per screen, wired to real windows",
      buttons,
      "        self.show(\"" + screens[0].name + "\")",
      "",
      "    def show(self, name):",
      "        for w in self.content.winfo_children(): w.destroy()",
      "        ttk.Label(self.content, text=name, font=(\"\", 18, \"bold\")).pack(anchor=\"w\")",
      "        ttk.Label(self.content, text=\"TODO: build this screen here\").pack(anchor=\"w\", pady=8)",
      "",
      "if __name__ == \"__main__\":",
      "    ForgeApp().mainloop()"
    ].join("\n") });
  } else {
    const routes = entities.map(e => [
      "",
      "// " + e.title + "  ->  /api/" + e.name,
      "app.get(\"/api/" + e.name + "\", async (req, res) => {",
      "  // TODO: const rows = await pool.query(\"SELECT * FROM " + e.name + " ORDER BY id DESC\");",
      "  res.json([]); // TODO: return rows",
      "});",
      "app.post(\"/api/" + e.name + "\", async (req, res) => {",
      "  // TODO: validate req.body, then INSERT INTO " + e.name + " ...",
      "  res.status(201).json({ ok: true });",
      "});"
    ].join("\n")).join("\n");
    const authBlock = sw.login ? [
      "",
      "// ---- Auth (enable when login is ON) ----",
      "// POST /api/auth/register  -> hash password with bcrypt, store user, return JWT",
      "// POST /api/auth/login     -> verify password, return JWT in JSON",
      "// Protect private routes: app.use(authMiddleware) before your routes below"
    ].join("\n") : "";
    const payBlock = (sw.features || []).includes("Payments") ? [
      "",
      "// ---- Payments (Razorpay/Stripe) ----",
      "// POST /api/payments/create-order -> create order on gateway, return order id",
      "// POST /api/payments/verify       -> verify signature server-side, then mark paid",
      "// Never trust a frontend \"paid\" flag — always verify on the server"
    ].join("\n") : "";
    files.push({ path: "backend/server.js", code: [
      "// " + title + " — backend starter (PROJECTFORGE)",
      "// Run:  npm init -y && npm install express cors pg   (then: node server.js)",
      "const express = require(\"express\");",
      "const cors = require(\"cors\");",
      "// const { Pool } = require(\"pg\"); // PostgreSQL — set DATABASE_URL in .env",
      "const app = express();",
      "app.use(cors());",
      "app.use(express.json());",
      "",
      "app.get(\"/api/health\", (req, res) => res.json({ status: \"ok\" }));",
      routes,
      authBlock,
      payBlock,
      "",
      "const PORT = process.env.PORT || 3000;",
      "app.listen(PORT, () => console.log(\"API listening on http://localhost:\" + PORT));"
    ].join("\n") });
    files.push({ path: "backend/schema.sql", code: entities.map(sqlForEntity).join("\n\n") });
    const comps = screens.map(s => [
      "function " + pascal(s.name) + "() {",
      "  return (",
      "    <div className=\"screen\">",
      "      <h2>" + esc(s.name) + "</h2>",
      "      {/* TODO build: " + s.elements.join(" | ") + " */}",
      "    </div>",
      "  );",
      "}",
      ""
    ].join("\n")).join("\n");
    files.push({ path: "frontend/src/App.jsx", code: [
      "// " + title + " — frontend starter (PROJECTFORGE)",
      "import React, { useState } from \"react\";",
      "",
      "// One component per screen in your design:",
      comps,
      "const SCREENS = { " + screens.map(s => "\"" + s.name + "\": " + pascal(s.name)).join(", ") + " };",
      "",
      "export default function App() {",
      "  const [screen, setScreen] = useState(\"" + screens[0].name + "\");",
      "  const Current = SCREENS[screen];",
      "  return (",
      "    <div className=\"app\">",
      "      <nav>{Object.keys(SCREENS).map(name => (",
      "        <button key={name} onClick={() => setScreen(name)}>{name}</button>",
      "      ))}</nav>",
      "      <main><Current /></main>",
      "    </div>",
      "  );",
      "}"
    ].join("\n") });
    files.push({ path: "frontend/src/api.js", code: [
      "// Small API helper — your components call these instead of raw fetch",
      "const API = import.meta.env.VITE_API_URL || \"http://localhost:3000\";",
      "",
      "export async function apiGet(path) {",
      "  const r = await fetch(API + path);",
      "  if (!r.ok) throw new Error(\"Request failed: \" + r.status);",
      "  return r.json();",
      "}",
      "",
      "export async function apiPost(path, body) {",
      "  const r = await fetch(API + path, {",
      "    method: \"POST\",",
      "    headers: { \"Content-Type\": \"application/json\" },",
      "    body: JSON.stringify(body),",
      "  });",
      "  if (!r.ok) throw new Error(\"Request failed: \" + r.status);",
      "  return r.json();",
      "}"
    ].join("\n") });
    files.push({ path: ".env.example", code: [
      "# Copy this file to .env and fill real values (never commit .env)",
      "PORT=3000",
      "DATABASE_URL=postgres://user:password@localhost:5432/projectforge_db",
      "JWT_SECRET=change_me_to_a_long_random_string",
      "VITE_API_URL=http://localhost:3000"
    ].join("\n") });
  }
  return files;
}
function buildSoftwarePlan(opts, domain) {
  const swIn = opts.sw || {};
  const sw = {
    platform: swIn.platform || "Web app",
    style: swIn.style || "Modern & clean",
    login: swIn.login !== false,
    features: Array.isArray(swIn.features) ? swIn.features : []
  };
  const stack = recommendStack(sw, opts.skill);
  const palette = swPalette(sw.style);
  sw._palette = palette;
  const entities = softwareEntities((opts.idea || "").toLowerCase(), sw.login);
  const screens = softwareScreens(domain, sw, entities);
  const files = buildSwFiles(deriveTitle(opts.idea || "Software Project"), sw, stack, entities, screens);
  let structure, setupSteps;
  if (sw.platform === "Mobile app") {
    structure = "projectforge_app/\n  pubspec.yaml\n  lib/\n    main.dart        <- start here (app shell + screens)\n  backend/\n    server.js        <- your API (from the web starter)\n    schema.sql       <- database tables";
    setupSteps = ["Install Flutter SDK from flutter.dev and run: flutter doctor", "Put lib/main.dart and pubspec.yaml in the project folder", "Run: flutter pub get", "Start your backend API (Node) on your PC/network", "Run: flutter run  (phone/emulator) and build each screen widget one by one"];
  } else if (sw.platform === "Desktop app") {
    structure = "projectforge-desktop/\n  main.py            <- whole app starter (window + screens)\n  data.db            <- SQLite database (created by the app)";
    setupSteps = ["Install Python from python.org (tick Add to PATH)", "Save main.py and run: python main.py", "Build one screen at a time inside show()", "Add SQLite storage with the sqlite3 module", "Optionally pack to .exe with: pip install pyinstaller && pyinstaller main.py"];
  } else {
    structure = "projectforge-app/\n  backend/\n    server.js        <- API routes for every table\n    schema.sql       <- database design (run once)\n  frontend/\n    src/\n      App.jsx        <- screens + navigation\n      api.js         <- calls your backend\n  .env               <- your secrets (from .env.example)";
    setupSteps = ["Install Node.js LTS from nodejs.org", "Create the folders above and paste each generated file", "Backend: cd backend && npm install express cors pg && node server.js", "Create the database and run schema.sql in it", "Frontend: npm create vite@latest frontend -- --template react, copy App.jsx + api.js in, npm install, npm run dev", "Open the shown localhost URL — first milestone: Home screen loads and /api/health says ok"];
  }
  return {
    platform: sw.platform, style: sw.style, login: sw.login, features: sw.features,
    language: stack.language, frontend: stack.frontend, backend: stack.backend, database: stack.database,
    reasons: stack.reasons, alt: stack.alt, palette, entities, screens, files, structure, setupSteps
  };
}
function swMockHTML(screen, pal, isPhone) {
  const bar = (w, col) => '<div style="height:7px;border-radius:4px;background:' + (col || pal.muted) + ';opacity:.55;width:' + w + '"></div>';
  let body = "";
  if (screen.mock === "dashboard") {
    body = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">'
      + '<div style="background:' + pal.card + ';border-radius:10px;padding:8px"><div style="font-size:17px;font-weight:800;color:' + pal.primary + '">128</div><div style="font-size:9px;color:' + pal.muted + '">TOTAL</div></div>'
      + '<div style="background:' + pal.card + ';border-radius:10px;padding:8px"><div style="font-size:17px;font-weight:800;color:' + pal.accent + '">14</div><div style="font-size:9px;color:' + pal.muted + '">NEW TODAY</div></div></div>'
      + '<div style="display:flex;align-items:flex-end;gap:5px;height:56px;margin:10px 2px 2px">'
      + [34, 62, 44, 88, 58].map((h, i) => '<div style="flex:1;height:' + h + '%;border-radius:5px 5px 0 0;background:' + (i % 2 ? pal.accent : pal.primary) + '"></div>').join("") + '</div>'
      + '<div style="display:flex;flex-direction:column;gap:6px;margin-top:10px">' + bar("92%") + bar("78%") + bar("85%") + '</div>';
  } else if (screen.mock === "chat") {
    body = '<div style="display:flex;flex-direction:column;gap:7px">'
      + '<div style="align-self:flex-start;background:' + pal.card + ';border-radius:12px;padding:7px 10px;max-width:78%">' + bar("90px") + '</div>'
      + '<div style="align-self:flex-end;background:' + pal.primary + ';border-radius:12px;padding:7px 10px;max-width:78%;color:#fff;font-size:10px">Hello! 👋</div>'
      + '<div style="align-self:flex-start;background:' + pal.card + ';border-radius:12px;padding:7px 10px;max-width:78%">' + bar("110px") + '</div>'
      + '<div style="align-self:flex-end;background:' + pal.primary + ';border-radius:12px;padding:7px 10px;max-width:78%;color:#fff;font-size:10px">Sounds perfect 👍</div></div>'
      + '<div style="margin-top:auto;border:1px solid;border-color:' + pal.muted + ';border-radius:999px;padding:6px 10px;font-size:9px;color:' + pal.muted + '">Type a message…</div>';
  } else if (screen.mock === "map") {
    body = '<div style="text-align:center;padding-top:26px;font-size:30px">📍</div>'
      + '<div style="display:flex;justify-content:center;gap:6px;margin-top:8px"><span style="background:' + pal.primary + ';color:#fff;border-radius:999px;padding:3px 9px;font-size:9px">Near me</span><span style="background:' + pal.card + ';border-radius:999px;padding:3px 9px;font-size:9px">2.4 km</span></div>'
      + '<div style="margin-top:auto;background:' + pal.card + ';border-radius:12px;padding:8px">' + bar("85%") + '<div style="height:5px"></div>' + bar("60%") + '</div>';
  } else if (screen.mock === "checkout") {
    body = '<div style="display:flex;flex-direction:column;gap:8px">'
      + '<div style="display:flex;justify-content:space-between;font-size:11px"><span>Item total</span><b>₹499</b></div>'
      + '<div style="display:flex;justify-content:space-between;font-size:11px;color:' + pal.muted + '"><span>Fee</span><span>₹0</span></div>'
      + '<div style="border-top:1px dashed ' + pal.muted + ';padding-top:8px;display:flex;justify-content:space-between;font-weight:800"><span>Total</span><span>₹499</span></div>'
      + '<div style="background:' + pal.accent + ';color:#fff;text-align:center;border-radius:10px;padding:9px;font-weight:700;font-size:12px">Pay securely</div>'
      + '<div style="text-align:center;font-size:9px;color:' + pal.muted + '">UPI · Card · NetBanking</div></div>';
  } else if (screen.mock === "profile") {
    body = '<div style="text-align:center"><div style="width:46px;height:46px;border-radius:50%;background:' + pal.accent + ';margin:4px auto;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:16px">A</div>'
      + '<div style="font-weight:700;font-size:12px">Asha Verma</div><div style="font-size:9px;color:' + pal.muted + '">asha@example.com</div></div>'
      + '<div style="display:flex;flex-direction:column;gap:7px;margin-top:12px">' + bar("100%") + bar("88%") + bar("94%") + '</div>'
      + '<div style="margin-top:auto;text-align:center;border:1px solid ' + pal.muted + ';border-radius:10px;padding:7px;font-size:11px;color:' + pal.muted + '">Log out</div>';
  } else if (screen.mock === "form") {
    body = '<div style="display:flex;flex-direction:column;gap:9px">'
      + '<div><div style="font-size:9px;color:' + pal.muted + ';margin-bottom:3px">EMAIL</div><div style="background:' + pal.card + ';border:1px solid ' + pal.muted + ';border-radius:9px;padding:7px 9px;font-size:9px;color:' + pal.muted + '">you@example.com</div></div>'
      + '<div><div style="font-size:9px;color:' + pal.muted + ';margin-bottom:3px">PASSWORD</div><div style="background:' + pal.card + ';border:1px solid ' + pal.muted + ';border-radius:9px;padding:7px 9px;color:' + pal.muted + '">••••••••</div></div>'
      + '<div style="background:' + pal.primary + ';color:#fff;text-align:center;border-radius:10px;padding:9px;font-weight:700;font-size:12px">Continue</div>'
      + '<div style="text-align:center;font-size:9px;color:' + pal.muted + '">New here? Create account</div></div>';
  } else {
    body = '<div style="border:1px solid ' + pal.muted + ';border-radius:999px;padding:6px 10px;font-size:9px;color:' + pal.muted + ';background:' + pal.card + '">🔎 Search…</div>'
      + [0, 1, 2].map(() => '<div style="display:flex;gap:8px;align-items:center;background:' + pal.card + ';border-radius:11px;padding:8px"><div style="width:26px;height:26px;border-radius:50%;background:' + pal.accent + ';flex-shrink:0"></div><div style="flex:1;display:flex;flex-direction:column;gap:5px">' + bar("80%") + bar("55%") + '</div></div>').join("");
  }
  const frameStyle = isPhone
    ? 'width:168px;height:320px;margin:0 auto;border-radius:26px;border:5px solid #111827;background:' + pal.bg + ';color:' + pal.text + ';display:flex;flex-direction:column;overflow:hidden;font-family:Arial,sans-serif'
    : 'width:100%;height:230px;border-radius:12px;border:1px solid #cbd5e1;background:' + pal.bg + ';color:' + pal.text + ';display:flex;flex-direction:column;overflow:hidden;font-family:Arial,sans-serif';
  const topBar = isPhone ? '' : '<div style="background:#e2e8f0;padding:5px 9px;display:flex;gap:5px;align-items:center"><span style="width:8px;height:8px;border-radius:50%;background:#f87171;display:inline-block"></span><span style="width:8px;height:8px;border-radius:50%;background:#fbbf24;display:inline-block"></span><span style="width:8px;height:8px;border-radius:50%;background:#34d399;display:inline-block"></span><span style="margin-left:6px;background:#fff;border-radius:6px;padding:1px 8px;font-size:8px;color:#64748b">your-app.com</span></div>';
  return '<div style="' + frameStyle + '">' + topBar
    + '<div style="background:' + pal.primary + ';color:#fff;padding:8px 10px;font-weight:700;font-size:12px">' + esc(screen.name) + '</div>'
    + '<div style="padding:10px;display:flex;flex-direction:column;gap:9px;flex:1">' + body + '</div></div>';
}

function buildSkeleton(bp, isHW, isSW) {
  if (isHW) {
    return [
      "// PROJECTFORGE firmware skeleton — " + bp.title,
      "// Stack: " + bp.components[0].name + " | Edit the THRESHOLD constants for your setup",
      "",
      '#include <Wire.h>          // I2C sensors/display',
      "// #include <DHT.h>       // uncomment for DHT22",
      "",
      "const int MOISTURE_PIN = 34;   // example analog pin",
      "const int RELAY_PIN    = 26;   // example actuator pin",
      "const int DRY_VALUE    = 2800; // calibrated: sensor in dry soil/air",
      "const int WET_VALUE    = 1200; // calibrated: sensor in water",
      "",
      "void setup() {",
      "  Serial.begin(115200);",
      '  pinMode(RELAY_PIN, OUTPUT);',
      "  Serial.println(\"PROJECTFORGE boot OK\");",
      "}",
      "",
      "float readPercent(int pin) {",
      "  int raw = analogRead(pin);",
      "  float pct = map(raw, DRY_VALUE, WET_VALUE, 0, 100); // invert if needed",
      "  return constrain(pct, 0, 100);",
      "}",
      "",
      "void loop() {",
      "  float moisture = readPercent(MOISTURE_PIN);",
      "  Serial.print(\"Moisture: \"); Serial.println(moisture);",
      "",
      "  if (moisture < 35) { digitalWrite(RELAY_PIN, HIGH); }  // actuate",
      "  else               { digitalWrite(RELAY_PIN, LOW);  }",
      "",
      "  // TODO: sendTelemetry(moisture);  // Wi-Fi/MQTT to your app",
      "  delay(1000);",
      "}"
    ].join("\n");
  }
  return [
    "// PROJECTFORGE app skeleton — " + bp.title,
    "// Stack: Frontend (React) + Backend (Node/Express) + Database",
    "",
    "// ---------- backend/server.js (sketch) ----------",
    "const express = require('express');",
    "const app = express();",
    "app.use(express.json());",
    "",
    "// TODO: connect DB using environment variables (never hardcode secrets)",
    "// const { Pool } = require('pg');  // PostgreSQL example",
    "",
    "app.get('/api/health', (req, res) => res.json({ status: 'ok' }));",
    "",
    "// TODO: your routes, e.g.",
    "// app.get('/api/records', authMiddleware, async (req, res) => { ... });",
    "// app.post('/api/records', validateInput, async (req, res) => { ... });",
    "",
    "app.listen(process.env.PORT || 3000, () => console.log('Server running'));",
    "",
    "// ---------- frontend (sketch) ----------",
    "// 1. Build screens from your Figma prototype",
    "// 2. fetch('/api/records') with the JWT token from login",
    "// 3. Render table + charts; handle loading/empty/error states"
  ].join("\n");
}

/* ---------- rendering ---------- */
function effColor(e) { return e >= 85 ? "var(--green)" : e >= 75 ? "#ffd23f" : "var(--red)"; }
function effBar(e) {
  return '<div class="eff-bar"><div class="eff-fill" style="width:' + e + '%;background:' + effColor(e) + '"></div></div><span class="eff-label">' + e + '%</span>';
}
function buyLink(name) {
  return ' <a class="buy-link" target="_blank" rel="noopener" href="https://www.amazon.in/s?k=' + encodeURIComponent(name) + '">buy ↗</a>';
}

function renderBlueprint(bp) {
  lastBlueprint = bp;
  const isSWOnly = bp.type === "software";
  $("emptyState").hidden = true;
  const result = $("result"); result.hidden = false;
  $("resTitle").textContent = bp.title;
  $("resBadges").innerHTML =
    '<span class="badge">' + esc(bp.type === "both" ? "Hardware + Software" : bp.type === "hardware" ? "Hardware" : "Software") + '</span>' +
    '<span class="badge">' + esc(bp.domainLabel) + '</span>' +
    '<span class="badge">' + esc(bp.field) + '</span>' +
    '<span class="badge">⏱ ' + bp.weeks + ' weeks</span>' +
    '<span class="badge">🎚 ' + esc(bp.difficulty) + '</span>' +
    (isSWOnly
      ? '<span class="badge">🎨 ' + esc((bp.swPlan && bp.swPlan.style) || "Software design") + '</span>'
      : '<span class="badge ' + (bp.overBudget ? "warn" : "ok") + '">' + (bp.overBudget ? "Over budget by " + inr(bp.overBy) : "Within budget 🎉") + '</span>');
  const disclaimerEl = $("resultDisclaimer");
  if (disclaimerEl) disclaimerEl.textContent = isSWOnly
    ? "Software blueprint: the recommended language, design, database and starter code are generated for learning and planning — adapt the TODOs to your exact requirements before submission."
    : "Prices are indicative Indian market prices (₹) for planning — verify live prices via the buy links before purchasing. Always follow safety notes for batteries, motors and mains power.";

  const compRows = bp.components.map(c =>
    "<tr><td><b>" + esc(c.name) + "</b>" + buyLink(c.buy) + "</td><td class='num'>" + c.qty + "</td><td>" + esc(c.use) + "</td><td class='num'>" + inr(c.price) + "</td><td class='num'>" + inr(c.qty * c.price) + "</td><td>" + effBar(c.eff) + "</td></tr>"
  ).join("");
  const matRows = bp.materials.map(m =>
    "<tr><td><b>" + esc(m.name) + "</b></td><td class='num'>" + m.qty + "</td><td>" + esc(m.use) + "</td><td class='num'>" + inr(m.price) + "</td><td class='num'>" + inr(m.qty * m.price) + "</td></tr>"
  ).join("");
  const effRows = [...bp.components].sort((a, b) => a.eff - b.eff).map(c =>
    "<tr><td>" + esc(c.name) + "</td><td>" + effBar(c.eff) + "</td><td class='num'>" + (c.power ? c.power + " W" : "—") + "</td><td>" + (c.eff < 80 ? "Weakest link — consider a higher-grade part or reduce its load/duty cycle." : c.eff >= 90 ? "Excellent — keep as is." : "Good — fine for a student build.") + "</td></tr>"
  ).join("");
  const wiringRows = bp.wiring.map(w => "<tr><td><b>" + esc(w[0]) + "</b></td><td>→</td><td><b>" + esc(w[1]) + "</b></td><td>" + esc(w[2]) + "</td></tr>").join("");
  const phaseHtml = bp.phases.map((p, i) =>
    '<div class="phase"><div class="phase-week"><span>PHASE</span><b>' + (i + 1) + '</b><span>' + esc(p.weekLabel.replace("Week ", "W")) + '</span></div>' +
    "<div><h4>" + esc(p.name) + " <span style='color:var(--muted);font-weight:400;font-size:13px'>(" + esc(p.weekLabel) + ")</span></h4><ul>" +
    p.tasks.map(t => "<li>" + esc(t) + "</li>").join("") + '</ul><div class="deliverable">✓ Deliverable: ' + esc(p.deliverable) + "</div></div></div>"
  ).join("");
  const flowHtml = bp.flowSteps.map((s, i, a) =>
    "<div class='kv' style='grid-template-columns:1fr'><div class='stat' style='text-align:left'><b style='font-size:15px;display:inline'>" + (i + 1) + ". " + esc(s[0]) + "</b><br><span>" + esc(s[1]) + "</span></div></div>" + (i < a.length - 1 ? "<div style='text-align:center;color:var(--accent)'>↓</div>" : "")
  ).join("");
  const budgetPct = clamp(Math.round(bp.grandTotal / Math.max(1, bp.budget) * 100), 0, 100);
  const toolsRow = bp.tools ? "<tr><td>Tools &amp; consumables (soldering kit, if you don't own one)</td><td class='num'>" + inr(bp.tools) + "</td></tr>" : "";
  const commonFixesHtml = isSWOnly
    ? "<li><b>Page is blank or stuck loading:</b> open the browser console, confirm the API URL/port, and check the backend terminal for errors.</li><li><b>Login fails:</b> verify the .env values, password hashing, token expiry, and that the users table was created.</li><li><b>Data does not save:</b> check the database connection, rerun schema.sql if needed, and make sure form field names match the API payload.</li><li><b>Design looks broken:</b> restart the frontend, confirm CSS imports loaded, and test the mobile viewport width.</li>"
    : "<li><b>Nothing powers on:</b> check battery polarity, fuse, and measure rails with a multimeter before blaming code.</li><li><b>Random resets:</b> motor noise on a shared supply — separate motor/battery rails, add a 100µF capacitor at the controller.</li><li><b>Sensor reads nonsense:</b> wrong pin, 5V into 3.3V pin, or needs calibration (dry/wet) — recheck the wiring table.</li><li><b>App can't connect:</b> same Wi-Fi? correct IP/port? check Serial monitor logs first.</li>";

  // Software-only projects show only design, technology/language, database, code and development guidance.
  const S = {}; let _sec = 0;
  S.desc = ++_sec;
  if (!isSWOnly) S.comp = ++_sec;
  if (isSWOnly) { S.design = ++_sec; S.db = ++_sec; S.code = ++_sec; }
  if (!isSWOnly) { S.mat = ++_sec; S.bom = ++_sec; S.eff = ++_sec; }
  S.wire = ++_sec;
  if (!isSWOnly) S.studio = ++_sec;
  S.road = ++_sec;
  if (!isSWOnly) S.code = ++_sec;
  S.test = ++_sec;
  if (!isSWOnly) S.buy = ++_sec;
  S.safe = ++_sec; S.future = ++_sec;

  const swP = bp.swPlan;
  const swSectionsHtml = (isSWOnly && swP) ? `
  <section class="card">
    <h3>🎨 ${S.design}. Design &amp; Appearance — ${esc(swP.style)}</h3>
    <p>Built for a <b>${esc(swP.platform)}</b>${swP.login ? " with accounts &amp; login" : " (open, no login)"}${swP.features.length ? " · Must-haves you picked: <b>" + swP.features.map(esc).join(", ") + "</b>" : ""}. Each mockup below is a screen your software needs — build exactly this in code, in this visual style.</p>
    <div class="sw-palette">${[["Primary", swP.palette.primary], ["Accent", swP.palette.accent], ["Background", swP.palette.bg], ["Card", swP.palette.card], ["Text", swP.palette.text]].map(([n, c]) => '<span class="swatch"><i style="background:' + c + '"></i>' + n + ' ' + c + '</span>').join("")}</div>
    <p style="color:var(--muted);font-size:13.5px">Typography: ${esc(swP.palette.font)} · Corner radius: ${esc(swP.palette.radius)}. Keep body text ≥16px and buttons ≥44px tall on mobile; primary actions always use the Primary colour.</p>
    <div class="sw-screens">${swP.screens.map(scr => '<figure class="sw-screen" style="margin:0">' + swMockHTML(scr, swP.palette, swP.platform === "Mobile app") + '<figcaption><b>' + esc(scr.name) + '</b> — ' + esc(scr.purpose) + '<br>Build: ' + scr.elements.map(esc).join(" · ") + '</figcaption></figure>').join("")}</div>
  </section>

  <section class="card">
    <h3>🗄 ${S.db}. Database Design</h3>
    <p>Tables your software needs. Run <b>schema.sql</b> (in the code section below) once to create them.</p>
    <div style="overflow-x:auto"><table><thead><tr><th>Table</th><th>Fields</th><th>Why it exists</th></tr></thead><tbody>
    ${swP.entities.map(e => "<tr><td><b>" + esc(e.name) + "</b></td><td>" + e.fields.map(esc).join("<br>") + "</td><td>" + esc(e.note) + "</td></tr>").join("")}
    </tbody></table></div>
  </section>

  <section class="card">
    <h3>💻 ${S.code}. Technology, Programming Language, Structure &amp; Code</h3>
    <p><b>Use this language:</b> <b style="color:var(--accent2);font-size:17px">${esc(swP.language)}</b> &nbsp;·&nbsp; Frontend: ${esc(swP.frontend)} &nbsp;·&nbsp; Backend: ${esc(swP.backend)} &nbsp;·&nbsp; Database: ${esc(swP.database)}</p>
    <h4>Why this stack for your answers</h4>
    <ul>${swP.reasons.map(r => "<li>" + esc(r) + "</li>").join("")}</ul>
    <p style="color:var(--muted);font-size:13.5px">${esc(swP.alt)}</p>
    <h4>Project structure created by the files below</h4>
    <pre>${esc(swP.structure)}</pre>
    <h4>Starter code files — copy each file as-is, then complete its TODOs</h4>
    ${swP.files.map(f => "<h4>" + esc(f.path) + "</h4><pre>" + esc(f.code) + "</pre>").join("")}
    <h4>Setup — your first 30 minutes</h4>
    <ol>${swP.setupSteps.map(st => "<li>" + esc(st) + "</li>").join("")}</ol>
  </section>
  ` : "";

  $("sections").innerHTML = `
  <section class="card">
    <div class="kv">
      ${isSWOnly ? `
      <div class="stat"><b style="font-size:17px">${esc((bp.swPlan && bp.swPlan.language) || "Software")}</b><span>Recommended programming language</span></div>
      <div class="stat"><b style="font-size:17px">${esc((bp.swPlan && bp.swPlan.platform) || "Software")}</b><span>Target platform</span></div>
      <div class="stat"><b>${bp.swPlan ? bp.swPlan.screens.length : "—"}</b><span>Designed UI screens</span></div>
      <div class="stat"><b>${bp.swPlan ? bp.swPlan.files.length : "—"}</b><span>Starter code files</span></div>` : `
      <div class="stat"><b>${inr(bp.grandTotal)}</b><span>Est. total cost (BOM + 10% contingency)</span></div>
      <div class="stat"><b>${bp.weightedEff}%</b><span>Overall component efficiency</span></div>
      <div class="stat"><b>${bp.type === "hardware" ? bp.powerTotal.toFixed(1) + " W" : bp.components.length + " modules"}</b><span>${bp.type === "hardware" ? "Peak power draw (size your supply to this)" : "System modules in the plan"}</span></div>
      <div class="stat"><b>~${bp.buildHours} hrs</b><span>Estimated hands-on build time</span></div>`}
    </div>
  </section>

  <section class="card">
    <h3>📄 ${S.desc}. Project Description</h3>
    <p><b>Concept:</b> ${esc(bp.idea)}</p>
    <p><b>The problem:</b> ${esc(bp.problem)}</p>
    <div class="two-col">
      <div><h4>How it works</h4>${flowHtml}</div>
      <div><h4>Key features</h4><ul>${bp.features.map(f => "<li>" + esc(f) + "</li>").join("")}</ul>
      <h4>💡 Innovation points (put these in your report)</h4><ul>${bp.innovation.map(f => "<li>" + esc(f) + "</li>").join("")}</ul></div>
    </div>
  </section>

  ${isSWOnly ? "" : `<section class="card">
    <h3>📋 ${S.comp}. Components Required — with market price &amp; efficiency</h3>
    <div style="overflow-x:auto"><table><thead><tr><th>Component</th><th class="num">Qty</th><th>Use in project</th><th class="num">Market price</th><th class="num">Line total</th><th>Efficiency</th></tr></thead><tbody>
    ${compRows}
    <tr class="total-row"><td colspan="4">Components subtotal</td><td class="num">${inr(bp.compTotal)}</td><td></td></tr>
    </tbody></table></div>
    <p style="font-size:12.5px;color:var(--muted)">Prices are indicative Indian market prices (₹) for planning. Click “buy ↗” to check today's live price before ordering.</p>
  </section>`}

  ${swSectionsHtml}
  ${isSWOnly ? "" : `<section class="card">
    <h3>🧱 ${S.mat}. Materials Required</h3>
    <div style="overflow-x:auto"><table><thead><tr><th>Material</th><th class="num">Qty</th><th>Used for</th><th class="num">Est. price</th><th class="num">Line total</th></tr></thead><tbody>
    ${matRows}
    <tr class="total-row"><td colspan="4">Materials subtotal</td><td class="num">${inr(bp.matTotal)}</td></tr>
    </tbody></table></div>
  </section>

  <section class="card">
    <h3>🧾 ${S.bom}. Bill of Materials (BOM) &amp; Budget Fit</h3>
    <table><tbody>
      <tr><td>Components</td><td class="num">${inr(bp.compTotal)}</td></tr>
      <tr><td>Materials</td><td class="num">${inr(bp.matTotal)}</td></tr>
      <tr><td>Subtotal</td><td class="num">${inr(bp.subtotal)}</td></tr>
      <tr><td>Contingency @10% (spares, courier damage, price rise)</td><td class="num">${inr(bp.contingency)}</td></tr>
      ${toolsRow}
      <tr class="total-row"><td>GRAND TOTAL (excl. optional tools)</td><td class="num">${inr(bp.grandTotal)}</td></tr>
      <tr><td>Your target budget</td><td class="num">${inr(bp.budget)}</td></tr>
    </tbody></table>
    <div class="budget-bar"><div class="budget-fill ${bp.overBudget ? "over" : ""}" style="width:${budgetPct}%"></div></div>
    <p>${bp.overBudget
      ? "⚠ This plan is <b>" + inr(bp.overBy) + " over</b> your " + inr(bp.budget) + " budget (" + budgetPct + "% used). Use these savings to fit it:"
      : "✅ This plan fits your " + inr(bp.budget) + " budget with <b>" + inr(bp.budget - bp.grandTotal) + " to spare</b> — keep the spare as contingency for a second prototype round."}</p>
    ${bp.savings.length ? "<ul>" + bp.savings.map(s => "<li>" + esc(s) + "</li>").join("") + "</ul>" : ""}
  </section>`}

  ${isSWOnly ? "" : `<section class="card">
    <h3>⚡ ${S.eff}. Component Efficiency Analysis</h3>
    <p>Overall (cost-weighted) efficiency: <b style="color:var(--accent2)">${bp.weightedEff}%</b>. ${bp.type !== "software" ? "Peak power draw: <b>" + bp.powerTotal.toFixed(1) + " W</b>." : ""}</p>
    <div style="overflow-x:auto"><table><thead><tr><th>Component</th><th>Efficiency</th><th class="num">Power</th><th>Verdict</th></tr></thead><tbody>${effRows}</tbody></table></div>
    <h4>🔋 Power supply recommendation</h4><p>${esc(bp.batteryRec)}</p>
    <p style="color:var(--muted);font-size:13.5px">Examiner tip: quote <b>measured</b> efficiency in your final report — input power vs useful output — not just these catalogue estimates.</p>
  </section>`}

  <section class="card">
    <h3>${bp.type === "software" ? "🏗 " + S.wire + ". System Architecture & Data Flow" : "🔌 " + S.wire + ". Wiring / Connection Guide"}</h3>
    <div style="overflow-x:auto"><table><thead><tr><th>From</th><th></th><th>To</th><th>Notes</th></tr></thead><tbody>${wiringRows}</tbody></table></div>
    <p style="color:var(--muted);font-size:13.5px">${isSWOnly ? "Software rules: keep secrets in .env · validate every API input · protect private routes · back up the database before deployment." : "Golden rules: common GND everywhere · never feed 5V into a 3.3V pin · fuse the battery positive · label every wire before closing the box."}</p>
  </section>

  ${isSWOnly ? "" : `<section class="card">
    <h3>🧊 ${S.studio}. 3D CAD Studio & Step-by-Step Assembly Guide</h3>
    <p><b>CAD studio:</b> drag to orbit · scroll to zoom · right-drag to pan · click any part to inspect it. Overall size: <b>${Math.round(bp.overallL * 10)} × ${Math.round(bp.overallD * 10)} × ${Math.round(bp.overallH * 10)} cm</b> (L×D×H, 1 unit = 10 cm). Export an <b>STL</b> for Fusion 360 / SolidWorks / Tinkercad / 3D-print slicers, or a <b>technical drawing (SVG)</b> for your report.</p>
    <div class="studio-toolbar no-print">
      <button type="button" class="btn-small view-btn active" data-view="iso">⬊ Isometric</button>
      <button type="button" class="btn-small view-btn" data-view="top">⬇ Top</button>
      <button type="button" class="btn-small view-btn" data-view="front">⬆ Front</button>
      <button type="button" class="btn-small view-btn" data-view="side">➡ Side</button>
      <span style="flex:1"></span>
      <select id="styleSel" style="width:auto;padding:8px 10px" title="Render style">
        <option value="shaded">🎨 Shaded CAD</option>
        <option value="wireframe">🕸 Wireframe</option>
        <option value="xray">🩻 X-Ray</option>
      </select>
    </div>
    <div class="studio-wrap" id="studio3d">
      <canvas id="canvas3d" width="780" height="450"></canvas>
      <div class="labels3d" id="labels3d"></div>
    </div>
    <div class="controls3d no-print">
      <div><label>🧱 Assembly step — <span id="stepVal">1/${bp.modules3d.length}</span></label><input type="range" id="stepSlider" min="1" max="${bp.modules3d.length}" value="${bp.modules3d.length}"></div>
      <div><label>💥 Exploded view — <span id="explodeVal">0%</span></label><input type="range" id="explodeSlider" min="0" max="100" value="0"></div>
      <div><label>✂ Section cut — <span id="sectionVal">off</span></label><input type="range" id="sectionSlider" min="0" max="100" value="100"></div>
    </div>
    <div class="toggle-row no-print" style="margin-top:10px;flex-wrap:wrap">
      <label><input type="checkbox" id="labelToggle" checked> Labels</label>
      <label><input type="checkbox" id="dimsToggle" checked> Dimensions</label>
      <label><input type="checkbox" id="rotateToggle"> Auto-rotate</label>
      <button type="button" id="playBtn" class="btn-small">▶ Play assembly</button>
      <button type="button" id="resetBtn" class="btn-small">⌂ Reset view</button>
      <button type="button" id="stlBtn" class="btn-small">⬇ STL for CAD / print</button>
      <button type="button" id="svgBtn" class="btn-small">⬇ Tech drawing (SVG)</button>
      <button type="button" id="pngBtn" class="btn-small">📷 Screenshot</button>
    </div>
    <p class="hint no-print" style="margin-top:8px">STL is exported at 1 unit = 1 cm (a scale model) — rescale to real size in your slicer/CAD. 1 unit in the studio = 10 cm.</p>
    <div id="stepInfo" style="background:var(--panel2);border:1px solid var(--accent);border-radius:10px;padding:13px 16px;margin-top:14px"></div>
    <div class="step-list" id="stepList"></div>
    <h4>📐 Technical drawing sheet (auto-generated)</h4>
    <div class="tech-drawing">${bp.techDrawing}</div>
  </section>`}

  <section class="card">
    <h3>🗺 ${S.road}. Workflow & Roadmap (${bp.weeks} weeks)</h3>
    ${phaseHtml}
  </section>

  ${isSWOnly ? "" : bp.type !== "hardware" ? `<section class="card"><h3>💻 ${S.code}. Software Plan & Code Skeleton</h3><h4>Modules to build</h4><ul>${bp.swModules.map(m => "<li>" + esc(m) + "</li>").join("")}</ul><h4>Starter skeleton (adapt pins/APIs to your parts)</h4><pre>${esc(bp.skeleton)}</pre></section>` :
    `<section class="card"><h3>💻 ${S.code}. Firmware Plan & Code Skeleton</h3><p>Start from this skeleton, wire one sensor at a time, and keep calibration constants at the top of the file.</p><pre>${esc(bp.skeleton)}</pre></section>`}

  <section class="card">
    <h3>🧪 ${S.test}. Testing & Validation <span class="check-progress" data-progress="testProgress">0/${bp.tests.length} done</span></h3>
    <ul class="check-list" data-checklist="testProgress">${bp.tests.map(t => "<li><label><input type='checkbox' class='tick'> " + esc(t) + "</label></li>").join("")}</ul>
  </section>

  ${isSWOnly ? "" : `<section class="card">
    <h3>🛒 ${S.buy}. Procurement Checklist <span class="check-progress" data-progress="buyProgress">0/${bp.components.length} bought</span></h3>
    <ul class="check-list" data-checklist="buyProgress">${bp.components.map(c => "<li><label><input type='checkbox' class='tick'> Order: <b>" + esc(c.name) + "</b> ×" + c.qty + " — " + inr(c.qty * c.price) + "</label>" + buyLink(c.buy) + "</li>").join("")}</ul>
  </section>`}

  <section class="card">
    <h3>⚠ ${S.safe}. Safety, Risks & Troubleshooting</h3>
    <ul>${bp.risks.map(r => "<li>" + esc(r) + "</li>").join("")}</ul>
    <h4>Common fixes</h4>
    <ul>${commonFixesHtml}</ul>
  </section>

  <section class="card">
    <h3>🚀 ${S.future}. Innovation & Future Scope</h3>
    <ul>${bp.future.map(f => "<li>" + esc(f) + "</li>").join("")}</ul>
    <p>Present one “v2” upgrade confidently in your viva — examiners love a roadmap beyond the demo.</p>
  </section>`;

  wireChecklists();
  init3D(bp);
  result.scrollIntoView({ behavior: "smooth", block: "start" });
}

function wireChecklists() {
  document.querySelectorAll("[data-checklist]").forEach(list => {
    const key = list.getAttribute("data-checklist");
    const label = document.querySelector('[data-progress="' + key + '"]');
    const boxes = list.querySelectorAll(".tick");
    const total = boxes.length;
    const noun = key === "testProgress" ? "done" : "bought";
    const update = () => {
      const done = [...boxes].filter(b => b.checked).length;
      if (label) label.textContent = done + "/" + total + " " + noun;
    };
    boxes.forEach(b => b.addEventListener("change", update));
    update();
  });
}

/* ---------- 3D viewer (pure canvas isometric boxes) ---------- */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}
function draw3D() {
  const cv = $("canvas3d"); if (!cv) return;
  const ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#10131a"); grad.addColorStop(1, "#0a0c10");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  const rad = view3d.angle * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  const S = 36, cx = W / 2, cy = H * 0.34;
  const proj = (x, y, z) => {
    const xr = x * cos - y * sin, yr = x * sin + y * cos;
    return { x: cx + (xr - yr) * 0.82 * S, y: cy + (xr + yr) * 0.47 * S - z * S, d: xr + yr - z * 1.1 };
  };

  // ground grid
  ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.lineWidth = 1;
  for (let gx = -5; gx <= 5; gx++) {
    const a = proj(gx, -4, 0), b = proj(gx, 4, 0);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const c = proj(-5, gx * 0.8, 0), d = proj(5, gx * 0.8, 0);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  }

  const faces = [];
  view3d.modules.forEach((m, idx) => {
    const assembled = idx < view3d.step;
    const ghost = !assembled && view3d.explode === 0;
    const zOff = idx * view3d.explode * 1.05;
    const { x, y, z, w, d, h } = m;
    const zz = z + zOff;
    const P = {
      a: proj(x, y, zz), b: proj(x + w, y, zz), c: proj(x + w, y + d, zz), e: proj(x, y + d, zz),
      f: proj(x, y, zz + h), g: proj(x + w, y, zz + h), hh: proj(x + w, y + d, zz + h), i: proj(x, y + d, zz + h)
    };
    const defs = [
      { pts: [P.f, P.g, P.hh, P.i], f: 1.0 },          // top
      { pts: [P.b, P.c, P.hh, P.g], f: 0.72 },          // +x face
      { pts: [P.e, P.c, P.hh, P.i], f: 0.58 },          // +y face
      { pts: [P.a, P.b, P.g, P.f], f: 0.82 },           // -y face
      { pts: [P.a, P.e, P.i, P.f], f: 0.66 }            // -x face
    ];
    defs.forEach(face => {
      const depth = face.pts.reduce((s, p) => s + p.d, 0) / 4;
      faces.push({ pts: face.pts, color: m.color, shadeF: face.f, depth, ghost, assembled, idx });
    });
    m._top = P.hh; m._centerTop = proj(x + w / 2, y + d / 2, zz + h);
    m._assembled = assembled;
  });
  faces.sort((a, b) => a.depth - b.depth);
  faces.forEach(face => {
    ctx.beginPath();
    face.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.globalAlpha = face.ghost ? 0.13 : 1;
    ctx.fillStyle = shade(face.color, face.shadeF);
    ctx.fill();
    ctx.strokeStyle = face.assembled && face.idx === view3d.step - 1 ? "rgba(255,179,71,.9)" : "rgba(0,0,0,.45)";
    ctx.lineWidth = face.assembled && face.idx === view3d.step - 1 ? 2 : 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

  if (view3d.labels) {
    ctx.font = "600 12px Segoe UI, Arial";
    view3d.modules.forEach((m, idx) => {
      if (!m._centerTop) return;
      const p = m._centerTop;
      const txt = (idx + 1) + ". " + m.label;
      const tw = ctx.measureText(txt).width;
      ctx.globalAlpha = m._assembled ? 1 : 0.35;
      ctx.fillStyle = idx === view3d.step - 1 ? "#ff7a1a" : "#15181f";
      roundRect(ctx, p.x - tw / 2 - 8, p.y - 34, tw + 16, 20, 9); ctx.fill();
      ctx.strokeStyle = idx === view3d.step - 1 ? "#ffb347" : "#3a4152"; ctx.stroke();
      ctx.fillStyle = idx === view3d.step - 1 ? "#fff" : "#dbe2ee";
      ctx.textAlign = "center"; ctx.fillText(txt, p.x, p.y - 20);
      ctx.globalAlpha = 1;
    });
  }
  ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.font = "12px Segoe UI, Arial"; ctx.textAlign = "left";
  ctx.fillText("PROJECTFORGE 3D assembly view · rim highlight = current step", 12, H - 12);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function updateStepUI() {
  const mods = view3d.modules;
  const i = clamp(view3d.step - 1, 0, mods.length - 1);
  $("stepVal").textContent = view3d.step + "/" + mods.length;
  const info = $("stepInfo");
  if (info && mods[i]) info.innerHTML = "<b style='color:var(--accent2)'>Step " + (i + 1) + " — " + esc(mods[i].label) + "</b> <span style='color:var(--muted)'>(" + esc(mods[i].sub) + " · " + Math.round(mods[i].w * 10) + " × " + Math.round(mods[i].d * 10) + " × " + Math.round(mods[i].h * 10) + " cm)</span><br>" + esc(mods[i].instr);
  document.querySelectorAll(".step-chip").forEach((chip, j) => {
    chip.className = "step-chip" + (j < view3d.step ? " done" : "") + (j === i ? " current" : "");
  });
}

/* ---------- CAD exports (pure functions, also used by tests) ---------- */
function overallBounds(modules) {
  return {
    minX: Math.min(...modules.map(m => m.x)), maxX: Math.max(...modules.map(m => m.x + m.w)),
    minY: Math.min(...modules.map(m => m.y)), maxY: Math.max(...modules.map(m => m.y + m.d)),
    minZ: Math.min(...modules.map(m => m.z)), maxZ: Math.max(...modules.map(m => m.z + m.h))
  };
}
function slugify(s) { return (s || "project").replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/^-|-$/g, "") || "project"; }
function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

/* Binary STL at 1 unit = 1 cm => coordinates x10 (STL units are mm). */
function buildSTL(modules) {
  const FACES = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
  const tris = [];
  modules.forEach(m => {
    const { x, y, z, w, d, h } = m;
    const V = [
      [x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],
      [x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]
    ];
    FACES.forEach(f => tris.push([V[f[0]], V[f[1]], V[f[2]]]));
  });
  const S = 10;
  const buf = new ArrayBuffer(84 + tris.length * 50);
  const dv = new DataView(buf);
  dv.setUint32(80, tris.length, true);
  tris.forEach((t, i) => {
    const o = 84 + i * 50;
    const [a, b, c] = t;
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const len = Math.hypot(nx, ny, nz) || 1; nx/=len; ny/=len; nz/=len;
    const vals = [nx,ny,nz, a[0]*S,a[1]*S,a[2]*S, b[0]*S,b[1]*S,b[2]*S, c[0]*S,c[1]*S,c[2]*S];
    vals.forEach((v, j) => dv.setFloat32(o + j*4, v, true));
    dv.setUint16(o + 48, 0, true);
  });
  return buf;
}

function buildTechDrawingSVG(modules, title) {
  const B = overallBounds(modules);
  const spanL = B.maxX - B.minX, spanD = B.maxY - B.minY, spanH = B.maxZ - B.minZ;
  function panel(px, py, pw, ph, label, mode) {
    const spanU = mode === "side" ? spanD : spanL;
    const spanV = mode === "top" ? spanD : spanH;
    const sc = Math.min((pw - 48) / spanU, (ph - 62) / spanV);
    const ox = px + (pw - spanU * sc) / 2;
    const oy = py + 30 + (ph - 62 - spanV * sc) / 2;
    let s = '<g><rect x="' + px + '" y="' + py + '" width="' + pw + '" height="' + ph + '" fill="#fffdf6" stroke="#333" stroke-width="1.5"/>';
    s += '<text x="' + (px + 10) + '" y="' + (py + 19) + '" font-size="13" font-weight="bold" fill="#222" font-family="Arial,sans-serif">' + label + '</text>';
    modules.forEach((m, idx) => {
      let rx, ry, rw, rh;
      if (mode === "front") { rx = ox + (m.x - B.minX) * sc; rw = m.w * sc; ry = oy + (B.maxZ - (m.z + m.h)) * sc; rh = m.h * sc; }
      else if (mode === "top") { rx = ox + (m.x - B.minX) * sc; rw = m.w * sc; ry = oy + (m.y - B.minY) * sc; rh = m.d * sc; }
      else { rx = ox + (m.y - B.minY) * sc; rw = m.d * sc; ry = oy + (B.maxZ - (m.z + m.h)) * sc; rh = m.h * sc; }
      s += '<rect x="' + rx.toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + Math.max(1, rw).toFixed(1) + '" height="' + Math.max(1, rh).toFixed(1) + '" fill="' + esc(m.color) + '" fill-opacity="0.88" stroke="#1a1a1a" stroke-width="1"/>';
      if (rw > 17 && rh > 15) s += '<text x="' + (rx + rw/2).toFixed(1) + '" y="' + (ry + rh/2 + 4).toFixed(1) + '" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle" font-family="Arial,sans-serif">' + (idx + 1) + '</text>';
    });
    const dy = py + ph - 12;
    s += '<line x1="' + ox.toFixed(1) + '" y1="' + dy + '" x2="' + (ox + spanU * sc).toFixed(1) + '" y2="' + dy + '" stroke="#c25100" stroke-width="1.4"/>';
    s += '<line x1="' + ox.toFixed(1) + '" y1="' + (dy - 5) + '" x2="' + ox.toFixed(1) + '" y2="' + (dy + 5) + '" stroke="#c25100" stroke-width="1.4"/>';
    s += '<line x1="' + (ox + spanU * sc).toFixed(1) + '" y1="' + (dy - 5) + '" x2="' + (ox + spanU * sc).toFixed(1) + '" y2="' + (dy + 5) + '" stroke="#c25100" stroke-width="1.4"/>';
    s += '<text x="' + (ox + spanU * sc / 2).toFixed(1) + '" y="' + (dy - 5) + '" font-size="11.5" font-weight="bold" fill="#c25100" text-anchor="middle" font-family="Arial,sans-serif">' + Math.round(spanU * 10) + ' cm</text>';
    return s + '</g>';
  }
  let parts = "";
  modules.forEach((m, i) => {
    parts += '<text x="36" y="' + (292 + i * 19) + '" font-size="12.5" fill="#222" font-family="Arial,sans-serif">' + (i + 1) + '. ' + esc(m.label) + ' — ' + Math.round(m.w * 10) + ' × ' + Math.round(m.d * 10) + ' × ' + Math.round(m.h * 10) + ' cm</text>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 460" role="img" aria-label="Technical drawing">'
    + '<rect x="0" y="0" width="840" height="460" fill="#f7f5ef"/>'
    + '<text x="420" y="30" font-size="18" font-weight="bold" fill="#1c1c1c" text-anchor="middle" font-family="Arial,sans-serif">' + esc(title) + ' — Technical Drawing</text>'
    + panel(24, 44, 256, 196, 'FRONT VIEW', 'front')
    + panel(292, 44, 256, 196, 'TOP VIEW', 'top')
    + panel(560, 44, 256, 196, 'SIDE VIEW', 'side')
    + '<text x="24" y="272" font-size="13" font-weight="bold" fill="#222" font-family="Arial,sans-serif">PARTS LIST (L × D × H)</text>'
    + parts
    + '<text x="500" y="292" font-size="13" font-weight="bold" fill="#222" font-family="Arial,sans-serif">OVERALL DIMENSIONS</text>'
    + '<text x="500" y="316" font-size="12.5" fill="#222" font-family="Arial,sans-serif">Length: ' + Math.round(spanL * 10) + ' cm · Depth: ' + Math.round(spanD * 10) + ' cm · Height: ' + Math.round(spanH * 10) + ' cm</text>'
    + '<text x="500" y="338" font-size="12.5" fill="#222" font-family="Arial,sans-serif">Scale: 1 studio unit = 10 cm (drawing not to exact scale)</text>'
    + '<text x="500" y="360" font-size="12.5" fill="#c25100" font-family="Arial,sans-serif">Generated by PROJECTFORGE CAD Studio</text>'
    + '</svg>';
}

/* ---------- CAD studio: Three.js with 2D fallback ---------- */
function cleanupStudio() {
  if (view3d.playTimer) { clearInterval(view3d.playTimer); view3d.playTimer = null; }
  if (view3d.raf) { cancelAnimationFrame(view3d.raf); view3d.raf = null; }
  if (view3d.onResize && typeof window !== "undefined") { window.removeEventListener("resize", view3d.onResize); view3d.onResize = null; }
  if (view3d.t3) {
    try { view3d.t3.controls.dispose(); view3d.t3.renderer.dispose(); } catch (e) { /* already gone */ }
    view3d.t3 = null;
  }
}
function applyStudioState() {
  if (view3d.mode === "3d" && view3d.t3) updateThreeState();
  else draw3D();
}
function selectModule(idx) {
  view3d.selected = idx;
  view3d.step = idx + 1;
  const sS = $("stepSlider"); if (sS) sS.value = view3d.step;
  updateStepUI();
  applyStudioState();
}
function setCameraView(name) {
  document.querySelectorAll(".view-btn").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  if (view3d.mode === "3d" && view3d.t3) {
    const { camera, controls } = view3d.t3;
    if (name === "top") { camera.position.set(0, 16, 0.02); controls.target.set(0, 0.8, 0); }
    else if (name === "front") { camera.position.set(0, 2.4, 13.5); controls.target.set(0, 1.6, 0); }
    else if (name === "side") { camera.position.set(13.5, 2.4, 0); controls.target.set(0, 1.6, 0); }
    else { camera.position.set(8.5, 7, 8.5); controls.target.set(0, 1, 0); }
    controls.update();
  } else {
    view3d.angle = name === "top" ? 0 : name === "side" ? 90 : name === "front" ? 180 : 45;
    draw3D();
  }
}
function updateThreeState() {
  const t = view3d.t3; if (!t) return;
  t.meshes.forEach((mesh, i) => {
    mesh.position.y = mesh.userData.baseY + i * view3d.explode * 1.05;
    const assembled = i < view3d.step;
    const mat = mesh.material;
    const wantWire = view3d.style === "wireframe";
    if (mat.userData._wf !== wantWire) { mat.wireframe = wantWire; mat.needsUpdate = true; mat.userData._wf = wantWire; }
    if (view3d.style === "xray") { mat.transparent = true; mat.opacity = 0.28; }
    else if (assembled) { mat.transparent = false; mat.opacity = 1; }
    else if (view3d.explode > 0) { mat.transparent = true; mat.opacity = 0.6; }
    else { mat.transparent = true; mat.opacity = 0.16; }
    mat.depthWrite = mat.opacity > 0.9;
    const hot = i === view3d.step - 1 || i === view3d.selected;
    mat.emissive.setHex(hot ? 0xff7a1a : 0x000000);
    mat.emissiveIntensity = hot ? 0.32 : 0;
    mesh.children.forEach(ch => { ch.visible = view3d.style !== "wireframe"; });
    const wantClip = view3d.section < 99.5;
    if (mat.userData._clip !== wantClip) { mat.clippingPlanes = wantClip ? [t.plane] : null; mat.needsUpdate = true; mat.userData._clip = wantClip; }
  });
  if (view3d.section < 99.5) {
    const pct = view3d.section / 100;
    t.plane.constant = (t.bounds.minX - 1) + pct * ((t.bounds.maxX - t.bounds.minX) + 2);
  }
  if (t.dimGroup) t.dimGroup.visible = view3d.dims;
}
function updateThreeLabels() {
  const t = view3d.t3; if (!t) return;
  const { THREE, camera, renderer } = t;
  const w = renderer.domElement.clientWidth || 780, h = renderer.domElement.clientHeight || 440;
  const place = (el, pos, show) => {
    if (!show) { el.style.display = "none"; return; }
    const v = pos.clone().project(camera);
    if (v.z > 1) { el.style.display = "none"; return; }
    el.style.display = "";
    el.style.left = ((v.x * 0.5 + 0.5) * w) + "px";
    el.style.top = ((-v.y * 0.5 + 0.5) * h) + "px";
  };
  t.meshes.forEach((mesh, i) => {
    const el = t.labelEls[i]; if (!el) return;
    el.className = "part-label" + (i === view3d.step - 1 ? " current" : "");
    el.style.opacity = i < view3d.step ? "1" : "0.4";
    const p = mesh.localToWorld(new THREE.Vector3(0, mesh.userData.module.h / 2 + 0.3, 0));
    place(el, p, view3d.labels);
  });
  t.dimLabels.forEach(d => place(d.el, d.pos, view3d.dims && view3d.labels));
}
function initThreeWith(THREE, OrbitControls, bp) {
  const container = $("studio3d");
  const W0 = container.clientWidth || 780, H0 = container.clientHeight || 440;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W0, H0, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.localClippingEnabled = true;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  container.appendChild(renderer.domElement);
  const fallbackCanvas = $("canvas3d");
  if (fallbackCanvas) fallbackCanvas.style.display = "none";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1015);
  scene.fog = new THREE.Fog(0x0d1015, 20, 42);

  const camera = new THREE.PerspectiveCamera(42, W0 / H0, 0.1, 120);
  camera.position.set(8.5, 7, 8.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1, 0);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 3.5; controls.maxDistance = 28;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.autoRotateSpeed = 1.4;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a2030, 0.95));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(7, 12, 5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -9; key.shadow.camera.right = 9;
  key.shadow.camera.top = 9; key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 2; key.shadow.camera.far = 32;
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb347, 0.55);
  rim.position.set(-8, 4, -6); scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(11, 48),
    new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.96, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(20, 20, 0x46506a, 0x232833);
  grid.material.transparent = true; grid.material.opacity = 0.55; grid.position.y = 0.001;
  scene.add(grid);
  const axes = new THREE.AxesHelper(3.2);
  axes.position.set(-4.8, 0.02, -3.6);
  scene.add(axes);

  const B = overallBounds(bp.modules3d);
  const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6);
  const meshes = [];
  bp.modules3d.forEach((m, i) => {
    const geo = new THREE.BoxGeometry(m.w, m.h, m.d);
    const mat = new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.42, metalness: 0.18 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(m.x + m.w / 2, m.z + m.h / 2, m.y + m.d / 2);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData = { idx: i, baseY: m.z + m.h / 2, module: m };
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x0b0d11, transparent: true, opacity: 0.55 })
    );
    mesh.add(edges);
    scene.add(mesh);
    meshes.push(mesh);
  });

  // dimension lines (overall L x D x H, 1 unit = 10 cm)
  const dimGroup = new THREE.Group();
  const pts = [];
  const seg = (a, b) => { pts.push(a.x, a.y, a.z, b.x, b.y, b.z); };
  const zOff = B.maxY + 0.9, xOff = B.maxX + 0.9;
  seg({x:B.minX,y:B.minZ,z:zOff}, {x:B.maxX,y:B.minZ,z:zOff});
  seg({x:B.minX,y:B.minZ,z:zOff-0.18}, {x:B.minX,y:B.minZ,z:zOff+0.18});
  seg({x:B.maxX,y:B.minZ,z:zOff-0.18}, {x:B.maxX,y:B.minZ,z:zOff+0.18});
  seg({x:B.minX,y:B.minZ,z:B.maxY}, {x:B.minX,y:B.minZ,z:zOff});
  seg({x:B.maxX,y:B.minZ,z:B.maxY}, {x:B.maxX,y:B.minZ,z:zOff});
  seg({x:xOff,y:B.minZ,z:B.minY}, {x:xOff,y:B.minZ,z:B.maxY});
  seg({x:xOff-0.18,y:B.minZ,z:B.minY}, {x:xOff+0.18,y:B.minZ,z:B.minY});
  seg({x:xOff-0.18,y:B.minZ,z:B.maxY}, {x:xOff+0.18,y:B.minZ,z:B.maxY});
  seg({x:B.minX-0.8,y:B.minZ,z:B.minY}, {x:B.minX-0.8,y:B.maxZ,z:B.minY});
  seg({x:B.minX-0.4,y:B.minZ,z:B.minY}, {x:B.minX-1.2,y:B.minZ,z:B.minY});
  seg({x:B.minX-0.4,y:B.maxZ,z:B.minY}, {x:B.minX-1.2,y:B.maxZ,z:B.minY});
  const dimGeo = new THREE.BufferGeometry();
  dimGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  dimGroup.add(new THREE.LineSegments(dimGeo, new THREE.LineBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.95 })));
  scene.add(dimGroup);

  const labelsBox = $("labels3d");
  labelsBox.innerHTML = "";
  const labelEls = bp.modules3d.map((m, i) => {
    const el = document.createElement("div");
    el.className = "part-label";
    el.textContent = (i + 1) + ". " + m.label;
    labelsBox.appendChild(el);
    return el;
  });
  const dimText = (txt, pos) => {
    const el = document.createElement("div");
    el.className = "part-label dim-label"; el.textContent = txt;
    labelsBox.appendChild(el);
    return { el, pos };
  };
  const dimLabels = [
    dimText(Math.round((B.maxX - B.minX) * 10) + " cm", new THREE.Vector3((B.minX + B.maxX) / 2, B.minZ + 0.15, zOff)),
    dimText(Math.round((B.maxY - B.minY) * 10) + " cm", new THREE.Vector3(xOff, B.minZ + 0.15, (B.minY + B.maxY) / 2)),
    dimText(Math.round((B.maxZ - B.minZ) * 10) + " cm", new THREE.Vector3(B.minX - 0.8, (B.minZ + B.maxZ) / 2, B.minY))
  ];

  view3d.t3 = { THREE, scene, camera, renderer, controls, meshes, labelEls, dimLabels, dimGroup, plane, bounds: { minX: B.minX, maxX: B.maxX } };

  // click-to-inspect (ignore drags)
  const ray = new THREE.Raycaster();
  let downX = 0, downY = 0;
  renderer.domElement.addEventListener("pointerdown", e => { downX = e.clientX; downY = e.clientY; });
  renderer.domElement.addEventListener("pointerup", e => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nd = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(nd, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit) selectModule(hit.object.userData.idx);
  });

  view3d.onResize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", view3d.onResize);

  const animate = () => {
    view3d.raf = requestAnimationFrame(animate);
    if (!view3d.t3) return;
    controls.update();
    renderer.render(scene, camera);
    updateThreeLabels();
  };
  animate();
  updateThreeState();
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error("3D lib timeout")), ms))]);
}

async function init3D(bp) {
  cleanupStudio();
  view3d.bp = bp;
  view3d.modules = bp.modules3d;
  view3d.angle = 45; view3d.step = bp.modules3d.length; view3d.explode = 0;
  view3d.labels = true; view3d.dims = true; view3d.style = "shaded"; view3d.section = 100;
  view3d.selected = -1; view3d.mode = "2d";

  const stepList = $("stepList");
  if (stepList) {
    stepList.innerHTML = bp.modules3d.map((m, i) =>
      '<div class="step-chip" data-idx="' + i + '" style="cursor:pointer" title="Jump to this part">' + (i + 1) + ". " + esc(m.label) + "</div>").join("");
    stepList.querySelectorAll(".step-chip").forEach(chip => {
      chip.addEventListener("click", () => selectModule(+chip.dataset.idx));
    });
  }
  const sS = $("stepSlider"), eS = $("explodeSlider"), secS = $("sectionSlider");
  if (sS) sS.value = bp.modules3d.length;
  if (eS) { eS.value = 0; $("explodeVal").textContent = "0%"; }
  if (secS) { secS.value = 100; $("sectionVal").textContent = "off"; }
  const lt = $("labelToggle"), dt = $("dimsToggle"), rt = $("rotateToggle"), st = $("styleSel");
  if (lt) lt.checked = true;
  if (dt) dt.checked = true;
  if (rt) rt.checked = false;
  if (st) st.value = "shaded";

  if (sS) sS.oninput = () => { view3d.step = +sS.value; view3d.selected = -1; updateStepUI(); applyStudioState(); };
  if (eS) eS.oninput = () => { view3d.explode = +eS.value / 100; $("explodeVal").textContent = eS.value + "%"; applyStudioState(); };
  if (secS) secS.oninput = () => {
    view3d.section = +secS.value;
    $("sectionVal").textContent = view3d.section >= 99.5 ? "off" : secS.value + "% kept";
    applyStudioState();
  };
  if (lt) lt.onchange = () => {
    view3d.labels = lt.checked;
    const lb = $("labels3d");
    if (view3d.mode === "3d" && lb) lb.style.display = lt.checked ? "" : "none";
    if (view3d.mode !== "3d") draw3D();
  };
  if (dt) dt.onchange = () => { view3d.dims = dt.checked; applyStudioState(); };
  if (rt) rt.onchange = () => { if (view3d.t3) view3d.t3.controls.autoRotate = rt.checked; };
  if (st) st.onchange = () => { view3d.style = st.value; applyStudioState(); };

  document.querySelectorAll(".view-btn").forEach(b => {
    b.onclick = () => setCameraView(b.dataset.view);
  });

  const play = $("playBtn");
  if (play) play.onclick = () => {
    if (view3d.playTimer) { clearInterval(view3d.playTimer); view3d.playTimer = null; play.textContent = "▶ Play assembly"; return; }
    view3d.step = 1; if (sS) sS.value = 1; view3d.selected = -1;
    play.textContent = "⏸ Pause";
    updateStepUI(); applyStudioState();
    view3d.playTimer = setInterval(() => {
      if (view3d.step >= view3d.modules.length) { clearInterval(view3d.playTimer); view3d.playTimer = null; play.textContent = "▶ Replay assembly"; return; }
      view3d.step++; if (sS) sS.value = view3d.step;
      if (view3d.mode === "3d" && view3d.t3) {
        const t = view3d.t3;
        const off = t.camera.position.clone().sub(t.controls.target);
        const sph = new t.THREE.Spherical().setFromVector3(off);
        sph.theta += 0.22;
        t.camera.position.copy(t.controls.target).add(new t.THREE.Vector3().setFromSpherical(sph));
        t.controls.update();
      } else {
        view3d.angle = (view3d.angle + 12) % 360;
      }
      updateStepUI(); applyStudioState();
    }, 1100);
  };

  const reset = $("resetBtn");
  if (reset) reset.onclick = () => {
    view3d.step = bp.modules3d.length; view3d.explode = 0; view3d.section = 100; view3d.selected = -1;
    if (sS) sS.value = view3d.step;
    if (eS) { eS.value = 0; $("explodeVal").textContent = "0%"; }
    if (secS) { secS.value = 100; $("sectionVal").textContent = "off"; }
    setCameraView("iso");
    updateStepUI(); applyStudioState();
  };

  const stlBtn = $("stlBtn");
  if (stlBtn) stlBtn.onclick = () => {
    downloadBlob(new Blob([buildSTL(bp.modules3d)], { type: "model/stl" }), slugify(bp.title) + "-projectforge.stl");
  };
  const svgBtn = $("svgBtn");
  if (svgBtn) svgBtn.onclick = () => {
    downloadBlob(new Blob([buildTechDrawingSVG(bp.modules3d, bp.title)], { type: "image/svg+xml" }), slugify(bp.title) + "-drawing.svg");
  };
  const pngBtn = $("pngBtn");
  if (pngBtn) pngBtn.onclick = () => {
    const srcCanvas = (view3d.mode === "3d" && view3d.t3) ? view3d.t3.renderer.domElement : $("canvas3d");
    if (srcCanvas && srcCanvas.toBlob) srcCanvas.toBlob(blob => { if (blob) downloadBlob(blob, slugify(bp.title) + "-3d.png"); }, "image/png");
  };

  updateStepUI();

  // Try real 3D (Three.js via CDN); fall back to the built-in 2D renderer offline.
  try {
    const THREE = await withTimeout(import("three"), 8000);
    const ocMod = await withTimeout(import("three/addons/controls/OrbitControls.js"), 8000);
    initThreeWith(THREE, ocMod.OrbitControls, bp);
    view3d.mode = "3d";
    applyStudioState();
  } catch (err) {
    view3d.mode = "2d";
    const wrap = $("studio3d");
    if (wrap) wrap.querySelectorAll("canvas:not(#canvas3d)").forEach(c => c.remove());
    const fb = $("canvas3d");
    if (fb) fb.style.display = "";
    const lb = $("labels3d");
    if (lb) { lb.innerHTML = ""; lb.style.display = "none"; }
    draw3D();
  }
}

/* ---------- export ---------- */
function buildMarkdown(bp) {
  const L = [];
  L.push("# " + bp.title + " — PROJECTFORGE Blueprint");
  L.push("", "**Idea:** " + bp.idea, "**Type:** " + bp.type + " · **Field:** " + bp.field + " · **Timeline:** " + bp.weeks + " weeks · **Level:** " + bp.skill, "");
  L.push("## Project Description", bp.problem, "");
  if (bp.type === "software" && bp.swPlan) {
    L.push("**Language:** " + bp.swPlan.language + " · **Platform:** " + bp.swPlan.platform + " · **Style:** " + bp.swPlan.style + " · **Timeline:** " + bp.weeks + " weeks", "");
  } else {
    L.push("**Grand total:** " + inr(bp.grandTotal) + " · **Overall efficiency:** " + bp.weightedEff + "%", "");
    L.push("## Component List (market price, INR)");
    bp.components.forEach(c => L.push("- " + c.name + " ×" + c.qty + " — " + inr(c.price) + " each (" + inr(c.qty * c.price) + ") · Eff " + c.eff + "% · " + c.use));
  }
  if (bp.type !== "software") {
    L.push("", "## Materials");
    bp.materials.forEach(m => L.push("- " + m.name + " ×" + m.qty + " — " + inr(m.qty * m.price)));
    L.push("", "## BOM", "- Components: " + inr(bp.compTotal), "- Materials: " + inr(bp.matTotal), "- Contingency 10%: " + inr(bp.contingency), "- **Total: " + inr(bp.grandTotal) + "** (budget " + inr(bp.budget) + ")");
  }
  if (bp.type !== "software") {
    L.push("", "## Power / Efficiency", bp.batteryRec, "");
  } else if (bp.swPlan) {
    L.push("", "## Language & Stack", "**Language:** " + bp.swPlan.language + " · Frontend: " + bp.swPlan.frontend + " · Backend: " + bp.swPlan.backend + " · Database: " + bp.swPlan.database, "");
    L.push("## Design Screens (" + bp.swPlan.style + ")");
    bp.swPlan.screens.forEach(s => L.push("- **" + s.name + "** — " + s.purpose + " Build: " + s.elements.join("; ")));
    L.push("", "## Code Files");
    bp.swPlan.files.forEach(f => L.push("- `" + f.path + "`"));
    L.push("", "## Setup");
    bp.swPlan.setupSteps.forEach((st, i) => L.push((i + 1) + ". " + st));
    L.push("");
  }
  L.push("## Wiring / Architecture");
  bp.wiring.forEach(w => L.push("- " + w[0] + " → " + w[1] + " — " + w[2]));
  L.push("", "## Roadmap");
  bp.phases.forEach((p, i) => L.push((i + 1) + ". **" + p.name + "** (" + p.weekLabel + ") — " + p.tasks.join("; ") + " → " + p.deliverable));
  if (bp.type !== "software") {
    L.push("", "## Assembly (3D steps)");
    bp.modules3d.forEach((m, i) => L.push((i + 1) + ". " + m.label + " — " + m.instr));
  }
  L.push("", "## Testing checklist");
  bp.tests.forEach(t => L.push("- [ ] " + t));
  L.push("", "## Safety & Risks");
  bp.risks.forEach(r => L.push("- " + r));
  L.push("", "## Future scope");
  bp.future.forEach(f => L.push("- " + f));
  L.push("", bp.type === "software" ? "_Generated by PROJECTFORGE · Software language, design, database and starter code._" : "_Generated by PROJECTFORGE · Prices are indicative INR market estimates._");
  return L.join("\n");
}

/* ---------- history ---------- */
const LS_KEY = "projectforge_history_v1";
function loadHistory() { try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch { return []; } }
function saveHistory(bp) {
  const h = loadHistory();
  const entry = { savedAt: new Date().toISOString(), bp };
  const filtered = h.filter(x => x.bp && x.bp.title !== bp.title || x.bp.idea !== bp.idea);
  filtered.unshift(entry);
  try { localStorage.setItem(LS_KEY, JSON.stringify(filtered.slice(0, 12))); } catch {}
  renderHistory();
}
function renderHistory() {
  const h = loadHistory();
  const pill = $("historyCount");
  if (pill) pill.textContent = h.length + (h.length === 1 ? " blueprint saved" : " blueprints saved");
  const box = $("historyList");
  if (!box) return;
  if (!h.length) { box.innerHTML = '<p class="hint">Nothing forged yet. Your blueprints are saved in this browser.</p>'; return; }
  box.innerHTML = "";
  h.forEach((item, idx) => {
    const div = document.createElement("div"); div.className = "history-item";
    const b = document.createElement("button"); b.type = "button";
    b.textContent = "⚒ " + item.bp.title;
    b.title = "Open blueprint";
    b.onclick = () => { renderBlueprint(item.bp); };
    const del = document.createElement("button"); del.type = "button"; del.className = "del"; del.textContent = "✕"; del.title = "Delete";
    del.onclick = () => {
      const nh = loadHistory(); nh.splice(idx, 1);
      localStorage.setItem(LS_KEY, JSON.stringify(nh)); renderHistory();
    };
    div.appendChild(b); div.appendChild(del); box.appendChild(div);
  });
}

/* ---------- form wiring ---------- */
function setType(t) {
  selectedType = t;
  document.querySelectorAll("#typeGroup button").forEach(b => b.classList.toggle("active", b.dataset.type === t));
  const sq = $("swQuestions");
  if (sq) sq.hidden = (t === "hardware");
}
function applyPreset(key) {
  const p = PRESETS[key]; if (!p) return;
  $("ideaInput").value = p.idea;
  setType(p.type);
  $("fieldSel").value = p.field;
  $("budgetInput").value = p.budget;
  $("weeksSel").value = p.weeks;
  $("skillSel").value = p.skill;
  if (p.sw) {
    const pl = $("swPlatformSel"), sty = $("swStyleSel"), lg = $("swLoginSel");
    if (pl) pl.value = p.sw.platform;
    if (sty) sty.value = p.sw.style;
    if (lg) lg.value = p.sw.login;
    document.querySelectorAll("#swFeatures .feat-chip").forEach(c => c.classList.toggle("active", (p.sw.features || []).includes(c.dataset.feature)));
  }
  $("ideaHint").className = "hint"; $("ideaHint").textContent = "Example loaded — tweak anything, then hit Forge. Or just forge it as-is.";
  $("ideaInput").focus();
}

function generate() {
  const idea = $("ideaInput").value.trim();
  const hint = $("ideaHint");
  if (idea.length < 12) {
    hint.className = "hint error";
    hint.textContent = "Please describe your idea in a bit more detail (at least a short sentence) so PROJECTFORGE can plan components, wiring and tests for it.";
    $("ideaInput").focus();
    return;
  }
  hint.className = "hint"; hint.textContent = "Describe what it should do, who it helps, and any feature you dream of. The more detail, the better the blueprint.";
  const opts = {
    idea,
    type: selectedType,
    field: $("fieldSel").value,
    budget: Math.max(500, parseInt($("budgetInput").value, 10) || 15000),
    weeks: parseInt($("weeksSel").value, 10),
    skill: $("skillSel").value,
    sw: {
      platform: (document.getElementById("swPlatformSel") || {}).value || "Web app",
      style: (document.getElementById("swStyleSel") || {}).value || "Modern & clean",
      login: ((document.getElementById("swLoginSel") || {}).value || "yes") === "yes",
      features: [...document.querySelectorAll("#swFeatures .feat-chip.active")].map(c => c.dataset.feature)
    }
  };
  const bp = buildBlueprint(opts);
  renderBlueprint(bp);
  saveHistory(bp);
}

/* ---------- PWA: install prompt + service worker ---------- */
let deferredInstallPrompt = null;
if (typeof window !== "undefined" && typeof document !== "undefined" && document.getElementById) {
const installBtn = document.getElementById("installBtn");
const installHint = document.getElementById("installHint");
const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;

function showInstallHint(msg) {
  if (!installHint) return;
  installHint.textContent = msg;
  installHint.hidden = false;
}
function hideInstallUI() {
  if (installBtn) installBtn.hidden = true;
  if (installHint) installHint.hidden = true;
}

if (!isStandalone && isIOS && installBtn) {
  // iOS Safari has no beforeinstallprompt — show the button with manual steps.
  installBtn.hidden = false;
  installBtn.addEventListener("click", () => {
    showInstallHint("📲 To install on iPhone/iPad: tap the Share button (⬆) in Safari, then choose “Add to Home Screen”.");
  });
}

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn && !isStandalone) installBtn.hidden = false;
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  hideInstallUI();
});

if (installBtn) installBtn.addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (choice && choice.outcome === "accepted") hideInstallUI();
    else showInstallHint("📲 You can install anytime from the browser menu: ⋮ (Chrome/Android) → “Install app”, or Share → “Add to Home Screen” (iPhone).");
  } else if (!isIOS) {
    showInstallHint("📲 To install: open the browser menu (⋮) and choose “Install app” / “Add to Home screen”. On a phone it installs like a normal app and works offline.");
  }
});

if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => { /* offline cache unavailable on this origin */ });
  });
}
} // end PWA guard

document.addEventListener("DOMContentLoaded", () => {
  if ($("generateBtn")) {
  document.querySelectorAll("#typeGroup button").forEach(b => b.addEventListener("click", () => setType(b.dataset.type)));
  document.querySelectorAll("#presets button").forEach(b => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
  document.querySelectorAll("#swFeatures .feat-chip").forEach(c => c.addEventListener("click", () => c.classList.toggle("active")));
  $("generateBtn").addEventListener("click", generate);
  $("demoBtn").addEventListener("click", () => { applyPreset("irrigation"); generate(); });

  $("printBtn").addEventListener("click", () => window.print());
  $("copyBtn").addEventListener("click", async e => {
    if (!lastBlueprint) return;
    const bp = lastBlueprint;
    const txt = bp.type === "software" && bp.swPlan
      ? bp.title + "\nLanguage: " + bp.swPlan.language + " · Platform: " + bp.swPlan.platform + " · Style: " + bp.swPlan.style + " · Timeline: " + bp.weeks + " weeks\nScreens: " + bp.swPlan.screens.map(s => s.name).join(", ")
      : bp.title + "\nEst. cost: " + inr(bp.grandTotal) + " · Efficiency: " + bp.weightedEff + "% · Timeline: " + bp.weeks + " weeks\nTop components: " + bp.components.slice(0, 5).map(c => c.name).join(", ");
    try { await navigator.clipboard.writeText(txt); e.target.textContent = "✓ Copied!"; }
    catch { e.target.textContent = "Copy failed — use Download"; }
    setTimeout(() => e.target.textContent = "📋 Copy summary", 1800);
  });
  $("mdBtn").addEventListener("click", () => {
    if (!lastBlueprint) return;
    const blob = new Blob([buildMarkdown(lastBlueprint)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = lastBlueprint.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-PROJECTFORGE.md";
    a.click(); URL.revokeObjectURL(a.href);
  });
  }
  renderHistory();
});
