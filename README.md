# DukaanSim (StoreSim)

A clean, plain-English shop management and "What-If" decision simulator for Indian small shopkeepers (physical-goods shops).

## Features

- **5 Pre-Loaded Starter Shops:** Kirana & General Store (*Sharma Kirana*), Sweet Shop & Cafe (*Mithaiwala Sweet Shop*), Apparel & Footwear (*Vastra Garments*), Hardware & Sanitary (*Gupta Hardware*), and Pharmacy & Medical (*Arogya Pharmacy*), plus a 3-step **+ Add My Shop** setup.
- **Manage Dashboard:** Daily till cash, spoilage/waste cost, shop bills, take-home profit, 30-second daily close logger, and progressive shop learning.
- **Product Audit:** Automatically classifies items against shop medians into *Top Earners*, *Busy Traps*, *Hidden Gems*, and *Dead Weight*.
- **Stock & Expiry:** Tracks batch expiry windows (`<= 7 days`), slow cash-locked inventory (`> 60 days`), and one-click clearance testing.
- **What-If Simulator:** 6 decision modes (*Change Price*, *Clearance Sale*, *Cost Went Up*, *Add New Item*, *Make Combo*, *Replace Item*) with net walk-in basket impact, loose-vs-branded price ceilings, MRP locks, capacity walls, multi-item combos, and browser history navigation sync.

## Local Development

```bash
npm install
npm run dev
```

## Checks

```bash
npm run lint
npm test
npm run build
```
