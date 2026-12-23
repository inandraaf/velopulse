# Hermes Discord Bot — Panduan Integrasi VeloPulse

Panduan ini menjelaskan cara mengintegrasikan bot Discord **Hermes** dengan VeloPulse untuk menerima perintah telemetri, fuel log, dan maintenance melalui Discord, serta memicu sinkronisasi data ke Chiflow.

---

## 1. Arsitektur Integrasi

```
Discord User ──► Hermes Bot ──► VeloPulse API ──► PostgreSQL
                                              │
                                              ▼
                                        Chiflow API (opsional)
```

Hermes berfungsi sebagai antarmuka chat untuk VeloPulse. Semua perintah dari Discord diteruskan ke API VeloPulse, dan hasilnya dikembalikan ke pengguna melalui pesan Discord.

---

## 2. Prasyarat

- Discord Bot Token (dari [Discord Developer Portal](https://discord.com/developers/applications))
- VeloPulse berjalan (via `npm run dev` atau Docker)
- Chiflow API credentials (opsional, untuk sinkronisasi transaksi)
- Node.js 20+ (untuk menjalankan Hermes bot secara mandiri)

---

## 3. Setup Discord Bot

1. Buka [Discord Developer Portal](https://discord.com/developers/applications)
2. Buat aplikasi baru, beri nama "Hermes"
3. Masuk ke menu **Bot** → **Add Bot**
4. Aktifkan **Privileged Gateway Intents**:
   - Message Content Intent
   - Server Members Intent
5. Copy **Bot Token**
6. Undang bot ke server menggunakan OAuth2 URL dengan scope `bot` dan permission `Send Messages`, `Read Message History`, `Use Slash Commands`

---

## 4. Konfigurasi Environment

Buat file `.env` untuk Hermes bot:

```env
# Discord
DISCORD_TOKEN=MTExMTExMTExMTExMTExMTEx.GXXXX.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
DISCORD_CLIENT_ID=111111111111111111
DISCORD_GUILD_ID=111111111111111111

# VeloPulse API
VELOPULSE_API_BASE_URL=http://localhost:3000
VELOPULSE_BOT_API_KEY=your-bot-api-key
VELOPULSE_CRON_SECRET=your-cron-secret

# Chiflow (opsional)
CHIFLOW_API_BASE_URL=https://api.chiflow.example.com
CHIFLOW_API_KEY=your-chiflow-api-key
```

> **Auth:** seluruh endpoint `/api/v1/telemetry/*` dan `/api/v1/bot/*` memerlukan header `Authorization: Bearer <BOT_API_KEY>` (nilai `BOT_API_KEY` di server VeloPulse). Endpoint `/api/v1/cron/check` memakai header `x-cron-secret: <CRON_SECRET>`.

---

## 5. Perintah Discord (Slash Commands)

Hermes mendukung perintah berikut:

| Perintah | Deskripsi | Contoh |
|----------|-----------|--------|
| `/telemetry` | Catat snapshot telemetri (alur draft HITL) | `/telemetry vehicle:"Vario 160" odometer:22400 trip:125.5 avg:42.5 fuel_bars:7` |
| `/fuel` | Catat pengisian BBM (alur draft HITL) | `/fuel vehicle:"Vario 160" liters:5.0 price:15000` |
| `/maintenance` | Catat servis komponen (alur draft HITL) | `/maintenance vehicle:"Vario 160" workshop:"Bengkel Jaya" cost:150000` |
| `/status` | Lihat ringkasan kendaraan | `/status vehicle_id:<uuid>` |
| `/sync` | Proses antrean sinkronisasi Chiflow | `/sync` |

> **Catatan:** `/telemetry`, `/fuel`, dan `/maintenance` memakai alur **draft HITL** (`POST /api/v1/bot/draft` → `POST /api/v1/bot/draft/[id]/confirm`) agar user bisa mengoreksi hasil ekstraksi sebelum commit. Payload `parsed_payload` memakai **snake_case** (`vehicle`, `odometer_km`, `trip_km`, `avg_km_per_l`, `fuel_bars`, `amount_idr`).
>
> Sebelum konfirmasi, Hermes **disarankan** memanggil `GET /api/v1/bot/draft/[id]` untuk memastikan draft masih berstatus `pending` dan belum expired (TTL 24 jam).
>
> `POST /api/v1/telemetry/ingest` tetap tersedia untuk ingest langsung dari perangkat, tetapi memakai **camelCase** (`vehicleId`, `tripCycleId`, `odometerKm`, `tripKm`, `avgKmPerL`, `fuelBars`, `idempotencyKey`) dan memerlukan `tripCycleId` yang valid.
>
> `confirm` mencocokkan kendaraan dengan prioritas: `parsed_payload.vehicle_id` (**UUID**) → `parsed_payload.vehicle` (**nama**) → kendaraan pertama. Disarankan mengirim `vehicle_id` untuk menghindari ambiguitas nama.

---

## 6. Contoh Implementasi Hermes Bot (Node.js + discord.js)

```typescript
// hermes-bot/src/index.ts
import { Client, GatewayIntentBits, SlashCommandBuilder, Routes, REST } from "discord.js";

const TOKEN = process.env.DISCORD_TOKEN!;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID!;
const API_BASE = process.env.VELOPULSE_API_BASE_URL!;
const BOT_API_KEY = process.env.VELOPULSE_BOT_API_KEY!;
const CRON_SECRET = process.env.VELOPULSE_CRON_SECRET!;

/** Header standar untuk endpoint /api/v1/telemetry/* dan /api/v1/bot/*. */
const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${BOT_API_KEY}`,
};

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

const commands = [
  new SlashCommandBuilder()
    .setName("telemetry")
    .setDescription("Ingest data telemetri ke VeloPulse")
    .addStringOption((o) => o.setName("vehicle").setDescription("Nama kendaraan (harus sama dengan data VeloPulse)").setRequired(true))
    .addNumberOption((o) => o.setName("odometer").setDescription("Odometer (km)").setRequired(true))
    .addNumberOption((o) => o.setName("trip").setDescription("Trip (km)").setRequired(true))
    .addNumberOption((o) => o.setName("avg").setDescription("Avg km/L").setRequired(true))
    .addIntegerOption((o) => o.setName("fuel_bars").setDescription("Fuel bars (0-100)").setRequired(true)),
  new SlashCommandBuilder()
    .setName("fuel")
    .setDescription("Catat pengisian BBM")
    .addStringOption((o) => o.setName("vehicle").setDescription("Nama kendaraan (harus sama dengan data VeloPulse)").setRequired(true))
    .addNumberOption((o) => o.setName("liters").setDescription("Liter").setRequired(true))
    .addNumberOption((o) => o.setName("price").setDescription("Harga per liter (IDR)").setRequired(true)),
  new SlashCommandBuilder()
    .setName("maintenance")
    .setDescription("Catat servis komponen")
    .addStringOption((o) => o.setName("vehicle").setDescription("Nama kendaraan (harus sama dengan data VeloPulse)").setRequired(true))
    .addStringOption((o) => o.setName("workshop").setDescription("Nama bengkel").setRequired(true))
    .addNumberOption((o) => o.setName("cost").setDescription("Biaya servis (IDR)").setRequired(true))
    .addStringOption((o) => o.setName("service_type").setDescription("Jenis servis (mis. ganti oli)").setRequired(false)),
  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Lihat ringkasan kendaraan")
    .addStringOption((o) => o.setName("vehicle_id").setDescription("ID kendaraan (UUID)").setRequired(true)),
  new SlashCommandBuilder()
    .setName("sync")
    .setDescription("Proses antrean sinkronisasi Chiflow di VeloPulse"),
].map((cmd) => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  await interaction.deferReply();

  try {
    switch (interaction.commandName) {
      case "telemetry": {
        const vehicleName = interaction.options.getString("vehicle")!;
        const odometer = interaction.options.getNumber("odometer")!;
        const trip = interaction.options.getNumber("trip")!;
        const avg = interaction.options.getNumber("avg")!;
        const fuelBars = interaction.options.getInteger("fuel_bars")!;

        // Alur draft HITL (target velopulse_telemetry).
        // Payload draft memakai snake_case; endpoint ingest langsung memakai camelCase.
        const draftRes = await fetch(`${API_BASE}/api/v1/bot/draft`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            idempotency_key: `discord:${interaction.id}`,
            source: "discord",
            target: "velopulse_telemetry",
            parsed_payload: {
              vehicle: vehicleName,
              odometer_km: odometer,
              trip_km: trip,
              avg_km_per_l: avg,
              fuel_bars: fuelBars,
              occurred_at: new Date().toISOString(),
            },
          }),
        });
        const draft = await draftRes.json();
        if (!draftRes.ok) {
          await interaction.editReply(`❌ ${draft.error ?? "Gagal membuat draft"}`);
          break;
        }

        const confirmRes = await fetch(`${API_BASE}/api/v1/bot/draft/${draft.draft_id}/confirm`, {
          method: "POST",
          headers: authHeaders,
        });
        const confirmed = await confirmRes.json();
        if (!confirmRes.ok) {
          await interaction.editReply(`❌ ${confirmed.error ?? "Gagal konfirmasi draft"}`);
          break;
        }
        await interaction.editReply(
          `✅ Telemetri tersimpan (${confirmed.entity_id}). ODO: ${odometer} km, Trip: ${trip} km, AVG: ${avg} km/L`
        );
        break;
      }

      case "fuel": {
        const vehicleName = interaction.options.getString("vehicle")!;
        const liters = interaction.options.getNumber("liters")!;
        const price = interaction.options.getNumber("price")!;

        // Alur draft HITL: buat draft lalu konfirmasi.
        // Catatan: `confirm` mencocokkan kendaraan lewat `parsed_payload.vehicle`
        // (nama kendaraan), bukan UUID.
        const draftRes = await fetch(`${API_BASE}/api/v1/bot/draft`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            idempotency_key: `discord:${interaction.id}`,
            source: "discord",
            target: "velopulse_fuel_log",
            parsed_payload: {
              vehicle: vehicleName,
              liters,
              amount_idr: Math.round(liters * price),
              fuel_type: "Pertalite",
              occurred_at: new Date().toISOString(),
            },
          }),
        });
        const draft = await draftRes.json();
        if (!draftRes.ok) {
          await interaction.editReply(`❌ ${draft.error ?? "Gagal membuat draft"}`);
          break;
        }

        const confirmRes = await fetch(`${API_BASE}/api/v1/bot/draft/${draft.draft_id}/confirm`, {
          method: "POST",
          headers: authHeaders,
        });
        const confirmed = await confirmRes.json();
        if (!confirmRes.ok) {
          await interaction.editReply(`❌ ${confirmed.error ?? "Gagal konfirmasi draft"}`);
          break;
        }
        await interaction.editReply(
          `✅ Fuel log tersimpan (${confirmed.entity_id}). Total: Rp ${Math.round(liters * price).toLocaleString("id-ID")} — ` +
          `Chiflow: ${confirmed.chiflow_sync?.status ?? "skipped"}`
        );
        break;
      }

      case "maintenance": {
        const vehicleName = interaction.options.getString("vehicle")!;
        const workshop = interaction.options.getString("workshop")!;
        const cost = interaction.options.getNumber("cost")!;
        const serviceType = interaction.options.getString("service_type") ?? "servis";

        const draftRes = await fetch(`${API_BASE}/api/v1/bot/draft`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            idempotency_key: `discord:${interaction.id}`,
            source: "discord",
            target: "velopulse_service_log",
            parsed_payload: {
              vehicle: vehicleName,
              workshop_name: workshop,
              service_type: serviceType,
              amount_idr: Math.round(cost),
              occurred_at: new Date().toISOString(),
            },
          }),
        });
        const draft = await draftRes.json();
        if (!draftRes.ok) {
          await interaction.editReply(`❌ ${draft.error ?? "Gagal membuat draft"}`);
          break;
        }

        const confirmRes = await fetch(`${API_BASE}/api/v1/bot/draft/${draft.draft_id}/confirm`, {
          method: "POST",
          headers: authHeaders,
        });
        const confirmed = await confirmRes.json();
        if (!confirmRes.ok) {
          await interaction.editReply(`❌ ${confirmed.error ?? "Gagal konfirmasi draft"}`);
          break;
        }
        await interaction.editReply(
          `✅ Servis tersimpan (${confirmed.entity_id}). Biaya: Rp ${Math.round(cost).toLocaleString("id-ID")} — ` +
          `Chiflow: ${confirmed.chiflow_sync?.status ?? "skipped"}`
        );
        break;
      }

      case "status": {
        const vehicleId = interaction.options.getString("vehicle_id")!;
        const res = await fetch(`${API_BASE}/api/v1/telemetry/summary?vehicleId=${vehicleId}`, {
          headers: authHeaders,
        });
        const body = await res.json();
        if (!res.ok) {
          await interaction.editReply(`❌ ${body.error ?? "Gagal mengambil status"}`);
          break;
        }
        const data = body.data;

        await interaction.editReply(
          `📊 **Status ${data.name} (${data.plateNumber})**\n` +
          `Odometer: ${data.currentOdometerKm} km\n` +
          `Trip: ${data.latestTripKm} km\n` +
          `Avg: ${data.latestAvgKmPerL ?? "—"} km/L\n` +
          `Sisa BBM: ${data.estimatedRemainingLiters} L\n` +
          `Estimasi Jarak: ${data.estimatedRemainingKm} km`
        );
        break;
      }

      case "sync": {
        // /api/v1/cron/check memproses antrean sinkronisasi Chiflow,
        // bukan mengembalikan daftar alert maintenance.
        const res = await fetch(`${API_BASE}/api/v1/cron/check`, {
          method: "POST",
          headers: { "x-cron-secret": CRON_SECRET },
        });
        const data = await res.json();
        if (!res.ok) {
          await interaction.editReply(`❌ ${data.error ?? "Gagal memproses sinkronisasi"}`);
          break;
        }
        await interaction.editReply(
          `🔄 Sinkronisasi Chiflow: ${data.succeeded}/${data.processed} berhasil, ${data.failed} gagal.`
        );
        break;
      }
    }
  } catch (error) {
    await interaction.editReply(`❌ Error: ${error instanceof Error ? error.message : String(error)}`);
  }
});

client.login(TOKEN);
console.log("Hermes bot started...");
```

---

## 7. Menjalankan Hermes Bot

### Secara Manual (Development)

```bash
cd hermes-bot
npm install discord.js
$env:DISCORD_TOKEN="your-token"
$env:DISCORD_CLIENT_ID="your-client-id"
$env:VELOPULSE_API_BASE_URL="http://localhost:3000"
$env:VELOPULSE_BOT_API_KEY="your-bot-api-key"
$env:VELOPULSE_CRON_SECRET="your-cron-secret"
npx tsx src/index.ts
```

### Dengan Docker

Buat `Dockerfile` untuk Hermes:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV NODE_ENV=production
CMD ["node", "dist/index.js"]
```

Tambahkan ke `docker-compose.yml`:

```yaml
  hermes:
    build:
      context: ./hermes-bot
      dockerfile: Dockerfile
    container_name: velopulse-hermes
    depends_on:
      - app
    environment:
      DISCORD_TOKEN: "${DISCORD_TOKEN}"
      DISCORD_CLIENT_ID: "${DISCORD_CLIENT_ID}"
      VELOPULSE_API_BASE_URL: "http://app:3000"
      VELOPULSE_BOT_API_KEY: "${BOT_API_KEY}"
      VELOPULSE_CRON_SECRET: "${CRON_SECRET}"
    restart: unless-stopped
```

---

## 8. Alur Sinkronisasi Chiflow via Discord

1. User mengirim perintah `/fuel` atau `/maintenance` via Discord
2. Hermes membuat draft di VeloPulse: `POST /api/v1/bot/draft` (`target: velopulse_fuel_log` / `velopulse_service_log`, `idempotency_key = discord:<interaction_id>`)
3. User memverifikasi `summary_preview`, lalu Hermes memanggil `POST /api/v1/bot/draft/[id]/confirm`
4. `confirm` menulis baris ke `fuel_logs` / `maintenance_logs` dengan `chiflow_sync_status = 'pending'`
5. Bila `amount_idr > 0` dan `CHIFLOW_API_BASE_URL` + `CHIFLOW_API_KEY` tersedia, VeloPulse langsung mengirim ke Chiflow via `POST /api/v1/bot/ingest` dengan `idempotency_key = velopulse:<target>:<draft_id>`. Pengiriman ke Chiflow menggunakan **retry otomatis (maksimal 3 kali, backoff eksponensial)** agar tidak gagal total saat jaringan atau Chiflow sementara down.
6. Jika berhasil: status diupdate menjadi `synced`; jika gagal setelah semua retry: `failed`
7. Baris `pending`/`failed` dapat dicoba ulang lewat `POST /api/v1/cron/check` (header `x-cron-secret`) atau tombol "Sinkron Chiflow" di UI

---

## 9. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Bot tidak merespons | Periksa `DISCORD_TOKEN` dan intents (Message Content) |
| Slash command tidak muncul | Pastikan bot diundang dengan scope `applications.commands` |
| API error 404 | Pastikan VeloPulse berjalan di `VELOPULSE_API_BASE_URL` |
| API error 401 | Header `Authorization: Bearer <BOT_API_KEY>` hilang/salah, atau `BOT_API_KEY` belum diset di server VeloPulse (server membalas 500) |
| API error 403 pada `/api/v1/cron/check` | Header `x-cron-secret` tidak cocok dengan `CRON_SECRET` di server |
| Chiflow sync gagal | Periksa `CHIFLOW_API_BASE_URL` dan `CHIFLOW_API_KEY` |
| Chiflow sync gagal setelah retry | Jaringan atau Chiflow down terlalu lama; coba ulang lewat `POST /api/v1/cron/check` |
| Idempotency error | Gunakan `idempotency_key` unik per pesan Discord |
| Draft expired | Draft memiliki TTL 24 jam; buat draft baru jika sudah expired |

---

## 10. Referensi

- [discord.js Guide](https://discordjs.guide/)
- [Discord Developer Portal](https://discord.com/developers/applications)
- VeloPulse API: `docs/06-api-specification.md`
- Chiflow Integration: `docs/05-chiflow-integration.md`
