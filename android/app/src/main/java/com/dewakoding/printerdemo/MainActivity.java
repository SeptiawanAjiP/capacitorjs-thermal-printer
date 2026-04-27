package com.dewakoding.printerdemo;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BluetoothSupportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
