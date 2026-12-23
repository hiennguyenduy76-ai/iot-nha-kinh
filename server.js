const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const mongoose = require("mongoose");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Kết nối MongoDB (bỏ trống nếu chỉ muốn test bằng tài khoản mặc định)
const MONGO_URI = process.env.MONGO_URI || "";
if (MONGO_URI) {
  mongoose.connect(MONGO_URI)
    .then(() => console.log("MongoDB connected"))
    .catch(err => console.error("MongoDB error:", err));
}

const UserSchema = new mongoose.Schema({ email: String, password: String });
const User = mongoose.models.User || mongoose.model("User", UserSchema);

// API Đăng nhập
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (email === "admin@gmail.com" && password === "123456") {
    return res.json({ success: true });
  }
  if (MONGO_URI) {
    const user = await User.findOne({ email, password });
    if (user) return res.json({ success: true });
  }
  res.status(401).json({ success: false, message: "Sai email hoặc mật khẩu" });
});

// Trạng thái hệ thống lưu tạm trên RAM
let systemState = {
  sensor: { nhietdo: "0", doamkk: "0", doamdat: "0", anhsang: "0" },
  mode: 0, // 0 = AUTO, 1 = MANUAL
  devices: { pump: 0, spray: 0, light: 0, fan: 0, shade: 0 },
  threshold: {
    nhietdoDuoi: 18, nhietdoTren: 32,
    doamkkDuoi: 70,  doamkkTren: 85,
    doamdatDuoi: 40, doamdatTren: 80,
    anhsangDuoi: 100, anhsangTren: 1000
  }
};

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

function broadcast(data, excludeWs = null) {
  const msg = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
}

wss.on("connection", (ws) => {
  console.log("Client connected");
  ws.send(JSON.stringify({ event: "sync", ...systemState }));

  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message.toString());

      if (data.event === "sensor") {
        systemState.sensor = {
          nhietdo: data.nhietdo,
          doamkk: data.doamkk,
          doamdat: data.doamdat,
          anhsang: data.anhsang
        };
      } else if (data.event === "mode") {
        systemState.mode = data.mode;
      } else if (data.event === "control") {
        systemState.devices[data.device] = data.state;
      } else if (data.event === "threshold") {
        systemState.threshold = { ...systemState.threshold, ...data.values };
      }

      broadcast(data, ws);
    } catch (e) {
      console.error("JSON error:", e.message);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));