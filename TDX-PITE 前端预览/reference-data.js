/* Offline excerpts and document references from 上机复习资料. */
var tdxReferenceFiles = {
  "sourceKeywords": {
    "C0102SW": "; Combo 01+02: Record 16 switch changes (PA) into external SRAM 8000:0000..000F and mirror on LED (PB). ; Wiring: SRAM MY0 (Fig 3-2-4); 8255 IOY1 (Fig 3-1-4, PA<-K0..K7, PB->D0..D7). ",
    "C0103FRZ": "; Combo 01+03: Switches (PA) mirror to LEDs (PB); KK1+ (MIR7) toggles freeze/unfreeze of LED output. ; Wiring: 8255 IOY1 (Fig 3-1-4); KK1+->MIR7 (Fig 3-3-2). Esc exits. ",
    "C0104SW": "; Combo 01+04: Switches control ADC display (K0=1 live sample to LED, K0=0 freeze; K1=1 invert LED). ; Wiring: ADC0809 IOY0 (Fig 3-4-3); 8255 IOY1 (Fig 3-1-4, PA<-K0..K7, PB->D0..D7). ",
    "C0105DAC": "; Combo 01+05: Select DAC waveform using 8255 switches K1:K0. ; K1:K0 = 00 Sawtooth, 01 Square, 10 Triangle, 11 Staircase. Switches take effect immediately. ; Wiring: DAC CS=IOY0 (Fig 3-5-3, scope aux ADC=IOY3); 8255 CS=IOY1 (Fig 3-1-4, PA<-K0..K7).",
    "C0106SPD": "; Combo 01+06: Switch K0 selects 8254 running-LED speed (K0=0 -> 1Hz slow, K0=1 -> 4Hz fast). ; Wiring: 8254 IOY0 (18.432kHz->CLK0, OUT0->MIR7); 8255 IOY1 (Fig 3-1-4, PA<-K0..K7, PB->D0..D7). Esc exits. ",
    "C0107SW": "; Combo 01+07: Send 8255 switch byte (PA) via 8251 9600/8N1 loopback when changed, show received byte on LED (PB). ; Wiring: 8251 IOY0 (TXD->RXD, CLK=1.8432MHz); 8254 IOY1 (CH2 board-wired); 8255 IOY2 (PA<-K, PB->LED). ",
    "C0108HEX": "; Combo 01+08: Read 8-bit switches K0..K7 via 8255 PC and show Hex (left 2) & Dec (right 3) on 7-seg. ; Wiring: 8255 CS=IOY0 (PA=X1..X6, PB=A..Dp, PC0..PC7<-K0..K7). Control word = 89H. ",
    "C0109MOD": "; Combo 01+09: Switch on PC4 selects keypad display mode (PC4=0 shift-left history, PC4=1 single latest digit). ; Wiring: 8255 IOY0 (Fig 3-8-3: PA=X1..X6, PB=A..Dp, PC0..3<-Y1..Y4, plus K0->PC4). Control word = 89H. ",
    "C0110LCK": "; Combo 01+10: Experiment 10 countdown timer + hardware key-lock switch on PC4. ; When PC4=1, keypad is locked (rightmost digit shows 'L') while countdown keeps running. ; Wiring: Same as E10B1 (8255 IOY0, 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7) + K0->PC4 (CW=89H).",
    "C0203CNT": "; Combo 02+03: Each KK1+ (MIR7) pulse writes its sequence number (01H..10H) into SRAM 8000:0000..000F. ; Auto-exits after 16 pulses or on Esc. ; Wiring: SRAM MY0 (Fig 3-2-4); KK1+->MIR7 (Fig 3-3-2).",
    "C0204ADC": "; Combo 02+04: Sample ADC0809 16 times into external SRAM 8000:0000..000F, store average in VALUE. ; Wiring: SRAM MY0 (Fig 3-2-4); ADC0809 IOY0 (Fig 3-4-3, CLK=1MHz, ADJ->IN0, A/B/C->GND). ",
    "C0205DAC": "; Combo 02+05: Fill a 256-byte triangle waveform table in SRAM 8000:0000..00FF, then play to DAC. ; Wiring: SRAM MY0 (Fig 3-2-4); DAC TLC7528 IOY0 (Fig 3-5-3, scope aux ADC IOY3). ",
    "C0206TIM": "; Combo 02+06: 8254 1Hz interrupt logs timestamps 01H..10H into SRAM 8000:0000..000F (16 seconds total). ; Wiring: SRAM MY0 (Fig 3-2-4); 8254 IOY0 (18.432kHz->CLK0, OUT0->MIR7). Esc exits early. ",
    "C0207RAM": "; Use external SRAM for UART loopback source and destination. Based on E07B2. See 03 for wiring and expected results.  USART_DATA EQU 0600H",
    "C0208SEG": "; Combo 02+08: Read 6 digits (0..0FH) from external SRAM 8000:0000..0005 and display on 6-digit 7-seg. ; Pre-fills SRAM with 3,4,5,6,7,8 on start; you can edit 8000:0000..0005 in Debug to verify live read. ; Wiring: SRAM MY0 (Fig 3-2-4); 8255 IOY0 (Fig 3-8-3).",
    "C0209KEY": "; Combo 02+09: Record up to 16 keypad presses (0..E) into SRAM 8000:0000..000F while shifting on 7-seg. ; Press F to finish and exit (SRAM keeps recorded keys). ; Wiring: SRAM MY0 (Fig 3-2-4); 8255 IOY0 (Fig 3-8-3).",
    "C0210LOG": "; Combo 02+10: Stopwatch (MMSS) with lap logging into external SRAM 8000:0000.. (16-bit seconds per lap). ; Keys: A=Start/Reset, B=Record lap to SRAM (up to 16 words), D=Pause/Resume, C=Exit. ; Wiring: SRAM MY0 (Fig 3-2-4); 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7).",
    "C0304TRG": "; Combo 03+04: Press KK1+ (MIR7) to trigger one ADC0809 conversion, update VALUE and latch on 8 LEDs. ; Wiring: ADC0809 IOY0 (Fig 3-4-3); 8255 IOY1 (PB->D0..D7); KK1+->MIR7. Esc exits. ",
    "C0305BI": "; Combo 03+05: Dual-IRQ bidirectional DAC waveform selector (KK1+ next wave, KK2+ prev wave). ; Waves: 0=Sawtooth, 1=Square, 2=Triangle, 3=Staircase. Esc exits. ; Wiring: DAC IOY0 (Fig 3-5-3, scope aux ADC IOY3); KK1+->MIR6, KK2+->MIR7.",
    "C0306RUN": "; Combo 03+06+01: 8254 1Hz running LED, KK1+ toggles shift direction via MIR6. ; Wiring: 8254 CS=IOY0 (18.432kHz->CLK0, OUT0->MIR7); 8255 CS=IOY1 (PB->D0..D7); KK1+->MIR6. Esc exits. ",
    "C0307TX": "; Combo 03+07: Press KK1+ (MIR7) to send next char ('0'..'9') via 8251 9600/8N1 loopback and print on screen. ; Wiring: 8251 IOY0 (TXD->RXD, CLK=1.8432MHz); 8254 IOY1 (CH2 board-wired); KK1+->MIR7. Esc exits. ",
    "C0308CNT": "; Combo 03+08: Dual-IRQ 00..99 decimal up/down counter on 7-seg (rightmost 2 digits). ; KK1+ (MIR6) increments, KK2+ (MIR7) decrements, wraps between 00 and 99. Esc exits. ; Wiring: 8255 CS=IOY0 (Fig 3-8-3); KK1+->MIR6, KK2+->MIR7 (Fig 3-3-4).",
    "C0308MOV": "; Combo 03+08: Move \"123\" circularly across 6-digit 7-seg using KK1+ (right) and KK2+ (left). ; Wiring: 8255 IOY0 (Fig 3-8-3); KK1+->MIR6, KK2+->MIR7 (Fig 3-3-4). Esc exits. ",
    "C0309CLR": "; Combo 03+09: Keypad left-shift display (like E09B1) + KK1+ (MIR7) clears screen immediately. ; Wiring: 8255 IOY0 (Fig 3-8-3); KK1+->MIR7 (Fig 3-3-2). Esc exits. ",
    "C0310EXT": "; Combo 03+10: Countdown timer where external pulse KK1+ (MIR6) toggles Pause/Resume directly. ; Keys: 0..9 set minutes, A=Start/Cancel, C=Exit; KK1+ (MIR6)=Pause/Resume. ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); KK1+->MIR6.",
    "C0405DAC": "; Read ADC0809 IN0 and output the sample to TLC7528. ADC=IOY0, DAC=IOY1. See 03.  ADC_PORT EQU 0600H",
    "C0406ADC": "; Combo 04+06+01: Periodic 1Hz ADC sampling triggered by 8254/IRQ7, updating VALUE and 8 LEDs. ; Wiring: ADC CS=IOY0 (Fig 3-4-3); 8255 CS=IOY1 (PB->D0..D7); 8254 CS=IOY2 (18.432kHz->CLK0, OUT0->MIR7). Esc exits. ",
    "C0406SEG": "; Combo 04+06+08: 8254 1Hz periodic ADC0809 sampling, displayed on 6-digit 7-seg (left 2 Hex, right 3 Dec 000..255). ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); ADC0809 IOY2 (1MHz, IN0). Esc exits. ",
    "C0407SER": "; Combo 04+07: Sample ADC0809, send via 8251 9600/8N1 loopback, receive and print 2-digit Hex + space. ; Wiring: 8251 IOY0 (TXD->RXD, CLK=1.8432MHz); 8254 IOY1 (CH2 board-wired); ADC0809 IOY2 (1MHz, IN0). Esc exits. ",
    "C0408ADC": "; Combo 04+08: ADC0809 sample shown on 6-digit 7-seg (left 2 hex, right 3 voltage X.XX V). ; Wiring: 8255 CS=IOY0 (Fig 3-8-3, PA=X1..X6, PB=A..Dp); ADC0809 CS=IOY1, CLK=1MHz, ADJ->IN0, A/B/C->GND. ",
    "C0408ALM": "; Combo 04+08-Alarm: Digital voltmeter (0.00..5.00V) with over-voltage alarm (>3.00V -> HI). ; Left 2 digits show \"HI\" when VALUE >= 99H (~3.00V), blank otherwise; right 3 digits show X.XX V. ; Wiring: 8255 IOY0 (Fig 3-8-3); ADC0809 IOY1 (CLK=1MHz, ADJ->IN0, A/B/C->GND).",
    "C0409THR": "; Combo 04+09: Keypad sets voltage alarm threshold (keys 1..5 -> 1V..5V, default 3V); ; Leftmost shows threshold (1..5), 2nd shows 'H' if voltage >= threshold, right 3 show X.XX V. F exits. ; Wiring: 8255 IOY0 (Fig 3-8-3); ADC0809 IOY1 (1MHz, ADJ->IN0, A/B/C->GND).",
    "C0410ALM": "; Combo 04+10: Countdown timer (MMSS on digits 1..4) + periodic ADC monitoring (digit 6 shows 'H' if >= 80H). ; Keys: 0..9 set minutes, A=Start/Cancel, B=Pause/Resume, C=Exit. ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); ADC0809 IOY2 (1MHz, IN0).",
    "C0506PIT": "; Combo 05+06: Hardware-timed DAC sawtooth wave driven by 8254 IRQ7 (exact frequency, no software delay). ; 18.432kHz / 36 = 512Hz sample rate -> 512 / 256 = 2Hz sawtooth wave on DAC OUT. ; Wiring: DAC IOY0 (Fig 3-5-3, scope aux ADC IOY3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7). Esc exits.",
    "C0507CMD": "; Combo 05+07: Serial command ('1'..'4' via 8251 9600/8N1 loopback) selects DAC waveform (Saw/Square/Tri/Sine). ; Wiring: 8251 IOY0 (TXD->RXD); 8254 IOY1 (CH2 board-wired); DAC IOY2; scope aux ADC IOY3. Esc exits. ",
    "C0508DSP": "; Combo 05+08+03: KK1+ (MIR7) switches DAC waveform (1=Saw, 2=Square, 3=Triangle, 4=Staircase) ; while 7-seg displays current waveform number (1..4). Esc exits. ; Wiring: DAC IOY0 (scope aux ADC IOY3); 8255 IOY1 (PA=X1..X6, PB=A..Dp); KK1+->MIR7.",
    "C0509WAV": "; Combo 05+08+09: Keypad selects DAC waveform (1=Saw, 2=Square, 3=Triangle, 4=Sine), F=Exit. ; Non-blocking sample step allows keypad scan and 7-seg display (shows wave #) simultaneously. ; Wiring: 8255 IOY0 (Fig 3-8-3); DAC TLC7528 IOY1 (Fig 3-5-3, scope aux ADC IOY3).",
    "C0510BP": "; Combo 05+10: Countdown timer that drives DAC sawtooth alert waveform when countdown reaches 0000. ; Keys: 0..9 set minutes, A=Start/Cancel (also stops alert), B=Pause/Resume, C=Exit. ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); DAC IOY2 (scope IOY3).",
    "C0601TRF": "; Combo 06+01+03: Traffic light controller using 8254 1Hz + 8255 LED + KK1 emergency all-red. ; LED map (PB0..PB5): D0=EW_G, D1=EW_Y, D2=EW_R, D3=NS_G, D4=NS_Y, D5=NS_R. ; Cycle: EW_G+NS_R (8s) -> EW_Y_blink+NS_R (3s) -> EW_R+NS_G (8s) -> EW_R+NS_Y_blink (3s).",
    "C0607SER": "; Combo 06+07: Single 8254 drives BOTH CH0 (1Hz IRQ7) and CH2 (9600 baud for 8251). ; Every 1 second sends 'A'..'Z' through 8251 loopback and prints received char on screen. Esc exits. ; Wiring: 8251 IOY0 (TXD->RXD, CLK=1.8432MHz); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7, CH2 board-wired).",
    "C0609MS": "; Combo 06+08+09-Centisec: 0.01s high-speed stopwatch (SS.CC) using 8254 100Hz + 8259 IRQ7. ; 18.432kHz / 184 = 100.17Hz (~0.01s). Keys: A=Start/Reset, B=Pause/Resume, C=Exit. ; Wiring: Same as E10B1 (8255 IOY0 Fig 3-8-3; 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7).",
    "C0609MUS": "; Combo 06+09+Speaker: Electronic organ using 8254 CH0 mode 3 + keypad + 7-seg + speaker. ; Keys 1..7 play C4..B4 (Do..Si), 8..E play C5..B5 (high Do..Si), 0=Mute, F=Exit. ; Rightmost 7-seg shows active key (0..E).",
    "C0609SW": "; Combo 06+08+09: Stopwatch (MMSS count-up) using 8254 1Hz + 8259 IRQ7 + 8255 keyboard/7-seg. ; Keys: A=Start/Reset to 0000, B=Pause/Resume, C=Blank & Exit. Max 9959 wraps to 0000. ; Wiring: Same as E10B1 (8255 IOY0 Fig 3-8-3; 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7).",
    "C0610REV": "; Combo 06+10: 2x fast-forward countdown timer (0.5s per tick using 8254 CH0 div=9216 on 18.432kHz). ; Keys: 0..9 set minutes (1..99), A=Start/Cancel, B=Pause/Resume, C=Exit; flashes 3 times at 0000. ; Wiring: Same as E10B1 (8255 IOY0 Fig 3-8-3; 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7).",
    "C0708HEX": "; Combo 07+08: Type char on PC console -> send via 8251 9600/8N1 loopback -> display received Hex byte on 7-seg. ; Wiring: 8251 IOY0 (TXD->RXD, CLK=1.8432MHz); 8254 IOY1 (CH2 board-wired); 8255 IOY2 (Fig 3-8-3). Esc exits. ",
    "C0709SER": "; Combo 07+08+09: Press keypad key (0..F), send via 8251 9600/8N1 loopback, show received key on 7-seg. ; Wiring: 8251 CS=IOY0 (TXD->RXD, CLK=1.8432MHz); 8254 CS=IOY1 (CH2 board-wired); 8255 CS=IOY2 (Fig 3-8-3). ",
    "C0710PRN": "; Combo 07-Echo: Type character in PC console (INT 16H), send via 8251 9600/8N1 loopback, ; receive and echo to output window (INT 10H). Press Esc to exit. ; Wiring: Same as E07B2 (Fig 3-7-7, 8251 IOY0 TXD->RXD, 8254 IOY1).",
    "C0710RPT": "; Combo 07+10: Countdown timer that reports events via 8251 9600/8N1 loopback to console: ; 'S'=Start, 'P'=Pause, 'R'=Resume, 'X'=Cancel, 'D'=Done (0000). ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (CH0=1Hz->MIR7, CH2=board-wired); 8251 IOY2 (TXD->RXD).",
    "C0808BND": "; Combo 06+08-Bounce: \"123\" bounces back and forth across 6-digit 7-seg every 1s (0->1->2->3->2->1->0). ; Wiring: Same as E08O2 (8255 IOY0 Fig 3-8-3; 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7). Esc exits. ",
    "C09CALC": "; Combo 09-Calc: Simple 2-digit decimal adder/subtractor on keypad & 7-seg. ; Keys: 0..9 enter operand (0..99), A=Add(+), B=Sub(-), E=Equals(=), F=Clear. ; Negative result shows '-' sign before magnitude. A digit after E starts a new calculation.",
    "C09LOCK": "; Combo 09-Lock: 4-digit password lock on keypad & 7-seg (preset password: 2 4 2 7). ; Enter 4 digits (masked as '-'), press A to verify: shows \"PASS\" or \"Err\", F clears, C exits. ; Wiring: 8255 IOY0 (Fig 3-8-3).",
    "C10CLK": "; Combo 10-Clock: 24-hour digital clock HH.MM.SS on 6-digit 7-seg using 8254 1Hz + 8259 IRQ7. ; Keys: A=Run/Pause, B=Reset to 00.00.00, D=Hour+1, E=Min+1, C=Blank & Exit. ; Wiring: Same as E10B1 (8255 IOY0 Fig 3-8-3; 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7).",
    "C10TIMER": "; Combo 10-MMSS: Countdown timer with direct 4-digit MMSS entry (e.g. 0015 = 15 seconds). ; Keys: 0..9 shift into MMSS, A=Start/Cancel, B=Pause/Resume, C=Exit. Stops at 0000 when done. ; Wiring: Same as E10B1 (8255 IOY0 Fig 3-8-3; 8254 IOY1, 18.432kHz->CLK0, OUT0->MIR7).",
    "C1468SYS": "; Multi-module 01+04+06+08: Switch PC4 selects sampling rate (0=1Hz slow, 1=4Hz fast); ; 8254 IRQ7 triggers ADC0809 sample; 7-seg displays Hex (left 2) and voltage X.XX V (right 3). Esc exits. ; Wiring: 8255 IOY0 (PA=X1..X6, PB=A..Dp, K0->PC4, CW=89H); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); ADC IOY2.",
    "C246LOG": "; Multi-module 02+04+06: Periodic 1Hz ADC0809 data logger storing 16 samples into SRAM 8000:0000..000F. ; Wiring: SRAM MY0 (Fig 3-2-4); ADC0809 IOY0 (1MHz, IN0); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7). Esc exits. ",
    "C279LOG": "; Multi-module 02+07+09: Keypad key -> 8251 9600/8N1 loopback -> shift on 7-seg & log to SRAM 8000:0000..000F. ; Press F to finish and exit. ; Wiring: SRAM MY0; 8251 IOY0 (TXD->RXD); 8254 IOY1 (CH2 board-wired); 8255 IOY2 (Fig 3-8-3).",
    "C368MOV": "; Multi-module 03+06+08: 8254 1Hz shifts \"123\" circularly across 6-digit 7-seg; KK1+ (MIR6) reverses direction. ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); KK1+->MIR6. Esc exits. ",
    "C478MON": "; Multi-module 04+07+08: Sample ADC0809 -> show voltage X.XX V on 7-seg AND send Hex via 8251 loopback to screen. ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (CH2=9600); 8251 IOY2 (TXD->RXD); ADC0809 IOY3 (1MHz, IN0, no scope). Esc exits. ",
    "C569GEN": "; Multi-module 05+06+09: Keypad selects waveform (1=Saw, 2=Square, 3=Tri, 4=Sine, F=Exit), ; 8254 IRQ7 steps DAC at exact hardware rate (18.432kHz / 72 = 256Hz -> 4Hz wave), 7-seg shows wave #. ; Wiring: 8255 IOY0 (Fig 3-8-3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); DAC IOY2; scope aux ADC IOY3.",
    "E01B1": "; Experiment 01, B1. See 02 and 03 in the study kit for wiring and behavior.  PORT_A   EQU 0640H",
    "E01O1": "; Experiment 01, O1. See 02 and 03 in the study kit for wiring and behavior.  PORT_A   EQU 0640H",
    "E01O2": "; Experiment 01, O2. See 02 and 03 in the study kit for wiring and behavior.  PORT_A   EQU 0640H",
    "E01O3": "; Experiment 01, O3. See 02 and 03 in the study kit for wiring and behavior.  PORT_A   EQU 0640H",
    "E02B1": "; Experiment 02, B1. See 02 and 03 in the study kit for wiring and behavior.  .MODEL SMALL",
    "E02O1": "; Experiment 02, O1. See 02 and 03 in the study kit for wiring and behavior.  .MODEL SMALL",
    "E02O2": "; Experiment 02, O2. See 02 and 03 in the study kit for wiring and behavior.  .MODEL SMALL",
    "E03B1": "; Experiment 03, B1. See 02 and 03 in the study kit for wiring and behavior.  IRQ7_VECTOR EQU 0FH * 4",
    "E03B2": "; Experiment 03, B2. See 02 and 03 in the study kit for wiring and behavior.  PORT_B  EQU 0642H",
    "E03O1": "; Experiment 03, O1. See 02 and 03 in the study kit for wiring and behavior.  PORT_B  EQU 0642H",
    "E04B1": "; Experiment 04, B1. See 02 and 03 in the study kit for wiring and behavior.  ADC_PORT EQU 0600H",
    "E04O1": "; Experiment 04, O1. See 02 and 03 in the study kit for wiring and behavior.  ADC_PORT EQU 0600H",
    "E04O2": "; Experiment 04, O2. See 02 and 03 in the study kit for wiring and behavior.  ADC_PORT EQU 0600H",
    "E04O3": "; Experiment 04, O3. See 02 and 03 in the study kit for wiring and behavior.  ADC_PORT EQU 0600H",
    "E05B1": "; Experiment 05, B1. See 02 and 03 in the study kit for wiring and behavior.  DAC_PORT EQU 0600H",
    "E05O1": "; Experiment 05, O1. See 02 and 03 in the study kit for wiring and behavior.  DAC_PORT EQU 0600H",
    "E06B1": "; Experiment 06, B1. See 02 and 03 in the study kit for wiring and behavior.  PIT_CH0 EQU 0600H",
    "E06B2": "; Experiment 06, B2. See 02 and 03 in the study kit for wiring and behavior.  PIT_CH0 EQU 0600H",
    "E06O1": "; Experiment 06, O1. See 02 and 03 in the study kit for wiring and behavior.  PIT_CH0 EQU 0600H",
    "E07B1": "; Experiment 07, B1. See 02 and 03 in the study kit for wiring and behavior.  USART_DATA EQU 0600H",
    "E07B2": "; Experiment 07, B2. See 02 and 03 in the study kit for wiring and behavior.  USART_DATA EQU 0600H",
    "E07O1": "; Experiment 07, O1. See 02 and 03 in the study kit for wiring and behavior.  USART_DATA EQU 0600H",
    "E08B1": "; Experiment 08, B1. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "E08B2": "; Experiment 08, B2. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "E08O1": "; Experiment 08, O1. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "E08O2": "; Experiment 08, O2. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "E09B1": "; Experiment 09, B1. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "E09O1": "; Experiment 09, O1. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "E10B1": "; Experiment 10, B1. See 02 and 03 in the study kit for wiring and behavior.  DIGIT_PORT EQU 0600H",
    "V01K23": "; K3:K2 choose LED patterns 00,F0,0F,FF. Based on E01O3. See 03 for wiring and expected results.  PORT_A   EQU 0640H",
    "V02BYTES": "; Write 20H-2FH to SRAM 8000:0010-001F. Based on E02O2. See 03 for wiring and expected results.  .MODEL SMALL",
    "V03SHIFT": "; Start at D0; IRQ6 moves toward D7; IRQ7 moves toward D0. Based on E03O1. See 03 for wiring and expected results.  PORT_B  EQU 0642H",
    "V04LEVEL": "; Wire ADJ to IN3 and C:B:A=011. All LEDs on for samples >= 80H. Based on E04O2. See 03 for wiring and expected results.  ADC_PORT EQU 0600H",
    "V05SIN": "; Variant 05-Sine: Output smooth 64-point sine wave via TLC7528 DAC. ; Wiring: Same as E05B1 (Fig 3-5-3, DAC IOY0, scope aux ADC IOY3). ",
    "V05WAVE": "; Alternate 2 square cycles at 25 percent high duty and 2 four-level stair cycles. Based on E05B1. See 03 for wiring and expected results.  DAC_PORT EQU 0600H",
    "V06LED2S": "; Add one LED every two seconds with 18.432 kHz CLK0. Based on E06O1. See 03 for wiring and expected results.  PIT_CH0 EQU 0600H",
    "V07LOOP": "; Loop back 16 bytes from 0000:3000 to 0000:4000 at 4800 baud, 8N1. Based on E07B2. See 03 for wiring and expected results.  USART_DATA EQU 0600H",
    "V08FIXED": "; Display 654321 from left to right. Based on E08B2. See 03 for wiring and expected results.  DIGIT_PORT EQU 0600H",
    "V08GROUP": "; Move the intact group 123 through four positions; wrap the whole group.  DIGIT_PORT EQU 0600H",
    "V09EDIT": "; Keys 0-D append, E deletes newest entry, F clears the display. Based on E09B1. See 03 for wiring and expected results.  DIGIT_PORT EQU 0600H",
    "V10FLASH": "; Keep the countdown controls and blink 0000 five times on completion.  DIGIT_PORT EQU 0600H",
    "P02CHK": "; SRAM on MY0 per Fig 3-2-4. Write and verify eight words at odd offsets. ; CHECK_STATUS: 1=verified, FFh=mismatch. BAD_OFFSET=first failing location. ",
    "P04EOC": "; ADC0809 IOY0, ADJ->IN0, 1MHz CLK, A/B/C grounded. ; 8255 IOY1, PC0<-EOC, PB->D0..D7. D7 alone means EOC timeout. ; Valid ADC: turn all LEDs on at >=90h, off at <=70h, hold between.",
    "P06DIV": "; PIT IOY0; 18.432kHz->CLK0; OUT0->MIR7; 8255 IOY1, PB->LEDs; D0 toggles every 5 seconds.  PIT_CH0 EQU 0600H",
    "P07SAFE": "; Loop back 8 bytes at 9600 8N1; bounded wait; STATUS=0/1/2 for OK/TX timeout/RX timeout.  USART_DATA EQU 0600H",
    "C0108CNT": "; Combo 01+08-Popcount: Read 8 switches on 8255 PC, display Hex on left 2 digits, parity (o/E) and count of 1-bits (0..8) on right. ; Wiring: 8255 IOY0 (PA=X1..X6, PB=A..Dp, PC0..PC7<-K0..K7, CW=89H).",
    "C0108ADD": "; Combo 01+08-Adder: Split 8-bit switch byte on 8255 PC into two 4-bit nibbles (K7..K4 and K3..K0), show both hex digits and their decimal sum (00..30) on 6-digit 7-seg. ; Wiring: 8255 IOY0 (CW=89H).",
    "C0106DIR": "; Combo 01+06-Dir: 8254 2Hz (0.5s) IRQ7 running LED controlled by 8255 PA switches (K0=1 run/0 pause, K1=0 left/1 right). ; Wiring: 8254 IOY0 (18.432kHz->CLK0, OUT0->MIR7); 8255 IOY1 (PA<-K0..K7, PB->D0..D7, CW=90H).",
    "C0108RSH": "; Combo 01+08-Quiz: 4-way switch buzzer responder on 8255 PC (K0..K3 players 1..4, K7 host reset), locks first winner and displays player number on 7-seg. ; Wiring: 8255 IOY0 (PA=X1..X6, PB=A..Dp, PC0..PC7<-K0..K7, CW=89H).",
    "C0105LVL": "; Combo 01+05-DC: Read 8-bit switches via 8255 PA, mirror to LED PB, and output directly to TLC7528 DAC as a programmable DC voltage source (00H..FFH). ; Wiring: DAC IOY0 (scope IOY3); 8255 IOY1 (PA<-K, PB->LED, CW=90H).",
    "C0208MAX": "; Combo 02+08-MinMax: Fill 16 bytes into external SRAM 8000:0000..000F, scan for max and min unsigned bytes, store at 0010H/0011H, display Max (left 2) and Min (right 2) in Hex on 7-seg. ; Wiring: SRAM MY0; 8255 IOY0.",
    "C0208REV": "; Combo 02+08-Reverse: Fill external SRAM 8000:0000..000F with 0..15, reverse copy to 8000:0020..002F, display first 6 reversed hex digits (F E D C B A) on 6-digit 7-seg. ; Wiring: SRAM MY0; 8255 IOY0.",
    "C0204EXT": "; Combo 02+04+06-Stats: 8254 2Hz IRQ7 triggers 16 ADC0809 samples into SRAM 8000:0000..000F, then stores Max, Min, Average into 8000:0010..0012 and VALUE. ; Wiring: SRAM MY0; ADC IOY0; 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7).",
    "C0308QUI": "; Combo 03+08-Responder: Dual-IRQ 2-player quiz responder. KK1+ (MIR6) = Player 1, KK2+ (MIR7) = Player 2. First press locks winner on 7-seg (P1/P2), PC Space resets, Esc exits. ; Wiring: 8255 IOY0; KK1+->MIR6, KK2+->MIR7.",
    "C0308ALM": "; Combo 03+08-BatchAlarm: Dual-IRQ piece counter on 7-seg. KK1+ (MIR6) increments count (00..99), KK2+ (MIR7) resets to 00; displays HI on left when count >= 10. ; Wiring: 8255 IOY0; KK1+->MIR6, KK2+->MIR7.",
    "C0306TIM": "; Combo 03+06+08-ReactionTimer: 8254 ~10ms (div=184) IRQ7 counts SS.CC on 7-seg; external pulse KK1+ (MIR6) toggles clear+start / stop+hold. Esc exits. ; Wiring: 8255 IOY0; 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7); KK1+->MIR6.",
    "C0401BAR": "; Combo 04+01-BarGraph: Sample ADC0809 IN0 and display voltage level as an 8-LED bar graph (0..8 contiguous lit LEDs from D0 up to D7) on 8255 PB. ; Wiring: ADC IOY0; 8255 IOY1 (PB->D0..D7, CW=90H).",
    "C0408TMP": "; Combo 04+08-Temp: Scale ADC0809 0..255 linearly to 00.0..99.9 temperature on right 3 digits of 7-seg; show H on left if >= 70.0, L if <= 20.0. ; Wiring: 8255 IOY0; ADC IOY1 (1MHz, IN0).",
    "C0408PKV": "; Combo 04+08+03-PeakVolt: ADC0809 peak-hold voltmeter on 6-digit 7-seg. Left 3 digits show peak voltage X.XX V, right 3 show live voltage X.XX V. KK1+ (MIR7) resets peak. Esc exits. ; Wiring: 8255 IOY0; ADC IOY1; KK1+->MIR7.",
    "C0407ALM": "; Combo 04+07-AlarmLog: Sample ADC0809; when sample >= 99H (~3.00V), transmit alarm marker H and 2-digit Hex over 8251 9600/8N1 loopback and print to console. Esc exits. ; Wiring: 8251 IOY0 (TXD->RXD); 8254 IOY1 (CH2); ADC IOY2.",
    "C0506TRI": "; Combo 05+06-Triangle: Hardware-timed 2Hz symmetric triangle wave via 8254 512Hz IRQ7 (18.432kHz / 36) stepping TLC7528 up/down by 2 across 256 samples. Esc exits. ; Wiring: DAC IOY0 (scope IOY3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7).",
    "C0506SIN": "; Combo 05+06-Sine: Hardware-timed 4Hz sine wave via 8254 256Hz IRQ7 (18.432kHz / 72) indexing 64-point sine table to TLC7528 DAC. Esc exits. ; Wiring: DAC IOY0 (scope IOY3); 8254 IOY1 (18.432kHz->CLK0, OUT0->MIR7).",
    "C0509DUT": "; Combo 05+06+09-DutyPWM: Keypad 1..9 sets DAC square wave duty cycle 10%..90% (default 50%), 7-seg shows duty (10..90), 8254 IRQ7 steps 100-slot PWM period to TLC7528. F exits. ; Wiring: 8255 IOY0; 8254 IOY1; DAC IOY2 (scope IOY3).",
    "C0509FRQ": "; Combo 05+06+09-FreqGen: Keypad 1..8 selects 8 frequency gears for TLC7528 sawtooth wave driven by 8254 IRQ7, 7-seg displays gear 1..8, F exits. ; Wiring: 8255 IOY0; 8254 IOY1; DAC IOY2 (scope IOY3).",
    "C0608TRF": "; Combo 06+08+03-TrafficDisp: 6-digit 7-seg traffic signal controller with countdown (EW green 15s -> yellow 3s -> NS green 15s -> yellow 3s), KK1+ (MIR6) toggles emergency all-red (rr--). Esc exits. ; Wiring: 8255 IOY0; 8254 IOY1; KK1+->MIR6.",
    "C0608ID": "; Combo 06+08+03-IDScroll: 6-digit student ID 345678 scrolls circularly across 6-digit 7-seg every 0.5s via 8254 IRQ7; KK1+ (MIR6) reverses scroll direction. Esc exits. ; Wiring: 8255 IOY0; 8254 IOY1; KK1+->MIR6.",
    "C0701CMD": "; Combo 07+01-LedCmd: PC console keys sent over 8251 9600/8N1 loopback control 8255 PB LEDs: 0..7 toggle D0..D7, A/a all on, C/c all off, Esc exits. ; Wiring: 8251 IOY0 (TXD->RXD); 8254 IOY1 (CH2); 8255 IOY2 (PB->LED, CW=90H).",
    "C0708SRL": "; Combo 07+08-Scroll: PC console hex chars (0..9, A..F) sent through 8251 9600/8N1 loopback shift left onto 6-digit 7-seg; Space clears display, Esc exits. ; Wiring: 8251 IOY0 (TXD->RXD); 8254 IOY1 (CH2); 8255 IOY2.",
    "C09SUM": "; Combo 09-Accumulator: Keypad continuous decimal accumulator. Enter 0..99 with 0..9, press A to add into running total (0..9999) shown on 7-seg, F resets total, C exits. ; Wiring: 8255 IOY0 (CW=81H).",
    "C09PWD2": "; Combo 09-SmartLock: 4-digit password lock (initial 2427) supporting password change (press D after PASS) and 3-failure lockout (shows Loc). F resets, C exits. ; Wiring: 8255 IOY0 (CW=81H).",
    "C10MODE": "; Combo 10-DualMode: Dual-mode count-up / count-down MMSS timer on 8254 1Hz IRQ7 + keypad + 7-seg. D switches mode (U=up / d=down shown on leftmost digit), 0..9 set minutes, A start/cancel, B pause/resume, C exits. ; Wiring: 8255 IOY0; 8254 IOY1.",
    "C0201CHK": "; Combo 02+01-EvenOdd: Split 00H..1FH into even bytes at SRAM 8000:0000..000F and odd bytes at 8000:0020..002F; K0 selects count display on 8255 PB LEDs. ; Wiring: SRAM MY0; 8255 IOY1 (PA<-K, PB->LED, CW=90H).",
    "C0207CHK": "; Combo 02+07-Checksum: Transfer 16 bytes from SRAM 8000:0000..000F via 8251 9600/8N1 loopback to 8000:0100..010F, compute TX/RX checksums at 0010H/0110H and print OK or ER. ; Wiring: SRAM MY0; 8251 IOY0 (TXD->RXD); 8254 IOY1 (CH2).",
    "C0301CNT": "; Combo 03+01-UpDownLED: Dual-IRQ 8-bit binary counter on 8255 PB LEDs. KK1+ (MIR6) increments, KK2+ (MIR7) decrements, wraps 00H..FFH. Esc exits. ; Wiring: 8255 IOY1 (PB->LED, CW=90H); KK1+->MIR6, KK2+->MIR7.",
    "C0308LAP": "; Combo 02+03+06+08-LapLog: 8254 1Hz IRQ7 counts MMSS on 7-seg; each KK1+ (MIR6) pulse logs current 16-bit elapsed seconds into external SRAM 8000:0000..001F (up to 16 words). Esc exits. ; Wiring: SRAM MY0; 8255 IOY0; 8254 IOY1; KK1+->MIR6.",
    "C0406AVG": "; Combo 04+06+08-AvgFilter: 8254 4Hz (0.25s) IRQ7 samples ADC0809 into a 4-sample ring buffer for moving-average filtering; 7-seg displays filtered Hex (left 2) and voltage X.XX V (right 3). Esc exits. ; Wiring: 8255 IOY0; 8254 IOY1; ADC IOY2.",
    "C0508STP": "; Combo 05+06+09-StairSteps: Keypad 2..8 sets DAC staircase step count (2..8 levels, default 4), 8254 IRQ7 steps TLC7528, 7-seg displays current step count, F exits. ; Wiring: 8255 IOY0; 8254 IOY1; DAC IOY2 (scope IOY3).",
    "C0601BLN": "; Combo 01+06-Pattern: 8254 2Hz IRQ7 drives 4 selectable LED patterns via 8255 PA K1:K0 (00 left-shift, 01 right-shift, 10 55H/AAH alternate, 11 all-blink). Esc exits. ; Wiring: 8254 IOY0 (18.432kHz->CLK0, OUT0->MIR7); 8255 IOY1 (PA<-K, PB->LED, CW=90H).",
    "C0706CMD": "; Combo 06+07+08-RemoteTimer: Single 8254 drives CH0 (1Hz IRQ7) and CH2 (9600 baud for 8251); PC keys S(Start), P(Pause), R(Reset) pass through 8251 loopback to control 4-digit decimal second counter on 7-seg. Esc exits. ; Wiring: 8251 IOY0; 8254 IOY1; 8255 IOY2.",
    "C09MULD": "; Combo 09-Multiplier: Single-digit decimal multiplier on keypad & 7-seg. Enter 0..9, press A for multiply, enter second 0..9, press E to show 2-digit product (00..81), F clears, C exits. ; Wiring: 8255 IOY0 (CW=81H).",
    "C09EDIT2": "; Combo 09-MirrorEdit: Keypad 0..9 shifts digits left on 6-digit 7-seg, E backspaces rightmost digit, A mirrors/reverses all 6 display slots, F clears, C exits. ; Wiring: 8255 IOY0 (CW=81H)."
  },
  "sourceNotes": {
    "E01B1": "A 口读、B 口原样输出",
    "E01O1": "全 1 退出",
    "E01O2": "K0 选高/低四位",
    "E01O3": "K1K0 查四项灯码表",
    "V01K23": "K3:K2=00/01/10/11 → 00/F0/0F/FF。沿用图 3-1-4",
    "E02B1": "8000:0000 写 16 个规则字",
    "E02O1": "从奇偏移 0001 写字",
    "E02O2": "0000 起逐字节写 00H…0FH",
    "V02BYTES": "写 8000:0010…001F，期望为 20H…2FH；图 3-2-4",
    "E03B1": "IRQ7 每次打印 7",
    "E03B2": "双中断红绿灯、IRQ6 可抢占 IRQ7",
    "E03O1": "IRQ6/7 各选一方向，主循环持续移灯",
    "V03SHIFT": "初始 D0；每按一次只走一格，KK1 往 D7 方向，KK2 反向；图 3-3-4 + 3-1-4",
    "E04B1": "软件延时后用 VALUE 查看结果",
    "E04O1": "延时并输出 8 位 LED",
    "E04O2": "PC0 查询 EOC，先低后高",
    "E04O3": "EOC 经 IRQ7，读值并输出",
    "V04LEVEL": "IN3、PC0 查询；VALUE 保留原码，≥80H 全亮，低于则全灭",
    "E05B1": "四波形依次循环，周期数、阶数可配",
    "E05O1": "KK1 切波形",
    "V05WAVE": "两周期 25% 高电平方波，接两周期 4 阶阶梯，循环",
    "E06B1": "KK1 按 5 次打印 M",
    "E06B2": "两级方式 3，输出周期 1 秒",
    "E06O1": "1 秒增加一盏灯，8 秒全亮",
    "V06LED2S": "每 2 秒增加一盏灯。接线同 E06O1；2/4/6 秒是 01/03/07H",
    "E07B1": "1200、8N1，循环发送 55H",
    "E07B2": "9600、8N1，自收发 10 字节",
    "E07O1": "9600、8E1 传 a…z；按帧错/溢出/奇偶错报告 F/O/P",
    "V07LOOP": "4800、8N1、16 字节。图 3-7-7；运行前填 0000:3000…300F，",
    "E08B1": "0 到 9 从右往左移动",
    "E08B2": "稳定显示 123456",
    "E08O1": "开关控制各位学号",
    "E08O2": "每秒右移 123，单个数字跨最右边会回到最左",
    "V08FIXED": "稳定显示 654321，图 3-8-3，检验位序和段码",
    "V08GROUP": "同 E08O2 接线，123 始终相邻，整组到最右后一拍回最左",
    "E09B1": "输入不断右侧补入，旧数字左移",
    "E09O1": "最近键来回移动，F 退出",
    "V09EDIT": "0…D 输入，E 退格，F 清屏，图 3-8-3",
    "E10B1": "输入 01…99 分钟，A 启动/取消，B 暂停/继续，C 熄屏退出，",
    "V10FLASH": "到 0000 闪 5 次",
    "C0207RAM": "用外部 SRAM 做串口回环的源区和目标区",
    "C0405DAC": "用 ADC 采 ADJ，原样将 8 位值输出到 DAC",
    "C0408ADC": "ADC0809 采样值实时显示在数码管上（左 2 位十六进制，右 3 位电压 X.XX V）",
    "C0609SW": "正计时秒表 MMSS（实验 10 倒计时的正计时变形）",
    "C0308CNT": "8259 双中断 00..99 加减计数器，数码管最右两位实时显示",
    "C0105DAC": "用 8255 开关 K1:K0 实时切换 DAC 四种波形（00锯齿/01方波/10三角/11阶梯）",
    "C0108HEX": "读取 8 位开关 K0..K7，数码管左 2 位显示十六进制、右 3 位显示十进制 000..255",
    "C0306RUN": "8254 1Hz 定时流水灯 + KK1+ 中断切换左/右移方向",
    "C0406ADC": "8254 1Hz 定时触发 ADC0809 周期采样，更新 VALUE 并输出 8 位 LED",
    "C0709SER": "矩阵键盘按键（0..F）经 8251（9600/8N1）回环收发后左移显示在数码管上",
    "C10CLK": "24 小时电子钟 HH.MM.SS（带小数点分隔，A 启停、B 清零、D 调时、E 调分、C 退出）",
    "C0601TRF": "模拟十字路口交通灯（东西/南北红黄绿循环+黄灯闪烁，KK1 紧急全红）",
    "C0609MUS": "电子琴（矩阵键盘 1..7 中音、8..E 高音、0 静音、F 退出，数码管显示音符）",
    "C0509WAV": "键盘选波形发生器（1 锯齿、2 方波、3 三角、4 正弦，数码管同步显示波形号）",
    "V05SIN": "64 点查表正弦波发生器（TLC7528 输出光滑正弦波）",
    "C0408ALM": "数字电压表 + 超限报警（右侧显示 X.XX V，超过 3.00V 时左侧显示 HI）",
    "C09CALC": "简易两位十进制加减计算器（0..9 输入，A 加、B 减、E 等于、F 清零，支持负号）",
    "C09LOCK": "4 位密码锁（预设密码 2427，输入显示 ----，A 验证显示 PASS/Err，F 清除，C 退出）",
    "C0710PRN": "PC 控制台打字经 8251（9600/8N1）回环收发并实时打印到输出区（Esc 退出）",
    "C0609MS": "0.01 秒（10ms）高速百分秒表 SS.CC（A 启/清，B 暂停/继续，C 退出）",
    "C0102SW": "8255 开关状态变化记录 16 次存入外部 SRAM 8000:0000..000F，同步 LED 显示",
    "C0204ADC": "ADC0809 连续采样 16 点存入外部 SRAM 8000:0000..000F，平均值存 VALUE 与 0010H",
    "C0205DAC": "在外部 SRAM 8000:0000..00FF 生成 256 点三角波表，再循环读取驱动 TLC7528 DAC",
    "C0208SEG": "从外部 SRAM 8000:0000..0005 读取 6 个数字实时显示在六位数码管（启动预填 345678）",
    "C0209KEY": "矩阵键盘输入序列（最多 16 键）记录到外部 SRAM 8000:0000..000F 并同步左移显示，F 退出",
    "C0103FRZ": "开关直控 LED，按 KK1+（MIR7）冻结/解冻当前 LED 显示，Esc 退出",
    "C0304TRG": "按 KK1+（MIR7）手动触发一次 ADC0809 采样，更新 VALUE 并锁存到 8 位 LED，Esc 退出",
    "C0307TX": "按 KK1+（MIR7）触发 8251（9600/8N1）发送 '0'..'9'，回环接收后打印到屏幕，Esc 退出",
    "C0308MOV": "双脉冲手动循环移动数码管上的 \"123\"（KK1+ 右移，KK2+ 左移），Esc 退出",
    "C0309CLR": "矩阵键盘输入左移显示，按 KK1+（MIR7）一键清屏，Esc 退出",
    "C0407SER": "ADC0809 采样经 8251（9600/8N1）回环收发，并在屏幕上实时打印两位十六进制值，Esc 退出",
    "C0506PIT": "8254 硬件精确定时中断（IRQ7）逐点驱动 TLC7528 DAC 输出 2Hz 锯齿波，Esc 退出",
    "C0508DSP": "KK1+（MIR7）切换 DAC 四种波形，同时数码管最右位实时显示波形编号 1..4，Esc 退出",
    "C0607SER": "同片 8254 通道 0（1Hz→MIR7）与通道 2（9600 波特率）共存，每秒串口自收发 'A'..'Z' 打印",
    "C0708HEX": "PC 控制台打字经 8251（9600/8N1）回环收发，数码管最右两位显示收到字节的十六进制码",
    "C0406SEG": "8254 1Hz 定时采样 ADC0809，数码管左 2 位显示十六进制、右 3 位显示十进制 000..255",
    "C0106SPD": "用 8255 开关 K0 动态切换 8254 流水灯速度（K0=0 为 1Hz 慢速，K0=1 为 4Hz 快速）",
    "C0409THR": "矩阵键盘设定电压阈值（1..5 对应 1V..5V），左显阈值与超限标志 H，右显实时电压 X.XX V",
    "C0808BND": "数码管 \"123\" 每秒乒乓往返移动（0→1→2→3→2→1→0），Esc 退出",
    "C10TIMER": "直接输入 4 位 MMSS 的秒级倒计时器（如 0015 即 15 秒；A 启停、B 暂停/继续、C 退出）",
    "C0104SW": "开关控制 ADC 采样门控与输出模式（K0=1 采样显示，K0=0 冻结；K1=1 反相 LED）",
    "C0107SW": "8255 开关状态变化经 8251（9600/8N1）回环发送，收到后驱动 8 位 LED",
    "C0109MOD": "PC4 开关切换键盘显示模式（PC4=0 左移历史，PC4=1 只显示最新按键），PC0..3 接键盘",
    "C0110LCK": "实验十倒计时 + PC4 硬件键盘锁（PC4=1 锁定按键并在最右位显示 L，计时照常）",
    "C0203CNT": "每按一次 KK1+（MIR7）将序号 01H..10H 存入外部 SRAM 8000:0000..000F（满 16 次退出）",
    "C0206TIM": "8254 1Hz 中断每秒写入序号 01H..10H 到外部 SRAM 8000:0000..000F（16 秒完成）",
    "C0210LOG": "秒表 + 计圈记录仪（A 启/清，B 将当前秒数以 16 位字记录到 SRAM，D 暂停，C 退出）",
    "C0305BI": "双脉冲双向切换 DAC 四种波形（KK1+ 下一波形，KK2+ 上一波形），Esc 退出",
    "C0310EXT": "倒计时器 + 外部单脉冲 KK1+（MIR6）直接暂停/继续，8254 占 MIR7",
    "C0410ALM": "倒计时器 + ADC 实时监测，超阈值（≥80H）在数码管第 6 位点亮报警标志 H",
    "C0507CMD": "PC 控制台输入 '1'..'4' 经 8251（9600/8N1）回环控制 DAC 切换锯齿/方波/三角/正弦",
    "C0510BP": "倒计时器归零时驱动 DAC 输出报警锯齿波（按 A 停止报警并复位，C 退出）",
    "C0610REV": "0.5 秒快进双倍速倒计时器（8254 CH0 初值 9216 产生 2Hz 节拍，到零闪 3 次）",
    "C0710RPT": "倒计时器 + 状态事件（S启动/P暂停/R继续/X取消/D归零）经 8251 回环打印到屏幕",
    "C246LOG": "三模块 02+04+06：8254 1Hz 定时采样 ADC 连续 16 秒写入 SRAM 8000:0000..000F",
    "C279LOG": "三模块 02+07+09：键盘按键经 8251 回环收发，显示在数码管并顺序存入 SRAM",
    "C368MOV": "三模块 03+06+08：8254 1Hz 循环移动数码管 \"123\"，KK1+（MIR6）实时反转移动方向",
    "C478MON": "三模块 04+07+08：ADC 采样在数码管显电压 X.XX V，并经 8251 回环打印十六进制码",
    "C569GEN": "三模块 05+06+09：键盘选波形 1..4，8254 硬件中断（256Hz）精确驱动 DAC，数码管显编号",
    "C1468SYS": "四模块 01+04+06+08：PC4 开关切采样频率（1Hz/4Hz），8254 定时采 ADC，数码管显十六进制+电压",
    "P02CHK": "排错与验证：SRAM 奇偏移 8000:0011 起连续写字并自动回读校验（CHECK_STATUS / BAD_OFFSET）",
    "P04EOC": "排错与验证：ADC0809 PC0 查询 EOC 双段超时保护 + 70H/90H 双阈值回差报警",
    "P06DIV": "排错与验证：8254 1Hz 硬件节拍 + 软件累加分频实现每 5 秒翻转 D0",
    "P07SAFE": "排错与验证：8251 串口回环 8 字节有界等待，区分发送/接收超时状态（STATUS=0/1/2）",
    "C0108CNT": "用 8255 C 口读取 8 位开关，数码管左显开关十六进制、右显 1 的个数（0..8）及奇偶标志 o/E",
    "C0108ADD": "读取 8255 C 口高低半字节（0..15），数码管左显两个十六进制加数、右两位显十进制和（00..30）",
    "C0106DIR": "8254 0.5 秒定时中断驱动 LED 流水灯，K0 控制启停（1 运行/0 暂停），K1 控制左右移方向，Esc 退出",
    "C0108RSH": "用 8255 C 口 K0..K3 模拟四路抢答开关、K7 作主持人复位，最先拨高者锁存并在数码管显示编号 1..4",
    "C0105LVL": "用 8255 A 口读取 8 位开关值，原样送往 TLC7528 DAC 输出可调直流电平，并同步回显到 B 口 LED",
    "C0208MAX": "向外扩 SRAM 8000:0000..000F 写入 16 字节测试数据，遍历求出最大值与最小值并在数码管分两侧十六进制显示",
    "C0208REV": "将外扩 SRAM 8000:0000..000F 的 16 个单数字逆序拷贝到 8000:0020..002F，并在六位数码管显示目标区前 6 个数字",
    "C0204EXT": "8254 0.5 秒节拍触发 ADC0809 采 16 点存入外扩 SRAM 8000:0000..000F，将最大值、最小值与均值分别存入 0010H..0012H",
    "C0308QUI": "KK1+（MIR6）代表 1 号选手、KK2+（MIR7）代表 2 号选手，先按者锁定并在数码管显示 P1/P2，主机按空格复位、Esc 退出",
    "C0308ALM": "KK1+（MIR6）计件加 1、KK2+（MIR7）清零计数，数码管右两位显 00..99，满 10 件时左侧点亮 HI 报警，Esc 退出",
    "C0306TIM": "8254 约 10ms 中断（MIR7）累计百分秒 SS.CC，按 KK1+（MIR6）依次切换清零启动/停止锁定，数码管实时显示",
    "C0401BAR": "ADC0809 采集 ADJ 模拟电压，将 00H..FFH 映射为 0..8 颗连续点亮的 LED 光柱条（非二进制位显示）",
    "C0408TMP": "将 ADC0809 的 0..5V 模拟电压线性标度变换为 00.0..99.9 度显示在数码管右侧，高于 70.0 显示 H、低于 20.0 显示 L",
    "C0408PKV": "ADC0809 实时采样，数码管左三位保持历史最高电压 X.XX、右三位显示当前电压 X.XX，按 KK1+（MIR7）清除峰值",
    "C0407ALM": "ADC0809 定时采样，当原码达到或超过 99H（约 3.0V）时，经 8251（9600/8N1）回环发送 H 告警前缀及两位十六进制码并打印",
    "C0506TRI": "用 8254 512Hz 定时中断（IRQ7）逐点驱动 TLC7528 DAC 上升/下降，精确输出 2Hz 对称三角波，Esc 退出",
    "C0506SIN": "用 8254 256Hz 定时中断（IRQ7）逐点查 64 点正弦表驱动 TLC7528，精确输出 4Hz 光滑正弦波，Esc 退出",
    "C0509DUT": "矩阵键盘 1..9 设定 DAC 方波占空比（10%..90%，默认 50%），8254 定时推进相位，数码管显示两位百分比，F 退出",
    "C0509FRQ": "矩阵键盘 1..8 选择 8 档硬件定时频率驱动 TLC7528 锯齿波（步长查表），数码管显示当前档位 1..8，F 退出",
    "C0608TRF": "8254 1Hz 中断驱动东西/南北四相位交通信号倒计时（数码管显示相位代号 E/n、绿/黄相与剩余秒数），KK1+（MIR6）切换紧急全红",
    "C0608ID": "六位数码管每 0.5 秒将六位学号 345678 整体循环移位一格，按 KK1+（MIR6）实时反转滚动方向，Esc 退出",
    "C0701CMD": "PC 控制台输入 0..7 经 8251（9600/8N1）回环翻转对应 LED D0..D7，输入 A 全亮、C 全灭，Esc 退出",
    "C0708SRL": "PC 控制台输入 0..9 或 A..F，经 8251（9600/8N1）回环接收后在六位数码管左移滚动显示，空格清屏，Esc 退出",
    "C09SUM": "矩阵键盘 0..9 输入两位十进制数，按 A 累加到总和并在数码管显示四位总和（0000..9999），F 清零，C 退出",
    "C09PWD2": "4 位密码锁（初始 2427），输入掩码显示 ----，A 验证（PASS/Err），验证通过后按 D 重设新密码，连错 3 次锁定显示 Loc，F 复位",
    "C10MODE": "8254 1Hz 中断 + 矩阵键盘 + 六位数码管：D 键切换正计时（U）/倒计时（d）模式，0..9 输初值，A 启停，B 暂停继续，C 退出",
    "C0201CHK": "将 00H..1FH 按偶/奇数分别写入 SRAM 8000:0000 与 8000:0020，由 K0 选择在 LED 上查看偶数组或奇数组数量",
    "C0207CHK": "将 SRAM 8000:0000..000F 经 8251（9600/8N1）回环传至 8000:0100..010F，把收发校验和写入 0010H/0110H 并打印 OK/ER",
    "C0301CNT": "KK1+（MIR6）使 8 位 LED 二进制计数加 1，KK2+（MIR7）使计数减 1，两端自动回卷，Esc 退出",
    "C0308LAP": "8254 1Hz 秒表在数码管显示 MMSS，每按一次 KK1+（MIR6）将当前秒数（16 位字）记入外扩 SRAM 8000:0000 起最多 16 条",
    "C0406AVG": "8254 4Hz（0.25 秒）定时触发 ADC0809 采样，对最近 4 次样本求算术平均滤波，数码管左显滤波原码、右显 X.XX V",
    "C0508STP": "矩阵键盘 2..8 在线设定 TLC7528 阶梯波阶数（默认 4 阶），8254 定时推进台阶，数码管显示阶数，F 退出",
    "C0601BLN": "8254 0.5 秒定时中断驱动 8255 B 口 LED，K1:K0 四种组合切换单灯左移、单灯右移、奇偶交替(55H/AAH)与全亮全灭闪烁",
    "C0706CMD": "同片 8254 驱动 CH0（1Hz 中断）与 CH2（9600 波特率），PC 控制台发 S/P/R 经 8251 回环远程控制数码管 0000..9999 秒计数",
    "C09MULD": "矩阵键盘输入两个 0..9 一位数（A 为乘号），数码管同步显示乘数与被乘数，按 E 计算显示两位十进制乘积（00..81），F 清零，C 退出",
    "C09EDIT2": "矩阵键盘 0..9 录入左移显示，E 退格删除最右位，A 将当前六位显示内容整串左右镜像翻转，F 清屏，C 退出"
  },
  "comboPairs": [
    [
      "01+02",
      "C0102SW"
    ],
    [
      "01+03",
      "C0103FRZ"
    ],
    [
      "01+04",
      "C0104SW"
    ],
    [
      "01+05",
      "C0105DAC"
    ],
    [
      "01+06",
      "C0106SPD"
    ],
    [
      "01+07",
      "C0107SW"
    ],
    [
      "01+08",
      "C0108HEX"
    ],
    [
      "01+09",
      "C0109MOD"
    ],
    [
      "01+10",
      "C0110LCK"
    ],
    [
      "02+03",
      "C0203CNT"
    ],
    [
      "02+04",
      "C0204ADC"
    ],
    [
      "02+05",
      "C0205DAC"
    ],
    [
      "02+06",
      "C0206TIM"
    ],
    [
      "02+07",
      "C0207RAM"
    ],
    [
      "02+08",
      "C0208SEG"
    ],
    [
      "02+09",
      "C0209KEY"
    ],
    [
      "02+10",
      "C0210LOG"
    ],
    [
      "03+04",
      "C0304TRG"
    ],
    [
      "03+05",
      "C0305BI"
    ],
    [
      "03+06",
      "C0306RUN"
    ],
    [
      "03+07",
      "C0307TX"
    ],
    [
      "03+08",
      "C0308MOV"
    ],
    [
      "03+09",
      "C0309CLR"
    ],
    [
      "03+10",
      "C0310EXT"
    ],
    [
      "04+05",
      "C0405DAC"
    ],
    [
      "04+06",
      "C0406ADC"
    ],
    [
      "04+07",
      "C0407SER"
    ],
    [
      "04+08",
      "C0408ADC"
    ],
    [
      "04+09",
      "C0409THR"
    ],
    [
      "04+10",
      "C0410ALM"
    ],
    [
      "05+06",
      "C0506PIT"
    ],
    [
      "05+07",
      "C0507CMD"
    ],
    [
      "05+08",
      "C0508DSP"
    ],
    [
      "05+09",
      "C0509WAV"
    ],
    [
      "05+10",
      "C0510BP"
    ],
    [
      "06+07",
      "C0607SER"
    ],
    [
      "06+08",
      "C0808BND"
    ],
    [
      "06+09",
      "C0609SW"
    ],
    [
      "06+10",
      "C0610REV"
    ],
    [
      "07+08",
      "C0708HEX"
    ],
    [
      "07+09",
      "C0709SER"
    ],
    [
      "07+10",
      "C0710RPT"
    ],
    [
      "08+09",
      "C09CALC"
    ],
    [
      "08+10",
      "C10TIMER"
    ],
    [
      "09+10",
      "C10CLK"
    ]
  ],
  "guides": {
    "12": {
      "file": "12_补充模板与版本核对.txt",
      "body": "﻿补充模板与版本核对\n==================\n主资料夹 ASM 现已整合为 104 份（原 100 份 + 4 份补充边界模板 P02CHK/P04EOC/P06DIV/P07SAFE），\n“补充练习ASM”目录同时保留这 4 份独立拷贝，均已接入网页智能识别与资料查阅检索。\n\n四份独立可汇编模板\nP02CHK.ASM   SRAM 奇址写字 + 自动回读\n  图 3-2-4，SRAM 用 MY0。写 8 个字到 8000:0011…0020。\n  预期为 1234H、1335H、1436H、1537H、1638H、1739H、183AH、193BH。\n  Memory 首两字节 34 12，末两字节 3B 19。ADD SI,2 维持奇地址。\n  CHECK_STATUS=1 表示一致，FFH 表示不一致，BAD_OFFSET 记录首个坏字地址。\n  想人为制造错误：在第一次进入 VERIFY_WORD 时停住，改 8000:0015\n  的低字节，再继续。预计 CHECK_STATUS=FFH，BAD_OFFSET=0015H。\n\nP04EOC.ASM   EOC 两段超时 + 双阈值回差报警\n  图 3-4-3：ADC IOY0，CLK=1MHz，ADJ→IN0，A/B/C→GND。\n  再按图 3-1-4 接 8255 总线，CS→IOY1，PB→LED，EOC→PC0，使用 99H。\n  展示样本 70H、80H、90H、80H、70H 时的灯码：00/00/FF/FF/00H。\n  等不到低或高时只亮 D7，继续尝试，不把旧读数当成新值。\n  PUBLIC RAW_SAMPLE、SAMPLE_ERROR、ALARM_LATCH 可加到监控。\n  SAMPLE_ERROR=1 一直没见低，=2 有低但没见高，=0 最新一轮成功。\n  2000 是查询次数，不代表固定毫秒数。不同实物上须查 EOC 可见性。\n\nP06DIV.ASM   每 5 秒翻转 D0\n  接法同 E06O1：8254 IOY0，18.432kHz→CLK0，OUT0→MIR7；\n  8255 IOY1，PB→LED。1 秒硬件节拍 + 5 次软件计数。\n  上电初始灭，5 秒后亮，10 秒后灭，15 秒后亮。Esc 退出。\n  如题目改每 10 秒，只改 TICKS_PER_TOGGLE。该计数变量为字节，练习范围 1…255。\n  每 5 秒翻转一次，完整的亮灭周期是 10 秒。\n\nP07SAFE.ASM  有界串口回环\n  图 3-7-7：8251 IOY0，8254 IOY1，CH2 板内时钟，TXD→RXD。\n  9600、8N1，填入 0000:3000…3007，与 0000:4000…4007 逐字节比较。\n  正常 STATUS=0、RECEIVED=8。无 TxRDY 为 1；发出后无 RxRDY 为 2。\n  先验正常，再断电摘掉回环线后复测。查询次数只提供上界；\n  有精确规定的实际超时时长时，应接定时器或另用可用节拍。\n\n发现长得很像的多个版本怎么办\n  本资料夹“ASM”（104 份）和另一个目录 TDX-PITE-Helper 的早期导出内容并非同一批。\n  对 Helper 的 70 份静态导出，汇编检查发现 3 份报错，均为\n  将保留的寄存器名 DL 用作标签（DL: LOOP DL）。\n    导出 combo01_ad_seg       → 主资料用 C0408ADC\n    导出 combo03_sw_da        → 主资料用 C0105DAC\n    导出 combo07_8259_seg_cnt → 主资料用 C0308CNT 作起点\n  最后一组行为不同：C0308CNT 的两键是加和减；题目要“加和清零”，\n  改 IRQ7 的事件动作，保留显示和中断恢复。若必须修原导出，用\n  延时标签例如 DELAY_LOOP: / LOOP DELAY_LOOP，两个引用一起改。\n  主资料夹全部 104 份（含本页 4 份）均通过 12 项 ASM 排雷体检与本地 MASM 兼容检查。\n  补充模板用 16 位指令仿真并注入 I/O/IRQ，覆盖回读不符、两类 EOC\n  超时、串口收发超时、计时初始边沿及前 15 拍。\n  TDX-PTE 的打开、加载、与板上时钟/布线配合仍需实际验收。\n\n同名功能的边界先对题目\n  C10TIMER     秒十位 >5 时拒绝启动，原输入保留在录入状态。\n  C0408ALM     比较实际为 VALUE >= 99H（约 3.00V），等于也亮 HI。\n               要求严格大于原码时，用 JBE 跳过报警；电压需按实物校验。\n  C0409THR     键 1…5 对应 51/102/153/204/255。键 5 对应满量程 FFH，\n               在实物上应检查 ADJ 能否达到满量程。\n  C0609MS      初值 184，实际节拍约 9.9826ms，适合练百分秒显示；\n               题目要求精确 10ms 时，可用 1MHz 给 8254 CLK0、\n               方式 2 初值 10000，但要同时改线。\n  E08O2/V08GROUP/C0808BND\n               三份分别对应逐位跨屏、整组回起点、整组往返。观察最右后一拍。\n"
    },
    "01": {
      "file": "01_先看这里.txt",
      "body": "﻿TDX-PITE 微机接口上机复习资料\n=============================\n\n第一次用，只走这条线\n1. 打开 02_接线手册.txt 的实验 1，配合 FIG/P48.png 在实验箱上找插孔。\n2. 断电接线，核完再通电。TDX-PTE 里打开 ASM/E01B1.ASM，选汇编语言，\n   编译链接并加载。看到加载成功后点击运行，拨 K0、K7，看 D0、D7。\n3. 再跑 E01O2.ASM。先在纸上说明 TEST AL,01H 看的是哪位、两组灯码\n   各会点亮什么。跑完改一个要求，自己说出怎样测才知道改对了。\n4. 第二次练习跑 E03B1，再跑 E06O1；先证明 MIR7 中断能进，再看定时。\n5. 第三次跑 E08B2 再跑 E09B1；先让六位正常显示，再验证键盘和去抖。\n6. 综合先做 E08O2，再拆 E10B1 的输入、计时、显示三部分。\n\n资料怎么找\n  01_【双击打开】考场助手.html\n                   离线单文件助手（根目录提供 00_【双击打开】微机接口考场助手.html，\n                   Win7 老浏览器可用 02_【Win7机房专用】考场助手.hta）：\n                   104 份主模板 + 24 份保底 + 6 份模块、智能识题改参、排雷体检、72 条排障与 40 题演练\n  02 接线手册       总线 + 功能线 + 图号 + 上箱验收\n  03 题库与源码     29 个原题、12 份完整变形、59 份跨实验组合与 4 份补充边界模板（共 104 份）\n  04 组合题全表     45 对题目索引、逐根接线和多模块题\n  05 代码块与速查   控制字、时间公式、可插入片段和按现象排错\n  06 上机练习单     能动手验收的任务与典型边界\n  07 万能子程序     进制转换、ADC 电压换算、屏幕打印、非阻塞串口等 8 个子程序\n  08 高频考点攻略   10 大考场改题套路、芯片位图、音阶初值表、常用字母段码表\n  09 台架验收       十题最小验收、U 盘联机检查、故障定位记录\n  10/11 限时模拟    纯文本盲做题与独立答案（网页「考前演练」内含 40 道分专题自检题）\n  12 补充与核对     四份边界模板、版本差异与容易漏掉的边界\n  13 汇编速练       十个基础动作和八道纸笔自测\n  补充练习ASM      四份独立边界练习源码（已并入主库 104 份与网页检索）\n  ASM / BAODI / MODULES\n                   E01B1 表示实验 1 基础 1，O 表示选做，V 表示高频变形，C 表示组合，P 表示边界练习；\n                   BAODI 为 24 份单功能保底源码，MODULES 为 6 份扩展模块源码。\n                   全部为独立源文件，文件名为短 ASCII，正文含中文分块注释（GBK / CRLF）。\n  FIG              关键原讲义页的图片。P48 指 PDF 第 48 页。\n  原讲义 PDF        其印刷页码 +5 = PDF 页序。\n\n遇到一道新题，用四行写出要求\n  何时触发：一直查询 / 实体开关 / 定时 / 串口就绪 / ADC 转换完成\n  读什么：开关掩码 / 键值 / 采样码 / 内存 / 串口字节\n  留什么：灯码 / 计数器 / 波形编号 / 显示缓冲 / 内存\n  输出什么：LED / 数码管 / 示波器 / 屏幕字符 / 串口 / 内存\n\n例：每隔 2 秒多亮一盏灯。定时触发 → 取旧灯码 → 左移后最低位置 1\n→ 写 8255 B 口。基于 E06O1，只改分频初值，接线保持一致。\n2、4、6 秒的期望灯码分别是 01H、03H、07H，对应 D0、D1、D2 依次亮起。\n\n复习顺序\n  先做实验 1；联机与接线跑通比读完整套汇编更紧迫。\n  接着做实验 3、6、8、9、10；这几项能拆出定时、事件、显示、输入控制。\n  最后把实验 2、4、5、7 各跑一次，熟悉内存、变量、示波器的验收路径。\n  考前从同一支 U 盘在实际实验机走一遍。建议先复制到可写的短英文路径，\n  否则软件在源码目录生成目标文件时可能遇到路径或写入问题。\n  考试现场能查阅的文件和可带内容以老师通知为准。\n\n验证边界\n  E 文件以 2026 版实验代码为底，统一段结构、补充中文分块注释并转为 GBK/CRLF 交付。\n  V/C/P 为复习变形与组合推演模板，不是历年真题或命题预测。\n  全部 104 份主模板、24 份保底与 6 份扩展模块均已通过 12 项 ASM 排雷体检与本地 MASM 兼容校验。\n  四份补充还模拟验证了主要分支。TDX-PTE 联机及实物时序仍按 09 验收。\n  除有明确文件名和验收步骤的题，其余题提供实现方向和复用入口。\n"
    },
    "02": {
      "file": "02_接线手册.txt",
      "body": "TDX-PITE 接线手册\n=================\n所有改线均在断电后进行。表里箭头表示两端要连在一起。有些接口上的\nWR/RD/CS 丝印未带 #，照讲义接。先看图找插孔，逐根确认后再上电。\n\n怎么看一张图\n  总线线束：系统总线的 XD、XA、IOW#/IOR# 和片选，一组组连到芯片。\n  功能线：芯片的 PA/PB、时钟 CLK、输出 OUT、MIR 或各设备输入。\n  电平和时钟：系统总线上的 CLK 为 1 MHz，串口实验的 1.8432M 为 1.8432 MHz。\n  定时点灯用 18.432KHz。+5V、GND 或板载上拉按图处理。\n  完成后读出每条额外功能线，例如“8254单元 OUT0 接系统总线 MIR7”。\n\n地址表（讲义表 2-5，FIG/P40.png）\n  片选  地址窗口          基址\n  IOY0  0600H–063FH       0600H\n  IOY1  0640H–067FH       0640H\n  IOY2  0680H–06BFH       0680H\n  IOY3  06C0H–06FFH       06C0H（A/D转换单元通常用此片选）\n  8255 输入/输出 A/B/C/控制口 = 基址 + 0/2/4/6；配 XA1→A0、XA2→A1。\n  8254 通道 0/1/2/控制口 = 基址 + 0/2/4/6；地址线接法同上。\n  8251 数据/状态或控制口 = 基址 + 0/2；配 XA1→A0。\n  系统主 8259 命令/掩码 20H/21H，系统从片 A0H/A1H。\n  ADC0809 或 TLC7528 按各自图使用所选基址；ADC 的通道由 A/B/C 硬件选择。\n  同一扩展片选只分给一个独立接口单元。换 CS 后程序里对应的端口地址也一起换。\n  同一只 8255 做两件事时，共用一套端口和控制字，并逐位确认接线可共存。\n\n1  8255单元与开关及LED显示单元 · 图 3-1-4 · FIG/P48.png\n  系统总线 XD0…XD7→8255单元 D0…D7；XA1→A0、XA2→A1；\n  IOW#→WR、IOR#→RD、IOY1→CS。\n  开关及LED显示单元 K0…K7→8255单元 PA0…PA7；\n  8255单元 PB0…PB7→开关及LED显示单元 D0…D7。\n  默认 A=0640H、B=0642H、控制=0646H；方式 0 控制字 90H。\n  验收：K0、K7 分别能控制 D0、D7。先验证两端再查中间位。\n\n2  SRAM单元 · 图 3-2-4 · FIG/P50.png\n  系统总线 XA1…XA15→SRAM单元 A0…A14；XD0…XD15→D0…D15；\n  BLE#→BLE#、BHE#→BHE#；MWR#→WR、MRD#→RD、MY0→CS。\n  使用内存指令 MOV [SI],AX/AL。基础题查看 8000:0000…001F。\n  验收：规则字 0000H、0001H、0002H 在 Memory 区字节顺序为 00 00 01 00 02 00。\n\n3  8259 · 图 3-3-2、3-3-4 · FIG/P57.png、FIG/P58.png\n  单中断：单次脉冲单元 KK1+→系统总线 MIR7。按三下，联机结果区出现三个选定字符。\n  双中断：单次脉冲单元 KK1+→系统总线 MIR6、KK2+→系统总线 MIR7。\n  若要点灯，按实验 1 另接 8255单元与开关及LED显示单元。\n  MIR6/MIR7 在本讲义和模板分别用 0EH/0FH 向量。系统主片 20H/21H。\n  双中断原题验收：单独按两键都正确，再检查 IRQ6 是否能抢占 IRQ7。\n\n4  A/D转换单元 · 图 3-4-3 · FIG/P60.png\n  系统总线 XD0…XD7→A/D转换单元 D0…D7；IOW#→WR、IOR#→RD、IOY0→CS。\n  系统总线 CLK→A/D转换单元 CLK，ADJ→IN0，A/B/C→GND。\n  切 INn 时，把 ADJ 改接 INn，并按 C:B:A 的三位二进制绑电平。\n  例 IN3=011：C→GND，B、A→+5V。以板上实际可用端子为准。\n  输出 LED：按实验 1 连接 8255单元和开关及LED显示单元，系统总线 IOY1→8255单元 CS。\n  查询：A/D转换单元 EOC→8255单元 PC0，使用 E04O2，对照 99H 控制字。\n  中断：A/D转换单元 EOC→系统总线 MIR7，使用 E04O3；该 MIR7 不再接 KK 或 OUT0。\n  验收：调 ADJ，观察 VALUE 相应升降。变量监控要先加载，再添加 PUBLIC VALUE。\n\n5  D/A转换单元与示波器辅助电路 · 图 3-5-3 · FIG/P63.png\n  系统总线 XD0…XD7→D/A转换单元 D0…D7，IOW#→WR，IOY0→CS。\n  D/A转换单元 OUT→A/D转换单元 IN0。图中虚线框是示波器辅助电路。\n  系统总线 XD0…XD7→A/D转换单元 D0…D7；IOW#→WR、IOR#→RD、\n  IOY3→CS、CLK→CLK；A/B/C→GND。\n  按键换波形再接单次脉冲单元 KK1+→系统总线 MIR7。先让锯齿单独跑，再验证波形切换。\n  E05B1 的周期数指重复几次，软件采样延时和每周期样点数决定实际时间。\n\n6  8254单元 · 图 3-6-3、3-6-4 · FIG/P66.png\n  两图共用：系统总线 XD0…XD7→8254单元 D0…D7、XA1→A0、XA2→A1、IOW#→WR、\n  IOR#→RD，IOY0→CS。\n  按键计数：单次脉冲单元 KK1+→8254单元 CLK0，OUT0→系统总线 MIR7，GATE0 板载上拉。\n  1 秒方波：系统总线 CLK→8254单元 CLK0，OUT0→CLK1，GATE1→+5V，\n  OUT1→A/D转换单元 IN0（示波器辅助电路）。\n  定时中断与 LED：系统总线 18.432KHz→8254单元 CLK0，OUT0→系统总线 MIR7；\n  按实验 1 连接 8255单元与开关及LED显示单元。\n  验收：计数题连续验证两轮第 N 次触发；方波看相邻同向边沿间隔。\n\n7  8251单元 · 图 3-7-6、3-7-7 · FIG/P71.png、FIG/P72.png\n  系统总线 XD0…XD7→8251单元 D0…D7，XA1→A0，IOW#→WR，IOR#→RD，\n  IOY0→CS，1.8432M→CLK。8254单元总线同实验 6，片选用 IOY1→CS。\n  图中 8254 CLK2、GATE2、OUT2→RxCLK/TxCLK 的虚线区域为板内已连。\n  看串行帧：8251单元 TXD→A/D转换单元 IN0，示波器辅助电路同实验 5。\n  回环：8251单元 TXD→RXD，运行前按题目填源数据。对比源区与目标区完整段地址。\n  PC 与实验箱的联机串口和实验 7 的 8251 回环是两条不同用途的路径。\n\n8/9  键盘及数码管显示单元 · 图 3-8-3 · FIG/P74.png\n  8255单元总线同实验 1，片选用 IOY0→CS。接键盘及数码管显示单元时，\n  PA0…PA5→X1…X6 位选、低有效；\n  PB0…PB7→A、B、C、D、E、F、G、Dp 段线；\n  PC0…PC3←Y1…Y4 键盘行输入，按键有效时读到低电平。\n  讲义实验八开头那句 A/B 顺序与图不同。上述接线按图 3-8-3 和现有源码。\n  开关控制数码管选做：C 口改接开关及LED显示单元 K0…K5→8255单元 PC0…PC5，控制字 89H；\n  不同时把开关和键盘行接到同一 PC 引脚。A/B 显示线路照旧。\n  X1…X4 同时给矩阵键盘板内列使用，Y1…Y4 板内电阻上拉。\n  验收：先输出单个“8”查七段；再跑 123456 验证六位方向；最后验证键盘。\n\n10  综合倒计时 · 实验 8/9 + 6 的定时线 · PDF 第 77 页\n  8255单元 CS 接系统总线 IOY0，键盘及数码管显示单元照图 3-8-3。\n  8254单元 CS 接系统总线 IOY1，总线同实验 6。再接系统总线 18.432KHz\n  →8254单元 CLK0、8254单元 OUT0→系统总线 MIR7；GATE0 板载上拉。\n  用 E10B1 输入 01→A，观察 0100→0059；按 B 冻结，再按 B 继续；\n  A 取消回初始，C 熄屏退出。归零测试见 06。\n\n第一次上箱的断电检查\n[ ] 总线两端的编号和行方向相符；I/O 的 IOW/IOR 与 SRAM 的 MWR/MRD 分清。\n[ ] 画一列实际 CS，再和 ASM 文件里的数字端口地址逐一核对。\n[ ] 每个输入的信号只有一个来源；两个独立输出端不互接。\n[ ] MIR 连的是主 8259 对应 IRQ；需要两个事件源时先分配 MIR6、MIR7。\n[ ] 用软件示波器时，核对示波器辅助电路的 A/D转换单元，IN0 只接一个信号源。\n"
    },
    "03": {
      "file": "03_题库与源码.txt",
      "body": "十个实验题库与源码索引\n======================\nE 是现有原题源码，V 是本资料新增的完整变形，C 是新增跨实验练习。\n每个实验的“再练”是推演题，其中给出起始模板、改动点和验收目标。\n方括号里的 E/V/C 名称均对应 ASM 下同名 .ASM 文件。组合题逐根接线见 04。\n\n1  8255 开关和 LED  ·  开关、掩码、灯码、查表\n  [E01B1] A 口读、B 口原样输出。[E01O1] 全 1 退出。\n  [E01O2] K0 选高/低四位。[E01O3] K1K0 查四项灯码表。\n  [V01K23] K3:K2=00/01/10/11 → 00/F0/0F/FF。沿用图 3-1-4。\n  再练：E01O2 把 TEST 的掩码改成 02H 读 K1，交换两灯码反转含义。\n    E01O3 把三低位映射成八种图案，掩码改 07H 并补齐八项。\n    E01B1 加 NOT AL 可反相；读取的值用 XOR 做边沿检测可实现触发一次。\n    E01O1 改成某几个开关满足才退出，先用掩码再比较目标。\n  测试：全关、全开、单开一位、两组选位的四种输入。\n\n2  SRAM 内存编址  ·  规则字、非规则字、字节、时序\n  [E02B1] 8000:0000 写 16 个规则字。[E02O1] 从奇偏移 0001 写字。\n  [E02O2] 0000 起逐字节写 00H…0FH。\n  [V02BYTES] 写 8000:0010…001F，期望为 20H…2FH；图 3-2-4。\n  再练：换起始偏移/个数/步长；将偶址写字改成奇址，\n    看写指令前后 BLE#/BHE#。要保存两组数据就标清各区起止地址。\n    需要校验时再扫一遍与预期比较，发现首个错位就停在该偏移。\n  测试：N=1 和正常 N，偶/奇起始，最后一项与后一字节。避免越过题目区域。\n\n3  8259 中断  ·  单/双 IRQ、优先级、循环灯、计数\n  [E03B1] IRQ7 每次打印 7。[E03B2] 双中断红绿灯、IRQ6 可抢占 IRQ7。\n  [E03O1] IRQ6/7 各选一方向，主循环持续移灯。\n  [V03SHIFT] 初始 D0；每按一次只走一格，KK1 往 D7 方向，KK2 反向；图 3-3-4 + 3-1-4。\n  再练：E03B1 换输出字符、按满 N 次才打印；E03O1 改为按键切换相邻灯、\n    一键变换模式一键执行、到端点折返或停住。到端点折返须存方向变量。\n    两个 IRQ 交换物理刺激时，核对各向量、屏蔽和特定 EOI。\n  测试：按三下有三次事件；分别按两键；初始位与两端回环。\n\n4  ADC0809  ·  延时、查询 EOC、中断、通道、阈值\n  [E04B1] 软件延时后用 VALUE 查看结果。[E04O1] 延时并输出 8 位 LED。\n  [E04O2] PC0 查询 EOC，先低后高。[E04O3] EOC 经 IRQ7，读值并输出。\n  [V04LEVEL] IN3、PC0 查询；VALUE 保留原码，≥80H 全亮，低于则全灭。\n    图 3-4-3 + 3-1-4（8255 接 IOY1，只需 LED 及 EOC）；ADJ→IN3，\n    C:B:A=011。旋钮从低到高，变量变化，跨过 80H 才变灯。\n  再练：换通道、换阈值/分段灯码、反向告警、每次触发仅采一次。\n    波动使灯抖动时，加高低两阈值并保留旧状态；需采样记录可复用实验 2。\n    通道固定绑定走硬件；自动切通道先确认还有 3 个可用输出，逐根接 A/B/C，\n    设好通道才发 START，并保留最小建立时间。\n  测试：输入低/中/高，阈值恰好前后，查询和中断要确认是本次 EOC。\n\n5  TLC7528  ·  锯齿、矩形、三角、阶梯、波形切换\n  [E05B1] 四波形依次循环，周期数、阶数可配。[E05O1] KK1 切波形。\n  [V05WAVE] 两周期 25% 高电平方波，接两周期 4 阶阶梯，循环。\n    图 3-5-3；方波的 25% 是 64 个高样点对 256 个总样点，\n    受软件开销影响，实际时间占空比在示波器上复测。\n  再练：只留锯齿、变幅值、缩小或放大样点延时、改变形状顺序和切换方向。\n    要求硬件精确定时就让节拍每次推进一个样点，移除波形内部的长软件延时。\n    阶数至少 2；单周期阶梯码约为 i×255/(阶数−1)，整数截断。\n  测试：先单一波形，再观测切换，阶梯从 0 到满量程，观察相邻同向沿时间。\n\n6  8254  ·  计数、分频、方波、定时中断\n  [E06B1] KK1 按 5 次打印 M。[E06B2] 两级方式 3，输出周期 1 秒。\n  [E06O1] 1 秒增加一盏灯，8 秒全亮。\n  [V06LED2S] 每 2 秒增加一盏灯。接线同 E06O1；2/4/6 秒是 01/03/07H。\n  再练：0.5 秒节拍设 9216；改成逐个熄灭或每拍循环移动，只改事件动作。\n    E06B2 做 0.5 秒，从 1MHz 用两级初值 1000 和 500。\n    改按键次数时，E06B1 在本模板方式 0 写入按键次数减 1，第一拍装载；\n    此低字节模板建议练 N=2…256，超过范围先重新设计读写格式与时序。\n  测试：连续两轮按键计数，以及 1 秒在示波器或计时器上的实际边沿间隔。\n\n7  8251  ·  收发、波特率、回环、错误状态\n  [E07B1] 1200、8N1，循环发送 55H。[E07B2] 9600、8N1，自收发 10 字节。\n  [E07O1] 9600、8E1 传 a…z；按帧错/溢出/奇偶错报告 F/O/P。\n  [V07LOOP] 4800、8N1、16 字节。图 3-7-7；运行前填 0000:3000…300F，\n    与 0000:4000…400F 比较。芯片地址和 TXD→RXD 沿用原图。\n  再练：换起止地址、改 19200、改奇偶校验、发送固定文本、不同错误码；\n    添加超时退出避免断线时死等。源和目标必须各自留足长度，避开程序区。\n  测试：55H 检查交替位；回环用 00/FF/55/AA 混合数据；断回环复测排错。\n\n8  数码管  ·  段码、位选、显示缓冲、移位\n  [E08B1] 0 到 9 从右往左移动。[E08B2] 稳定显示 123456。\n  [E08O1] 开关控制各位学号。[E08O2] 每秒右移 123，单个数字跨最右边会回到最左。\n  [V08FIXED] 稳定显示 654321，图 3-8-3，检验位序和段码。\n  [V08GROUP] 同 E08O2 接线，123 始终相邻，整组到最右后一拍回最左。\n  再练：任意六个受支持字符、反向移动、从两端往返、不足位留空、小数点。\n    留空段码 00H；数字 0 段码 3FH；小数点 OR 80H。组宽 W 的合法\n    起点是 0…6−W（整组保持相邻）。环绕逐位版允许跨屏。\n    往返请写明边界是否停一拍。延时只用于每位驻留。\n  测试：全屏 888888 看漏段；用不同数字确认方向；循环到右端后再观察一拍。\n\n9  键盘  ·  扫描、去抖、位置、编辑键\n  [E09B1] 输入不断右侧补入，旧数字左移。[E09O1] 最近键来回移动，F 退出。\n  [V09EDIT] 0…D 输入，E 退格，F 清屏，图 3-8-3。\n    按 1、2、3、E 应剩 12 且靠右；F 清屏；长按 3 只入一次。\n  再练：只接受十进制；A 确认、B 清空；最多录 4 位；最近一位来回移动。\n    在 GET_KEY_EVENT 返回后改按键语义，复用扫描、消抖、松手再触发。\n  测试：四角键、长按、松开再按、输入第七个数、空屏退格。\n\n10 综合  ·  倒计时、秒表、状态切换、闪烁\n  [E10B1] 输入 01…99 分钟，A 启动/取消，B 暂停/继续，C 熄屏退出，\n    到 0000 闪 3 次，回到初始。[V10FLASH] 到 0000 闪 5 次。\n  再练：换初值范围、加默认倒计时、切换按键功能、到零停在 0000；\n    做秒表时用经过秒数而非剩余秒数，另定最大值、回卷和复位语义；\n    要直接录入 MMSS，须限制秒十位、处理满 4 位、计算总秒数，\n    不能只改显示；主循环仍连续扫屏和读键，ISR 只更新状态。\n  测试：00 不启动，01 分钟跨 0100/0059，暂停跨多拍仍不变，\n    继续后一拍变化，取消后重新输入，归零和退出都要验收。\n\n新增完整跨实验练习\n  [C0207RAM] 用外部 SRAM 做串口回环的源区和目标区。\n    接图 3-2-4 + 3-7-7。MY0 分给 SRAM，IOY0 分给 8251，IOY1 分给\n    8254。将 20H…2FH 写入 8000:0000…000F，接收区 8000:0100…010F\n    初始清零，运行结束后两块应逐字节一样。TRANSFER_STATUS 为 0 表示完成，\n    1/2 分别表示发送/接收等待超时。\n  [C0405DAC] 用 ADC 采 ADJ，原样将 8 位值输出到 DAC。\n    ADC 按图 3-4-3（IOY0、IN0、1MHz）；DAC 按图 3-5-3 上半张，\n    将原图中的 DAC CS 改接 IOY1。独立测量设备接 DAC OUT；\n    若只有一个 ADC，它已被程序用来采 ADJ，别再用它同时接软件示波器。\n    用变量监视 VALUE 确认 00H 至接近 FFH 的变化，再核对 DAC 输出随动。\n    软件等待时长须实机验证，改成查询时用独立 8255 和 EOC 信号。\n  [C0408ADC] ADC0809 采样值实时显示在数码管上（左 2 位十六进制，右 3 位电压 X.XX V）。\n    8255 接 IOY0（图 3-8-3）；ADC 接 IOY1（IN0、1MHz、A/B/C 接地）。调 ADJ 同步看电压。\n  [C0609SW] 正计时秒表 MMSS（实验 10 倒计时的正计时变形）。\n    接线同 E10B1（8255 IOY0、8254 IOY1、18.432kHz→CLK0、OUT0→MIR7）。\n    A 启动/清零，B 暂停/继续，C 熄屏退出；满 9959 自动回 0000。\n  [C0308CNT] 8259 双中断 00..99 加减计数器，数码管最右两位实时显示。\n    8255 接 IOY0（图 3-8-3）；KK1+→MIR6 加 1，KK2+→MIR7 减 1，Esc 退出。\n  [C0105DAC] 用 8255 开关 K1:K0 实时切换 DAC 四种波形（00锯齿/01方波/10三角/11阶梯）。\n    DAC 接 IOY0（A/D转换单元接 IOY3）；8255 接 IOY1（PA←K0..K7）。\n  [C0108HEX] 读取 8 位开关 K0..K7，数码管左 2 位显示十六进制、右 3 位显示十进制 000..255。\n    8255 接 IOY0（PA=X1..X6、PB=A..Dp、PC0..PC7←K0..K7，控制字 89H）。\n  [C0306RUN] 8254 1Hz 定时流水灯 + KK1+ 中断切换左/右移方向。\n    8254 IOY0（18.432kHz→CLK0、OUT0→MIR7），8255 IOY1（PB→D0..D7），KK1+→MIR6。\n  [C0406ADC] 8254 1Hz 定时触发 ADC0809 周期采样，更新 VALUE 并输出 8 位 LED。\n    ADC IOY0（图 3-4-3），8255 IOY1（PB→LED），8254 IOY2（18.432kHz→CLK0、OUT0→MIR7）。\n  [C0709SER] 矩阵键盘按键（0..F）经 8251（9600/8N1）回环收发后左移显示在数码管上。\n    8251 IOY0（TXD→RXD），8254 IOY1（CH2 板载），8255 IOY2（图 3-8-3 键盘与数码管）。\n  [C10CLK] 24 小时电子钟 HH.MM.SS（带小数点分隔，A 启停、B 清零、D 调时、E 调分、C 退出）。\n    接线同 E10B1（8255 IOY0、8254 IOY1、18.432kHz→CLK0、OUT0→MIR7）。\n  [C0601TRF] 模拟十字路口交通灯（东西/南北红黄绿循环+黄灯闪烁，KK1 紧急全红）。\n    8254 IOY0（18.432kHz→CLK0、OUT0→MIR7），8255 IOY1（PB0..PB5 接 D0..D5），KK1+→MIR6。\n  [C0609MUS] 电子琴（矩阵键盘 1..7 中音、8..E 高音、0 静音、F 退出，数码管显示音符）。\n    8255 IOY0（图 3-8-3），8254 IOY1（1MHz→CLK0，OUT0→电子发声单元 SPK（图 1-15））。\n  [C0509WAV] 键盘选波形发生器（1 锯齿、2 方波、3 三角、4 正弦，数码管同步显示波形号）。\n    8255 IOY0（图 3-8-3），DAC TLC7528 IOY1（A/D转换单元接 IOY3）。\n  [V05SIN] 64 点查表正弦波发生器（TLC7528 输出光滑正弦波）。\n    接线同 E05B1（图 3-5-3，DAC IOY0，A/D转换单元 IOY3）。\n  [C0408ALM] 数字电压表 + 超限报警（右侧显示 X.XX V，原码达到 99H（约 3.00V）时左侧显示 HI）。\n    8255 IOY0（图 3-8-3），ADC0809 IOY1（1MHz→CLK，ADJ→IN0，A/B/C 接地）。\n  [C09CALC] 简易两位十进制加减计算器（0..9 输入，A 加、B 减、E 等于、F 清零，支持负号）。\n    8255 IOY0（图 3-8-3）。\n  [C09LOCK] 4 位密码锁（预设密码 2427，输入显示 ----，A 验证显示 PASS/Err，F 清除，C 退出）。\n    8255 IOY0（图 3-8-3）。\n  [C0710PRN] PC 控制台打字经 8251（9600/8N1）回环收发并实时打印到输出区（Esc 退出）。\n    接线同 E07B2（图 3-7-7，8251 IOY0 TXD→RXD，8254 IOY1）。\n  [C0609MS] 0.01 秒（10ms）高速百分秒表 SS.CC（A 启/清，B 暂停/继续，C 退出）。\n    接线同 E10B1（8255 IOY0、8254 IOY1、18.432kHz→CLK0、OUT0→MIR7）。\n  [C0102SW] 8255 开关状态变化记录 16 次存入外部 SRAM 8000:0000..000F，同步 LED 显示。\n    SRAM MY0（图 3-2-4），8255 IOY1（图 3-1-4）。\n  [C0204ADC] ADC0809 连续采样 16 点存入外部 SRAM 8000:0000..000F，平均值存 VALUE 与 0010H。\n    SRAM MY0（图 3-2-4），ADC0809 IOY0（图 3-4-3）。\n  [C0205DAC] 在外部 SRAM 8000:0000..00FF 生成 256 点三角波表，再循环读取驱动 TLC7528 DAC。\n    SRAM MY0（图 3-2-4），DAC IOY0（A/D转换单元 IOY3）。\n  [C0208SEG] 从外部 SRAM 8000:0000..0005 读取 6 个数字实时显示在六位数码管（启动预填 345678）。\n    SRAM MY0（图 3-2-4），8255 IOY0（图 3-8-3）。\n  [C0209KEY] 矩阵键盘输入序列（最多 16 键）记录到外部 SRAM 8000:0000..000F 并同步左移显示，F 退出。\n    SRAM MY0（图 3-2-4），8255 IOY0（图 3-8-3）。\n  [C0103FRZ] 开关直控 LED，按 KK1+（MIR7）冻结/解冻当前 LED 显示，Esc 退出。\n    8255 IOY1（图 3-1-4），KK1+→MIR7（图 3-3-2）。\n  [C0304TRG] 按 KK1+（MIR7）手动触发一次 ADC0809 采样，更新 VALUE 并锁存到 8 位 LED，Esc 退出。\n    ADC0809 IOY0（图 3-4-3），8255 IOY1（PB→LED），KK1+→MIR7。\n  [C0307TX] 按 KK1+（MIR7）触发 8251（9600/8N1）发送 '0'..'9'，回环接收后打印到屏幕，Esc 退出。\n    8251 IOY0（TXD→RXD），8254 IOY1（CH2 板载），KK1+→MIR7。\n  [C0308MOV] 双脉冲手动循环移动数码管上的 \"123\"（KK1+ 右移，KK2+ 左移），Esc 退出。\n    8255 IOY0（图 3-8-3），KK1+→MIR6，KK2+→MIR7。\n  [C0309CLR] 矩阵键盘输入左移显示，按 KK1+（MIR7）一键清屏，Esc 退出。\n    8255 IOY0（图 3-8-3），KK1+→MIR7。\n  [C0407SER] ADC0809 采样经 8251（9600/8N1）回环收发，并在屏幕上实时打印两位十六进制值，Esc 退出。\n    8251 IOY0（TXD→RXD），8254 IOY1，ADC0809 IOY2（1MHz、IN0）。\n  [C0506PIT] 8254 硬件精确定时中断（IRQ7）逐点驱动 TLC7528 DAC 输出 2Hz 锯齿波，Esc 退出。\n    DAC IOY0（A/D转换单元 IOY3），8254 IOY1（18.432kHz→CLK0、OUT0→MIR7）。\n  [C0508DSP] KK1+（MIR7）切换 DAC 四种波形，同时数码管最右位实时显示波形编号 1..4，Esc 退出。\n    DAC IOY0（A/D转换单元 IOY3），8255 IOY1（图 3-8-3），KK1+→MIR7。\n  [C0607SER] 同片 8254 通道 0（1Hz→MIR7）与通道 2（9600 波特率）共存，每秒串口自收发 'A'..'Z' 打印。\n    8251 IOY0（TXD→RXD），8254 IOY1（18.432kHz→CLK0、OUT0→MIR7、CH2 板载）。\n  [C0708HEX] PC 控制台打字经 8251（9600/8N1）回环收发，数码管最右两位显示收到字节的十六进制码。\n    8251 IOY0（TXD→RXD），8254 IOY1，8255 IOY2（图 3-8-3）。\n  [C0406SEG] 8254 1Hz 定时采样 ADC0809，数码管左 2 位显示十六进制、右 3 位显示十进制 000..255。\n    8255 IOY0（图 3-8-3），8254 IOY1（18.432kHz→CLK0、OUT0→MIR7），ADC0809 IOY2。\n  [C0106SPD] 用 8255 开关 K0 动态切换 8254 流水灯速度（K0=0 为 1Hz 慢速，K0=1 为 4Hz 快速）。\n    8254 IOY0（18.432kHz→CLK0、OUT0→MIR7），8255 IOY1（图 3-1-4）。\n  [C0409THR] 矩阵键盘设定五档阈值（键 5 对应满量程 FFH，约 5.00V），左显阈值与超限标志 H，右显实时电压 X.XX V。\n    8255 IOY0（图 3-8-3），ADC0809 IOY1（1MHz、IN0）。\n  [C0808BND] 数码管 \"123\" 每秒乒乓往返移动（0→1→2→3→2→1→0），Esc 退出。\n    接线同 E08O2（8255 IOY0，8254 IOY1，18.432kHz→CLK0，OUT0→MIR7）。\n  [C10TIMER] 直接输入 4 位 MMSS 的秒级倒计时器（如 0015 即 15 秒；A 启停、B 暂停/继续、C 退出）。\n    接线同 E10B1（8255 IOY0，8254 IOY1，18.432kHz→CLK0，OUT0→MIR7）。\n  [C0104SW] 开关控制 ADC 采样门控与输出模式（K0=1 采样显示，K0=0 冻结；K1=1 反相 LED）。\n    ADC IOY0（图 3-4-3），8255 IOY1（图 3-1-4）。\n  [C0107SW] 8255 开关状态变化经 8251（9600/8N1）回环发送，收到后驱动 8 位 LED。\n    8251 IOY0（TXD→RXD），8254 IOY1，8255 IOY2（PA←K，PB→LED）。\n  [C0109MOD] PC4 开关切换键盘显示模式（PC4=0 左移历史，PC4=1 只显示最新按键），PC0..3 接键盘。\n    8255 IOY0（图 3-8-3 + K0→PC4，控制字 89H）。\n  [C0110LCK] 实验十倒计时 + PC4 硬件键盘锁（PC4=1 锁定按键并在最右位显示 L，计时照常）。\n    8255 IOY0（图 3-8-3 + K0→PC4，控制字 89H），8254 IOY1（18.432kHz→CLK0、OUT0→MIR7）。\n  [C0203CNT] 每按一次 KK1+（MIR7）将序号 01H..10H 存入外部 SRAM 8000:0000..000F（满 16 次退出）。\n    SRAM MY0（图 3-2-4），KK1+→MIR7（图 3-3-2）。\n  [C0206TIM] 8254 1Hz 中断每秒写入序号 01H..10H 到外部 SRAM 8000:0000..000F（16 秒完成）。\n    SRAM MY0（图 3-2-4），8254 IOY0（18.432kHz→CLK0、OUT0→MIR7）。\n  [C0210LOG] 秒表 + 计圈记录仪（A 启/清，B 将当前秒数以 16 位字记录到 SRAM，D 暂停，C 退出）。\n    SRAM MY0（图 3-2-4），8255 IOY0（图 3-8-3），8254 IOY1（18.432kHz→CLK0、OUT0→MIR7）。\n  [C0305BI] 双脉冲双向切换 DAC 四种波形（KK1+ 下一波形，KK2+ 上一波形），Esc 退出。\n    DAC IOY0（A/D转换单元 IOY3），KK1+→MIR6，KK2+→MIR7。\n  [C0310EXT] 倒计时器 + 外部单脉冲 KK1+（MIR6）直接暂停/继续，8254 占 MIR7。\n    8255 IOY0（图 3-8-3），8254 IOY1（OUT0→MIR7），KK1+→MIR6。\n  [C0410ALM] 倒计时器 + ADC 实时监测，超阈值（≥80H）在数码管第 6 位点亮报警标志 H。\n    8255 IOY0（图 3-8-3），8254 IOY1（MIR7），ADC0809 IOY2（1MHz、IN0）。\n  [C0507CMD] PC 控制台输入 '1'..'4' 经 8251（9600/8N1）回环控制 DAC 切换锯齿/方波/三角/正弦。\n    8251 IOY0（TXD→RXD），8254 IOY1，DAC IOY2，A/D转换单元 IOY3。\n  [C0510BP] 倒计时器归零时驱动 DAC 输出报警锯齿波（按 A 停止报警并复位，C 退出）。\n    8255 IOY0（图 3-8-3），8254 IOY1（MIR7），DAC IOY2（A/D转换单元 IOY3）。\n  [C0610REV] 0.5 秒快进双倍速倒计时器（8254 CH0 初值 9216 产生 2Hz 节拍，到零闪 3 次）。\n    接线同 E10B1（8255 IOY0，8254 IOY1，18.432kHz→CLK0，OUT0→MIR7）。\n  [C0710RPT] 倒计时器 + 状态事件（S启动/P暂停/R继续/X取消/D归零）经 8251 回环打印到屏幕。\n    8255 IOY0（图 3-8-3），8254 IOY1（CH0=1Hz→MIR7、CH2=9600），8251 IOY2（TXD→RXD）。\n  [C246LOG] 三模块 02+04+06：8254 1Hz 定时采样 ADC 连续 16 秒写入 SRAM 8000:0000..000F。\n    SRAM MY0，ADC0809 IOY0（1MHz、IN0），8254 IOY1（18.432kHz→CLK0、OUT0→MIR7）。\n  [C279LOG] 三模块 02+07+09：键盘按键经 8251 回环收发，显示在数码管并顺序存入 SRAM。\n    SRAM MY0，8251 IOY0（TXD→RXD），8254 IOY1，8255 IOY2（图 3-8-3）。\n  [C368MOV] 三模块 03+06+08：8254 1Hz 循环移动数码管 \"123\"，KK1+（MIR6）实时反转移动方向。\n    8255 IOY0（图 3-8-3），8254 IOY1（OUT0→MIR7），KK1+→MIR6。\n  [C478MON] 三模块 04+07+08：ADC 采样在数码管显电压 X.XX V，并经 8251 回环打印十六进制码。\n    8255 IOY0（图 3-8-3），8254 IOY1，8251 IOY2（TXD→RXD），ADC0809 IOY3（不用示波器）。\n  [C569GEN] 三模块 05+06+09：键盘选波形 1..4，8254 硬件中断（256Hz）精确驱动 DAC，数码管显编号。\n    8255 IOY0（图 3-8-3），8254 IOY1（OUT0→MIR7），DAC IOY2，A/D转换单元 IOY3。\n  [C1468SYS] 四模块 01+04+06+08：PC4 开关切采样频率（1Hz/4Hz），8254 定时采 ADC，数码管显十六进制+电压。\n    8255 IOY0（图 3-8-3 + K0→PC4，89H），8254 IOY1（MIR7），ADC0809 IOY2。\n"
    },
    "04": {
      "file": "04_组合题全表.txt",
      "body": "组合题全表\n==========\n01 到 10 对应讲义实验号。任取两项共有 45 对，每对列出一份可以单独打开的 ASM。\n每份 ASM 按其自身功能接线，模板里有额外外设时也要按清单连好。\n资料查阅区点击题号可查看逐根接线、对应原图和源码；纯文本下半部有完整端子清单。\n讲义原图标的是基础题的片选。组合题跳线按该题的清单，核对 ASM 中的 EQU。\n表中的连线为外接跳线；GATE 上拉、串口收发时钟等板内连线另有说明。\nADC 电压与 DAC 波形的显示验收需要实物。所有改线在断电后进行。\nP48 等指 PDF 文件页码，讲义纸面页码一般少 5。原图在 assets/FIG。\n\n下面保留对应实验的改题思路，适合要求和现有模板不完全相同时参考。\n\n01+02  开关值存 SRAM。E01B1 读 A 口；变化或按确认时按 E02O2 写一个字节，\n       指针到末尾停或回卷。MY0 给 SRAM、IOY1 给 8255。\n01+03  按脉冲冻结/恢复开关灯。用 E03B1 IRQ7 记事件，主循环改冻结标志；\n       只有主循环写 PB，避免与中断争抢灯码。也可从 E03O1 改动作。\n01+04  开关选阈值或采样是否显示。用 E04O1 的 90H 保留 PA 输入、PB 输出；\n       要查询 EOC 时用 E04O2，PC0 读 EOC，阈值比较放在读到新值之后。\n01+05  开关选四种波形。E05O1 的模式来源改为 PA 低两位；\n       DAC 用 IOY0，8255 用 IOY1，A/D转换单元用 IOY3。\n01+06  定时流水灯、逐灯增加、按开关切速度。E06O1/V06LED2S；\n       PIT IOY0、8255 IOY1。切换定时初值时按现有模板处理启动边沿。\n01+07  开关状态变化时串口发字节，或回环收到后驱动灯。\n       8251 IOY0、8254 IOY1，8255 改 IOY2；合并前先跑 E07B2。\n01+08  开关控制数码管开灭或内容。E08O1 已覆盖；开关用 PC、A/B 用显示。\n       若还要独立八盏 LED，单片 8255 的现有 8 位开关与显示接法放不下，\n       先核对额外输出硬件或题目是否允许改用数码管提示。\n01+09  开关选模式、矩阵键输入。复用 E09B1，PC 低四位保留键盘行，\n       有可用开关时考虑 PC 高四位，控制字用 89H（A/B 出、C 入）。\n       若题目要求完整 8 位开关和 8 位 LED，核对可用接口再定方案。\n01+10  开关选择默认时长或锁定按键。E10B1 的编辑分支读 PC 高半口；\n       PC 高位改输入、低位仍读键盘。保持 A/B 的数码管专用分工。\n\n02+03  按脉冲写一项 SRAM。E03B1 记录事件，主循环每取一个事件写一次；\n       用 ES 指向 8000H，保留 DS 指向中断计数等数据。验收按 N 次写 N 项。\n02+04  采样写 SRAM。E04B1 基础上把原码顺序存 ES:[SI]，长度有界；\n       ADC IOY0、SRAM MY0。先监视 VALUE，再比较内存里的多次输入。\n02+05  从 SRAM 读样点驱动 DAC。E02O2 先填表，E05B1 的 OUTPUT_SAMPLE 输出；\n       循环按表长回卷。分配独立的样点索引，勿跟延时的 CX 混用。\n02+06  每隔 T 写一个序号或采样时间戳。E06O1 的中断改为记节拍，\n       主循环按 E02 模板写 SRAM。计数值 1/2/3 对应三次写入。\n02+07  用外扩 SRAM 作发送及接收缓冲。C0207RAM；\n       MY0、IOY0（8251）、IOY1（8254）各自独立。\n02+08  从 SRAM 取 6 个数字显示。E08B2 刷新仍读 DISPLAY_BUF；\n       数字读入时先检查范围、查段码再更新缓冲。用 ES 访问 SRAM。\n02+09  用 SRAM 记录键序列。E09B1 去抖后将 AL 键值追加到外扩缓冲，\n       并按原样更新显示。长度满的行为按题目决定。\n02+10  保存每次完成的设定值或剩余秒数。用 E10B1 状态切换置事件，\n       主循环写 SRAM，每个触发只写一次。掉电保存需要另种存储能力。\n\n03+04  KK 按一下启动一次采样，或用 EOC 中断报告完成。\n       仅用一种 IRQ 时 E03/E04 已够；两者都用时分入 MIR6/MIR7，\n       或将其中一个改查询。通过等待/忙标志防止在转换中重复启动。\n03+05  脉冲切波形直接用 E05O1；双键挑前/后一种时借 E03O1 的双向事件，\n       ISR 改索引，主循环从新波形起点写 DAC。\n03+06  统计脉冲或定时触发 ISR。E06B1/E06O1 已覆盖。\n       另有暂停键时可让 OUT0→MIR7、KK→MIR6，双向量由同一初始化管理。\n03+07  KK 触发一次发送。用 E03B1 记事件，主循环用 E07B2 的就绪检查发送；\n       避免在 ISR 等待 TxRDY/RxRDY，必要时加发送队列。\n03+08  每个独立脉冲让数字移一位。E08O2 的节拍来源改为 KK→MIR7，\n       取消对 8254 的依赖；双键左右移借 E03O1 的 IRQ6/7。\n03+09  脉冲作为独立清屏或确认。E09B1 连续扫描，E03B1 ISR 置事件；\n       在主循环统一更新显示缓冲，测试按键和脉冲交替。\n03+10  外部脉冲启动/暂停，倒计时仍走 PIT。E10B1 的 MIR7 保留，\n       用 MIR6 产生按钮事件，主循环映射到原 A/B 状态处理。\n\n04+05  ADJ 采样码随动输出到 DAC。C0405DAC 用 ADC IOY0、DAC IOY1。\n       同一个 ADC 已经接 ADJ，观察 DAC 用可用的独立设备。\n04+06  周期采样。用 E06O1 的节拍通知主循环发 START；\n       初版 E04B1 延时读，需计时与 EOC 中断共存时分 IRQ 或用查询。\n04+07  串口上传 8 位采样。采完后送入待发送缓冲，TxRDY 时发出；\n       8251 IOY0、8254 IOY1、ADC 改 IOY2。\n04+08  数码管显示 ADC 码值。E04B1 + E08B2，8255 IOY0、ADC 改 IOY1；\n       先显示两位十六进制，再练三位十进制。每轮持续刷新，少做长等待。\n04+09  用按键触发采样并显示，或用键设置阈值。E09B1 保留，\n       ADC 改 IOY1；键盘行占 PC0…3，不能沿用 E04O2 的 PC0 读 EOC。\n       选延时、独立 MIR，或空闲 PC 高位作 EOC 并调整控制字与掩码。\n04+10  倒计时每秒采样或到零报警。E10B1 节拍送给主循环，\n       ADC 改 IOY2；建议先分配显示位，再实现多路功能的同时更新。\n\n05+06  精确节拍发生器驱动 DAC。每个节拍推进一个样点；\n       周期约为样点数×节拍。PIT 可用 IOY1、DAC IOY0、A/D转换单元 IOY3。\n       先做低频波形，验证程序能处理每拍。\n05+07  串口字节控制波形编号。E07 的收发端按 E05O1 的模式索引分发；\n       8251 IOY0、PIT IOY1、DAC 改 IOY2、A/D转换单元 IOY3。\n05+08  显示波形编号。E05O1 每次更新编号时查表更新 DISPLAY_BUF，\n       将 DAC 留 IOY0、显示 8255 改 IOY1。采样与显示均要及时推进。\n05+09  用矩阵键选波形。E09B1 接管输入，E05B1 将波形输出拆为单个样点；\n       8255 IOY0、DAC 改 IOY1。不要在一个波形过程内阻塞到整轮结束。\n05+10  倒计时归零输出提示波形。E10B1 设置完成标志，\n       主循环启动/停止 DAC。8255 IOY0、PIT IOY1、DAC 改 IOY2。\n\n06+07  定时发送。PIT 通道 2 继续给 8251 时钟、通道 0 给节拍；\n       两通道属于同一个 8254、共用控制端口，但控制字选通道不同。\n06+08  定时移数码管。E08O2 是逐位跨边，V08GROUP 是整组回起点；改节拍、组长、方向或边界。\n06+09  键盘设定定时或显示剩余。复用 E10B1 的节拍和键盘；\n       先简化成两位秒数 + 一键启动，再决定取消或暂停。\n06+10  改倒计时节拍或外部计数。E10B1 基础上保留显示扫屏频率，\n       若每拍不再等于一秒，用计拍累加凑满一秒或按题更新显示单位。\n\n07+08  数码管显示最近收到字节。E08B2 负责扫描，E07B2 改非阻塞查询；\n       8251 IOY0、PIT IOY1、显示 8255 改 IOY2。先显示两位十六进制。\n07+09  本地键盘输入发送，回环收到后显示。去抖后的键值放入发送缓冲，\n       再按串口准备状态推进。8255 改 IOY2，8251 和 PIT 沿用 E07。\n07+10  开始、暂停或归零时串口报告。E10B1 主循环处理待发数据；\n       8255 IOY0、PIT IOY1、8251 改 IOY2。PIT 通道 0 + 2 共存。\n\n08+09  六位动态刷新与矩阵键共存。E09B1/E09O1/V09EDIT 已覆盖；\n       PA 位选兼列扫描，PB 段码，PC 读行。扫键前灭段。\n08+10  显示格式变形。E10B1 改 MMSS 的缓冲位置或小数点，\n       计时、状态机和刷新继续保留；先用 0100→0059 验证借位。\n09+10  按键语义变形。E10B1 改启动、暂停、重置、退出映射；\n       把键的去抖、键值和状态处理中三件事逐个验证。\n\n代表性多模块题（继续拆成触发 → 状态/缓冲 → 输出）\n  02+04+06 定时采样存 SRAM。18.432kHz→8254、OUT0→MIR7；\n           ISR 记节拍，主循环启动 ADC 和写 ES:[SI]。使用有界缓冲；\n           用转旋钮并检查 3 个相邻时刻的值验收。\n  02+07+09 键入数据、串口回环、收回存 SRAM。只在去抖后入队；\n           8251 IOY0、PIT IOY1、8255 IOY2、SRAM MY0。\n  03+06+08 周期移位，外键切方向。PIT→MIR7、KK→MIR6；\n           处理函数分别记节拍/方向事件，主循环刷屏，分别验边界。\n  04+06+08 周期采样并显示。8255 IOY0、PIT IOY1、ADC IOY2；\n           ISR 只记节拍，主循环照常扫屏，同时推进采样。\n  04+07+08 显示采样码并上传。8255 IOY0、PIT IOY1、8251 IOY2、\n           ADC 可按实际接法用 IOY3（此时不用软件示波器）；先验两项输出。\n  05+06+09 键盘选波形，PIT 定时更新样点。8255 IOY0、PIT IOY1、\n           DAC IOY2，若看示波器留 IOY3。每次波形切换重置相位。\n  06+08+09 倒计时或秒表。E10B1 已提供完整原题做起点。\n  06+07+10 倒计时带串口状态提示。PIT 通道 0 负责秒拍、2 负责波特率时钟；\n           用主循环排队发，保持键盘和显示刷新。\n  01+04+06+08 可练“开关选择采样快慢，数码管显示采样”。把开关放\n              在 8255 空闲 PC 位，按 04+06+08 跑。若另要同时独立\n              驱动完整 LED 阵列，先核对有无额外输出资源。\n\n合并两份源码前，用笔填资源表\n  物理芯片/总线    任务           实际接线          代码端口/控制字\n  8255             __________     IOY__ / PA PB PC  _________________\n  8254             __________     IOY__ / CLK0…2    _________________\n  8251             __________     IOY__ / TXD RXD   _________________\n  ADC/DAC/示波器   __________     IOY__ / IN/OUT    _________________\n  主 8259 IRQ6/7   __________     MIR6__ MIR7__      0EH / 0FH\n  SRAM             __________     MY__               段:偏移________\n\n  一份程序只留一个入口、一个主循环、每片芯片一套初始化。\n  每个独立输入只有一个输出驱动。核对物理 8255/ADC 的数量，避免用不同\n  IOY 名称假定多了一片芯片。系统主片原有串口 IRQ4 要保留。\n  确定每项事件要“次次计数”还是“只保留最新”。频繁事件需要有界\n  计数或环形缓冲；只需要最新值时用状态/待办标志。\n  每种模块分别实跑，再按“增加一片外设或一条功能线”逐步合并。\n"
    },
    "05": {
      "file": "05_代码块与速查.txt",
      "body": "代码块与排错速查\n=================\n方括号编号指可独立编译的完整模板。以下小段放到对应模板，变量、标号、\n寄存器和端口按上下文调整。所有 H 后缀立即数以 A…F 开头时前置 0，\n例如 0FFH。代码示例假定沿用讲义接线。\n\n01  基本读写 · E01B1\n    ; 从 A 口读到 AL，再把同一字节写到 B 口。\n    MOV DX, 0640H\n    IN  AL, DX\n    MOV DX, 0642H\n    OUT DX, AL\n  DX 放 I/O 地址，AL 放字节。内存数据用 MOV [SI],AL 或 MOV AL,[SI]。\n\n02  取指定开关 · E01O2\n    ; 用 02H 检查 K1，K1 低电平时跳到 K1_LOW。\n    TEST AL, 02H\n    JZ   K1_LOW\n  K1 掩码 02H；K0…K7 依次 01/02/04/08/10/20/40/80H。\n  想知道多位的值而非是否为 0，先 AND 留下目标位，再 CMP 或移到低位查表。\n\n03  两位查四项 · E01O3/V01K23\n    ; 保留 K3、K2，移到最低两位作为四项表的索引。\n    AND AL, 0CH\n    SHR AL, 1\n    SHR AL, 1\n    XLAT\n  进入前令 DS 指数据段，BX 指 4 项表。此例读 K3、K2，索引依次 0…3。\n  亮高四位 0F0H、低四位 0FH、全亮 0FFH、全灭 00H。\n\n04  8255 方式 0 初始化\n    ; 控制字 90H 将 8255 设为方式 0，A 口输入，B、C 口输出。\n    MOV DX, 0646H\n    MOV AL, 90H\n    OUT DX, AL\n  控制字 = 80H + A 输入时 10H + B 输入时 02H\n                 + PC7…4 输入时 08H + PC3…0 输入时 01H。\n  80H 全输出，90H A 入/B、C 出，81H A/B 出、PC 低四位入，\n  89H A/B 出、C 全入，99H A/C 入、B 出。每片 8255 只保留一个控制字。\n\n05  扩展 SRAM 字节/字循环 · E02O2/E02B1/C0207RAM\n    ; ES 指向外扩 SRAM，从指定偏移开始连续写入 16 个字节。\n    MOV AX, 8000H\n    MOV ES, AX\n    MOV SI, 0010H\n    MOV CX, 16\n    MOV AL, 20H\nWRITE_NEXT:\n    MOV ES:[SI], AL\n    INC SI\n    INC AL\n    LOOP WRITE_NEXT\n  DS 若用于数据段，外部 SRAM 经 ES 访问。改写字时用 AX、ADD SI,2、\n  INC AX。运行前保证 CX≥1，CX=0 直接进 LOOP 会回卷。\n\n06  IRQ 安装和屏蔽 · E03B1/E03B2\n    ; 关中断后保存旧向量和掩码，再安装 IRQ7 并只放通对应位。\n    CLI\n    XOR AX, AX\n    MOV ES, AX\n    IN  AL, 21H\n    MOV OLD_MASK, AL\n    MOV AX, ES:[0FH*4]\n    MOV OLD_OFF, AX\n    MOV AX, ES:[0FH*4+2]\n    MOV OLD_SEG, AX\n    MOV WORD PTR ES:[0FH*4], OFFSET HANDLE_IRQ7\n    MOV WORD PTR ES:[0FH*4+2], CS\n    MOV AL, OLD_MASK\n    AND AL, 07FH\n    OUT 21H, AL\n    STI\n  OLD_* 定义在已初始化的 DS 数据段。IRQ6 向量 0EH，单独放通用 BFH；\n  同时放通 IRQ6/7 用 3FH。掩码以旧值为底，保留系统串口 IRQ4。\n  退出按原模板在 CLI 下恢复掩码和向量，再 STI。\n\n07  ISR 记录事件再返回 · E03B1\n    ; 中断只记录事件，发 EOI 并恢复 AX 后用 IRET 返回。\nHANDLE_IRQ7:\n    PUSH AX\n    INC BYTE PTR CS:PENDING\n    MOV AL, 67H\n    OUT 20H, AL\n    POP AX\n    IRET\nPENDING DB 0\n  这段只适合不会堆到 256 个的低速触发。ISR 保护用到的寄存器，\n  IRQ6 的特定 EOI 是 66H，IRQ7 是 67H。打印、长延时、串口等待留在主循环。\n  主循环取事件时用短临界区，更新完及时恢复中断。\n\n08  循环灯或逐位点亮 · E03O1/E06O1\n    ; 循环左移时从最高位移出的灯码回到最低位。\n    ROL AL, 1\n  往高位循环用 ROL，往低位循环用 ROR。\n  改成从 D0 逐个增加时用 SHL AL,1 然后 OR AL,01H，从 AL=0 开始，\n  得 01/03/07/0F/1F/3F/7F/FFH。输出前保存新灯码。\n\n09  ADC 启动 → 查询 → 读取 · E04O2\n    ; 写 ADC 端口启动转换，确认 EOC 完成后再读采样值。\n    MOV DX, 0600H\n    XOR AL, AL\n    OUT DX, AL\n    MOV DX, 0644H\nWAIT_EOC_LOW:\n    IN  AL, DX\n    TEST AL, 01H\n    JNZ WAIT_EOC_LOW\nWAIT_EOC_HIGH:\n    IN  AL, DX\n    TEST AL, 01H\n    JZ  WAIT_EOC_HIGH\n    MOV DX, 0600H\n    IN  AL, DX\n  PC0 必须接 EOC。延时法看 E04B1，EOC 中断法看 E04O3。\n  无法保证及时读到低电平的组合要实测超时或改中断。监视的变量用 PUBLIC。\n\n10  无符号阈值 · V04LEVEL\n    ; AL 是无符号样值，低于 80H 时用 JB 跳转。\n    CMP AL, 80H\n    JB  BELOW_THRESHOLD\n  AL 在 00H…FFH，低于阈值用 JB。边界是否相等按题目改 JB/JBE。\n  若需保留原 ADC 样本，先 MOV VALUE,AL 再算灯码。\n  双阈值例：≥90H 开灯，≤70H 关灯，中间区保留旧状态。\n\n11  DAC 样点写出 · E05B1/C0405DAC\n    ; 把 AL 中的样点送给 DAC，保持到下次写入。\n    MOV DX, 0600H\n    OUT DX, AL\n  循环序列：锯齿 0…255；方波 0 保持 N 个样点、255 保持 M 个样点；\n  三角先升后降；阶梯用 E05B1 的 STAIRCASE。输出函数保留外层计数 CX。\n\n12  8254 方式 2 定时 · E06O1/E08O2\n    ; 设通道 0 为方式 2，18432 按低字节、高字节两次送入。\n    MOV DX, 0606H\n    MOV AL, 34H\n    OUT DX, AL\n    MOV DX, 0600H\n    MOV AX, 18432\n    OUT DX, AL\n    MOV AL, AH\n    OUT DX, AL\n  通道 0、先低再高、方式 2、二进制=34H；方式 3=36H；\n  通道 1 方式 3=76H；通道 2 方式 3=0B6H。\n  N≈f×T；实际 T=N/f。二进制 16 位 0000H 表示 65536，\n  方式 2/3 选 2…65536。18.432kHz 下 0.5/1/2 秒分别用\n  9216/18432/36864（2400H/4800H/9000H）。\n  1MHz 出 1 秒超出单级；用 1000×1000，OUT0→CLK1，看 OUT1。\n  1MHz 出 0.5 秒可用 1000×500。若需要中断，沿用模板对初次边沿的处理。\n\n13  按键脉冲次数 · E06B1\n    ; 通道 0 用方式 0，按此例的首拍装载规则写入次数减一。\n    MOV DX, 0606H\n    MOV AL, 10H\n    OUT DX, AL\n    MOV DX, 0600H\n    MOV AL, 4\n    OUT DX, AL\n  仅适用 E06B1 的低字节方式 0 和“第一拍装载”的实现。按 5 次时写 4，\n  ISR 完成后重装。使用不同装载方式时先验证第 N 次触发和第二轮。\n\n14  8251 串口就绪 · E07B2/E07O1\n    ; 查询 TxRDY，准备好以后才能向 8251 发送数据。\n    MOV DX, 0602H\nWAIT_TX:\n    IN  AL, DX\n    TEST AL, 01H\n    JZ  WAIT_TX\n  RxRDY 用 02H。异步 16 倍时钟、8N1 方式字=4EH，8E1=7EH。\n  8254 通道 2 初值=1843200/(16×波特率)，1200/4800/9600/19200\n  分别用 96/24/12/6。改帧格式同时核对双方设置。\n  状态错误位：PE=08H、OE=10H、FE=20H。组合题可改成非阻塞轮询，\n  当前未就绪就回主循环，下一轮再检查。地图上标出 TXD、RXD 与板内时钟。\n\n15  数码管表和位码 · E08B2/V08FIXED\n    ; 按位选选定目标数码管，段码决定实际亮哪些段。\nSEG_CODES DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H\n          DB 7FH,6FH,77H,7CH,39H,5EH,79H,71H\nDIGIT_MASKS DB 0FEH,0FDH,0FBH,0F7H,0EFH,0DFH\n  段码索引 0…F，位码从 X1 到 X6。显示一位时先灭旧段，写低有效位选，\n  再写新段并短驻留。一帧完马上扫下一帧。长达一秒的忙等会让屏闪。\n\n16  处理一个去抖键 · E09B1/V09EDIT\n    ; 先处理稳定的新按键事件，再根据键值更新显示缓冲。\n    CALL REFRESH_DISPLAY\n    CALL GET_KEY_EVENT\n    JC   MAIN_LOOP\n    CMP  AL, 0FH\n    JE   ON_F\n  低四位为键值 0…F。例程在同一键稳定数帧且已松手后才报告新键。\n  调用前沿用模板的 DS 和显示缓冲。如果把按键直接放进中断，\n  保留定时刷新和去抖所需的节拍。\n\n17  秒变分和秒 · E10B1\n    ; 无符号总秒数除以 60，商是分钟，余数是秒。\n    MOV AX, BX\n    XOR DX, DX\n    MOV CX, 60\n    DIV CX\n  输入 BX=总秒数，输出 AX=整分钟、DX=秒余数，接 TWO_DECIMAL_DIGITS\n  写显示缓冲。暂停只停扣秒，持续显示刷新。共享状态以完整快照读出。\n\nTDX-PTE 上机排错顺序\n  无法加载      检查电源、COM 选择、端口测试与当前源文件；看编译/结果区。\n                路径换可写英文目录，双击第一条编译报错，修完再编译/链接。\n  编译成功但灯灭  先用确定的 FFH 输出验 B 口，再读 A 口。比对 8255 CS、端口地址、\n                XA1/XA2、控制字、PB 到灯位序。确认程序已运行且无断点。\n  中断永远不进   查脉冲/OUT/EOC 有没有变化，再查 MIR、向量、IMR、STI。\n  中断只进一次   看 ISR 是否执行 EOI、IRET，及新的上升沿是否到达。\n                若用方式 0，确认 REARM_COUNTER 是否重新装载。\n  ADC 恒定或卡住 调 ADJ 看 VALUE，再查 INn、A/B/C、时钟、EOC 接线和掩码。\n                刚启动仍是上一轮完成的高电平，查询法需确认本轮低→高。\n  示波器没波形   先查输出是否真存在，再查 A/D转换单元的 CS=IOY3、\n                CLK/IN0、地和虚拟示波器是否启动。边沿对不上再调时基。\n  数码管乱码闪烁 先查 A 位选/B 段、低有效和段位顺序。用 8 测七段；\n                换位先消隐；确认主循环没被串口查询、长延时或显示 ISR 卡住。\n  键盘错位      分别按 0、3、C、F 校验每角；检查 Y1…Y4、扫列 X1…X4；\n                连续重复则查去抖和松手逻辑。只在按下时采到低电平。\n  串口不回收    检查 TXD→RXD、8251 的 CLK、8254 通道 2 初值和状态位。\n                源/目标查看完整段:偏移，不能只比较一屏默认地址。\n  内存值错位    看 DS/ES、偏移、用 AL 还是 AX、步长、BLE#/BHE#；\n                字 1234H 在低地址是 34H，高一字节是 12H。\n"
    },
    "06": {
      "file": "06_上机练习单.txt",
      "body": "TDX-PITE 上机练习单\n===================\n每次计时从看题开始，记录找文件、接线、改代码、调试四段花了几分钟。\n“看懂源码”这一项，用自己能说出端口、触发和验收现象来检查。\n\n第一轮　把三个基本动作做熟\n[ ] E01B1：不看答案，指着实验箱说出输入、输出、CS 各接哪。\n    结果 K0=1/D0亮，K7=1/D7亮。写出高低四位互换对应的两个灯码。\n[ ] E03B1：KK1+→MIR7。按三下分别出现字符。再把显示字符改为 F。\n    说出 EOI 发给谁、停止前恢复哪些值。\n[ ] E08B2：照图可解释段线和位选。把显示改成学号后六位再跑一次。\n\n第二轮　针对十个实验各做一个变形\n[ ] V01K23：四种输入都测。全关 00，K2 单开 F0，K3 单开 0F，全开两位 FF。\n[ ] V02BYTES：检查 8000:0010…001F 的 20…2F；用断点确认步长。\n[ ] V03SHIFT：D0 起步，KK1 连按 8 下回到 D0，KK2 一下应到 D7。\n[ ] V04LEVEL：拨低/跨过阈值/拨高，再回低；VALUE 仍是原始转换码。\n[ ] V05WAVE：辅 ADC 的 IN0 接 DAC OUT，确认两周期方波和两周期阶梯轮换。\n[ ] V06LED2S：给 CLK0 正确的时钟，2/4/6 秒三次观察；16 秒全亮。\n[ ] V07LOOP：放入 16 字节混合数据，回环逐字节比较 3000…300F 与 4000…400F。\n[ ] V08FIXED：确认左到右为 654321；试着把一位改为熄灭。\n[ ] V09EDIT：1、2、3、E 得 12，F 清屏，空屏再按 E 不出来乱码。\n[ ] V10FLASH：01 分钟启动，跨分钟时显示 0100→0059。先排队测暂停、\n    继续、取消、退出，再完整等到零并数五次亮灭（约 10 秒闪烁阶段）。\n\n第三轮　做一题中途有故障的组合\n[ ] C0207RAM：先验 SRAM 写，再验串口，最后比较整个两区。\n[ ] E08O2：定时移动 123。改成每半秒移动 234，并和 V08GROUP 对照，\n    记录到最右后一拍是单个数字跨边，还是三位一起回起点。\n[ ] 04+06+08：按 04_组合题全表画线和写端口，先分别跑 ADC 与显示，\n    再把计时加进去。至少能口述 ISR 只做什么、主循环做什么。\n[ ] C0405DAC：先用 VALUE 验输入，独立测量 DAC OUT；说出同一个\n    ADC 为何不能同时接 ADJ 和示波器反馈。\n[ ] 故障演练：挑“只有第一次响应”“接线图看反”“回环收不到”\n    中任意一个。按 05 的排错表逐项定位，断电后调整接线。\n\n留一张纸带给下次的自己（是否能进考场以老师通知为准）\n实验编号：____  模板：____________  讲义图：__________\n真实 CS/IRQ/CLK：___________________________________\n本题只改的几处：___________________________________\n我测过的输入→结果：_________________________________\n我上次卡在：____________  下次先检查：_______________\n"
    },
    "07": {
      "file": "07_考场万能子程序.txt",
      "body": "TDX-PITE 考场万能子程序库\n=========================\n以下 8 个子程序均为纯 8086 合法指令，可直接粘贴到现有模板的 CODE 段中使用。\n使用前确认 DATA_SEG 段已定义 SEG_CODES（0..F 共阴极段码表）或 DISPLAY_BUF。\n\n01  8 位无符号数 (0..255) -> 3 位十进制段码写入 DS:DI..DI+2\n    ; 入口: AL = 0..255, DS:DI = 目标缓冲区首址 (写百位/十位/个位)\n    ; 破坏: AX, BX, CL\nBYTE_TO_DEC3 PROC NEAR\n    XOR AH, AH\n    MOV CL, 100\n    DIV CL                      ; AL = 百位, AH = 余数 (0..99)\n    XOR BX, BX\n    MOV BL, AL\n    MOV AL, SEG_CODES[BX]\n    MOV [DI], AL\n\n    MOV AL, AH\n    XOR AH, AH\n    MOV CL, 10\n    DIV CL                      ; AL = 十位, AH = 个位\n    MOV BL, AL\n    MOV AL, SEG_CODES[BX]\n    MOV [DI+1], AL\n    MOV BL, AH\n    MOV AL, SEG_CODES[BX]\n    MOV [DI+2], AL\n    RET\nBYTE_TO_DEC3 ENDP\n\n02  8 位无符号数 (00..FFH) -> 2 位十六进制段码写入 DS:DI..DI+1\n    ; 入口: AL = 8 位字节, DS:DI = 目标缓冲区首址\n    ; 破坏: AX, BX\nBYTE_TO_HEX2 PROC NEAR\n    MOV AH, AL\n    SHR AL, 1\n    SHR AL, 1\n    SHR AL, 1\n    SHR AL, 1\n    XOR BX, BX\n    MOV BL, AL\n    MOV AL, SEG_CODES[BX]\n    MOV [DI], AL\n\n    MOV BL, AH\n    AND BL, 0FH\n    MOV AL, SEG_CODES[BX]\n    MOV [DI+1], AL\n    RET\nBYTE_TO_HEX2 ENDP\n\n03  ADC0809 原码 (0..255) -> 电压 X.XX V (0.00..5.00V) 带小数点段码写入 DS:DI..DI+2\n    ; 原理: V*100 = AL * 500 / 255，最高位段码 OR 80H 点亮小数点 Dp\n    ; 入口: AL = ADC 采样值, DS:DI = 目标缓冲区首址\n    ; 破坏: AX, BX, CX, DX\nADC_TO_VOLT3 PROC NEAR\n    XOR AH, AH\n    MOV CX, 500\n    MUL CX                      ; DX:AX = AL * 500 (最大 127500)\n    MOV CX, 255\n    DIV CX                      ; AX = 0..500\n\n    XOR DX, DX\n    MOV CX, 100\n    DIV CX                      ; AL = 整数位 (0..5), DX = 小数两位 (0..99)\n    XOR BX, BX\n    MOV BL, AL\n    MOV AL, SEG_CODES[BX]\n    OR  AL, 80H                 ; 点亮小数点\n    MOV [DI], AL\n\n    MOV AX, DX\n    MOV CL, 10\n    DIV CL                      ; AL = 十分位, AH = 百分位\n    MOV BL, AL\n    MOV AL, SEG_CODES[BX]\n    MOV [DI+1], AL\n    MOV BL, AH\n    MOV AL, SEG_CODES[BX]\n    MOV [DI+2], AL\n    RET\nADC_TO_VOLT3 ENDP\n\n04  8 位无符号数 -> 屏幕打印 2 位十六进制字符 (INT 10H AH=01H)\n    ; 入口: AL = 要打印的字节\n    ; 破坏: AX\nPRINT_HEX_BYTE PROC NEAR\n    PUSH AX\n    SHR AL, 1\n    SHR AL, 1\n    SHR AL, 1\n    SHR AL, 1\n    CALL PRINT_HEX_NIBBLE\n    POP AX\n    AND AL, 0FH\n    CALL PRINT_HEX_NIBBLE\n    RET\nPRINT_HEX_BYTE ENDP\n\nPRINT_HEX_NIBBLE PROC NEAR\n    ADD AL, '0'\n    CMP AL, '9'\n    JBE PHN_OUT\n    ADD AL, 7                   ; 'A' - ('9' + 1) = 7\nPHN_OUT:\n    MOV AH, 01H\n    INT 10H\n    RET\nPRINT_HEX_NIBBLE ENDP\n\n05  8 位无符号数 -> 屏幕打印 3 位十进制字符 (INT 10H AH=01H)\n    ; 入口: AL = 0..255\n    ; 破坏: AX, CX\nPRINT_DEC_BYTE PROC NEAR\n    XOR AH, AH\n    MOV CL, 100\n    DIV CL                      ; AL = 百位, AH = 余数\n    PUSH AX\n    ADD AL, '0'\n    MOV AH, 01H\n    INT 10H\n    POP AX\n\n    MOV AL, AH\n    XOR AH, AH\n    MOV CL, 10\n    DIV CL                      ; AL = 十位, AH = 个位\n    PUSH AX\n    ADD AL, '0'\n    MOV AH, 01H\n    INT 10H\n    POP AX\n\n    MOV AL, AH\n    ADD AL, '0'\n    MOV AH, 01H\n    INT 10H\n    RET\nPRINT_DEC_BYTE ENDP\n\n06  16 位无符号数 (0..65535) -> 屏幕打印 4 位十六进制 (INT 10H)\n    ; 入口: AX = 16 位无符号数\n    ; 破坏: AX\nPRINT_HEX_WORD PROC NEAR\n    PUSH AX\n    MOV AL, AH\n    CALL PRINT_HEX_BYTE\n    POP AX\n    CALL PRINT_HEX_BYTE\n    RET\nPRINT_HEX_WORD ENDP\n\n07  开关上升沿检测 (从 0 变 1 时只触发一次，适合拨动开关计数/切模式)\n    ; 需要 DATA_SEG 中定义 PREV_SW DB 0\n    ; 入口: AL = 本次从 8255 读出的开关字节\n    ; 出口: AL = 本次刚从 0 变 1 的位掩码 (例如 K0 刚拨高则 AL=01H)\nDETECT_RISING_EDGE PROC NEAR\n    MOV AH, AL                  ; 保存本次状态\n    MOV BL, PREV_SW\n    NOT BL                      ; 旧状态取反\n    AND AL, BL                  ; 新=1 且 旧=0 -> 上升沿\n    MOV PREV_SW, AH             ; 更新旧状态\n    RET\nDETECT_RISING_EDGE ENDP\n\n08  8251 非阻塞单字节发送/接收轮询 (不阻塞数码管动态扫描)\n    ; 需要 DATA_SEG 中定义 TX_PENDING DB 0, TX_BYTE DB 0\n    ; 每次主循环调用一次：若 TX_PENDING=1 且 TxRDY=1 则发出；\n    ; 若 RxRDY=1 则返回 CF=0 且 AL=收到字节，否则返回 CF=1。\nPOLL_8251_NONBLOCK PROC NEAR\n    CMP TX_PENDING, 0\n    JE  P8251_CHECK_RX\n    MOV DX, 0602H\n    IN  AL, DX\n    TEST AL, 01H                ; TxRDY\n    JZ  P8251_CHECK_RX\n    MOV AL, TX_BYTE\n    MOV DX, 0600H\n    OUT DX, AL\n    MOV TX_PENDING, 0\nP8251_CHECK_RX:\n    MOV DX, 0602H\n    IN  AL, DX\n    TEST AL, 02H                ; RxRDY\n    JZ  P8251_NO_RX\n    MOV DX, 0600H\n    IN  AL, DX\n    CLC\n    RET\nP8251_NO_RX:\n    STC\n    RET\nPOLL_8251_NONBLOCK ENDP\n"
    },
    "08": {
      "file": "08_考场高频考点与真题变形攻略.txt",
      "body": "TDX-PITE 考场高频考点与真题变形攻略\n=====================================\n本攻略综合高校 TDX-PITE 微机接口期末上机考试高频题型与改题套路，\n全部限定在实验一至实验十的硬件范围内，方便考场 30 秒定位改法。\n\n一、考场 10 大最常见改题方式（拿最接近的模板改哪几行）\n------------------------------------------------------\n1. 改片选（如把 8255 从 IOY1 换到 IOY0/IOY2）\n   -> 只需改开头 EQU：IOY0=0600H、IOY1=0640H、IOY2=0680H、IOY3=06C0H。\n   -> 8255/8254 四个口永远是 基址+0/+2/+4/+6；8251 两个口永远是 基址+0/+2。\n\n2. 改开关位号或组合逻辑（实验一/组合题）\n   -> K0..K7 掩码依次为 01H/02H/04H/08H/10H/20H/40H/80H。\n   -> 取某两位做查表下标：先 AND 掩码，再右移到低两位，最后 XLAT。\n\n3. 改定时周期（实验六/八/十）\n   -> 18.432kHz 时钟（单级方式 2 最方便）：\n      0.01s(100Hz)=184 | 0.1s=1843 | 0.2s=3686 | 0.25s=4608\n      0.5s=9216 | 1s=18432 | 2s=36864 | 3s=55296\n   -> 1MHz 时钟：0.5s 用两级 1000×500；1s 用两级 1000×1000。\n   -> 若要更长周期（如每 5 秒/每 10 秒触发），保持 1Hz 中断，在 ISR 里再加一个软件分频计数！\n\n4. 改数码管显示内容、位序或小数点（实验八/九/十）\n   -> 留空(熄灭)=00H，数字 0=3FH，加小数点=段码 OR 80H。\n   -> 常用字母共阴极段码：\n      '-'=40H  'H'=76H  'I'=06H  'L'=38H  'P'=73H  'U'=3EH\n      'A'=77H  'b'=7CH  'C'=39H  'd'=5EH  'E'=79H  'F'=71H\n      'S'=6DH  'r'=50H  'o'=5CH  'n'=54H  't'=78H  'y'=6EH\n\n5. 改键盘功能键映射（实验九/十）\n   -> 复用 GET_KEY_EVENT，只改返回 AL(0..0FH) 后的 CMP 分支，不要动扫键和去抖代码。\n   -> 键盘编号从左到右、从上到下依次为 0,1,2,3 / 4,5,6,7 / 8,9,A,B / C,D,E,F。\n\n6. 改 ADC 通道或电压阈值（实验四/数字电压表）\n   -> 换通道 INn：把 ADJ 改接 INn，按 C:B:A = n 的 3 位二进制接 +5V/GND。\n   -> 常用电压对应 8 位 ADC 原码 (N ≈ V * 255 / 5)：\n      0.5V=26(1AH) | 1.0V=51(33H) | 1.5V=77(4DH) | 2.0V=102(66H)\n      2.5V=128(80H)| 3.0V=153(99H)| 3.5V=179(B3H)| 4.0V=204(CCH)| 4.5V=230(E6H)\n\n7. 改 DAC 波形类型或频率（实验五）\n   -> 改频率：调整 SAMPLE_DELAY（值越小频率越高）。\n   -> 改幅值：锯齿/三角把 0FFH 改为上限值；正弦波直接用 V05SIN.ASM 的 64 点正弦表。\n\n8. 改 8251 波特率或帧格式（实验七）\n   -> 8254 CH2 初值 = 1843200 / (16 * 波特率)：\n      1200->96 | 2400->48 | 4800->24 | 9600->12 | 19200->6\n   -> 8251 常用方式字 (×16 异步)：\n      8N1=4EH | 8O1=5EH | 8E1=7EH | 7N1=4AH | 7E1=7AH | 8N2=0CEH | 8E2=0FEH\n\n9. 改 8259 中断源（MIR6 vs MIR7）\n   -> MIR6：向量 0EH*4(38H)，放通掩码 AND AL, 0BFH，特定 EOI = 66H。\n   -> MIR7：向量 0FH*4(3CH)，放通掩码 AND AL, 07FH，特定 EOI = 67H。\n   -> 同时用两路：放通掩码 AND AL, 03FH（务必保留 IR4 串口中断为 0！）。\n\n10. 题目要求“开头/屏幕上打印学号姓名”或“按某键退出”\n    -> 打印字符串（INT 21H AH=09H）：\n       DATA_SEG 中定义 MSG DB '12345678', 0DH, 0AH, '$'\n       CODE 中 MOV DX, OFFSET MSG / MOV AH, 09H / INT 21H\n    -> 按键退出：退出前一定先 CLI 恢复 OLD_MASK 与旧中断向量，再 STI、熄屏、MOV AX,4C00H / INT 21H。\n\n二、8254 电子琴音阶初值表（CLK0 = 1MHz，方式 3 方波）\n------------------------------------------------------\n  音名   中音(Hz)  1MHz初值   高音(Hz)  1MHz初值\n  Do(1)   262       3817       523       1912\n  Re(2)   294       3401       587       1704\n  Mi(3)   330       3030       659       1517\n  Fa(4)   349       2865       698       1433\n  So(5)   392       2551       784       1276\n  La(6)   440       2273       880       1136\n  Si(7)   494       2024       988       1012\n  * 静音：向 8254 控制口写 30H（方式 0 不写初值，OUT0 拉低）。\n\n三、四大芯片控制字位定义速查（考场无需翻 PDF）\n----------------------------------------------\n1. 8255 方式选择控制字 (D7=1)：\n   D7=1 | D6D5=A组方式(00=方式0) | D4=PA(1入0出) | D3=PC高(1入0出)\n        | D2=B组方式(0=方式0)    | D1=PB(1入0出) | D0=PC低(1入0出)\n\n2. 8254 方式控制字：\n   D7D6=通道(00=0,01=1,10=2) | D5D4=读写(01=低,10=高,11=先低后高)\n   D3D2D1=方式(000=0..101=5) | D0=计数制(0=二进制,1=BCD)\n\n3. 8251 方式字（异步）与命令字：\n   方式字：D7D6=停止位(01=1位,10=1.5位,11=2位) | D5=偶1奇0 | D4=校验使能\n          D3D2=数据位(00=5..11=8位)           | D1D0=因子(01=×1,10=×16,11=×64)\n   命令字：D6=内部复位(IR) | D5=RTS | D4=清错(ER) | D2=RxE | D1=DTR | D0=TxEN\n   状态字：D5=FE(帧错) | D4=OE(溢出) | D3=PE(奇偶错) | D2=TxEMPTY | D1=RxRDY | D0=TxRDY\n\n4. 8259 主片 (20H/21H)：\n   OCW1(21H)：某位=0 允许中断，某位=1 屏蔽中断（D4=IR4 串口必须为 0）。\n   OCW2(20H)：20H=普通 EOI；60H+n=特定 EOI（IR6=66H, IR7=67H）。\n   OCW3(20H)：0AH=读 IRR，0BH=读 ISR。\n\n四、考场最后 5 分钟应急保底策略\n-------------------------------\n1. 先保硬件接线：断电检查电源/地、片选 IOY、时钟频率，再上电。\n2. 分段演示拿分：综合题如果某个子功能（如闪烁或报警）来不及调通，先把核心主线\n   （如正常计时、正常采电压、正常收发）保持稳定可运行，千万别在最后 2 分钟大改主循环！\n3. 记住“3 秒验证法”：\n   - 8255 不确定通不通 -> 临时写 0FFH 到 PB，看 LED 全亮；\n   - 数码管不确定通不通 -> 跑 E08B2 看 123456；\n   - 中断不确定进不进 -> 跑 E03B1 按 KK1+ 看屏幕出 7。\n"
    },
    "09": {
      "file": "09_台架验收与故障定位.txt",
      "body": "实验台验收卡\n============\n用这张卡把“汇编成功”“加载成功”“实物成功”分别记下来。\n每次换接线前关电。只用老师允许的板上输入、时钟和测量端子。\n\n一、拷到机房后的首次验收\n[ ] U 盘打开，复制到本机可写的短英文目录，例如 C:\\TDXPITE。\n[ ] 用 TDX-PTE 打开 ASM/E01B1.ASM，选汇编语言。编译→链接→加载。\n[ ] COM 端口测试通过，结果区出现加载成功。记录软件与实验箱编号。\n[ ] 会设置/清除断点、单步看 AL/DX、添加 PUBLIC 变量、看段:偏移内存。\n[ ] 会用软件的停止功能；若原程序另有退出键，用该键结束以恢复中断向量。\n[ ] 离线工具 HTML 用机房电脑试开一次。TXT/ASM 作为独立备用入口。\n\n二、十道原题的最小验证\n01 开关/LED    E01B1，图 P48。只开 K0、仅 K7、最后全开，灯码应为 01/80/FFH。\n               灯全灭：先试固定 FFH，分清输出链故障与开关读取故障。\n02 SRAM        E02B1，图 P50。Memory 看 8000:0000…001F。\n               0000H、0001H、0002H 显示为 00 00 01 00 02 00；末尾 0F 00。\n               接好同一套线试 E02O1，从奇址写，别把结果看成字节题。\n03 中断        E03B1，图 P57。KK1+→MIR7，分三次按，输出 777。\n               只出一次：复核 EOI、新的上升沿、IRET。连续两轮，再试 Esc。\n04 ADC         E04B1，图 P60。加载后变量监控添加 VALUE，调 ADJ 后在采样处断停。\n               记低段/中段/高段三个读数。查 EOC 时先判断能否启动，再查低→高。\n05 DAC         E05B1，图 P63。先只留一种波形；DAC OUT 连 A/D转换单元的 IN0。\n               看相邻同向边沿，先调时基。只凭屏幕一条平线不能确定故障位置。\n06 8254        E06B1，图 P66。计数五次应出一个 M，再按五次应出第二个。\n               E06B2 同页另一接法，8254 OUT0→CLK1，测 OUT1 的完整周期。\n07 8251        E07B2，图 P72。运行前在 0000:3000 填 00 FF 55 AA 01 80 39 0D 5A A5。\n               目标 0000:4000…4009 应逐字节相等。先接回环，再排查 Tx/Rx 状态。\n08 数码管      E08B2，图 P74。稳定显示 123456；若位序反，先校对 PA0…PA5→X1…X6。\n               某一段始终暗可临时把显示缓冲全填 7FH，核对 PB 的对应段线。\n09 矩阵键盘    E09B1，同 P74。按 0、3、C、F 校四角；长按 5 只录一次。\n               再快速按两个合法单键，确认必须松手后再触发。\n10 倒计时      E10B1，P74 + P66 的 PIT 总线。程序使用 8254 IOY1 和 18.432kHz，\n               不照抄 P66 的 PIT 片选和时钟。输入 01 后 A，验 0100→0059，\n               B 暂停/恢复、A 取消、最终归零和 C 熄屏收尾。\n\n三、组合题的四个检查点\n[ ] 先断开复杂功能，从现有最小模板验 INPUT，再验 OUTPUT。\n[ ] 写资源表：片选、CLK、MIR、PC 哪几位各用了什么。不同输出不能并接。\n[ ] 人工验默认状态、一次触发、边界前后、连续或者反复触发、退出后再运行。\n[ ] 画一个变量表：哪个在 ISR 写、哪个在主循环写、读/写是否需临界区。\n\n四、只改一个变量的故障练习\n  显示位序错 → 先以 E08B2 做对照，查 PA 位选线；段码表不要一起改。\n  串口断回环 → 用 P07SAFE，关电后去掉 TXD→RXD 再开电；看是否正常退出\n              并给 STATUS=2。若 STATUS=1，先查 TxRDY/时钟。\n  ADC 保持旧值 → 用 P04EOC；在软件监视 SAMPLE_ERROR，先排具体等待阶段。\n                 实物故障演练优先用模拟或老师指导下的已知电平；勿带电改线。\n  多一拍或少一拍 → 区分“装载时 OUT 初始跳变”和“正常计到期”；\n                 先验证前两拍，再检查十次累计，避免靠多加一次计数掩盖。\n  流水灯方向争议 → 写出 D0→D1 或 D7→D6，按位号验，少用“左/右”描述。\n\n五、记录格式\n题号/模板____________  日期/台号____________  接线图号____________\n代码与实物一致（端口／片选／CLK／MIR）____________________________________\n编译＿＿ 链接＿＿ 加载＿＿ 最小现象＿＿ 边界＿＿ 退出/重跑＿＿\n错在哪里________________________________________________________\n改动后如何验证__________________________________________________\n"
    }
  }
};

var tdxExperiments = [
  [
    "01",
    "8255 并行接口实验",
    "8255 并口 拨码开关 LED 数据灯 方式0 控制字 90H",
    "使用 8255 方式 0（A 口输入、B 口输出）完成拨码开关 K7–K0 到八位 LED D7–D0 的数据传输与组合控制。",
    "拨动 K0 与 K7，核对 D0、D7 同步亮灭；选做逐项验证全 1 退出、高低四位切换与 K1K0 四模式查表。",
    "默认 8255 接 IOY1（A=0640H、B=0642H、控制=0646H），方式 0 控制字 90H。",
    "XA1→A0、XA2→A1 对应端口偶地址步进 +2，断电核对 K0..K7 与 D0..D7 线序。",
    [
      47,
      48
    ],
    [
      "E01B1",
      "E01O1",
      "E01O2",
      "E01O3"
    ]
  ],
  [
    "02",
    "存储器扩展实验",
    "SRAM 6264 外扩存储器 规则字 非规则字 字节 MY0 8000H",
    "向挂接在 MY0（段地址 8000H）的外扩 SRAM 写入规则字、非规则字与字节数据，并在 Memory 窗口核对小端存储布局。",
    "在 Memory 区检查 8000:0000 起 16 个字或字节，核对低字节在前、高字节在后及奇地址跨总线周期。",
    "SRAM 使用存储器控制线 MWR#/MRD# 与片选 MY0，不占用 I/O 片选 IOY0–IOY3。",
    "切勿漏接 BLE#/BHE#，否则奇地址非规则字或单字节访问会出现数据异常。",
    [
      50
    ],
    [
      "E02B1",
      "E02O1",
      "E02O2"
    ]
  ],
  [
    "03",
    "8259 中断优先级实验",
    "8259 中断 MIR6 MIR7 单脉冲 KK1 KK2 优先级 嵌套 EOI",
    "利用 I386EX 主片 8259 开放的 MIR6（0EH）与 MIR7（0FH）实现单中断打印、双中断红绿灯抢占及按键控灯方向切换。",
    "单中断连按三次 KK1+ 核对打印三个 7；双中断先单独测两路，再在 IRQ7 期间按 KK1+ 验证高优先级 IRQ6 抢占。",
    "放通中断务必先 IN AL, 21H 再用 AND 屏蔽目标位，严禁覆盖 D4（IR4 联机串口中断）。",
    "ISR 末尾须发特定 EOI（MIR6=66H，MIR7=67H）并用 IRET 返回，退出前恢复旧向量与 OLD_MASK。",
    [
      57,
      58
    ],
    [
      "E03B1",
      "E03B2",
      "E03O1"
    ]
  ],
  [
    "04",
    "模数转换（ADC0809）实验",
    "ADC0809 AD 模数转换 ADJ 电压 EOC 查询 中断 IN0",
    "使用 ADC0809 采集 0–5V 电位器 ADJ 模拟输入，分别用软件延时、PC0 查询 EOC 及 MIR7 中断三种方式读取并显示结果。",
    "缓慢旋转 ADJ 旋钮，监视公开变量 VALUE 与八位 LED 随模拟电压平滑升降。",
    "ADC0809 接 IOY0（0600H），时钟必须接 1 MHz，通道由硬件引脚 C:B:A 绑定电平决定（IN0 全接地）。",
    "选做查询方式将 EOC 接 8255 PC0（控制字 99H）；中断方式将 EOC 接 MIR7。",
    [
      60
    ],
    [
      "E04B1",
      "E04O1",
      "E04O2",
      "E04O3"
    ]
  ],
  [
    "05",
    "数模转换（TLC7528）实验",
    "TLC7528 DAC 数模转换 锯齿波 矩形波 三角波 阶梯波 示波器",
    "通过 TLC7528 输出周期可调的锯齿波、方波、三角波与阶梯波，并支持单脉冲按键 KK1+ 循环切换四种波形。",
    "将 DAC OUT 接 A/D转换单元（IOY3）的 IN0，在软件虚拟示波器中观察并核对四种波形形状与切换。",
    "DAC 默认接 IOY0（0600H），辅助示波器 ADC 固定占 IOY3（06C0H）并接 1 MHz 时钟。",
    "若与业务 ADC0809 联用，因实验箱仅有一片物理 ADC，需改用独立仪器观测 DAC 输出。",
    [
      63
    ],
    [
      "E05B1",
      "E05O1"
    ]
  ],
  [
    "06",
    "8254 定时/计数器实验",
    "8254 定时器 计数器 方式0 方式2 方式3 分频 方波 18.432kHz",
    "掌握 8254 外部事件计数（KK1+ 按 5 次触发中断）、1 MHz 两级方式 3 分频 1 秒方波及 18.432 kHz 精确秒节拍累加点灯。",
    "计数题连续测试两轮第 5 次打印 M；方波题在示波器观察 1 秒周期；点灯题核对 1/2/3 秒灯码 01H/03H/07H。",
    "8254 默认接 IOY0，GATE0 已板载上拉至 +5V；两级级联须另接 OUT0→CLK1 与 +5V→GATE1。",
    "写 16 位初值先低字节后高字节，18.432 kHz 单级最长约 3.55 秒，更长周期需级联或软件分频。",
    [
      66
    ],
    [
      "E06B1",
      "E06B2",
      "E06O1",
      "V06LED2S"
    ]
  ],
  [
    "07",
    "8251 串行通信实验",
    "8251 USART 串口 异步通信 波特率 回环 8N1 8E1 自收自发",
    "利用 8251 与 8254 通道 2 波特率发生器实现 1200 波特串行帧观测、9600/8N1 内存自收自发及 8E1 偶校验错误检测。",
    "发送帧实验在示波器看 TXD 上 55H 波形；回环实验闭合 TXD→RXD，核对 0000:3000 与 0000:4000 数据完全一致。",
    "8251 接 IOY0、8254 接 IOY1；8254 CH2 时钟与输出已板内连至 8251，但 1.8432 MHz→8251 CLK 需手动连线。",
    "8251 初始化严格遵守“三零 + 40H 软复位 + 方式字（4EH/7EH）+ 命令字（37H）”顺序。",
    [
      71,
      72
    ],
    [
      "E07B1",
      "E07B2",
      "E07O1"
    ]
  ],
  [
    "08",
    "数码管显示实验",
    "数码管 共阴极 七段码 动态扫描 8255 位选 段码 123456 学号",
    "用一片 8255（IOY0）驱动六位共阴极数码管动态扫描，完成 0–9 滚动、固定显示 123456、开关控学号及定时循环移位 123。",
    "先核对单个数字与 123456 位序无倒置、无串影；选做核对 K0–K5 单独控位与每秒右移 123。",
    "按图 3-8-3 与源码接线：PA0–PA5 接位选 X1–X6（低有效），PB0–PB7 接段线 A–Dp（高有效），讲义文字正反与图相反以图为准。",
    "每次切换位选前务必先向段口或位口消隐，避免相邻数码管出现鬼影重影。",
    [
      74
    ],
    [
      "E08B1",
      "E08B2",
      "E08O1",
      "E08O2"
    ]
  ],
  [
    "09",
    "键盘扫描及数码管显示实验",
    "矩阵键盘 4x4 扫描 去抖 松手检测 8255 数码管 左移",
    "利用单片 8255 复用 PA0–PA3（X1–X4）作列扫描、PC0–PC3（Y1–Y4）作行输入，完成消抖键值识别、左移显示与往返移动。",
    "依次按下数字和字母键，核对最右位准确补入且长按只计一次，选做验证到端折返与按 F 退出。",
    "接线沿用实验八图 3-8-3（8255 IOY0，控制字 81H），Y1–Y4 板内上拉、按下读低有效。",
    "键盘扫描与去抖绝不能死等阻塞，应与数码管动态刷新交替执行防止按键时黑屏。",
    [
      74
    ],
    [
      "E09B1",
      "E09O1"
    ]
  ],
  [
    "10",
    "微机接口综合实验",
    "综合实验 倒计时 8254 8259 矩阵键盘 数码管 闪烁 计时器",
    "综合 8255（键盘+数码管）、8254（1 Hz 定时）与 8259（MIR7）实现分钟级倒计时器，支持启动/取消、暂停/继续、归零闪烁与退出。",
    "录入 01 按 A 观察 0100→0059，按 B 暂停与继续，归零 0000 闪烁 3 次回初始态，按 C 熄屏退出。",
    "8255 接 IOY0（图 3-8-3），8254 接 IOY1（18.432 kHz→CLK0、OUT0→MIR7）。",
    "中断只负责在运行态每秒递减与闪烁计数，主循环负责持续刷屏、扫键与状态机切换。",
    [
      77,
      74,
      66
    ],
    [
      "E10B1"
    ]
  ]
];
