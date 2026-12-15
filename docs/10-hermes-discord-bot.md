# Hermes Discord Bot — Panduan Integrasi VeloPulse

Panduan ini menjelaskan cara mengintegrasikan bot Discord **Hermes** dengan VeloPulse untuk menerima perintah telemetri, fuel log, dan maintenance melalui Discord, serta mengirim notifikasi alert ke channel Discord.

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
VELOPULSE_CRON_SECRET=your-cron-secret

# Chiflow (opsional)
CHIFLOW_API_BASE_URL=https://api.chiflow.example.com
CHIFLOW_API_KEY=your-chiflow-api-key
```

---

## 5. Perintah Discord (Slash Commands)

Hermes mendukung perintah berikut:

| Perintah | Deskripsi | Contoh |
|----------|-----------|--------|
| `/telemetry` | Ingest data telemetri ke VeloPulse | `/telemetry vehicle_id:... odometer:125.5 trip:125.5 avg:42.5 fuel_bars:7` |
| `/fuel` | Catat pengisian BBM | `/fuel vehicle_id:... liters:5.0 price:15000` |
| `/maintenance` | Catat servis komponen | `/maintenance vehicle_id:... workshop:"Bengkel Jaya" cost:150000` |
| `/status` | Lihat ringkasan kendaraan | `/status vehicle_id:...` |
| `/alerts` | Cek alert maintenance | `/alerts` |
| `/sync` | Sinkronkan ke Chiflow | `/sync` |

---

## 6. Contoh Implementasi Hermes Bot (Node.js + discord.js)

```typescript
// hermes-bot/src/index.ts
import { Client, GatewayIntentBits, SlashCommandBuilder, Routes, REST } from "discord.js";
import { execSync } from "child_process";

const TOKEN = process.env.DISCORD_TOKEN!;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID!;
const API_BASE = process.env.VELOPULSE_API_BASE_URL!;

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

const commands = [
  new SlashCommandBuilder()
    .setName("telemetry")
    .setDescription("Ingest data telemetri ke VeloPulse")
    .addStringOption((o) => o.setName("vehicle_id").setDescription("ID kendaraan").setRequired(true))
    .addNumberOption((o) => o.setName("odometer").setDescription("Odometer (km)").setRequired(true))
    .addNumberOption((o) => o.setName("trip").setDescription("Trip (km)").setRequired(true))
    .addNumberOption((o) => o.setName("avg").setDescription("Avg km/L").setRequired(true))
    .addIntegerOption((o) => o.setName("fuel_bars").setDescription("Fuel bars (0-10)").setRequired(true)),
  new SlashCommandBuilder()
    .setName("fuel")
    .setDescription("Catat pengisian BBM")
    .addStringOption((o) => o.setName("vehicle_id").setDescription("ID kendaraan").setRequired(true))
    .addNumberOption((o) => o.setName("liters").setDescription("Liter").setRequired(true))
    .addNumberOption((o) => o.setName("price").setDescription("Harga per liter (IDR)").setRequired(true)),
  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Lihat ringkasan kendaraan")
    .addStringOption((o) => o.setName("vehicle_id").setDescription("ID kendaraan").setRequired(true)),
  new SlashCommandBuilder()
    .setName("alerts")
    .setDescription("Cek alert maintenance dari VeloPulse"),
].map((cmd) => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  await interaction.deferReply();

  try {
    switch (interaction.commandName) {
      case "telemetry": {
        const vehicleId = interaction.options.getString("vehicle_id")!;
        const odometer = interaction.options.getNumber("odometer")!;
        const trip = interaction.options.getNumber("trip")!;
        const avg = interaction.options.getNumber("avg")!;
        const fuelBars = interaction.options.getInteger("fuel_bars")!;

        const res = await fetch(`${API_BASE}/api/v1/telemetry/ingest`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vehicle_id: vehicleId,
            odometer_km: odometer,
            trip_km: trip,
            avg_km_per_l: avg,
            fuel_bars: fuelBars,
            source: "discord",
            idempotency_key: `discord:${interaction.id}`,
          }),
        });

        const data = await res.json();
        await interaction.editReply(`✅ Telemetri tersimpan. Trip: ${data.latestTripKm} km, Sisa: ${data.estimatedRemainingLiters} L`);
        break;
      }

      case "fuel": {
        const vehicleId = interaction.options.getString("vehicle_id")!;
        const liters = interaction.options.getNumber("liters")!;
        const price = interaction.options.getNumber("price")!;

        const res = await fetch(`${API_BASE}/api/v1/telemetry/ingest`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vehicle_id: vehicleId,
            liters,
            price_per_liter_idr: price,
            source: "discord",
            idempotency_key: `discord:${interaction.id}`,
          }),
        });

        const data = await res.json();
        await interaction.editReply(`✅ Fuel log tersimpan. Total: ${data.totalCostIdr} IDR`);
        break;
      }

      case "status": {
        const vehicleId = interaction.options.getString("vehicle_id")!;
        const res = await fetch(`${API_BASE}/api/v1/telemetry/summary?vehicle_id=${vehicleId}`);
        const data = await res.json();

        await interaction.editReply(
          `📊 **Status ${data.vehicleName}**\n` +
          `Odometer: ${data.currentOdometerKm} km\n` +
          `Trip: ${data.latestTripKm} km\n` +
          `Avg: ${data.latestAvgKmPerL} km/L\n` +
          `Sisa BBM: ${data.estimatedRemainingLiters} L\n` +
          `Estimasi Jarak: ${data.estimatedRemainingKm} km`
        );
        break;
      }

      case "alerts": {
        const res = await fetch(`${API_BASE}/api/v1/cron/check`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${process.env.VELOPULSE_CRON_SECRET}` },
        });
        const data = await res.json();

        if (data.alerts.length === 0) {
          await interaction.editReply("✅ Tidak ada alert maintenance.");
        } else {
          const msg = data.alerts.map((a: any) => `⚠️ ${a.message}`).join("\n");
          await interaction.editReply(`🚨 **Alert Maintenance:**\n${msg}`);
        }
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
      VELOPULSE_CRON_SECRET: "${CRON_SECRET}"
    restart: unless-stopped
```

---

## 8. Alur Sinkronisasi Chiflow via Discord

1. User mengirim perintah `/fuel` atau `/maintenance` via Discord
2. Hermes menyimpan data ke VeloPulse API dengan `chiflow_sync_status = 'pending'`
3. VeloPulse mengirim payload ke Chiflow via `POST /api/v1/bot/ingest` dengan `idempotency_key = discord:<message_id>`
4. Jika berhasil: status diupdate menjadi `synced`
5. Jika gagal: status menjadi `failed`, dapat dicoba ulang melalui `/sync`

---

## 9. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Bot tidak merespons | Periksa `DISCORD_TOKEN` dan intents (Message Content) |
| Slash command tidak muncul | Pastikan bot diundang dengan scope `applications.commands` |
| API error 404 | Pastikan VeloPulse berjalan di `VELOPULSE_API_BASE_URL` |
| Chiflow sync gagal | Periksa `CHIFLOW_API_BASE_URL` dan `CHIFLOW_API_KEY` |
| Idempotency error | Gunakan `idempotency_key` unik per pesan Discord |

---

## 10. Referensi

- [discord.js Guide](https://discordjs.guide/)
- [Discord Developer Portal](https://discord.com/developers/applications)
- VeloPulse API: `docs/06-api-specification.md`
- Chiflow Integration: `docs/05-chiflow-integration.md`
