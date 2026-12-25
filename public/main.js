const protocol = location.protocol === "https:" ? "wss://" : "ws://";
const wsUrl = protocol + location.host;
let ws;

let currentMode = 0; // 0 = AUTO, 1 = MANUAL
let devices = { pump: 0, spray: 0, light: 0, fan: 0 };

const PLANT_INDEX = { strawberry: 0, tomato: 1, lettuce: 2 };
const STAGE_INDEX = { seedling: 0, flowering: 1, fruiting: 2 };
const STAGE_LABEL = { seedling: "Cây con", flowering: "Ra hoa", fruiting: "Tạo quả" };

const PLANT_STAGE_PROFILES = {
  strawberry: {
    seedling:  { nhietdoDuoi: 20, nhietdoTren: 24, doamkkDuoi: 75, doamkkTren: 85, doamdatDuoi: 75, doamdatTren: 85, anhsangDuoi: 800,  anhsangTren: 1200 },
    flowering: { nhietdoDuoi: 18, nhietdoTren: 22, doamkkDuoi: 65, doamkkTren: 75, doamdatDuoi: 70, doamdatTren: 80, anhsangDuoi: 1200, anhsangTren: 1600 },
    fruiting:  { nhietdoDuoi: 16, nhietdoTren: 20, doamkkDuoi: 60, doamkkTren: 70, doamdatDuoi: 65, doamdatTren: 75, anhsangDuoi: 1400, anhsangTren: 1800 }
  },
  tomato: {
    seedling:  { nhietdoDuoi: 22, nhietdoTren: 28, doamkkDuoi: 70, doamkkTren: 80, doamdatDuoi: 70, doamdatTren: 80, anhsangDuoi: 1000, anhsangTren: 1500 },
    flowering: { nhietdoDuoi: 20, nhietdoTren: 26, doamkkDuoi: 60, doamkkTren: 70, doamdatDuoi: 65, doamdatTren: 75, anhsangDuoi: 1500, anhsangTren: 2200 },
    fruiting:  { nhietdoDuoi: 20, nhietdoTren: 25, doamkkDuoi: 55, doamkkTren: 65, doamdatDuoi: 60, doamdatTren: 75, anhsangDuoi: 1800, anhsangTren: 2500 }
  },
  lettuce: {
    seedling:  { nhietdoDuoi: 18, nhietdoTren: 24, doamkkDuoi: 70, doamkkTren: 85, doamdatDuoi: 70, doamdatTren: 85, anhsangDuoi: 600,  anhsangTren: 1000 },
    flowering: { nhietdoDuoi: 18, nhietdoTren: 25, doamkkDuoi: 65, doamkkTren: 80, doamdatDuoi: 65, doamdatTren: 80, anhsangDuoi: 800,  anhsangTren: 1200 },
    fruiting:  { nhietdoDuoi: 16, nhietdoTren: 22, doamkkDuoi: 60, doamkkTren: 75, doamdatDuoi: 60, doamdatTren: 75, anhsangDuoi: 1000, anhsangTren: 1400 }
  }
};

function connectWS() {
  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    const st = document.getElementById("wsStatus");
    st.innerText = "● Đã kết nối Server";
    st.className = "status-badge online";
    ws.send(JSON.stringify({ event: "request_sync" }));
  };

  ws.onclose = () => {
    const st = document.getElementById("wsStatus");
    st.innerText = "● Mất kết nối...";
    st.className = "status-badge";
    setTimeout(connectWS, 3000);
  };

  ws.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      if (data.event === "sensor") updateSensorUI(data);
      if (data.event === "mode") {
        currentMode = data.mode;
        renderControls();
      }
      if (data.event === "device" || data.event === "control") {
        ["pump", "spray", "light", "fan"].forEach((d) => {
          if (data[d] !== undefined) devices[d] = data[d];
        });
        renderControls();
      }
    } catch (err) {
      console.error("Lỗi đọc JSON:", err);
    }
  };
}

function updateSensorUI(s) {
  if (s.nhietdo !== undefined) document.getElementById("nhietdo").innerText = s.nhietdo;
  if (s.doamkk  !== undefined) document.getElementById("doamkk").innerText  = s.doamkk;
  if (s.doamdat !== undefined) document.getElementById("doamdat").innerText = s.doamdat;
  if (s.anhsang !== undefined) document.getElementById("anhsang").innerText = s.anhsang;
}

function renderControls() {
  const btnMode = document.getElementById("btn_mode");
  btnMode.innerText = currentMode === 0 ? "AUTO" : "MANUAL";
  btnMode.className = currentMode === 0 ? "on" : "off";

  ["pump", "spray", "light", "fan"].forEach((dev) => {
    const btn = document.getElementById("btn_" + dev);
    btn.innerText = devices[dev] ? "ON" : "OFF";
    btn.className = devices[dev] ? "on" : "off";
    btn.disabled = (currentMode === 0);
  });
}

function sendWS(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function toggleMode() {
  currentMode = currentMode === 0 ? 1 : 0;
  sendWS({ event: "mode", mode: currentMode });
  renderControls();
}

function toggleDevice(dev) {
  if (currentMode === 0) return;
  devices[dev] = devices[dev] ? 0 : 1;
  sendWS({ event: "device", ...devices });
  renderControls();
}

function updateStageByDate() {
  const val = document.getElementById("startDate").value;
  if (!val) return;
  const start = new Date(val);
  const now = new Date();
  const days = Math.max(0, Math.floor((now - start) / (1000 * 60 * 60 * 24)));

  let stage = "seedling";
  if (days > 45) stage = "fruiting";
  else if (days > 20) stage = "flowering";

  document.getElementById("plantStage").value = stage;
  document.getElementById("ageInfo").innerText = `Tuổi cây: ${days} ngày — Giai đoạn: ${STAGE_LABEL[stage]}`;
  applyPlantProfile();
}

function applyPlantProfile() {
  const plant = document.getElementById("plantProfile").value;
  const stage = document.getElementById("plantStage").value;
  const p = PLANT_STAGE_PROFILES[plant][stage];

  Object.keys(p).forEach((id) => {
    document.getElementById(id).value = p[id];
  });
  saveThreshold(false);
}

function saveThreshold(showAlert = true) {
  const plant = document.getElementById("plantProfile").value;
  const stage = document.getElementById("plantStage").value;

  sendWS({
    event: "threshold",
    plantIdx: PLANT_INDEX[plant],
    stageIdx: STAGE_INDEX[stage],
    nhietdoDuoi: Number(document.getElementById("nhietdoDuoi").value),
    nhietdoTren: Number(document.getElementById("nhietdoTren").value),
    doamkkDuoi:  Number(document.getElementById("doamkkDuoi").value),
    doamkkTren:  Number(document.getElementById("doamkkTren").value),
    doamdatDuoi: Number(document.getElementById("doamdatDuoi").value),
    doamdatTren: Number(document.getElementById("doamdatTren").value),
    anhsangDuoi: Number(document.getElementById("anhsangDuoi").value),
    anhsangTren: Number(document.getElementById("anhsangTren").value)
  });
  if (showAlert) alert("Đã lưu ngưỡng cài đặt!");
}

// Mặc định ngày bắt đầu là hôm nay
document.getElementById("startDate").valueAsDate = new Date();
renderControls();
connectWS();