'use strict';
// Preload (sandbox + contextIsolation): chỉ lộ ra thông tin tối thiểu, KHÔNG lộ Node/ipc tuỳ ý cho trang web.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('amgElectron', {
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('amg:get-version'),
  // Cập nhật giao diện từ xa: CHỈ các lệnh dưới đây (không lộ ipc tuỳ ý). Việc kiểm tra chữ ký/SHA-256 và đổi phiên bản nằm ở tiến trình chính.
  ota: {
    getState: () => ipcRenderer.invoke('amg:ota:state'),
    check: () => ipcRenderer.invoke('amg:ota:check'),
    apply: () => ipcRenderer.invoke('amg:ota:apply'),
    applyForced: () => ipcRenderer.invoke('amg:ota:apply-forced'), // v78: cập nhật bắt buộc (bỏ qua kiểm tra hộp thoại; giao diện đã khóa + đã chờ đẩy hết thay đổi chưa gửi)
    rollback: () => ipcRenderer.invoke('amg:ota:rollback'),
    healthy: () => ipcRenderer.invoke('amg:ota:healthy'),
    setChannel: ch => ipcRenderer.invoke('amg:ota:set-channel', ch),
    onEvent: cb => ipcRenderer.on('amg:ota-event', (e, s) => { try { cb(s); } catch (x) { /* bỏ qua */ } })
  }
});
