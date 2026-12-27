# Balkan Bäckerei & Grill Liana

Faqja, dyqani online dhe sistemi i kuzhinës për furrën Liana, Berliner Str. 46, Euskirchen.

## Si funksionon

1. **Klienti** zgjedh produktet, marrje ose dërgesë, dhe orën. Paguan në dyqan ose te dera.
2. **Kuzhina** (`/team`) e merr porosinë menjëherë me zë: *Të reja → Në përgatitje → Gati → (Në rrugë) → Përfunduar*.
3. **Klienti** e sheh gjendjen live në faqen e porosisë së vet.

| Faqja | Për kë |
|---|---|
| `/` , `/kasse`, `/bestellung/…` | Klientët (gjermanisht) |
| `/team` me `KITCHEN_PASSWORD` | Kuzhina: porositë, printimi, "ka mbaruar", ndalja e porosive |
| `/team` me `ADMIN_PASSWORD` | Pronari: edhe produktet, çmimet, fotot, orari, zonat e dërgesës |

## Nisja

```bash
npm install
cp .env.example .env    # vendos dy fjalëkalime të ndryshme
npm start               # http://localhost:3000
npm test
```

Në internet: një server me Docker, HTTPS dhe **disk të përhershëm** te `/data` (aty janë porositë dhe fotot; bëj kopje rezervë).
Vendos `KITCHEN_PASSWORD`, `ADMIN_PASSWORD` dhe `TRUST_PROXY=1` nëse ka një proxy përpara. Nis vetëm një kopje të serverit.

```bash
docker build -t liana .
docker run -p 3000:3000 -v liana-data:/data --env-file .env -e NODE_ENV=production liana
```

## Para hapjes për klientët

Te `/team` → *Cilësimet* dhe *Produktet*:

- [ ] Produktet, çmimet dhe **alergjenët** e vërtetë (tani janë shembuj)
- [ ] Orari (gjetur në një burim të vetëm në internet) dhe ditët e pushimit
- [ ] Kodet postare, tarifat dhe porosia minimale për dërgesë
- [ ] Pronari, e-maili dhe USt-IdNr. për Impressum
- [ ] Emri i hosting-ut te `public/datenschutz.html`; Impressum dhe Datenschutz t'i kontrollojë një jurist
- [ ] Hiqe shiritin "Vorschau"

Sistemi nuk është arkë fiskale: çdo shitje regjistrohet edhe në arkën e dyqanit.
