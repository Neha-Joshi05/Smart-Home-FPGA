// ============================================
// ctrl_fsm.v — Priority-based Moore FSM
// Priority: ALARM > MANUAL > SENSOR_AUTO
//           > SCHEDULE > default
// ============================================
module ctrl_fsm (
    input  wire        clk, rst_n, tick_10,
    // sensors
    input  wire        pir, dark, overcur, door_open,
    input  wire        temp_high,
    // manual
    input  wire        manual_evt,
    input  wire        b0_pulse, b1_pulse,
    input  wire        b2_pulse, b3_pulse,
    // scene
    input  wire        load_scene,
    input  wire [2:0]  scene_idx,
    // scene ROM outputs
    input  wire [7:0]  S_L0, S_L1, S_L2, S_L3,
    input  wire [7:0]  S_F0, S_F1,
    input  wire [3:0]  S_R,
    // outputs
    output reg  [7:0]  dutyL0, dutyL1, dutyL2, dutyL3,
    output reg  [7:0]  dutyF0, dutyF1,
    output reg  [3:0]  relays,
    output reg         alarm_active,
    output reg  [1:0]  cur_state
);
    // State encoding
    localparam [1:0]
        S_SCHEDULE  = 2'd0,
        S_AUTO      = 2'd1,
        S_MANUAL    = 2'd2,
        S_ALARM     = 2'd3;

    reg [1:0] state;
    assign cur_state = state;

    // Idle timeout counter for energy saving
    reg [15:0] idle_cnt;
    localparam IDLE_LIMIT = 16'd300; // 30s at 10Hz

    // Manual light toggles
    reg [3:0] manual_lights;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state       <= S_SCHEDULE;
            idle_cnt    <= 0;
            alarm_active<= 0;
            manual_lights <= 4'b0000;
            dutyL0<=0; dutyL1<=0; dutyL2<=0; dutyL3<=0;
            dutyF0<=0; dutyF1<=0; relays<=0;
        end else begin

            // Idle counter
            if (pir || manual_evt)
                idle_cnt <= 0;
            else if (tick_10 && idle_cnt < IDLE_LIMIT)
                idle_cnt <= idle_cnt + 1;

            // Manual button toggles
            if (b0_pulse) manual_lights[0] <= ~manual_lights[0];
            if (b1_pulse) manual_lights[1] <= ~manual_lights[1];
            if (b2_pulse) manual_lights[2] <= ~manual_lights[2];
            if (b3_pulse) manual_lights[3] <= ~manual_lights[3];

            // State transitions (priority)
            if (overcur) begin
                state <= S_ALARM;
            end else if (manual_evt) begin
                state <= S_MANUAL;
            end else if (pir && dark) begin
                state <= S_AUTO;
            end else if (load_scene) begin
                state <= S_SCHEDULE;
            end

            // Return from ALARM when cleared
            if (state == S_ALARM && !overcur)
                state <= S_MANUAL;

            // Energy saving — go to schedule after idle
            if (state == S_MANUAL && idle_cnt >= IDLE_LIMIT)
                state <= S_SCHEDULE;

            // Output logic
            case (state)
                S_ALARM: begin
                    alarm_active <= 1;
                    relays       <= 4'b0000; // safety — all relays off
                    dutyL0 <= 8'd255;        // emergency lights ON
                    dutyL1 <= 8'd255;
                    dutyL2 <= 8'd0;
                    dutyL3 <= 8'd0;
                    dutyF0 <= 8'd0;
                    dutyF1 <= 8'd0;
                end
                S_MANUAL: begin
                    alarm_active <= 0;
                    dutyL0 <= manual_lights[0] ? 8'd200 : 8'd0;
                    dutyL1 <= manual_lights[1] ? 8'd200 : 8'd0;
                    dutyL2 <= manual_lights[2] ? 8'd200 : 8'd0;
                    dutyL3 <= manual_lights[3] ? 8'd200 : 8'd0;
                    dutyF0 <= temp_high ? 8'd180 : 8'd0;
                    dutyF1 <= temp_high ? 8'd120 : 8'd0;
                    relays <= 4'b0011;
                end
                S_AUTO: begin
                    alarm_active <= door_open; // door alarm in auto
                    dutyL0 <= (pir && dark) ? 8'd180 : 8'd0;
                    dutyL1 <= (pir && dark) ? 8'd150 : 8'd0;
                    dutyL2 <= 8'd0;
                    dutyL3 <= 8'd0;
                    dutyF0 <= temp_high ? 8'd200 : 8'd0;
                    dutyF1 <= 8'd0;
                    relays <= pir ? 4'b0001 : 4'b0000;
                end
                S_SCHEDULE: begin
                    alarm_active <= 0;
                    dutyL0 <= idle_cnt >= IDLE_LIMIT ? 8'd0 : S_L0;
                    dutyL1 <= idle_cnt >= IDLE_LIMIT ? 8'd0 : S_L1;
                    dutyL2 <= idle_cnt >= IDLE_LIMIT ? 8'd0 : S_L2;
                    dutyL3 <= idle_cnt >= IDLE_LIMIT ? 8'd0 : S_L3;
                    dutyF0 <= S_F0;
                    dutyF1 <= S_F1;
                    relays <= S_R;
                end
            endcase
        end
    end
endmodule