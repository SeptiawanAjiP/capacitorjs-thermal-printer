import { Capacitor } from '@capacitor/core';
import {
  CapacitorThermalPrinter,
  type BluetoothDevice,
} from 'capacitor-thermal-printer';
import { BluetoothSupport, type PairedBluetoothDevice } from './bluetooth-support';
import './styles.css';

type StatusTone = 'neutral' | 'success' | 'danger';

interface StatusItem {
  label: string;
  value: string;
  tone: StatusTone;
}

interface LogEntry {
  tone: StatusTone;
  text: string;
}

interface ReceiptItem {
  name: string;
  qty: number;
  price: number;
}

interface ReceiptPreview {
  printedAt: string;
  items: ReceiptItem[];
  subtotal: number;
  total: number;
}

interface AppState {
  activeMenu: 'printer' | 'receipt';
  permissionGranted: boolean | null;
  bluetoothEnabled: boolean | null;
  selectedPrinterAddress: string | null;
  connectedPrinter: BluetoothDevice | null;
  printers: PairedBluetoothDevice[];
  permissionText: string;
  discoveryText: string;
  connectionText: string;
  printText: string;
  busyAction: string | null;
  logs: LogEntry[];
}

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App root not found');
}

const appRoot = app;
const isAndroid = Capacitor.getPlatform() === 'android';

const state: AppState = {
  activeMenu: 'printer',
  permissionGranted: null,
  bluetoothEnabled: null,
  selectedPrinterAddress: null,
  connectedPrinter: null,
  printers: [],
  permissionText: isAndroid ? 'Belum diminta' : 'Android saja',
  discoveryText: 'Belum ada printer',
  connectionText: 'Belum terhubung',
  printText: 'Belum mencetak',
  busyAction: null,
  logs: [
    {
      tone: isAndroid ? 'neutral' : 'danger',
      text: isAndroid
        ? 'Siapkan printer yang sudah pairing.'
        : 'Browser hanya menampilkan UI. Bluetooth berjalan di Android native.',
    },
  ],
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function pushLog(text: string, tone: StatusTone = 'neutral'): void {
  state.logs = [{ text, tone }, ...state.logs].slice(0, 4);
}

function getSelectedPrinter(): PairedBluetoothDevice | null {
  return state.printers.find((printer) => printer.address === state.selectedPrinterAddress) ?? null;
}

function normalizePrinter(device: Pick<PairedBluetoothDevice, 'name' | 'address'>): PairedBluetoothDevice {
  return {
    name: device.name?.trim() || 'Unknown Bluetooth Device',
    address: device.address,
  };
}

function setPrinters(printers: PairedBluetoothDevice[]): void {
  const map = new Map<string, PairedBluetoothDevice>();

  printers.forEach((printer) => {
    map.set(printer.address, normalizePrinter(printer));
  });

  state.printers = Array.from(map.values()).sort((left, right) =>
    left.name.localeCompare(right.name, 'id-ID'),
  );

  if (!state.printers.some((printer) => printer.address === state.selectedPrinterAddress)) {
    state.selectedPrinterAddress = null;
  }
}

function setBusy(action: string | null): void {
  state.busyAction = action;
  render();
}

function buildReceiptPreview(): ReceiptPreview {
  const items: ReceiptItem[] = [
    { name: 'Americano', qty: 1, price: 18000 },
    { name: 'Croissant', qty: 2, price: 12000 },
    { name: 'Air Mineral', qty: 1, price: 7000 },
  ];
  const subtotal = items.reduce((total, item) => total + item.qty * item.price, 0);

  return {
    printedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    items,
    subtotal,
    total: subtotal,
  };
}

function buildStatusItems(): StatusItem[] {
  const selected = getSelectedPrinter();

  return [
    {
      label: 'Izin',
      value: state.permissionText,
      tone:
        state.permissionGranted === null
          ? 'neutral'
          : state.permissionGranted
            ? 'success'
            : 'danger',
    },
    {
      label: 'Bluetooth',
      value:
        state.bluetoothEnabled === null
          ? 'Belum dicek'
          : state.bluetoothEnabled
            ? 'Aktif'
            : 'Belum aktif',
      tone:
        state.bluetoothEnabled === null
          ? 'neutral'
          : state.bluetoothEnabled
            ? 'success'
            : 'danger',
    },
    {
      label: 'Printer',
      value: selected ? selected.name : 'Belum dipilih',
      tone: selected ? 'success' : 'neutral',
    },
    {
      label: 'Koneksi',
      value: state.connectionText,
      tone: state.connectedPrinter ? 'success' : 'neutral',
    },
    {
      label: 'Cetak',
      value: state.printText,
      tone:
        state.printText === 'Belum mencetak'
          ? 'neutral'
          : state.printText === 'Berhasil'
            ? 'success'
            : 'danger',
    },
  ];
}

function render(): void {
  const selectedPrinter = getSelectedPrinter();
  const latestLog = state.logs[0];
  const receipt = buildReceiptPreview();
  const isPrinterMenu = state.activeMenu === 'printer';

  const statusCards = buildStatusItems()
    .map(
      (item) => `
        <article class="status-card tone-${item.tone}">
          <span class="status-label">${escapeHtml(item.label)}</span>
          <strong class="status-value">${escapeHtml(item.value)}</strong>
        </article>
      `,
    )
    .join('');

  const printerCards = state.printers.length
    ? state.printers
        .map((printer) => {
          const isSelected = printer.address === state.selectedPrinterAddress;
          const isConnected = printer.address === state.connectedPrinter?.address;

          return `
            <button
              type="button"
              class="printer-card ${isSelected ? 'selected' : ''}"
              data-printer-address="${escapeHtml(printer.address)}"
            >
              <span class="printer-card__title">${escapeHtml(printer.name || 'Tanpa Nama')}</span>
              <span class="printer-card__meta">${escapeHtml(printer.address)}</span>
              <span class="printer-card__badge ${isConnected ? 'connected' : isSelected ? 'selected' : ''}">
                ${isConnected ? 'Connected' : isSelected ? 'Selected' : 'Select'}
              </span>
            </button>
          `;
        })
        .join('')
    : `
        <div class="empty-card">
          <strong>Belum ada printer</strong>
          <p>${escapeHtml(state.discoveryText)}</p>
        </div>
      `;

  const receiptItems = receipt.items
    .map(
      (item) => `
        <div class="receipt-row">
          <span>${escapeHtml(`${item.name} x${item.qty}`)}</span>
          <strong>${escapeHtml(formatMoney(item.qty * item.price))}</strong>
        </div>
      `,
    )
    .join('');

  const logItems = state.logs
    .map(
      (entry) => `
        <li class="log-item tone-${entry.tone}">
          ${escapeHtml(entry.text)}
        </li>
      `,
    )
    .join('');

  const printerView = `
    <section class="view-grid">
      <section class="card action-card">
        <div class="section-head">
          <div>
            <p class="section-kicker">Pengaturan</p>
            <h2>Printer Bluetooth</h2>
          </div>
        </div>
        <div class="actions">
          <button id="requestPermissionBtn" class="action action-primary" ${state.busyAction ? 'disabled' : ''}>
            ${state.busyAction === 'permission' ? 'Meminta izin...' : 'Request Permission'}
          </button>
          <button id="listPrinterBtn" class="action" ${state.busyAction ? 'disabled' : ''}>
            ${state.busyAction === 'list' ? 'Memuat printer...' : 'Scan / List Printer'}
          </button>
          <button
            id="connectPrinterBtn"
            class="action"
            ${state.busyAction || !selectedPrinter ? 'disabled' : ''}
          >
            ${state.busyAction === 'connect' ? 'Menghubungkan...' : 'Connect Printer'}
          </button>
        </div>
        <div class="inline-status">
          <span class="inline-status__label">Status</span>
          <strong>${escapeHtml(latestLog?.text ?? 'Siap')}</strong>
        </div>
      </section>

      <section class="status-grid status-grid--menu">
        ${statusCards}
      </section>

      <section class="card section-block">
        <div class="section-head">
          <div>
            <p class="section-kicker">Printer</p>
            <h2>Daftar Bluetooth</h2>
          </div>
          <span class="count-pill">${state.printers.length}</span>
        </div>
        <div class="printer-list">
          ${printerCards}
        </div>
      </section>
    </section>
  `;

  const receiptView = `
    <section class="view-grid">
      <section class="card receipt-action-card">
        <div class="section-head">
          <div>
            <p class="section-kicker">Struk</p>
            <h2>Print Struk Belanja</h2>
          </div>
          <span class="count-pill">${escapeHtml(state.printText)}</span>
        </div>
        <div class="receipt-action-summary">
          <div class="receipt-action-summary__item">
            <span class="inline-status__label">Printer</span>
            <strong>${escapeHtml(selectedPrinter?.name ?? 'Belum dipilih')}</strong>
            <span>${escapeHtml(selectedPrinter?.address ?? 'Pilih printer di menu Setting Printer')}</span>
          </div>
          <div class="receipt-action-summary__item">
            <span class="inline-status__label">Koneksi</span>
            <strong>${escapeHtml(state.connectionText)}</strong>
          </div>
        </div>
        <button
          id="printReceiptBtn"
          class="action action-accent action-print"
          ${state.busyAction || !selectedPrinter ? 'disabled' : ''}
        >
          ${state.busyAction === 'print' ? 'Mencetak...' : 'Print Receipt'}
        </button>
      </section>

      <section class="card section-block preview-card">
        <div class="section-head">
          <div>
            <p class="section-kicker">Preview</p>
            <h2>Struk Belanja</h2>
          </div>
        </div>
        <div class="receipt-preview">
          <div class="receipt-preview__paper">
            <div class="receipt-center">
              <strong class="receipt-store">DEWAKODING POS</strong>
              <span>${escapeHtml(receipt.printedAt)}</span>
              <span>Jl. Demo Thermal No. 12</span>
            </div>
            <div class="receipt-divider"></div>
            <div class="receipt-lines">
              ${receiptItems}
            </div>
            <div class="receipt-divider"></div>
            <div class="receipt-row">
              <span>Subtotal</span>
              <strong>${escapeHtml(formatMoney(receipt.subtotal))}</strong>
            </div>
            <div class="receipt-row receipt-row--total">
              <span>Total</span>
              <strong>${escapeHtml(formatMoney(receipt.total))}</strong>
            </div>
            <div class="receipt-footer">
              <strong>Terima kasih</strong>
              <span>dewakoding.com</span>
            </div>
          </div>
        </div>
      </section>

      <section class="card section-block compact-log-card">
        <div class="section-head">
          <div>
            <p class="section-kicker">Riwayat</p>
            <h2>Status Terakhir</h2>
          </div>
        </div>
        <ul class="log-list">${logItems}</ul>
      </section>
    </section>
  `;

  appRoot.innerHTML = `
    <main class="shell">
      <section class="app-shell">
        <aside class="sidebar">
          <div class="sidebar-brand">
            <p class="eyebrow">ESC/POS Bluetooth</p>
            <h1>Printer</h1>
          </div>
          <nav class="sidebar-menu">
            <button
              id="menuPrinterBtn"
              class="sidebar-link ${isPrinterMenu ? 'active' : ''}"
              type="button"
            >
              <span class="sidebar-link__title">Setting Printer</span>
              <span class="sidebar-link__meta">${escapeHtml(selectedPrinter?.name ?? 'Bluetooth & koneksi')}</span>
            </button>
            <button
              id="menuReceiptBtn"
              class="sidebar-link ${!isPrinterMenu ? 'active' : ''}"
              type="button"
            >
              <span class="sidebar-link__title">Print Struk Belanja</span>
              <span class="sidebar-link__meta">${escapeHtml(state.printText)}</span>
            </button>
          </nav>
        </aside>

        <section class="panel">
        <header class="hero">
          <div class="hero-top">
            <div>
              <p class="eyebrow">${isPrinterMenu ? 'Setting Printer' : 'Print Struk Belanja'}</p>
              <h1>${isPrinterMenu ? 'Bluetooth Thermal Printer' : 'Receipt Preview & Print'}</h1>
            </div>
            <span class="hero-chip ${state.connectedPrinter ? 'hero-chip--success' : ''}">
              ${escapeHtml(state.connectedPrinter ? 'Terhubung' : 'Belum terhubung')}
            </span>
          </div>
          <div class="hero-device">
            <span class="hero-device__label">Printer aktif</span>
            <strong>${escapeHtml(selectedPrinter?.name ?? 'Pilih printer')}</strong>
            <span>${escapeHtml(selectedPrinter?.address ?? state.discoveryText)}</span>
          </div>
        </header>
        ${isPrinterMenu ? printerView : receiptView}
        </section>
      </section>
    </main>
  `;

  bindEvents();
}

function bindEvents(): void {
  document.querySelector<HTMLButtonElement>('#menuPrinterBtn')?.addEventListener('click', () => {
    state.activeMenu = 'printer';
    render();
  });

  document.querySelector<HTMLButtonElement>('#menuReceiptBtn')?.addEventListener('click', () => {
    state.activeMenu = 'receipt';
    render();
  });

  document.querySelector<HTMLButtonElement>('#requestPermissionBtn')?.addEventListener('click', () => {
    void requestPermission();
  });

  document.querySelector<HTMLButtonElement>('#listPrinterBtn')?.addEventListener('click', () => {
    void listPrinters();
  });

  document.querySelector<HTMLButtonElement>('#connectPrinterBtn')?.addEventListener('click', () => {
    void connectPrinter();
  });

  document.querySelector<HTMLButtonElement>('#printReceiptBtn')?.addEventListener('click', () => {
    void printReceipt();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-printer-address]').forEach((element) => {
    element.addEventListener('click', () => {
      state.selectedPrinterAddress = element.dataset.printerAddress ?? null;
      pushLog('Printer dipilih.', 'success');
      render();
    });
  });
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'Terjadi error yang tidak diketahui.';
}

async function ensureAndroidEnvironment(): Promise<boolean> {
  if (isAndroid) {
    return true;
  }

  state.permissionText = 'Android saja';
  pushLog('Bluetooth hanya tersedia di Android native.', 'danger');
  render();
  return false;
}

async function refreshBluetoothState(): Promise<boolean> {
  if (!(await ensureAndroidEnvironment())) {
    return false;
  }

  const result = await BluetoothSupport.isBluetoothEnabled();
  state.bluetoothEnabled = result.enabled;

  if (!result.supported) {
    pushLog('Perangkat ini tidak mendukung Bluetooth.', 'danger');
    return false;
  }

  return result.enabled;
}

async function requestPermission(): Promise<void> {
  if (!(await ensureAndroidEnvironment())) {
    return;
  }

  setBusy('permission');

  try {
    const result = await BluetoothSupport.requestBluetoothPermissions();
    state.permissionGranted = result.granted;
    state.bluetoothEnabled = result.bluetoothEnabled;
    state.permissionText = result.granted ? 'Granted' : 'Denied';

    if (!result.supported) {
      throw new Error('Bluetooth tidak didukung di perangkat ini.');
    }

    if (!result.granted) {
      throw new Error('Permission Bluetooth belum diberikan.');
    }

    pushLog('Permission Bluetooth berhasil diberikan.', 'success');
  } catch (error) {
    state.permissionGranted = false;
    state.permissionText = 'Denied';
    pushLog(getErrorMessage(error), 'danger');
  } finally {
    setBusy(null);
  }
}

async function ensureBluetoothPermission(): Promise<boolean> {
  const result = await BluetoothSupport.requestBluetoothPermissions();
  state.permissionGranted = result.granted;
  state.bluetoothEnabled = result.bluetoothEnabled;
  state.permissionText = result.granted ? 'Granted' : 'Denied';

  if (!result.supported) {
    throw new Error('Bluetooth tidak didukung di perangkat ini.');
  }

  if (!result.granted) {
    throw new Error('Permission Bluetooth belum diberikan.');
  }

  return true;
}

async function scanNearbyPrinters(): Promise<PairedBluetoothDevice[]> {
  const discovered = new Map<string, PairedBluetoothDevice>();
  const discoverHandle = await CapacitorThermalPrinter.addListener('discoverDevices', ({ devices }) => {
    devices.forEach((device) => {
      discovered.set(device.address, normalizePrinter(device));
    });

    state.discoveryText = discovered.size
      ? `${discovered.size} printer ditemukan`
      : 'Mencari printer...';
    render();
  });

  let discoveryFinishHandle:
    | {
        remove: () => Promise<void>;
      }
    | undefined;

  try {
    const finishPromise = new Promise<void>(async (resolve, reject) => {
      const timeoutId = window.setTimeout(async () => {
        try {
          await CapacitorThermalPrinter.stopScan();
        } catch {
          // Ignore stop errors on timeout.
        }

        resolve();
      }, 8000);

      try {
        discoveryFinishHandle = await CapacitorThermalPrinter.addListener('discoveryFinish', () => {
          window.clearTimeout(timeoutId);
          resolve();
        });

        await CapacitorThermalPrinter.startScan();
      } catch (error) {
        window.clearTimeout(timeoutId);
        reject(error);
      }
    });

    await finishPromise;
  } finally {
    await Promise.allSettled([
      discoverHandle.remove(),
      discoveryFinishHandle?.remove() ?? Promise.resolve(),
    ]);
  }

  return Array.from(discovered.values());
}

async function listPrinters(): Promise<void> {
  if (!(await ensureAndroidEnvironment())) {
    return;
  }

  setBusy('list');
  state.discoveryText = 'Memuat printer...';
  render();

  try {
    await ensureBluetoothPermission();

    const bluetoothEnabled = await refreshBluetoothState();
    if (!bluetoothEnabled) {
      throw new Error('Bluetooth belum aktif.');
    }

    const result = await BluetoothSupport.getPairedPrinters();
    const pairedPrinters = result.devices.map(normalizePrinter);

    if (pairedPrinters.length > 0) {
      setPrinters(pairedPrinters);
      state.discoveryText = `${pairedPrinters.length} printer pairing ditemukan`;
      pushLog('Daftar printer berhasil dimuat.', 'success');
      return;
    }

    state.discoveryText = 'Mencari printer di sekitar...';
    render();

    const scannedPrinters = await scanNearbyPrinters();
    setPrinters(scannedPrinters);
    state.discoveryText = scannedPrinters.length
      ? `${scannedPrinters.length} printer ditemukan`
      : 'Printer tidak ditemukan';

    pushLog(
      scannedPrinters.length ? 'Printer nearby ditemukan.' : 'Belum ada printer yang tersedia.',
      scannedPrinters.length ? 'success' : 'danger',
    );
  } catch (error) {
    state.discoveryText = 'Gagal memuat printer';
    pushLog(getErrorMessage(error), 'danger');
  } finally {
    setBusy(null);
  }
}

async function connectPrinter(): Promise<void> {
  if (!(await ensureAndroidEnvironment())) {
    return;
  }

  setBusy('connect');

  try {
    if (!state.permissionGranted) {
      throw new Error('Permission belum diberikan.');
    }

    const selectedPrinter = getSelectedPrinter();
    if (!selectedPrinter) {
      throw new Error('Printer belum dipilih.');
    }

    const bluetoothEnabled = await refreshBluetoothState();
    if (!bluetoothEnabled) {
      throw new Error('Bluetooth belum aktif.');
    }

    if (state.connectedPrinter && state.connectedPrinter.address !== selectedPrinter.address) {
      await CapacitorThermalPrinter.disconnect().catch(() => undefined);
    }

    const device = await CapacitorThermalPrinter.connect({
      address: selectedPrinter.address,
    });

    if (!device) {
      throw new Error('Gagal connect ke printer.');
    }

    state.connectedPrinter = device;
    state.connectionText = `Terhubung ke ${device.name || device.address}`;
    pushLog('Printer terhubung.', 'success');
  } catch (error) {
    state.connectionText = 'Gagal connect';
    pushLog(getErrorMessage(error), 'danger');
  } finally {
    setBusy(null);
  }
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function lineItem(name: string, qty: number, price: number): string {
  const label = `${name} x${qty}`;
  const total = formatMoney(qty * price);

  return `${label.padEnd(20, ' ')}${total}\n`;
}

async function printReceipt(): Promise<void> {
  if (!(await ensureAndroidEnvironment())) {
    return;
  }

  setBusy('print');

  try {
    const selectedPrinter = getSelectedPrinter();
    const receipt = buildReceiptPreview();

    if (!state.permissionGranted) {
      throw new Error('Permission belum diberikan.');
    }

    if (!selectedPrinter) {
      throw new Error('Printer belum dipilih.');
    }

    if (!state.connectedPrinter || state.connectedPrinter.address !== selectedPrinter.address) {
      throw new Error('Printer belum terhubung.');
    }

    await CapacitorThermalPrinter.begin()
      .align('center')
      .bold()
      .text('DEWAKODING POS\n')
      .clearFormatting()
      .text(`${receipt.printedAt}\n`)
      .text('Jl. Demo Thermal No. 12\n')
      .text('------------------------------\n')
      .align('left')
      .text(lineItem('Americano', 1, 18000))
      .text(lineItem('Croissant', 2, 12000))
      .text(lineItem('Air Mineral', 1, 7000))
      .text('------------------------------\n')
      .bold()
      .text(`Subtotal            ${formatMoney(receipt.subtotal)}\n`)
      .text(`Total               ${formatMoney(receipt.total)}\n`)
      .clearFormatting()
      .align('center')
      .text('\nTerima kasih\n')
      .text('dewakoding.com\n')
      .qr('https://dewakoding.com')
      .feedCutPaper()
      .write();

    state.printText = 'Berhasil';
    pushLog('Struk berhasil dicetak.', 'success');
  } catch (error) {
    state.printText = 'Gagal';
    pushLog(getErrorMessage(error), 'danger');
  } finally {
    setBusy(null);
  }
}

async function installNativeListeners(): Promise<void> {
  if (!isAndroid) {
    render();
    return;
  }

  await CapacitorThermalPrinter.addListener('connected', (device) => {
    state.connectedPrinter = device;
    state.connectionText = `Terhubung ke ${device.name || device.address}`;
    pushLog('Printer terhubung.', 'success');
    render();
  });

  await CapacitorThermalPrinter.addListener('disconnected', () => {
    state.connectedPrinter = null;
    state.connectionText = 'Terputus';
    pushLog('Koneksi printer terputus.', 'danger');
    render();
  });

  try {
    await refreshBluetoothState();
  } catch {
    state.bluetoothEnabled = null;
  }

  render();
}

render();
void installNativeListeners();
