# Smart Home Automation Controller on FPGA

![Verilog](https://img.shields.io/badge/Verilog-RTL-blueviolet?style=flat-square)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react)
![Simulation](https://img.shields.io/badge/Simulation-Icarus%20Verilog-green?style=flat-square)
![FSM](https://img.shields.io/badge/FSM-4%20States-orange?style=flat-square)
![PWM](https://img.shields.io/badge/PWM-8--bit-yellow?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)
![Status](https://img.shields.io/badge/Status-Live-brightgreen?style=flat-square)

A fully verified, industry-oriented **Smart Home Automation Controller** implemented in **Verilog RTL** on FPGA — featuring PWM dimming, sensor fusion, priority FSM, scene presets, safety alarms, and a live **React web simulator** deployed on Render.

🏠 **[Live Demo →]**
⭐ **[GitHub →]https://github.com/Neha-Joshi05/Smart-Home-FPGA.git**

---

## What is this project?

A smart home controller is the digital brain behind automated lighting, fans, and safety systems. This FPGA implementation processes multiple sensor inputs simultaneously in hardware — with microsecond response times that software-based systems cannot match.

This project demonstrates:
- **Priority-based FSM** — deterministic control with clear state hierarchy
- **PWM generation** — smooth dimming and fan speed control
- **Sensor fusion** — combining PIR, LDR, temperature, and door inputs
- **Safety interlocks** — alarm state cuts all relays instantly
- **Clock-enable design** — synthesis-safe, single clock domain

---

## Features

- 4-state Moore FSM — SCHEDULE, SENSOR_AUTO, MANUAL, ALARM
- 4 lighting channels (L0–L3) with 8-bit PWM dimming
- 2 fan channels (F0–F1) with PWM speed control
- 4 relay sockets (R0–R3) for appliance switching
- 8 scene presets stored in ROM — Evening, Work, Night, Movie, Party, Sleep, Away, All Off
- PIR motion sensor — auto lights on motion + darkness
- LDR light sensor — darkness detection
- Temperature sensor — automatic fan activation
- Door sensor — alert in auto mode
- Overcurrent protection — emergency all-relay cutoff
- Idle timeout — energy saving after 30s inactivity
- Manual override — wall button control with priority
- 2FF input synchronizer + debounce on all async inputs
- Self-checking testbench — 6 test phases + safety assertions
- React web simulator — mirrors exact RTL logic live

---

## FSM State Diagram

```mermaid
flowchart TD
    SCH([SCHEDULE]) -->|manual_evt| MAN([MANUAL])
    SCH -->|pir and dark| AUTO([SENSOR_AUTO])
    MAN -->|overcurrent| ALM([ALARM])
    AUTO -->|overcurrent| ALM
    SCH -->|overcurrent| ALM
    MAN -->|idle timeout 30s| SCH
    AUTO -->|pir cleared| SCH
    ALM -->|overcurrent cleared| MAN
    MAN -->|pir and dark| AUTO

    style SCH fill:#003040,color:#00cfff
    style AUTO fill:#004d20,color:#00e676
    style MAN fill:#4d3800,color:#ffd600
    style ALM fill:#4d0010,color:#ff6b6b
```

---

## Priority Logic

| Priority | State | Trigger | Outputs |
|----------|-------|---------|---------|
| 1 (highest) | ALARM | overcurrent = 1 | All relays OFF, emergency lights ON |
| 2 | MANUAL | manual button press | User-controlled lights + fans |
| 3 | SENSOR_AUTO | PIR=1 AND dark=1 | Auto lights, temp-based fans |
| 4 (default) | SCHEDULE | scene timer | Scene preset outputs |

---

## Control Logic Table

| Condition | Output | State |
|-----------|--------|-------|
| PIR=1 AND LDR_dark=1 | L0=180, L1=150 ON | SENSOR_AUTO |
| temp_high=1 | F0=200 (78%) | SENSOR_AUTO / MANUAL |
| overcurrent=1 | relays=0000, L0=L1=255 | ALARM |
| door_open=1 | alarm_active=1 | SENSOR_AUTO |
| manual btn press | L=200 (78%) toggle | MANUAL |
| idle > 30s | all duties = 0 | back to SCHEDULE |
| scene=Evening | L0=40,L1=30,L2=20 | SCHEDULE |
| scene=Party | all L=255, F=150 | SCHEDULE |

---

## Architecture

```
Inputs                     Processing                  Outputs
──────                     ──────────                  ───────
PIR ─────┐                ┌─────────────┐              L0_PWM
LDR ─────┤──► Debounce ──►│             │──► PWM ────► L1_PWM
TEMP ────┤    (2FF sync)  │  ctrl_fsm   │   (8-bit)   L2_PWM
DOOR ────┤                │  (Moore FSM)│              L3_PWM
OC ──────┤                │             │              F0_PWM
BTN0–3 ──┘                │  4 states:  │──► PWM ────► F1_PWM
                          │  SCHEDULE   │              R0–R3
clk_50m ──► clk_en ──────►│  AUTO       │──────────►  ALARM_LED
           (1kHz+10Hz)    │  MANUAL     │              STATE_LED
                          │  ALARM      │
scenes.v ─────────────────►│             │
(8 presets)               └─────────────┘
```

---

## Project Structure

```
Smart-Home-FPGA/
├── rtl/
│   ├── clk_en.v         # Clock enable — 1kHz + 10Hz ticks
│   ├── debounce.v        # 2FF synchronizer + debounce
│   ├── pwm8.v            # 8-bit PWM generator
│   ├── scenes.v          # 8-scene ROM (Evening/Work/Night...)
│   ├── ctrl_fsm.v        # Priority Moore FSM (4 states)
│   └── top.v             # Top-level integration
├── tb/
│   └── home_tb.v         # Self-checking testbench (6 phases)
├── simulation/
│   └── home.vcd          # GTKWave waveform output
├── waveforms/
│   └── home_sim.png      # Simulation screenshots
├── constraints/
│   └── nexys_a7.xdc      # FPGA pin constraints (Nexys A7)
├── web-ui/               # React 18 + Vite interactive simulator
│   ├── src/
│   │   ├── App.jsx       # Full smart home dashboard
│   │   └── index.css     # Dark theme styles
│   └── package.json
└── README.md
```

---

## Simulation

### Prerequisites
- [Icarus Verilog v12](https://bleyer.org/icarus/) — includes GTKWave

### Run

```bash
# Compile all RTL + testbench
iverilog -g2005-sv -I rtl -o simulation/home_sim.out \
  rtl/clk_en.v rtl/debounce.v rtl/pwm8.v \
  rtl/scenes.v rtl/ctrl_fsm.v rtl/top.v \
  tb/home_tb.v

# Run simulation
vvp simulation/home_sim.out

# View waveforms
gtkwave simulation/home.vcd
```

### Expected Output

```
=== Smart Home FPGA Testbench ===
>> Reset released
T=... STATE → SCHEDULE
>> Manual: toggle lights
T=... STATE → MANUAL
>> Sensor: motion + dark room
T=... STATE → SENSOR_AUTO
>> Temperature HIGH — fan should activate
>> Door open in auto mode
>> ALARM: overcurrent detected
✅ PASS: All relays cut during alarm
>> Alarm cleared
=== Simulation Complete ✅ ===
```

---

## Web Simulator

```bash
cd web-ui
npm install
npm run dev
# Open http://localhost:5173
```

**Interactive features:**
- Click sensors to toggle PIR, LDR, temperature, door, overcurrent
- Load any of 8 scene presets — PWM bars update live
- Manual buttons toggle individual lights
- FSM state highlights in real time
- Idle timer counts down — auto energy saving
- Event log tracks every state transition

---

## Tech Stack

```
| Layer | Technology |
|-------|-----------|
| RTL Design | Verilog-2005 |
| Simulation | Icarus Verilog v12 |
| Waveform | GTKWave |
| Web UI | React 18 + Vite |
| Animation | Framer Motion |
| Icons | Lucide React |
| Deployment | Render (Static Site) |
```

---

## FPGA Implementation (Nexys A7)
```

| Signal | FPGA Pin | Type |
|--------|----------|------|
| clk_50m | W5 | Input |
| rst_btn | U18 | Input |
| pir_raw | V17 | Input (switch) |
| ldr_dark_raw | V16 | Input (switch) |
| L0_PWM | U16 | Output (LED) |
| ALARM_LED | E19 | Output (LED) |
```

---

## Author

**Neha Joshi** — Computer Engineering, AI & Data Science
NVIDIA DLI Certified · IIT Delhi Certified
[GitHub]:https://github.com/Neha-Joshi05/Smart-Home-FPGA.git 
[LinkedIn]:https://www.linkedin.com/in/neha-joshi-0851a2322?utm_source=share_via&utm_content=profile&utm_medium=member_android

---

*Smart Home FPGA Controller · Verilog RTL verified · React simulator live · Built end-to-end*