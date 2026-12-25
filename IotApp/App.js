import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TextInput,
  TouchableOpacity, Switch, Alert, StyleSheet, StatusBar
} from 'react-native';

const WS_URL = 'wss://iot-nha-kinh.onrender.com';

const PLANTS = [
  { key: 'strawberry', label: 'Dâu tây', idx: 0 },
  { key: 'tomato',     label: 'Cà chua', idx: 1 },
  { key: 'lettuce',    label: 'Xà lách', idx: 2 },
];

const STAGES = [
  { key: 'seedling',  label: 'Cây con', idx: 0 },
  { key: 'flowering', label: 'Ra hoa',  idx: 1 },
  { key: 'fruiting',  label: 'Tạo quả', idx: 2 },
];

const PROFILES = {
  strawberry: {
    seedling:  { nhietdoDuoi: '20', nhietdoTren: '24', doamkkDuoi: '75', doamkkTren: '85', doamdatDuoi: '75', doamdatTren: '85', anhsangDuoi: '800',  anhsangTren: '1200' },
    flowering: { nhietdoDuoi: '18', nhietdoTren: '22', doamkkDuoi: '65', doamkkTren: '75', doamdatDuoi: '70', doamdatTren: '80', anhsangDuoi: '1200', anhsangTren: '1600' },
    fruiting:  { nhietdoDuoi: '16', nhietdoTren: '20', doamkkDuoi: '60', doamkkTren: '70', doamdatDuoi: '65', doamdatTren: '75', anhsangDuoi: '1400', anhsangTren: '1800' }
  },
  tomato: {
    seedling:  { nhietdoDuoi: '22', nhietdoTren: '28', doamkkDuoi: '70', doamkkTren: '80', doamdatDuoi: '70', doamdatTren: '80', anhsangDuoi: '1000', anhsangTren: '1500' },
    flowering: { nhietdoDuoi: '20', nhietdoTren: '26', doamkkDuoi: '60', doamkkTren: '70', doamdatDuoi: '65', doamdatTren: '75', anhsangDuoi: '1500', anhsangTren: '2200' },
    fruiting:  { nhietdoDuoi: '20', nhietdoTren: '25', doamkkDuoi: '55', doamkkTren: '65', doamdatDuoi: '60', doamdatTren: '75', anhsangDuoi: '1800', anhsangTren: '2500' }
  },
  lettuce: {
    seedling:  { nhietdoDuoi: '18', nhietdoTren: '24', doamkkDuoi: '70', doamkkTren: '85', doamdatDuoi: '70', doamdatTren: '85', anhsangDuoi: '600',  anhsangTren: '1000' },
    flowering: { nhietdoDuoi: '18', nhietdoTren: '25', doamkkDuoi: '65', doamkkTren: '80', doamdatDuoi: '65', doamdatTren: '80', anhsangDuoi: '800',  anhsangTren: '1200' },
    fruiting:  { nhietdoDuoi: '16', nhietdoTren: '22', doamkkDuoi: '60', doamkkTren: '75', doamdatDuoi: '60', doamdatTren: '75', anhsangDuoi: '1000', anhsangTren: '1400' }
  }
};

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [email, setEmail] = useState('admin@gmail.com');
  const [password, setPassword] = useState('123456');

  const [isConnected, setIsConnected] = useState(false);
  const [mode, setMode] = useState(0);
  const [sensors, setSensors] = useState({ nhietdo: 0, doamkk: 0, doamdat: 0, anhsang: 0 });
  const [devices, setDevices] = useState({ pump: 0, spray: 0, light: 0, fan: 0 });

  const [plant, setPlant] = useState('strawberry');
  const [stage, setStage] = useState('seedling');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [ageDays, setAgeDays] = useState(0);
  const [th, setTh] = useState(PROFILES.strawberry.seedling);

  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    const connectWS = () => {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        ws.send(JSON.stringify({ event: 'request_sync' }));
      };
      ws.onclose = () => {
        setIsConnected(false);
        reconnectTimer.current = setTimeout(connectWS, 3000);
      };
      ws.onerror = () => ws.close();

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.event === 'sensor') {
            setSensors({
              nhietdo: data.nhietdo ?? 0,
              doamkk:  data.doamkk  ?? 0,
              doamdat: data.doamdat ?? 0,
              anhsang: data.anhsang ?? 0,
            });
          } else if (data.event === 'mode' && data.mode !== undefined) {
            setMode(data.mode);
          } else if (data.event === 'device' || data.event === 'control') {
            setDevices((prev) => ({
              pump:  data.pump  ?? prev.pump,
              spray: data.spray ?? prev.spray,
              light: data.light ?? prev.light,
              fan:   data.fan   ?? prev.fan,
            }));
          }
        } catch (err) {}
      };
    };

    connectWS();
    return () => {
      clearTimeout(reconnectTimer.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [isLoggedIn]);

  const sendWS = (obj) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(obj));
    }
  };

  const applyProfile = (pKey, sKey, showAlert = false) => {
    const nextTh = PROFILES[pKey][sKey];
    setPlant(pKey);
    setStage(sKey);
    setTh(nextTh);

    const pIdx = PLANTS.find((x) => x.key === pKey).idx;
    const sIdx = STAGES.find((x) => x.key === sKey).idx;

    sendWS({
      event: 'threshold',
      plantIdx: pIdx,
      stageIdx: sIdx,
      nhietdoDuoi: Number(nextTh.nhietdoDuoi), nhietdoTren: Number(nextTh.nhietdoTren),
      doamkkDuoi:  Number(nextTh.doamkkDuoi),  doamkkTren:  Number(nextTh.doamkkTren),
      doamdatDuoi: Number(nextTh.doamdatDuoi), doamdatTren: Number(nextTh.doamdatTren),
      anhsangDuoi: Number(nextTh.anhsangDuoi), anhsangTren: Number(nextTh.anhsangTren),
    });
    if (showAlert) Alert.alert('Thành công', 'Đã áp dụng tiêu chuẩn mới!');
  };

  const handleCalcDate = () => {
    const parsed = new Date(startDate);
    if (isNaN(parsed.getTime())) {
      Alert.alert('Lỗi định dạng', 'Nhập ngày theo dạng YYYY-MM-DD (VD: 2026-11-15)');
      return;
    }
    const days = Math.max(0, Math.floor((new Date() - parsed) / (1000 * 60 * 60 * 24)));
    setAgeDays(days);
    let autoStage = 'seedling';
    if (days > 45) autoStage = 'fruiting';
    else if (days > 20) autoStage = 'flowering';
    applyProfile(plant, autoStage, true);
  };

  const handleLogin = () => {
    if (email.trim() === 'admin@gmail.com' && password === '123456') {
      setIsLoggedIn(true);
    } else {
      Alert.alert('Lỗi', 'Sai tài khoản (admin@gmail.com / 123456)');
    }
  };

  const toggleMode = () => {
    const nextMode = mode === 0 ? 1 : 0;
    setMode(nextMode);
    sendWS({ event: 'mode', mode: nextMode });
  };

  const toggleDevice = (key) => {
    if (mode === 0) {
      Alert.alert('Thông báo', 'Chuyển sang MANUAL để điều khiển tay.');
      return;
    }
    const updated = { ...devices, [key]: devices[key] ? 0 : 1 };
    setDevices(updated);
    sendWS({ event: 'device', ...updated });
  };

  const saveManualThresholds = () => {
    sendWS({
      event: 'threshold',
      nhietdoDuoi: Number(th.nhietdoDuoi), nhietdoTren: Number(th.nhietdoTren),
      doamkkDuoi:  Number(th.doamkkDuoi),  doamkkTren:  Number(th.doamkkTren),
      doamdatDuoi: Number(th.doamdatDuoi), doamdatTren: Number(th.doamdatTren),
      anhsangDuoi: Number(th.anhsangDuoi), anhsangTren: Number(th.anhsangTren),
    });
    Alert.alert('Thành công', 'Đã lưu ngưỡng cài đặt!');
  };

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.loginContainer}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loginCard}>
          <Text style={styles.schoolTitle}>ĐỒ ÁN TỐT NGHIỆP - HCMUTE</Text>
          <Text style={styles.topicTitle}>THIẾT KẾ MÔ HÌNH HỆ THỐNG TƯỚI TIÊU TỰ ĐỘNG</Text>
          <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
          <TextInput style={styles.input} placeholder="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry />
          <TouchableOpacity style={styles.loginBtn} onPress={handleLogin}>
            <Text style={styles.loginBtnText}>ĐĂNG NHẬP</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const deviceList = [
    { key: 'pump',  label: 'Bơm tưới (Irrigation)' },
    { key: 'spray', label: 'Phun sương (Misting)' },
    { key: 'light', label: 'Đèn chiếu sáng (Light)' },
    { key: 'fan',   label: 'Quạt thông gió (Fan)' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.schoolTitle}>ĐỒ ÁN TỐT NGHIỆP - HCMUTE</Text>
          <Text style={styles.topicTitle}>HỆ THỐNG TƯỚI TIÊU TỰ ĐỘNG</Text>
          <Text style={styles.subInfo}>GVHD: ThS. Nguyễn Phan Thanh | SVTH: Nguyễn Duy Hiền</Text>
          <View style={[styles.badge, isConnected ? styles.badgeOn : styles.badgeOff]}>
            <Text style={{ color: isConnected ? '#15803d' : '#b91c1c', fontWeight: 'bold' }}>
              {isConnected ? '● Thiết bị Online' : '● Thiết bị Offline'}
            </Text>
          </View>
        </View>

        <View style={[styles.card, styles.rowBetween]}>
          <View>
            <Text style={styles.smallLabel}>CHẾ ĐỘ HOẠT ĐỘNG</Text>
            <Text style={styles.modeText}>{mode === 0 ? 'AUTO (Tự động)' : 'MANUAL (Thủ công)'}</Text>
          </View>
          <Switch value={mode === 1} onValueChange={toggleMode} trackColor={{ true: '#16a34a' }} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>DISPLAY SENSOR VALUE</Text>
          <View style={styles.grid2}>
            <View style={styles.sensorBox}><Text style={styles.smallLabel}>Nhiệt độ</Text><Text style={styles.sensorVal}>{sensors.nhietdo} °C</Text></View>
            <View style={styles.sensorBox}><Text style={styles.smallLabel}>Độ ẩm KK</Text><Text style={styles.sensorVal}>{sensors.doamkk} %</Text></View>
            <View style={styles.sensorBox}><Text style={styles.smallLabel}>Độ ẩm đất</Text><Text style={styles.sensorVal}>{sensors.doamdat} %</Text></View>
            <View style={styles.sensorBox}><Text style={styles.smallLabel}>Ánh sáng</Text><Text style={styles.sensorVal}>{sensors.anhsang} lux</Text></View>
          </View>
        </View>

        {/* Chọn loại cây, ngày bắt đầu & giai đoạn */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>TIÊU CHUẨN CÂY & GIAI ĐOẠN</Text>

          <Text style={styles.smallLabel}>Loại cây trồng:</Text>
          <View style={styles.chipRow}>
            {PLANTS.map((p) => (
              <TouchableOpacity
                key={p.key}
                style={[styles.chip, plant === p.key && styles.chipActive]}
                onPress={() => applyProfile(p.key, stage)}
              >
                <Text style={[styles.chipText, plant === p.key && styles.chipTextActive]}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.smallLabel, { marginTop: 10 }]}>Ngày bắt đầu trồng (YYYY-MM-DD):</Text>
          <View style={styles.dateRow}>
            <TextInput style={styles.dateInput} value={startDate} onChangeText={setStartDate} placeholder="2026-11-15" />
            <TouchableOpacity style={styles.calcBtn} onPress={handleCalcDate}>
              <Text style={styles.loginBtnText}>TÍNH TUỔI</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.ageText}>Tuổi cây: {ageDays} ngày</Text>

          <Text style={[styles.smallLabel, { marginTop: 6 }]}>Giai đoạn sinh trưởng:</Text>
          <View style={styles.chipRow}>
            {STAGES.map((s) => (
              <TouchableOpacity
                key={s.key}
                style={[styles.chip, stage === s.key && styles.chipActive]}
                onPress={() => applyProfile(plant, s.key)}
              >
                <Text style={[styles.chipText, stage === s.key && styles.chipTextActive]}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Ngưỡng cài đặt */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>SETTING VALUES</Text>
          {[
            ['Nhiệt độ (°C)', 'nhietdoDuoi', 'nhietdoTren'],
            ['Độ ẩm KK (%)',  'doamkkDuoi',  'doamkkTren'],
            ['Độ ẩm đất (%)', 'doamdatDuoi', 'doamdatTren'],
            ['Ánh sáng (lux)','anhsangDuoi', 'anhsangTren'],
          ].map(([label, lowKey, highKey]) => (
            <View key={lowKey} style={styles.thRow}>
              <Text style={{ flex: 1.3, fontWeight: '600' }}>{label}</Text>
              <TextInput style={styles.thInput} keyboardType="numeric" value={th[lowKey]} onChangeText={(v) => setTh({ ...th, [lowKey]: v })} />
              <Text style={{ marginHorizontal: 6 }}>-</Text>
              <TextInput style={styles.thInput} keyboardType="numeric" value={th[highKey]} onChangeText={(v) => setTh({ ...th, [highKey]: v })} />
            </View>
          ))}
          <TouchableOpacity style={styles.saveBtn} onPress={saveManualThresholds}>
            <Text style={styles.loginBtnText}>LƯU NGƯỠNG CÀI ĐẶT</Text>
          </TouchableOpacity>
        </View>

        {/* Điều khiển 4 thiết bị */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>DEVICE CONTROL</Text>
          {deviceList.map((item) => (
            <View key={item.key} style={styles.devRow}>
              <Text style={{ fontWeight: '600', fontSize: 14 }}>{item.label}</Text>
              <Switch
                value={devices[item.key] === 1}
                onValueChange={() => toggleDevice(item.key)}
                disabled={mode === 0}
                trackColor={{ true: '#16a34a' }}
              />
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={() => setIsLoggedIn(false)}>
          <Text style={styles.loginBtnText}>ĐĂNG XUẤT</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loginContainer: { flex: 1, backgroundColor: '#dcfce7', justifyContent: 'center', padding: 20 },
  loginCard: { backgroundColor: '#fff', borderRadius: 16, padding: 24, elevation: 4 },
  container: { flex: 1, backgroundColor: '#ecfdf5' },
  scroll: { padding: 14, paddingBottom: 30 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, elevation: 2 },
  schoolTitle: { textAlign: 'center', fontWeight: 'bold', color: '#1e3a8a', fontSize: 14 },
  topicTitle: { textAlign: 'center', fontWeight: 'bold', color: '#15803d', fontSize: 15, marginVertical: 6 },
  subInfo: { textAlign: 'center', fontSize: 12, color: '#4b5563', marginBottom: 10 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 12, marginTop: 12, backgroundColor: '#f9fafb' },
  loginBtn: { backgroundColor: '#15803d', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 18 },
  saveBtn: { backgroundColor: '#16a34a', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 12 },
  logoutBtn: { backgroundColor: '#dc2626', padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  loginBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  badge: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  badgeOn: { backgroundColor: '#dcfce7' },
  badgeOff: { backgroundColor: '#fee2e2' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  smallLabel: { fontSize: 12, color: '#4b5563', fontWeight: '600' },
  modeText: { fontSize: 16, fontWeight: 'bold', color: '#14532d', marginTop: 2 },
  cardTitle: { textAlign: 'center', fontWeight: 'bold', fontSize: 14, marginBottom: 12, color: '#111827' },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  sensorBox: { width: '48%', backgroundColor: '#f9fafb', borderRadius: 10, padding: 12, marginBottom: 10, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  sensorVal: { fontSize: 20, fontWeight: 'bold', color: '#15803d', marginTop: 4 },
  chipRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  chip: { flex: 1, paddingVertical: 8, marginHorizontal: 3, borderRadius: 8, backgroundColor: '#f3f4f6', alignItems: 'center', borderWidth: 1, borderColor: '#d1d5db' },
  chipActive: { backgroundColor: '#16a34a', borderColor: '#15803d' },
  chipText: { fontSize: 12, fontWeight: 'bold', color: '#374151' },
  chipTextActive: { color: '#fff' },
  dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  dateInput: { flex: 1, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 8, backgroundColor: '#f9fafb', fontWeight: 'bold', marginRight: 8 },
  calcBtn: { backgroundColor: '#15803d', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  ageText: { fontSize: 13, fontWeight: 'bold', color: '#15803d', marginTop: 6 },
  thRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  thInput: { flex: 0.7, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 6, textAlign: 'center', fontWeight: 'bold', backgroundColor: '#f9fafb' },
  devRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
});