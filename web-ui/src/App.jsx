import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Home, Wind, Zap, AlertTriangle, Moon, Thermometer,
  DoorOpen, Activity, RotateCcw, CheckCircle, Radio
} from "lucide-react"

// ─── Scene ROM (mirrors scenes.v) ─────────────────────────────
const SCENES = [
  { n: "ALL OFF",  L: [0,0,0,0],       F: [0,0],     R: 0b0000 },
  { n: "Evening",  L: [40,30,20,0],    F: [0,0],     R: 0b0001 },
  { n: "Work",     L: [200,180,0,0],   F: [80,0],    R: 0b0011 },
  { n: "Night",    L: [10,0,0,10],     F: [0,0],     R: 0b0000 },
  { n: "Movie",    L: [20,10,0,0],     F: [40,0],    R: 0b0101 },
  { n: "Party",    L: [255,255,200,180],F:[150,120],  R: 0b1111 },
  { n: "Sleep",    L: [5,0,0,5],       F: [30,0],    R: 0b0000 },
  { n: "Away",     L: [0,0,0,0],       F: [0,0],     R: 0b0010 },
]

const FSM = { SCHEDULE: 0, AUTO: 1, MANUAL: 2, ALARM: 3 }
const FSM_LABELS = ["SCHEDULE", "SENSOR_AUTO", "MANUAL", "ALARM"]
const IDLE_LIMIT = 30

const pct = v => Math.round(v / 255 * 100)

// ─── Sub-components ───────────────────────────────────────────

function Bulb({ duty }) {
  const on = duty > 0
  const brightness = pct(duty)
  return (
    <motion.div
      animate={{
        background: on ? `rgba(245,197,24,${0.3 + brightness/100*0.7})` : "#1a1b2e",
        borderColor: on ? "#f5c518" : "#1e2038",
        boxShadow: on ? `0 0 ${brightness/5 + 4}px rgba(245,197,24,0.4)` : "none"
      }}
      transition={{ duration: 0.3 }}
      style={{
        width: 14, height: 14, borderRadius: "50%",
        border: "1px solid", flexShrink: 0
      }}
    />
  )
}

function PWMBar({ duty, color = "#f5c518" }) {
  const p = pct(duty)
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{
        flex: 1, height: 4, background: "#1a1b2e",
        borderRadius: 2, overflow: "hidden"
      }}>
        <motion.div
          animate={{ width: `${p}%` }}
          transition={{ duration: 0.4 }}
          style={{ height: "100%", background: color, borderRadius: 2 }}
        />
      </div>
      <span style={{
        fontSize: 10, color: "#5a5c7a", minWidth: 28,
        textAlign: "right", fontFamily: "'JetBrains Mono',monospace"
      }}>{p}%</span>
    </div>
  )
}

function FanIndicator({ duty }) {
  const on = duty > 0
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <motion.div
        animate={{ rotate: on ? 360 : 0 }}
        transition={{ duration: on ? 60/pct(duty) : 0, repeat: on ? Infinity : 0, ease: "linear" }}>
        <Wind size={13} color={on ? "#5b8fff" : "#3a3c5a"} />
      </motion.div>
      <span style={{
        fontSize: 10, color: on ? "#5b8fff" : "#3a3c5a",
        fontFamily: "'JetBrains Mono',monospace"
      }}>{pct(duty)}%</span>
    </div>
  )
}

function RelayDot({ on }) {
  return (
    <motion.div
      animate={{ background: on ? "#00c96e" : "#1a1b2e",
        borderColor: on ? "#00c96e" : "#1e2038" }}
      style={{
        width: 10, height: 10, borderRadius: "50%",
        border: "1px solid", flexShrink: 0
      }}
    />
  )
}

function RoomCard({ name, icon: Icon, lights, fans, relayBits, alarmActive }) {
  const anyOn = lights.some(v => v > 0)
  return (
    <motion.div
      animate={{
        borderColor: alarmActive ? "#ff3b5c" : anyOn ? "#2a2c4a" : "#1e2038",
        background: alarmActive ? "#1a0810" : "#0c0d18"
      }}
      style={{
        border: "1px solid", borderRadius: 14, padding: "14px 16px"
      }}>
      <div style={{
        display: "flex", alignItems: "center",
        justifyContent: "space-between", marginBottom: 10
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Icon size={15} color={alarmActive ? "#ff3b5c" : "#5a5c7a"} />
          <span style={{ fontSize: 13, fontWeight: 500,
            color: alarmActive ? "#ff3b5c" : "#dde0f0" }}>{name}</span>
        </div>
        <motion.span
          animate={{
            color: alarmActive ? "#ff3b5c" : anyOn ? "#00c96e" : "#3a3c5a"
          }}
          style={{ fontSize: 10, fontFamily: "'JetBrains Mono',monospace" }}>
          {alarmActive ? "ALARM" : anyOn ? "ON" : "OFF"}
        </motion.span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {lights.map((d, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Bulb duty={d} />
            <span style={{
              fontSize: 10, color: "#3a3c5a", minWidth: 44,
              fontFamily: "'JetBrains Mono',monospace"
            }}>L{i}</span>
            <PWMBar duty={d} color={alarmActive ? "#ff3b5c" : "#f5c518"} />
          </div>
        ))}
        <div style={{ display: "flex", gap: 12, marginTop: 2 }}>
          {fans.map((d, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{
                fontSize: 10, color: "#3a3c5a",
                fontFamily: "'JetBrains Mono',monospace"
              }}>F{i}</span>
              <FanIndicator duty={d} />
            </div>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
          {[0,1,2,3].map(i => (
            <RelayDot key={i} on={!!((relayBits >> i) & 1)} />
          ))}
          <span style={{
            fontSize: 10, color: "#3a3c5a", marginLeft: 4,
            fontFamily: "'JetBrains Mono',monospace"
          }}>Sockets R0–R3</span>
        </div>
      </div>
    </motion.div>
  )
}

function SensorBtn({ icon: Icon, label, active, type = "info", onClick }) {
  const colors = {
    info:   { bg: "#5b8fff18", border: "#5b8fff", text: "#5b8fff" },
    warn:   { bg: "#f5c51818", border: "#f5c518", text: "#f5c518" },
    danger: { bg: "#ff3b5c18", border: "#ff3b5c", text: "#ff3b5c" },
    ok:     { bg: "#00c96e18", border: "#00c96e", text: "#00c96e" },
  }
  const c = colors[type]
  return (
    <motion.button
      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 8,
        padding: "8px 10px", borderRadius: 8, cursor: "pointer",
        border: active ? `1px solid ${c.border}` : "1px solid #1e2038",
        background: active ? c.bg : "#11121e",
        color: active ? c.text : "#5a5c7a",
        fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
        transition: "all 0.2s"
      }}>
      <Icon size={13} />
      <span>{label}</span>
      <span style={{ marginLeft: "auto", fontWeight: 600 }}>{active ? "1" : "0"}</span>
    </motion.button>
  )
}

function SceneBtn({ name, active, onClick }) {
  return (
    <motion.button
      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
      onClick={onClick}
      style={{
        padding: "6px 4px", borderRadius: 7, cursor: "pointer",
        border: active ? "1px solid #5b8fff" : "1px solid #1e2038",
        background: active ? "#5b8fff18" : "#11121e",
        color: active ? "#5b8fff" : "#5a5c7a",
        fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
        fontWeight: active ? 500 : 400
      }}>
      {name}
    </motion.button>
  )
}

function FSMStateBox({ label, active, danger }) {
  return (
    <motion.div
      animate={{
        borderColor: danger ? "#ff3b5c" : active ? "#5b8fff" : "#1e2038",
        background: danger ? "#1a0810" : active ? "#5b8fff18" : "#11121e",
        color: danger ? "#ff3b5c" : active ? "#5b8fff" : "#3a3c5a"
      }}
      style={{
        padding: "5px 10px", borderRadius: 6, border: "1px solid",
        fontSize: 11, fontFamily: "'JetBrains Mono',monospace"
      }}>
      {label}
    </motion.div>
  )
}

function LogEntry({ entry }) {
  const c = {ok:"#00c96e", warn:"#f5c518", info:"#5b8fff", danger:"#ff3b5c"}
  return (
    <motion.div initial={{ opacity:0, x:-4 }} animate={{ opacity:1, x:0 }}
      style={{
        display:"flex", gap:8, padding:"4px 0",
        borderBottom:"1px solid #0f101a",
        fontSize:10, fontFamily:"'JetBrains Mono',monospace"
      }}>
      <span style={{ color:"#2a2c4a", minWidth:22 }}>{entry.n}</span>
      <span style={{ color: c[entry.type] || "#dde0f0" }}>{entry.msg}</span>
    </motion.div>
  )
}

// ─── Main App ──────────────────────────────────────────────────
export default function App() {
  const [sensors, setSensors]   = useState({ pir:false, dark:false, temp:false, door:false, oc:false })
  const [manualL, setManualL]   = useState([false,false,false,false])
  const [fsmState, setFsmState] = useState(FSM.SCHEDULE)
  const [scene,   setScene]     = useState(1)
  const [dutyL,   setDutyL]     = useState([40,30,20,0])
  const [dutyF,   setDutyF]     = useState([0,0])
  const [relays,  setRelays]    = useState(0b0001)
  const [idleCnt, setIdleCnt]   = useState(0)
  const [log,     setLog]       = useState([])
  const [logCnt,  setLogCnt]    = useState(0)

  const addLog = useCallback((msg, type="info") => {
    setLogCnt(n => {
      const next = n + 1
      setLog(l => [{ msg, type, n: next }, ...l].slice(0, 30))
      return next
    })
  }, [])

  const applyOutputs = useCallback((state, sc, ml, sens, idle) => {
    const s = SCENES[sc]
    switch (state) {
      case FSM.ALARM:
        setDutyL([255,255,0,0]); setDutyF([0,0]); setRelays(0b0000)
        break
      case FSM.MANUAL:
        setDutyL(ml.map(v => v ? 200 : 0))
        setDutyF([sens.temp ? 180 : 0, sens.temp ? 120 : 0])
        setRelays(0b0011)
        break
      case FSM.AUTO:
        setDutyL([sens.pir&&sens.dark?180:0, sens.pir&&sens.dark?150:0, 0, 0])
        setDutyF([sens.temp ? 200 : 0, 0])
        setRelays(sens.pir ? 0b0001 : 0b0000)
        break
      case FSM.SCHEDULE:
        setDutyL(idle >= IDLE_LIMIT ? [0,0,0,0] : [...s.L])
        setDutyF([...s.F])
        setRelays(s.R)
        break
    }
  }, [])

  const handleSensor = (key) => {
    setSensors(prev => {
      const next = { ...prev, [key]: !prev[key] }
      addLog(`${key} → ${next[key] ? "HIGH" : "LOW"}`,
        key === "oc" ? "danger" : key === "door" ? "warn" : "info")
      setFsmState(cur => {
        let ns = cur
        if (next.oc) ns = FSM.ALARM
        else if (cur === FSM.ALARM && !next.oc) ns = FSM.MANUAL
        else if (next.pir && next.dark && cur !== FSM.MANUAL) ns = FSM.AUTO
        else if (!next.pir && cur === FSM.AUTO) ns = FSM.SCHEDULE
        if (ns !== cur) addLog("FSM → " + FSM_LABELS[ns],
          ns === FSM.ALARM ? "danger" : ns === FSM.AUTO ? "ok" : "info")
        applyOutputs(ns, scene, manualL, next, idleCnt)
        return ns
      })
      return next
    })
  }

  const handleScene = (idx) => {
    setScene(idx)
    addLog("Scene: " + SCENES[idx].n, "info")
    setFsmState(cur => {
      const ns = cur !== FSM.ALARM && cur !== FSM.MANUAL ? FSM.SCHEDULE : cur
      applyOutputs(ns, idx, manualL, sensors, idleCnt)
      return ns
    })
  }

  const handleManual = (i) => {
    setManualL(prev => {
      const next = [...prev]; next[i] = !next[i]
      addLog(`Manual btn ${i} → ${next[i] ? "ON" : "OFF"}`, "warn")
      setIdleCnt(0)
      setFsmState(cur => {
        const ns = cur !== FSM.ALARM ? FSM.MANUAL : cur
        if (ns !== cur) addLog("FSM → MANUAL", "warn")
        applyOutputs(ns, scene, next, sensors, 0)
        return ns
      })
      return next
    })
  }

  const doReset = () => {
    setSensors({ pir:false, dark:false, temp:false, door:false, oc:false })
    setManualL([false,false,false,false])
    setFsmState(FSM.SCHEDULE)
    setScene(1); setIdleCnt(0); setLog([]); setLogCnt(0)
    const s = SCENES[1]
    setDutyL([...s.L]); setDutyF([...s.F]); setRelays(s.R)
    setTimeout(() => addLog("System reset — Evening scene", "ok"), 50)
  }

  // Idle timer
  useEffect(() => {
    const id = setInterval(() => {
      setIdleCnt(c => {
        if (sensors.pir || fsmState === FSM.MANUAL) return 0
        const next = c < IDLE_LIMIT ? c + 1 : c
        if (next >= IDLE_LIMIT && fsmState === FSM.MANUAL) {
          setFsmState(FSM.SCHEDULE)
          addLog("Idle timeout → SCHEDULE", "warn")
          applyOutputs(FSM.SCHEDULE, scene, manualL, sensors, next)
        }
        return next
      })
    }, 1000)
    return () => clearInterval(id)
  }, [sensors, fsmState, scene, manualL, applyOutputs, addLog])

  const alarm = fsmState === FSM.ALARM

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", padding:"24px 16px" }}>

      {/* Header */}
      <div style={{ maxWidth:960, margin:"0 auto 20px" }}>
        <div style={{
          display:"flex", alignItems:"center",
          justifyContent:"space-between", flexWrap:"wrap", gap:10
        }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <motion.div
              animate={{ background: alarm ? "#ff3b5c18" : "#5b8fff18",
                borderColor: alarm ? "#ff3b5c" : "#5b8fff40" }}
              style={{ width:38, height:38, borderRadius:10, border:"1px solid",
                display:"flex", alignItems:"center", justifyContent:"center" }}>
              <Home size={18} color={alarm ? "#ff3b5c" : "#5b8fff"} />
            </motion.div>
            <div>
              <h1 style={{ fontSize:18, fontWeight:600, color:"#dde0f0" }}>
                Smart Home FPGA Controller
              </h1>
              <p style={{
                fontSize:11, color:"#3a3c5a",
                fontFamily:"'JetBrains Mono',monospace"
              }}>
                6-module RTL · FSM · PWM · Verilog-2005 · 50MHz
              </p>
            </div>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            <motion.div
              animate={{
                background: alarm ? "#ff3b5c18" : fsmState === FSM.AUTO ? "#00c96e18" :
                  fsmState === FSM.MANUAL ? "#f5c51818" : "#5b8fff18",
                borderColor: alarm ? "#ff3b5c" : fsmState === FSM.AUTO ? "#00c96e" :
                  fsmState === FSM.MANUAL ? "#f5c518" : "#5b8fff",
                color: alarm ? "#ff3b5c" : fsmState === FSM.AUTO ? "#00c96e" :
                  fsmState === FSM.MANUAL ? "#f5c518" : "#5b8fff"
              }}
              style={{ padding:"5px 12px", borderRadius:7, border:"1px solid",
                fontSize:11, fontFamily:"'JetBrains Mono',monospace", fontWeight:500 }}>
              {alarm ? "⚠ ALARM" : FSM_LABELS[fsmState]}
            </motion.div>
            <motion.div
              style={{ padding:"5px 12px", borderRadius:7, border:"1px solid #1e2038",
                background:"#11121e", fontSize:11, color:"#5a5c7a",
                fontFamily:"'JetBrains Mono',monospace" }}>
              {SCENES[scene].n}
            </motion.div>
            <motion.button whileHover={{ scale:1.04 }} whileTap={{ scale:0.96 }}
              onClick={doReset}
              style={{ padding:"6px 12px", borderRadius:8, border:"1px solid #1e2038",
                background:"#0c0d18", color:"#5a5c7a", cursor:"pointer",
                display:"flex", alignItems:"center", gap:5, fontSize:12 }}>
              <RotateCcw size={13}/> Reset
            </motion.button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth:960, margin:"0 auto" }}>

        {/* Stats */}
        <div style={{
          display:"grid", gridTemplateColumns:"repeat(4,1fr)",
          gap:10, marginBottom:12
        }}>
          {[
            ["Active lights", dutyL.filter(v=>v>0).length, "#f5c518"],
            ["Fan 1 speed",   pct(dutyF[0])+"%",           "#5b8fff"],
            ["Relays on",     [0,1,2,3].filter(i=>(relays>>i)&1).length+" / 4", "#00c96e"],
            ["Idle timer",    idleCnt+"s",                  alarm?"#ff3b5c":"#5a5c7a"],
          ].map(([k,v,c]) => (
            <div key={k} style={{
              background:"#0c0d18", border:"1px solid #1e2038",
              borderRadius:10, padding:"10px 14px"
            }}>
              <div style={{ fontSize:10, color:"#3a3c5a", marginBottom:4,
                fontFamily:"'JetBrains Mono',monospace" }}>{k}</div>
              <motion.div animate={{ color:c }}
                style={{ fontSize:20, fontWeight:500,
                  fontFamily:"'JetBrains Mono',monospace" }}>
                {v}
              </motion.div>
            </div>
          ))}
        </div>

        {/* Rooms */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr",
          gap:10, marginBottom:12 }}>
          <RoomCard name="Living room" icon={Home}
            lights={[dutyL[0], dutyL[1]]}
            fans={[dutyF[0]]}
            relayBits={relays}
            alarmActive={alarm}/>
          <RoomCard name="Bedroom" icon={Home}
            lights={[dutyL[2], dutyL[3]]}
            fans={[dutyF[1]]}
            relayBits={relays >> 2}
            alarmActive={alarm}/>
        </div>

        {/* Bottom */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>

          {/* Left — sensors + scenes */}
          <div style={{ background:"#0c0d18", border:"1px solid #1e2038",
            borderRadius:14, padding:"16px" }}>
            <div style={{ fontSize:10, color:"#3a3c5a", letterSpacing:2,
              textTransform:"uppercase", fontFamily:"'JetBrains Mono',monospace",
              marginBottom:10, display:"flex", alignItems:"center", gap:6 }}>
              <Radio size={11}/> Sensor inputs
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:5,
              marginBottom:14 }}>
              <SensorBtn icon={Activity} label="PIR motion"
                active={sensors.pir} type="ok"
                onClick={() => handleSensor("pir")}/>
              <SensorBtn icon={Moon} label="LDR dark"
                active={sensors.dark} type="info"
                onClick={() => handleSensor("dark")}/>
              <SensorBtn icon={Thermometer} label="Temp high"
                active={sensors.temp} type="warn"
                onClick={() => handleSensor("temp")}/>
              <SensorBtn icon={DoorOpen} label="Door open"
                active={sensors.door} type="warn"
                onClick={() => handleSensor("door")}/>
              <SensorBtn icon={AlertTriangle} label="Overcurrent — ALARM"
                active={sensors.oc} type="danger"
                onClick={() => handleSensor("oc")}/>
            </div>

            <div style={{ fontSize:10, color:"#3a3c5a", letterSpacing:2,
              textTransform:"uppercase", fontFamily:"'JetBrains Mono',monospace",
              marginBottom:8, display:"flex", alignItems:"center", gap:6 }}>
              <Zap size={11}/> Scene presets
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)",
              gap:5, marginBottom:10 }}>
              {SCENES.map((s, i) => (
                <SceneBtn key={i} name={s.n} active={scene===i}
                  onClick={() => handleScene(i)}/>
              ))}
            </div>

            <div style={{ fontSize:10, color:"#3a3c5a", letterSpacing:2,
              textTransform:"uppercase", fontFamily:"'JetBrains Mono',monospace",
              marginBottom:8 }}>
              Manual buttons
            </div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {[0,1,2,3].map(i => (
                <motion.button key={i}
                  whileHover={{ scale:1.04 }} whileTap={{ scale:0.96 }}
                  onClick={() => handleManual(i)}
                  style={{
                    padding:"6px 12px", borderRadius:7, cursor:"pointer",
                    border: manualL[i] ? "1px solid #f5c518" : "1px solid #1e2038",
                    background: manualL[i] ? "#f5c51818" : "#11121e",
                    color: manualL[i] ? "#f5c518" : "#5a5c7a",
                    fontSize:11, fontFamily:"'JetBrains Mono',monospace"
                  }}>
                  Btn {i}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Right — FSM + log */}
          <div style={{ background:"#0c0d18", border:"1px solid #1e2038",
            borderRadius:14, padding:"16px" }}>
            <div style={{ fontSize:10, color:"#3a3c5a", letterSpacing:2,
              textTransform:"uppercase", fontFamily:"'JetBrains Mono',monospace",
              marginBottom:10, display:"flex", alignItems:"center", gap:6 }}>
              <CheckCircle size={11}/> FSM controller
            </div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:14 }}>
              {FSM_LABELS.map((l, i) => (
                <FSMStateBox key={i} label={l} active={fsmState===i}
                  danger={fsmState===i && i===FSM.ALARM}/>
              ))}
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr",
              gap:4, marginBottom:14 }}>
              {[
                ["PIR",       sensors.pir,  "#00c96e"],
                ["LDR dark",  sensors.dark, "#5b8fff"],
                ["Temp high", sensors.temp, "#f5c518"],
                ["Door",      sensors.door, "#f5c518"],
                ["Overcurr",  sensors.oc,   "#ff3b5c"],
                ["ALARM",     alarm,         "#ff3b5c"],
                ["dutyL0",    pct(dutyL[0])+"%", "#f5c518"],
                ["dutyF0",    pct(dutyF[0])+"%", "#5b8fff"],
              ].map(([k,v,c]) => (
                <div key={k} style={{
                  display:"flex", justifyContent:"space-between",
                  padding:"4px 0", borderBottom:"1px solid #0f101a",
                  fontSize:11
                }}>
                  <span style={{ color:"#3a3c5a",
                    fontFamily:"'JetBrains Mono',monospace" }}>{k}</span>
                  <motion.span animate={{ color: typeof v === "boolean"
                    ? (v ? c : "#3a3c5a") : c }}
                    style={{ fontFamily:"'JetBrains Mono',monospace" }}>
                    {typeof v === "boolean" ? (v ? "1" : "0") : v}
                  </motion.span>
                </div>
              ))}
            </div>

            <div style={{ fontSize:10, color:"#3a3c5a", letterSpacing:2,
              textTransform:"uppercase", fontFamily:"'JetBrains Mono',monospace",
              marginBottom:8 }}>
              Event log
            </div>
            <div style={{ maxHeight:160, overflowY:"auto" }}>
              <AnimatePresence>
                {log.map((e,i) => <LogEntry key={i} entry={e}/>)}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      <div style={{ textAlign:"center", marginTop:28, fontSize:10,
        color:"#1e2038", fontFamily:"'JetBrains Mono',monospace" }}>
        Smart Home FPGA Controller · Verilog RTL + React · 50MHz · 6 modules
      </div>
    </div>
  )
}