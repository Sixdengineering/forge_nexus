---
name: forge-digital-twin-simulation
description: Implement deterministic synthetic HSM process, typed telemetry, asset states, material tracking, demo alerts and playback; use for process modeling, charts, fault scenarios and time-series data.
---

# Synthetic industrial process model
## Boundaries
This is a representative hot strip mill demonstrator, not connected to a real facility, validated process model or control system. Treat every numeric reading and alert threshold as synthetic. Show SIMULATED DATA prominently in all data modes; unknown values are unknown, never fabricated as measurements. Never generate actual control commands or unsafe operational procedures.
## Design
- Define stable asset IDs and zone IDs, e.g. HSM-FUR-01, HSM-DSC-01, HSM-RGH-01, HSM-FS-01...n, HSM-COL-01, HSM-COIL-01. Representative equipment counts must be explicit. Do not infer actual plant layout.
- Model material route receiving -> reheat -> descale -> rough -> finish -> runout/cooling -> downcoil -> transfer/storage. Use finite-state machines with explicit transitions, simple scenario timings and units; process time is simulated and may be accelerated. Represent ID and origin of each synthetic slab/strip/coil. Preserve stop/reset behavior.
- Use one seeded deterministic TypeScript simulator; update telemetry about 1 Hz and interpolate visuals via animation loop. UI, 3D and charts consume same state. Separate simulation time, display time and event timestamps. Pause freezes simulation time; reset restores seed/initial state.
- Types: Asset {id, zoneId, label, modelRef, state}; Sample {assetId, metric, value, unit, timestamp, quality:'simulated'}; Event {id, time, severity, sourceAssetId, message, acknowledged}; Session {seed, scenario, events, snapshots, schemaVersion}. Separate truth from derived metrics and document simple formulas. Do not present toy quantities as plant-grade calculations.
- Demo warnings use configurable invented thresholds and visible source labels, hysteresis/debounce if appropriate. Acknowledge changes alert status, not the underlying condition. Fault injection affects simulator only; no claims of diagnosis or prediction. Use replay from saved snapshots or reproducible events; do not recompute history using unseeded randomness.
- Data-adapter interface is initially local only. Future authorized read-only gateway may supply actual data, with quality flags and source/time validation. No OPC UA/MQTT live network, physical control, or cloud work before separate scope and security approval.
## Tests
Same seed/same events gives same result; route cannot skip stage; pause/stop/reset; unknown metric displayed N/A; warning acknowledge not clearance; recovery/reset; replay matches recorded state; chart uses correct units; UI and model agree. Confirm simulated banner.
## Example
Inject illustrative bearing warning in HSM-FS-01; trend and highlight share event; acknowledge then clear scenario. Never imply an actual bearing is faulty.
