const protocol = location.protocol === "https:" ? "wss://" : "ws://";
const ws = new WebSocket(protocol + location.host);

let currentMode = 0; // 0: AUTO, 1: MANUAL
let devices = { pump: 0, light: 0, fan: 0, shade: 0 };

ws.onopen = () => document.getElementById("wsStatus").innerText = "(Đã kết nối)";
ws.onclose = () => document.getElementById("wsStatus").innerText = "(Mất kết nối)";

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);

  if (data.event === "sync") {
    updateSensorUI(data.sensor);
    currentMode = data.mode;
    devices = { ...devices, ...data.devices };
    Object.keys(data.threshold).forEach(k => {
      const el = document.getElementById(k);
      if (el) el.value = data.threshold[k];
    });
    renderControls();
  } else if (data.event === "sensor") {
    updateSensorUI(data);
  } else if (data.event === "mode") {
    currentMode = data.mode;
    renderControls();
  } else if (data.event === "control") {
    devices[data.device] = data.state;
    renderControls();
  }
};

function updateSensorUI(s) {
  document.getElementById("nhietdo").innerText = s.nhietdo;
  document.getElementById("doamkk").innerText  = s.doamkk;
  document.getElementById("doamdat").innerText = s.doamdat;
  document.getElementById("anhsang").innerText = s.anhsang;
}

function renderControls() {
  const btnMode = document.getElementById("btnMode");
  btnMode.innerText = currentMode === 0 ? "AUTO" : "MANUAL";
  btnMode.className = currentMode === 0 ? "on" : "off";

  ["pump", "light", "fan", "shade"].forEach(dev => {
    const btn = document.getElementById("btn_" + dev);
    btn.innerText = devices[dev] ? "ON" : "OFF";
    btn.className = devices[dev] ? "on" : "off";
    btn.disabled = (currentMode === 0);
  });
}

function toggleMode() {
  currentMode = currentMode === 0 ? 1 : 0;
  ws.send(JSON.stringify({ event: "mode", mode: currentMode }));
  renderControls();
}

function toggleDevice(dev) {
  if (currentMode === 0) return;
  devices[dev] = devices[dev] ? 0 : 1;
  ws.send(JSON.stringify({ event: "control", device: dev, state: devices[dev] }));
  renderControls();
}

function saveThreshold() {
  const keys = ["nhietdoDuoi","nhietdoTren","doamkkDuoi","doamkkTren","doamdatDuoi","doamdatTren","anhsangDuoi","anhsangTren"];
  const values = {};
  keys.forEach(k => values[k] = Number(document.getElementById(k).value));
  ws.send(JSON.stringify({ event: "threshold", values }));
  alert("Đã gửi ngưỡng mới xuống ESP32!");
}const protocol = location.protocol === "https:" ? "wss://" : "ws://";
const wsUrl = protocol + location.host;
let ws;

let currentMode = 0; // 0 = AUTO, 1 = MANUAL
let devices = { pump: 0, spray: 0, light: 0, fan: 0, shade: 0 };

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
        ["pump", "spray", "light", "fan", "shade"].forEach((d) => {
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

  ["pump", "spray", "light", "fan", "shade"].forEach((dev) => {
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

function saveThreshold() {
  sendWS({
    event: "threshold",
    nhietdoDuoi: Number(document.getElementById("nhietdoDuoi").value),
    nhietdoTren: Number(document.getElementById("nhietdoTren").value),
    doamkkDuoi:  Number(document.getElementById("doamkkDuoi").value),
    doamkkTren:  Number(document.getElementById("doamkkTren").value),
    doamdatDuoi: Number(document.getElementById("doamdatDuoi").value),
    doamdatTren: Number(document.getElementById("doamdatTren").value),
    anhsangDuoi: Number(document.getElementById("anhsangDuoi").value),
    anhsangTren: Number(document.getElementById("anhsangTren").value)
  });
  alert("Đã lưu ngưỡng cài đặt!");
}

renderControls();
connectWS();