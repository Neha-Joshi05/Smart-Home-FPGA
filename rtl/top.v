// ============================================
// top.v — Smart Home FPGA Top Module
// ============================================
module top (
    input  wire clk_50m, rst_btn,
    input  wire pir_raw, ldr_dark_raw,
    input  wire overcur_raw, door_raw,
    input  wire temp_high_raw,
    input  wire btn0_raw, btn1_raw,
    input  wire btn2_raw, btn3_raw,
    output wire L0_PWM, L1_PWM, L2_PWM, L3_PWM,
    output wire F0_PWM, F1_PWM,
    output wire R0, R1, R2, R3,
    output wire ALARM_LED,
    output wire [1:0] STATE_LED
);
    wire rst_n = ~rst_btn;

    // Ticks
    wire tick_1k, tick_10;
    clk_en #(.CLK_HZ(50_000_000), .TICK_HZ(1000)) u_1k (
        .clk(clk_50m), .rst_n(rst_n), .tick(tick_1k));
    clk_en #(.CLK_HZ(50_000_000), .TICK_HZ(10)) u_10 (
        .clk(clk_50m), .rst_n(rst_n), .tick(tick_10));

    // Debounced inputs
    wire pir, dark, overcur, door, temp_high;
    wire b0p, b1p, b2p, b3p;

    debounce #(.CNT(1)) u_pir  (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(pir_raw),      .level(pir),      .rise_pulse());
    debounce #(.CNT(1)) u_dark (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(ldr_dark_raw),  .level(dark),     .rise_pulse());
    debounce #(.CNT(1)) u_oc   (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(overcur_raw),   .level(overcur),  .rise_pulse());
    debounce #(.CNT(1)) u_door (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(door_raw),      .level(door),     .rise_pulse());
    debounce #(.CNT(1)) u_temp (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(temp_high_raw), .level(temp_high),.rise_pulse());
    debounce #(.CNT(2)) u_b0   (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(btn0_raw),      .level(),         .rise_pulse(b0p));
    debounce #(.CNT(2)) u_b1   (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(btn1_raw),      .level(),         .rise_pulse(b1p));
    debounce #(.CNT(2)) u_b2   (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(btn2_raw),      .level(),         .rise_pulse(b2p));
    debounce #(.CNT(2)) u_b3   (.clk(clk_50m),.rst_n(rst_n),.tick(tick_10),.async_in(btn3_raw),      .level(),         .rise_pulse(b3p));

    wire manual_evt = b0p | b1p | b2p | b3p;

    // Scene ROM
    wire [7:0] S_L0,S_L1,S_L2,S_L3,S_F0,S_F1;
    wire [3:0] S_R;
    reg  [2:0] active_scene;
    initial active_scene = 3'd1; // default: Evening

    scenes u_scn (.clk(clk_50m), .idx(active_scene),
        .L0(S_L0),.L1(S_L1),.L2(S_L2),.L3(S_L3),
        .F0(S_F0),.F1(S_F1),.R(S_R));

    // FSM
    wire [7:0] dL0,dL1,dL2,dL3,dF0,dF1;
    wire [3:0] relays;
    wire       alarm_active;
    wire [1:0] cur_state;

    ctrl_fsm u_fsm (
        .clk(clk_50m), .rst_n(rst_n), .tick_10(tick_10),
        .pir(pir), .dark(dark), .overcur(overcur),
        .door_open(door), .temp_high(temp_high),
        .manual_evt(manual_evt),
        .b0_pulse(b0p), .b1_pulse(b1p),
        .b2_pulse(b2p), .b3_pulse(b3p),
        .load_scene(1'b1), .scene_idx(active_scene),
        .S_L0(S_L0),.S_L1(S_L1),.S_L2(S_L2),.S_L3(S_L3),
        .S_F0(S_F0),.S_F1(S_F1),.S_R(S_R),
        .dutyL0(dL0),.dutyL1(dL1),.dutyL2(dL2),.dutyL3(dL3),
        .dutyF0(dF0),.dutyF1(dF1),
        .relays(relays),
        .alarm_active(alarm_active),
        .cur_state(cur_state)
    );

    // PWM outputs
    pwm8 pL0(.clk(clk_50m),.rst_n(rst_n),.tick_1k(tick_1k),.duty(dL0),.out(L0_PWM));
    pwm8 pL1(.clk(clk_50m),.rst_n(rst_n),.tick_1k(tick_1k),.duty(dL1),.out(L1_PWM));
    pwm8 pL2(.clk(clk_50m),.rst_n(rst_n),.tick_1k(tick_1k),.duty(dL2),.out(L2_PWM));
    pwm8 pL3(.clk(clk_50m),.rst_n(rst_n),.tick_1k(tick_1k),.duty(dL3),.out(L3_PWM));
    pwm8 pF0(.clk(clk_50m),.rst_n(rst_n),.tick_1k(tick_1k),.duty(dF0),.out(F0_PWM));
    pwm8 pF1(.clk(clk_50m),.rst_n(rst_n),.tick_1k(tick_1k),.duty(dF1),.out(F1_PWM));

    assign {R0,R1,R2,R3} = relays;
    assign ALARM_LED      = alarm_active;
    assign STATE_LED      = cur_state;

endmodule