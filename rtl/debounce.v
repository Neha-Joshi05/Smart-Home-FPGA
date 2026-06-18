// ============================================
// debounce.v — 2FF Sync + Debounce
// ============================================
module debounce #(
    parameter integer CNT = 3
)(
    input  wire clk, rst_n, tick,
    input  wire async_in,
    output reg  level,
    output reg  rise_pulse
);
    reg s1, s2;
    always @(posedge clk) begin s1 <= async_in; s2 <= s1; end

    reg [$clog2(CNT+1)-1:0] db;
    reg stable;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin db<=0; stable<=0; level<=0; rise_pulse<=0; end
        else begin
            rise_pulse <= 0;
            if (tick) begin
                if (s2 != stable) begin
                    db <= db + 1;
                    if (db == CNT) begin stable <= s2; db <= 0; end
                end else db <= 0;
                if (stable && !level)  begin level <= 1; rise_pulse <= 1; end
                else if (!stable)      level <= 0;
            end
        end
    end
endmodule