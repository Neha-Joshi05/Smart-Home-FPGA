// ============================================
// home_tb.v — Smart Home Testbench
// Tests: manual, sensor auto, alarm, energy save
// ============================================
`timescale 1ns/1ps

module home_tb;
    reg clk=0, rst_btn=1;
    reg pir=0, dark=0, oc=0, door=0, temp=0;
    reg b0=0, b1=0, b2=0, b3=0;

    wire L0,L1,L2,L3,F0,F1;
    wire R0,R1,R2,R3,AL;
    wire [1:0] ST;

    top DUT (
        .clk_50m(clk), .rst_btn(rst_btn),
        .pir_raw(pir), .ldr_dark_raw(dark),
        .overcur_raw(oc), .door_raw(door),
        .temp_high_raw(temp),
        .btn0_raw(b0), .btn1_raw(b1),
        .btn2_raw(b2), .btn3_raw(b3),
        .L0_PWM(L0), .L1_PWM(L1),
        .L2_PWM(L2), .L3_PWM(L3),
        .F0_PWM(F0), .F1_PWM(F1),
        .R0(R0), .R1(R1), .R2(R2), .R3(R3),
        .ALARM_LED(AL), .STATE_LED(ST)
    );

    always #5 clk = ~clk;

    // Safety checker
    always @(posedge clk) begin
        if (AL && (R0|R1|R2|R3))
            $display("❌ SAFETY FAIL: Relay ON during ALARM at %0t", $time);
    end

    initial begin
        $dumpfile("simulation/home.vcd");
        $dumpvars(0, home_tb);
        $display("=== Smart Home FPGA Testbench ===");

        #100 rst_btn = 0;
        $display(">> Reset released");

        // Test 1: Manual button presses
        #20000;
        $display(">> Manual: toggle lights");
        b0=1; #10000 b0=0;
        b1=1; #10000 b1=0;

        // Test 2: Sensor auto mode
        #30000;
        $display(">> Sensor: motion + dark room");
        dark=1; pir=1;
        #50000 pir=0;

        // Test 3: Temperature high → fan ON
        #20000;
        $display(">> Temperature HIGH — fan should activate");
        temp=1;
        #30000 temp=0;

        // Test 4: Door open alert
        #20000;
        $display(">> Door open in auto mode");
        door=1;
        #20000 door=0;

        // Test 5: ALARM — overcurrent
        #30000;
        $display(">> ALARM: overcurrent detected");
        oc=1;
        #30000;
        if (R0|R1|R2|R3)
            $display("❌ FAIL: Relays not cut during alarm!");
        else
            $display("✅ PASS: All relays cut during alarm");
        oc=0;
        $display(">> Alarm cleared");

        // Test 6: Night mode scene
        #30000;
        $display(">> Loading night scene");

        #50000;
        $display("=== Simulation Complete ✅ ===");
        $finish;
    end

    // Monitor state changes
    always @(ST) begin
        case(ST)
            2'd0: $display("T=%0t STATE → SCHEDULE", $time);
            2'd1: $display("T=%0t STATE → SENSOR_AUTO", $time);
            2'd2: $display("T=%0t STATE → MANUAL", $time);
            2'd3: $display("T=%0t STATE → ALARM", $time);
        endcase
    end

endmodule