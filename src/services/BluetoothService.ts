
/**
 * BluetoothService - Interface para comunicação com wearables via Web Bluetooth API.
 */
class BluetoothService {
  private static instance: BluetoothService;
  private device: BluetoothDevice | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private hrCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;

  private constructor() {}

  public static getInstance(): BluetoothService {
    if (!BluetoothService.instance) {
      BluetoothService.instance = new BluetoothService();
    }
    return BluetoothService.instance;
  }

  public async connect(): Promise<boolean> {
    try {
      this.device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: false,
        filters: [{ services: ['heart_rate', 0xFFE0] }], // Example service UUIDs
        optionalServices: ['battery_service']
      });

      const server = await this.device.gatt?.connect();
      if (!server) return false;

      // Primary Service for Display/Control
      try {
        const service = await server.getPrimaryService(0xFFE0);
        this.characteristic = await service.getCharacteristic(0xFFE1);
      } catch (e) {
        console.warn("Display service not found");
      }

      // Heart Rate Service
      try {
        const hrService = await server.getPrimaryService('heart_rate');
        this.hrCharacteristic = await hrService.getCharacteristic('heart_rate_measurement');
      } catch (e) {
        console.warn("Heart rate service not found");
      }

      return true;
    } catch (error) {
      console.error("Bluetooth connection failed:", error);
      return false;
    }
  }

  public async sendTimeToDevice(timeStr: string) {
    if (!this.characteristic) return;
    try {
      const encoder = new TextEncoder();
      await this.characteristic.writeValue(encoder.encode(timeStr));
    } catch (error) {
      console.error("Failed to send time to device:", error);
    }
  }

  public async startHeartRateNotifications(callback: (bpm: number) => void) {
    if (!this.hrCharacteristic) return;
    try {
      await this.hrCharacteristic.startNotifications();
      this.hrCharacteristic.addEventListener('characteristicvaluechanged', (event: any) => {
        const value = event.target.value;
        const bpm = value.getUint8(1);
        callback(bpm);
      });
    } catch (error) {
      console.error("Failed to start HR notifications:", error);
    }
  }

  public disconnect() {
    this.device?.gatt?.disconnect();
    this.device = null;
    this.characteristic = null;
    this.hrCharacteristic = null;
  }
}

export const bluetoothService = BluetoothService.getInstance();
