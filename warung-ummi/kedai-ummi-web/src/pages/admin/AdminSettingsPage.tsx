import { useState } from "react";
import {
  Check,
  Clock,
  RotateCcw,
  Save,
  Store,
} from "lucide-react";
import { useStore } from "../../data/store";
import { useToast } from "../../components/Toast";

export function AdminSettingsPage() {
  const { data, updateSettings, toggleStoreOpen, resetDemo } = useStore();
  const { toast } = useToast();
  const [draft, setDraft] = useState(data.settings);

  const update = (key: keyof typeof draft, value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    updateSettings(draft);
    toast("Pengaturan kedai disimpan");
  };

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <span className="eyebrow">Pengaturan</span>
          <h1>
            Profil <em>kedai.</em>
          </h1>
          <p>Informasi ini tampil di seluruh halaman toko.</p>
        </div>
        <button
          type="button"
          className={data.settings.isOpen ? "toggle open" : "toggle"}
          onClick={() => {
            toggleStoreOpen();
            toast(
              data.settings.isOpen
                ? "Kedai ditandai tutup"
                : "Kedai ditandai buka",
            );
          }}
        >
          <span className="toggle-knob" />
          <span>{data.settings.isOpen ? "Buka" : "Tutup"}</span>
        </button>
      </header>

      <div className="settings-grid">
        <form className="panel settings-form" onSubmit={save}>
          <div className="panel-head">
            <h2>Informasi kedai</h2>
            <span>Publik</span>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="settings-name">Nama kedai</label>
              <input
                id="settings-name"
                value={draft.name}
                onChange={(event) => update("name", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="settings-phone">Telepon</label>
              <input
                id="settings-phone"
                value={draft.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-tagline">Tagline</label>
            <input
              id="settings-tagline"
              value={draft.tagline}
              onChange={(event) => update("tagline", event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="settings-description">Deskripsi</label>
            <textarea
              id="settings-description"
              rows={3}
              value={draft.description}
              onChange={(event) => update("description", event.target.value)}
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="settings-address">Alamat</label>
              <input
                id="settings-address"
                value={draft.address}
                onChange={(event) => update("address", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="settings-hours">Jam operasional</label>
              <input
                id="settings-hours"
                value={draft.openHours}
                onChange={(event) => update("openHours", event.target.value)}
              />
            </div>
          </div>

          <div className="panel-divider" />
          <div className="panel-head compact-head">
            <h2>Pembayaran</h2>
            <span>Rekening & QRIS</span>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="settings-bank">Bank</label>
              <input
                id="settings-bank"
                value={draft.bankName}
                onChange={(event) => update("bankName", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="settings-account">Nomor rekening</label>
              <input
                id="settings-account"
                value={draft.bankNumber}
                onChange={(event) => update("bankNumber", event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-holder">Atas nama</label>
            <input
              id="settings-holder"
              value={draft.bankHolder}
              onChange={(event) => update("bankHolder", event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="settings-qris">Catatan QRIS</label>
            <textarea
              id="settings-qris"
              rows={2}
              value={draft.qrisNote}
              onChange={(event) => update("qrisNote", event.target.value)}
            />
          </div>

          <div className="settings-actions">
            <button type="submit" className="btn btn-dark">
              <Save size={15} /> Simpan pengaturan
            </button>
            <span className="settings-saved">
              <Check size={13} /> Disimpan di perangkat ini
            </span>
          </div>
        </form>

        <aside className="settings-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Pratinjau</h2>
            </div>
            <div className="settings-preview">
              <span className="settings-preview-icon">
                <Store size={20} />
              </span>
              <strong>{draft.name}</strong>
              <span>{draft.tagline}</span>
              <small>{draft.address}</small>
              <div className="settings-preview-meta">
                <span>
                  <Clock size={13} /> {draft.openHours}
                </span>
                <span className={data.settings.isOpen ? "open" : ""}>
                  <i /> {data.settings.isOpen ? "Buka" : "Tutup"}
                </span>
              </div>
            </div>
          </section>

          <section className="panel panel-soft">
            <div className="panel-head">
              <h2>Data demo</h2>
            </div>
            <p className="panel-copy small">
              Kembalikan seluruh menu, pesanan, dan pengaturan ke kondisi awal
              presentasi.
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm("Reset seluruh data demo?")) {
                  resetDemo();
                  toast("Data demo dikembalikan");
                }
              }}
            >
              <RotateCcw size={14} /> Reset data demo
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
