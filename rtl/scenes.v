// ============================================
// scenes.v — 8 scene presets
// 0=Off 1=Evening 2=Work 3=Night
// 4=Movie 5=Party 6=Sleep 7=Away
// ============================================
module scenes (
    input  wire       clk,
    input  wire [2:0] idx,
    output reg  [7:0] L0, L1, L2, L3,
    output reg  [7:0] F0, F1,
    output reg  [3:0] R
);
    always @(*) begin
        case (idx)
            3'd0: begin L0=8'd0;   L1=8'd0;   L2=8'd0;   L3=8'd0;
                        F0=8'd0;   F1=8'd0;   R=4'b0000; end // ALL OFF
            3'd1: begin L0=8'd40;  L1=8'd30;  L2=8'd20;  L3=8'd0;
                        F0=8'd0;   F1=8'd0;   R=4'b0001; end // Evening
            3'd2: begin L0=8'd200; L1=8'd180; L2=8'd0;   L3=8'd0;
                        F0=8'd80;  F1=8'd0;   R=4'b0011; end // Work
            3'd3: begin L0=8'd10;  L1=8'd0;   L2=8'd0;   L3=8'd10;
                        F0=8'd0;   F1=8'd0;   R=4'b0000; end // Night
            3'd4: begin L0=8'd20;  L1=8'd10;  L2=8'd0;   L3=8'd0;
                        F0=8'd40;  F1=8'd0;   R=4'b0101; end // Movie
            3'd5: begin L0=8'd255; L1=8'd255; L2=8'd200; L3=8'd180;
                        F0=8'd150; F1=8'd120; R=4'b1111; end // Party
            3'd6: begin L0=8'd5;   L1=8'd0;   L2=8'd0;   L3=8'd5;
                        F0=8'd30;  F1=8'd0;   R=4'b0000; end // Sleep
            3'd7: begin L0=8'd0;   L1=8'd0;   L2=8'd0;   L3=8'd0;
                        F0=8'd0;   F1=8'd0;   R=4'b0010; end // Away
            default: begin L0=0; L1=0; L2=0; L3=0;
                           F0=0; F1=0; R=4'b0000; end
        endcase
    end
endmodule