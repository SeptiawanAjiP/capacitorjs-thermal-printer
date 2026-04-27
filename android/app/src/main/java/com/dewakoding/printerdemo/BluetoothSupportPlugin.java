package com.dewakoding.printerdemo;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.Context;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(
    name = "BluetoothSupport",
    permissions = {
        @Permission(strings = { Manifest.permission.BLUETOOTH }, alias = "BLUETOOTH"),
        @Permission(strings = { Manifest.permission.BLUETOOTH_ADMIN }, alias = "BLUETOOTH_ADMIN"),
        @Permission(strings = { Manifest.permission.ACCESS_FINE_LOCATION }, alias = "ACCESS_FINE_LOCATION"),
        @Permission(strings = { Manifest.permission.BLUETOOTH_SCAN }, alias = "BLUETOOTH_SCAN"),
        @Permission(strings = { Manifest.permission.BLUETOOTH_CONNECT }, alias = "BLUETOOTH_CONNECT")
    }
)
public class BluetoothSupportPlugin extends Plugin {

    private String[] getRequiredPermissionAliases() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // The printer plugin still checks FINE_LOCATION on Android 12+.
            return new String[] { "BLUETOOTH_SCAN", "BLUETOOTH_CONNECT", "ACCESS_FINE_LOCATION" };
        }

        return new String[] { "BLUETOOTH", "BLUETOOTH_ADMIN", "ACCESS_FINE_LOCATION" };
    }

    private BluetoothAdapter getBluetoothAdapter() {
        BluetoothManager bluetoothManager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        if (bluetoothManager == null) {
            return null;
        }

        return bluetoothManager.getAdapter();
    }

    private boolean hasBluetoothPermissions() {
        for (String alias : getRequiredPermissionAliases()) {
            if (getPermissionState(alias) != PermissionState.GRANTED) {
                return false;
            }
        }

        return true;
    }

    @SuppressLint("MissingPermission")
    private JSObject createPermissionResult(boolean granted) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        JSObject result = new JSObject();
        result.put("granted", granted);
        result.put("bluetoothEnabled", adapter != null && adapter.isEnabled());
        result.put("supported", adapter != null);
        result.put("sdkInt", Build.VERSION.SDK_INT);
        return result;
    }

    @PluginMethod
    public void requestBluetoothPermissions(PluginCall call) {
        if (hasBluetoothPermissions()) {
            call.resolve(createPermissionResult(true));
            return;
        }

        requestPermissionForAliases(getRequiredPermissionAliases(), call, "permissionCallback");
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        call.resolve(createPermissionResult(hasBluetoothPermissions()));
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    public void isBluetoothEnabled(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        JSObject result = new JSObject();
        result.put("supported", adapter != null);
        result.put("enabled", adapter != null && adapter.isEnabled());
        call.resolve(result);
    }

    @PluginMethod
    @SuppressLint("MissingPermission")
    public void getPairedPrinters(PluginCall call) {
        if (!hasBluetoothPermissions()) {
            call.reject("Permission Bluetooth belum diberikan.");
            return;
        }

        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Bluetooth tidak didukung di perangkat ini.");
            return;
        }

        if (!adapter.isEnabled()) {
            call.reject("Bluetooth belum aktif.");
            return;
        }

        Set<BluetoothDevice> bondedDevices = adapter.getBondedDevices();
        List<BluetoothDevice> sortedDevices = new ArrayList<>(bondedDevices);

        sortedDevices.sort(
            Comparator
                .comparingInt(this::printerPriority)
                .thenComparing(device -> safeName(device).toLowerCase(Locale.ROOT))
                .thenComparing(BluetoothDevice::getAddress)
        );

        JSArray devices = new JSArray();
        for (BluetoothDevice device : sortedDevices) {
            JSObject entry = new JSObject();
            entry.put("name", safeName(device));
            entry.put("address", device.getAddress());
            entry.put("bondState", device.getBondState());
            entry.put("type", device.getType());
            devices.put(entry);
        }

        JSObject result = new JSObject();
        result.put("devices", devices);
        call.resolve(result);
    }

    private String safeName(BluetoothDevice device) {
        String name = device.getName();
        return name == null || name.trim().isEmpty() ? "Unknown Bluetooth Device" : name.trim();
    }

    private int printerPriority(BluetoothDevice device) {
        String name = safeName(device).toLowerCase(Locale.ROOT);
        if (
            name.contains("printer") ||
            name.contains("pos") ||
            name.contains("esc") ||
            name.contains("xprinter") ||
            name.contains("rongta") ||
            name.contains("mpt") ||
            name.contains("munbyn") ||
            name.contains("tm-") ||
            name.contains("58") ||
            name.contains("80")
        ) {
            return 0;
        }

        return 1;
    }
}
