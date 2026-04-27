import { registerPlugin } from '@capacitor/core';

export interface PairedBluetoothDevice {
  name: string;
  address: string;
  bondState?: number;
  type?: number;
}

export interface BluetoothPermissionResult {
  granted: boolean;
  bluetoothEnabled: boolean;
  supported: boolean;
  sdkInt: number;
}

export interface BluetoothEnabledResult {
  enabled: boolean;
  supported: boolean;
}

export interface PairedPrintersResult {
  devices: PairedBluetoothDevice[];
}

interface BluetoothSupportPlugin {
  requestBluetoothPermissions(): Promise<BluetoothPermissionResult>;
  isBluetoothEnabled(): Promise<BluetoothEnabledResult>;
  getPairedPrinters(): Promise<PairedPrintersResult>;
}

export const BluetoothSupport = registerPlugin<BluetoothSupportPlugin>('BluetoothSupport');
